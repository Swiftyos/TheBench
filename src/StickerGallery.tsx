import { useEffect, useState } from "react";
import "./stickers.css";

const stickers = [
  ["make-stuff", "Make stuff"], ["pal-heart", "The future is co-op."], ["my-bench", "Works on my bench"],
  ["buddy", "AI, not spies."], ["solder-club", "Hot stuff"], ["pal-happy", "Bought it. Own it."],
  ["measure-twice", "Measure twice"], ["prototype", "Still a prototype"], ["build-open", "Build open"],
];
export const folder = "assets/maker-pack/";
const current = () => stickers.find(([id]) => location.hash === "#" + id) ?? stickers[0];

function Tools({ sticker: [id, title] }: { sticker: string[] }) {
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState("");
  const svg = new URL(folder + id + ".svg", location.href).href;
  const png = folder + id + ".png";
  const link = new URL("stickers.html#" + id, location.href).href;
  const embed = `<a href="${link}"><img src="${svg}" width="200" alt="PALWARE: ${title}"></a>`;
  const shareable = navigator.canShare?.({ files: [new File([], id + ".png", { type: "image/png" })] });

  async function copy(value: string, label: string) {
    setManual("");
    try {
      await navigator.clipboard.writeText(value);
      setNotice(label + " copied.");
    } catch {
      setManual(value);
      setNotice("Select and copy the text below.");
    }
  }

  async function image() {
    const response = await fetch(png);
    if (!response.ok) throw new Error("PNG unavailable");
    return response.blob();
  }

  async function send(share: boolean) {
    setManual("");
    setNotice("");
    try {
      if (share) {
        const file = new File([await image()], id + ".png", { type: "image/png" });
        await navigator.share({ files: [file] });
      } else {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": image() })]);
        setNotice("PNG copied. Paste it into your post.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNotice("Download the PNG and attach it to your post instead.");
    }
  }

  return <aside className="tools">
    <div className="proofbox"><img src={svg} alt={title} /></div>
    <h2>{title}</h2>
    <div className="buttons">
      <a download href={png}>PNG ↓</a><a download href={svg}>SVG ↓</a>
      <button onClick={() => send(false)}>Copy image</button>
      <button onClick={() => copy(link, "Sticker link")}>Copy link</button>
      <button onClick={() => copy(embed, "Website HTML")}>Copy HTML</button>
      {shareable && <button onClick={() => send(true)}>Share PNG ↗</button>}
    </div>
    <p role="status">{notice || "Paste the PNG into a post on X / Twitter, or paste the HTML into your website."}</p>
    {manual && <textarea aria-label="Copy manually" readOnly value={manual} onFocus={e => e.target.select()} />}
  </aside>;
}

export default function StickerGallery({ embedded = false }: { embedded?: boolean }) {
  const [selected, select] = useState(current);
  const Heading = embedded ? "h2" : "h1";
  useEffect(() => {
    if (embedded) return;
    const change = () => select(current());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [embedded]);
  return <div className="wall">
      <div><div className="issue">{embedded ? "05 / " : ""}WORKSHOP + PALS / 09</div>
        <Heading className="wall-title">STICKER WALL<span>.</span></Heading>
        <div className="picks">{stickers.map(sticker => {
          const [id, title] = sticker;
          return <a key={id} href={(embedded ? "stickers.html" : "") + "#" + id}
            onClick={event => {
              if (!embedded || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              select(sticker);
            }} aria-current={selected[0] === id ? "true" : undefined}>
            <img loading="lazy" src={folder + id + ".svg"} alt={title} />
          </a>;
        })}</div>
        {embedded && <div className="wall-links"><a href={folder + "mixed.pdf"} download>PRINT A4 ↓</a><a href="#build">BUILD YOUR PAL ↓</a></div>}
      </div>
      <Tools key={selected[0]} sticker={selected} />
    </div>;
}
