import { useState } from "react";
import { colours, drawPal, initial, parts, type Build } from "./palArt";

const keys = Object.keys(parts) as (keyof Build)[];
const defaultSlogan = "MAKE STUFF.";

async function rasterize(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1800;
  canvas.getContext("2d")!.drawImage(img, 0, 0);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG export failed")));
  });
}

export default function PalBuilder({ embedded = false }: { embedded?: boolean }) {
  const Container = embedded ? "div" : "main";
  const Heading = embedded ? "h2" : "h1";
  const [build, setBuild] = useState(initial);
  const [slogan, setSlogan] = useState(defaultSlogan);
  const [code, setCode] = useState("");
  const [message, notify] = useState("");
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(drawPal(build, slogan, code));

  async function save(copy: boolean) {
    notify("");
    try {
      if (copy) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": rasterize(url) })]);
        notify("PNG copied. Paste it into your post.");
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(await rasterize(url));
        a.download = "my-pal.png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      }
    } catch {
      notify(copy ? "Copy unavailable. Download the PNG instead." : "PNG unavailable. Try the SVG instead.");
    }
  }

  function shuffle() {
    const next = { ...build };
    for (const key of keys) next[key] = Math.floor(Math.random() * parts[key].length);
    setBuild(next);
    notify("");
  }

  return <Container className="builder">
    <aside className="tools">
      <div className="proofbox"><img src={url} alt={"Custom Pal: " + (slogan || "PALWARE")} /></div>
      <div className="buttons">
        <button onClick={() => save(false)}>PNG ↓</button>
        <a href={url} download="my-pal.svg">SVG ↓</a>
        <button onClick={() => save(true)}>Copy image</button>
      </div>
      {message && <p role="status">{message}</p>}
    </aside>
    <div className="controls">
      <div className="issue">{embedded ? "06" : "PALWARE"} / STICKER LAB</div>
      <Heading>BUILD YOUR PAL.</Heading>
      <div className="mix">
        <button onClick={shuffle}>Shuffle parts ↻</button>
        <button onClick={() => { setBuild(initial); setCode(""); setSlogan(defaultSlogan); notify(""); }}>Reset</button>
      </div>
      {keys.map(key => <div className="part" role="group" aria-label={key} key={key}>
        <b>{key}</b>
        <div>{parts[key].map((name, index) => <button key={name} aria-pressed={build[key] === index}
          onClick={() => { setBuild({ ...build, [key]: index }); notify(""); }}>
          {key === "Colour" && <i style={{ backgroundColor: colours[index] }} />}{name}
        </button>)}</div>
      </div>)}
      <label>Slogan <input maxLength={28} value={slogan} placeholder="PALWARE" onChange={e => { setSlogan(e.target.value); notify(""); }} /></label>
      <label>Hidden QR <input maxLength={160} value={code} placeholder="Optional URL or text" onChange={e => { setCode(e.target.value); notify(""); }} /></label>
      <small>Leave blank for a plain sticker. Anyone can scan the QR code. Test at the size you’ll share or print.</small>
    </div>
  </Container>;
}
