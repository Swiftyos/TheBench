"""Run with python3 scripts/eval-brief.py [Vite URL] (requires Playwright and Chrome)."""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:5173'
profile = Path(os.environ.get('PAL_EVAL_PROFILE', 'node_modules/.cache/pal-eval')).resolve()
with sync_playwright() as playwright:
    browser = playwright.chromium.launch_persistent_context(
        profile, channel='chrome', service_workers='block', args=['--enable-unsafe-webgpu'])
    page = browser.new_page()
    page.on('console', lambda msg: print(msg.text, file=sys.stderr) if msg.type == 'log' else None)
    page.goto(url.rstrip('/') + '/studio.html')
    results = page.evaluate("""async () => {
        const { LocalModelClient } = await import('/src/lib/localModel.ts');
        const { evaluateBriefs } = await import('/tests/briefCases.ts');
        const client = new LocalModelClient();
        await client.load('2', true, { onStatus: s => console.log(s) });
        try { return await evaluateBriefs(client); } finally { client.stop(); }
    }""")
    browser.close()
print(json.dumps(results, indent=2, ensure_ascii=False))
sys.exit(int(any(case['failures'] or case.get('error') for case in results)))
