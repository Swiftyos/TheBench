import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Wordmark } from "./Wordmark";
import StickerGallery, { folder } from "./StickerGallery";
import PalBuilder from "./PalBuilder";

function Wall() {
  const [building, setBuilding] = useState(location.hash === "#build");
  useEffect(() => {
    const change = () => {
      setBuilding(location.hash === "#build");
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  return <>
    <header><a className="logo" href="./"><Wordmark /></a><a href={folder + "mixed.pdf"} download>PRINT A4 ↓</a></header>
    <div className="wall-tabs">
      <a href="#gallery" aria-current={!building}>Sticker wall</a>
      <a href="#build" aria-current={building}>Build your Pal ✳</a>
    </div>
    <div hidden={!building}><PalBuilder /></div>
    {!building && <main><StickerGallery /></main>}
  </>;
}

createRoot(document.getElementById("root")!).render(<Wall />);
