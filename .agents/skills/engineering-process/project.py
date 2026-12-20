"""Initialize a new revision or check handoff structure, never engineering validity."""
import argparse
import re
import hashlib
import json
import csv
from datetime import date
from pathlib import Path

TEMPLATES = Path(__file__).resolve().parent / 'templates'
OUTPUTS = {
    "engineering-concept": [
        "brief.md"
    ],
    "engineering-requirements": [
        "requirements.csv"
    ],
    "engineering-standards": [
        "standards.csv",
        "hazards.csv"
    ],
    "engineering-architecture": [
        "architecture.md",
        "interfaces.csv"
    ],
    "engineering-sizing": [
        "sizing.md"
    ],
    "engineering-cad": [
        "cad.md"
    ],
    "engineering-electronics": [
        "electronics.md",
        "wiring.csv"
    ],
    "engineering-simulation": [
        "simulation.md"
    ],
    "engineering-drawings": [
        "drawings.csv"
    ],
    "engineering-bom": [
        "bom.csv",
        "buy.csv"
    ],
    "engineering-dfm": [
        "route.csv",
        "control-plan.csv"
    ],
    "engineering-cam": [
        "cam.csv"
    ],
    "engineering-assembly": [
        "assembly.md",
        "traveler.csv"
    ],
    "engineering-verification": [
        "tests.csv",
        "issues.csv"
    ],
    "engineering-pilot": [
        "pilot.md"
    ],
    "engineering-release": [
        "manifest.csv",
        "release.md"
    ]
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def records(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.reader(stream, strict=True))


def document(path, template):
    name = path.name
    source = template.read_text(encoding='utf-8')
    text = re.sub(r'<!--.*?-->', '', path.read_text(encoding='utf-8'), flags=re.S).strip()
    require(not re.search(r'\b(TBD|TODO|FIXME)\b', text, re.I), name + ': unfinished placeholder')
    expected = source.split('\n## ')
    sections = text.split('\n## ')
    header = [s.strip() for s in sections[0].splitlines() if s.strip()]
    labels = [s for s in expected[0].splitlines() if s]
    require(len(header) == len(labels) and header[0] == labels[0], name + ': title or control block')
    for key, value in zip(labels[1:], header[1:]):
        prefix = key.removesuffix('TBD')
        require(value.startswith(prefix) and value[len(prefix):].strip(), name + ': missing ' + prefix)
    require(header[3] == 'Revision: ' + path.parent.name, name + ': wrong revision folder')
    stamp = header[4].split(': ')[1]
    require(date.fromisoformat(stamp).isoformat() == stamp, name + ': ISO issue date required')
    require(header[6] in ('Issue status: DRAFT','Issue status: BLOCKED','Issue status: REVIEW'),
            name + ': approval belongs in progress.csv')
    require(len(sections) == len(expected), name + ': expected %d numbered sections' % (len(expected)-1))
    for form, actual in zip(expected[1:], sections[1:]):
        heading, _, body = actual.partition('\n')
        title = form.splitlines()[0]
        error = name + ': ' + title
        require(heading == title and re.search(r'\w', body), error + ' missing, empty or out of order')
        schema = [s for s in form.splitlines() if s.startswith('|')]
        if not schema:
            continue
        lines = body.strip().splitlines()
        require(lines[:2] == schema[:2], error + ': restore exact table headers')
        rows = []
        for line in lines[2:]:
            if not line.startswith('|'):
                break
            cells = [v.strip() for v in line[1:-1].split('|')]
            require(line.endswith('|') and len(cells) == schema[0].count('|')-1 and all(cells),
                    error + ': missing cell or extra delimiter')
            rows.append(cells[0].casefold())
        require(len(set(rows)) == len(rows) and len(rows) >= len(schema)-2,
                error + ': need distinct rows, minimum ' + str(len(schema)-2))


def validate(root, phase):
    require(phase in OUTPUTS, 'Expected a numbered phase skill')
    for name in OUTPUTS[phase]:
        path = local(root, name)
        template = TEMPLATES / name
        if name.endswith('.md'):
            document(path, template)
            continue
        data = records(path)
        require(data and data[0] == records(template)[0], name + ': restore exact CSV header')
        if name == 'issues.csv' and len(data) == 1:
            note = local(root, 'issues-none.md').read_text(encoding='utf-8')
            for field in ('Scope', 'Reviewer', 'Date', 'Evidence'):
                require(re.search('^' + field + r': [^\s].*$', note, re.M), 'issues-none.md: missing ' + field)
            continue
        require(len(data) > 1, name + ': header only; document any genuine empty register separately')
        for number, row in enumerate(data[1:], 2):
            require(len(row) == len(data[0]) and row[0].strip() and any(v.strip() for v in row[1:]),
                    f'{name} row {number}: check width, identifier and data')


def check(root, full=False):
    pending = False
    rows = records(root / 'progress.csv')
    require(rows and rows[0] == records(TEMPLATES / 'progress.csv')[0], 'Bad progress header')
    require(all(len(r) == 6 for r in rows[1:]), 'Expected six progress fields')
    require([r[0] for r in rows[1:]] == list(OUTPUTS), 'Missing, duplicate or reordered phase')
    for phase, status, reviewer, stamp, evidence, notes in rows[1:]:
        require(status in ('DRAFT', 'BLOCKED', 'REVIEW', 'NA', 'ACCEPTED'), phase + ': invalid status')
        if status not in ('NA', 'ACCEPTED'):
            if not pending:
                print('Next:', phase, status, notes)
            pending = True
            if not full:
                if status == 'REVIEW':
                    validate(root, phase)
                return
        else:
            require(not pending, phase + ': preceding review missing')
            require(reviewer.strip() and date.fromisoformat(stamp), phase + ': reviewer and ISO date needed')
            proof = (root / evidence).resolve()
            require(proof.is_relative_to(root) and proof.is_file() and proof.stat().st_size, phase + ': missing local review record')
        if status == 'NA':
            require(phase not in ('engineering-requirements', 'engineering-standards', 'engineering-release') and notes.strip(), phase + ': invalid exclusion')
            continue
        validate(root, phase)
    if not pending: print('Handoff structure complete. This does not authorize production.')


ROUTE = ['engineering-process', *OUTPUTS]
LEVELS = ['digital', 'physical', 'production']


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def local(root, name):
    p = (root / name).resolve()
    require(not Path(name).is_absolute() and p.is_relative_to(root) and p.is_file()
            and p.stat().st_size, 'Missing or unsafe evidence: ' + name)
    return p


def snapshot(root, phase):
    skill = TEMPLATES.parent.parent / phase / 'SKILL.md'
    files = {name: digest(local(root, name)) for name in OUTPUTS.get(phase, [])}
    if phase.endswith('-verification') and (root / 'issues-none.md').exists():
        files['issues-none.md'] = digest(local(root, 'issues-none.md'))
    return {'skill': digest(skill), 'outputs': files}


def ledger(root, entry=None):
    path = root / 'invocations.jsonl'
    rows = [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []
    if entry:
        phase, reference, finding = entry
        require(phase in ROUTE, 'Unknown phase')
        rows.append(dict(phase=phase, reference=reference, finding=finding,
                         date=date.today().isoformat(), **snapshot(root, phase)))
    require(len(rows) <= len(ROUTE), 'Extra receipt')
    refs = set()
    for phase, row in zip(ROUTE, rows):
        require(row['phase'] == phase, 'Expected ' + phase)
        ref = row['reference'].strip()
        require(ref and ref not in refs and row['finding'].strip(), phase + ': missing or repeated invocation')
        refs.add(ref)
        for key, value in snapshot(root, phase).items():
            require(row[key] == value, phase + ': changed ' + key + '; reopen this and later phases')
    if entry:
        with path.open('a') as stream:
            print(json.dumps(rows[-1]), file=stream)
    elif len(rows) < len(ROUTE):
        raise ValueError('Missing invocation: ' + ROUTE[len(rows)])


def audit(root, level):
    ledger(root)
    check(root, full=True)
    def table(name):
        with local(root, name + '.csv').open(encoding='utf-8-sig', newline='') as stream:
            return list(csv.DictReader(stream))
    def indexed(name, key='id'):
        rows = table(name)
        result = {r[key]: r for r in rows}
        require(len(rows) == len(result) and all(k.strip() for k in result), name + ': bad IDs')
        return result
    manifest = indexed('manifest', 'path')
    covered_revs = {r['revision'] for r in manifest.values()}
    require(len(covered_revs)==1 and all(covered_revs), 'Mixed manifest revisions')
    for table_name in ('bom','buy','drawings','route','cam','traveler','tests','interfaces'):
        for r in table(table_name):
            require(r['revision'] in covered_revs, table_name + ': revision mismatch')
    for name, row in manifest.items():
        require(digest(local(root, name)) == row['sha256'], 'Changed: ' + name)
    def covered(name):
        require(name in manifest, 'Not in manifest: ' + name)
    covered('progress.csv')
    for r in table('progress'):
        if r['status'] in ('ACCEPTED','NA'):
            covered(r['evidence'])
    active = [r for r in table('progress') if r['status'] != 'NA']
    for row in active:
        for name in OUTPUTS[row['phase']]:
            if name != 'manifest.csv':
                covered(name)
    req = indexed('requirements')
    tests = indexed('tests', 'test_id')
    hazards = indexed('hazards')
    for h, row in hazards.items():
        t = tests[row['test_id']]
        require(h in t['hazard_id'].split() and row['requirement_id'] == t['requirement_id'], 'Broken hazard ' + h)
    if not table('issues') and any(r['phase'].endswith('-verification') for r in active):
        covered('issues-none.md')
    for r in table('issues'):
        require(r['test_id'] in tests, 'Unknown issue test ' + r['test_id'])
    for t, row in tests.items():
        require(row['requirement_id'] in req and set(row['hazard_id'].split()) <= hazards.keys(), t + ': unknown link')
        require(row['result'] in ('PASS', 'NOT RUN'), t + ': failed or invalid result')
        if row['result'] == 'PASS':
            covered(row['raw_path'])
            require(row['actual'].strip(), t + ': missing result')
    require(set(req) == {r['requirement_id'] for r in tests.values()}, 'Untested requirement')
    require(any(r['result']=='PASS' and r['serial']=='virtual' for r in tests.values()), 'No digital evidence')
    parts = {r['part_id'] for r in table('bom')}
    for name in ('buy','route','cam','control-plan'):
        for r in table(name):
            require(r['part_id'] in parts or (name=='buy' and r['part_id']=='RAW'), name + ': unknown part')
    ops = {(r['part_id'], r['op']) for r in table('route')}
    for r in table('control-plan'):
        require((r['part_id'], r['op']) in ops, 'Unknown inspection operation')
    for r in table('drawings'):
        require(r['part_id'] in parts, 'Drawing not in BOM')
        for field in ('native_path', 'pdf_path', 'model_path'):
            covered(r[field])
    print('Digital dossier intact; receipts are self-reported. Pending tests:',
          sum(r['result'] != 'PASS' for r in tests.values()))
    if level == 'digital':
        return
    last = 'engineering-verification' if level == 'physical' else 'engineering-release'
    for r in table('progress'):
        require(r['status'] in ('ACCEPTED','NA'), 'Review outstanding: ' + r['phase'])
        covered(r['evidence'])
        if r['phase'] == last:
            break
    require(all(r['result']=='PASS' for r in tests.values()), 'Tests outstanding')
    require(all(r['status']=='CLOSED' for r in [*hazards.values(), *table('issues')]), 'Open risks or issues')
    built = set()
    for r in table('traveler'):
        require(r['status']=='PASS' and r['operator'].strip() and r['actual'].strip()
                and date.fromisoformat(r['date']), 'Incomplete traveler')
        built.add(r['serial'])
    require(any(r['serial'] != 'virtual' for r in tests.values()), 'No physical tests')
    for r in tests.values():
        if r['serial'] != 'virtual':
            require(r['serial'] in built and r['serial'] not in ('','TBD','NA'), 'Missing build record')
    if level == 'production':
        require(all(r['status']=='ACCEPTED' for r in table('progress')
                    if r['phase'] in ('engineering-pilot','engineering-release')), 'Pilot and release approval required')
        for name in ('pilot-results.csv', 'production-review.md'):
            covered(name)
    print(level, 'record checks only; verify human decisions independently. No authorization.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['init', 'check', 'validate', 'record', 'audit'])
    parser.add_argument('folder', type=Path)
    parser.add_argument('receipt', nargs='*')
    parser.add_argument('--level', choices=LEVELS, default='digital')
    args = parser.parse_args()
    target = args.folder.resolve()
    try:
        if args.action == 'init':
            target.mkdir(parents=True, exist_ok=False)
            for name in ['progress.csv', *(n for names in OUTPUTS.values() for n in names)]:
                (target / name).write_bytes((TEMPLATES / name).read_bytes())
        if args.action == 'validate':
            require(len(args.receipt) == 1, 'Expected one phase skill name')
            validate(target, args.receipt[0])
            print('Structure only:', args.receipt[0], '— inspect content and supporting evidence separately.')
        elif args.action == 'record':
            require(len(args.receipt)==3, 'Expected skill, invocation reference and finding')
            ledger(target, args.receipt)
        elif args.action == 'audit':
            audit(target, args.level)
        else:
            check(target)
    except (OSError, ValueError, KeyError, TypeError, csv.Error) as error:
        parser.exit(1, f'Check failed: {error}\n')
