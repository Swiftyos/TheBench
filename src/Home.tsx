import StickerGallery from "./StickerGallery";
import PalBuilder from "./PalBuilder";
import { Wordmark } from "./Wordmark";
import { useEffect, useState } from "react";
import { useOffline } from "./lib/offline";
import { PalChat } from "./PalChat";

function openPal() {
  location.assign("studio.html");
}

// Restore these sections independently when new material is ready.
const showBench = false;
const showFieldNotes = false;

export default function Home() {
  const offline = useOffline();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const target = location.hash.slice(1);
    if (target === "stickers" || target === "build") {
      void document.fonts.ready.then(() => {
        if (location.hash === "#" + target) {
          document.getElementById(target)?.scrollIntoView({ behavior: "instant" });
        }
      });
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, []);

  return (
    <>
      <header>
        <a className="logo" href="#top"><Wordmark /></a>
        <button aria-controls="nav" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? "CLOSE −" : "MENU +"}
        </button>
        <nav id="nav" className={menuOpen ? "open" : undefined} onClick={() => setMenuOpen(false)}>
          <a href="bench.html">BENCH</a><a href="#projects">PROJECTS</a><a href="studio.html">CHAT</a><a href="#workshop">WORKSHOP</a>
        </nav>
        <span className="status">OFFLINE BY DESIGN</span>
      </header>
      <main>
        <section className="poster">
          <div className="copy">
            <div className="issue">A DIY TECH CLUB</div>
            <h1>THE FUTURE<br />IS A GROUP<br /><em>PROJECT.</em></h1>
            <p>We’re friends building local AI, little robots and other things we wish existed. We share the plans so you and your mates can make them too.</p>
            <a className="action" href="#projects">EXPLORE PROJECTS <span>↘</span></a>
          </div>
          <div className="art">
            <button className="buddy" onClick={openPal} aria-label="Chat with Pal"><img src="assets/buddy.svg" alt="A grinning robot flashing a peace sign" /></button>
            <div className="speech" aria-live="polite">click me<br />to chat!</div>
            <div className="stamp">BRING A<br />FRIEND</div>
            <small>FIG 01 / PAL</small>
          </div>
        </section>
        <div className="strip"><span>LOCAL FIRST</span><span>MADE WITH MATES</span><span>OPEN HARDWARE</span><span>FREE TO REMIX</span></div>
        <section className="hub" id="projects">
          <div className="issue">01 / PROJECTS</div><h2>BUILT BY <i>FRIENDS.</i></h2>
          <div className="builds">
            <a href="bench.html"><b>THE BENCH ↗</b><p>Say what you want to make. Get a case to print, wiring, code and a parts list.</p></a>
            <a href="studio.html"><b>CHAT WITH PAL ↗</b><p>Talk through a design and save your notes in Studio.</p></a>
            <a href="#stickers"><b>STICKER WALL ↓</b><p>Pick a sticker to post, embed or print.</p></a>
          </div>
        </section>
        <section id="chat" className="spread"><div><div className="issue">02 / CHAT</div><h2>CHAT WITH PAL.</h2></div>
          <div><p>Explore a hardware idea, research designs and create documents in your own project.</p><button className="action" id="open-pal" onClick={openPal}>CHAT WITH PAL ↗</button><br /><button onClick={() => (document.getElementById("pal-chat") as HTMLDialogElement).showModal()}>Quick guide &amp; previous chats ↗</button></div>
        </section>
        <section id="workshop" className="hub">
          <div className="issue">03 / ENGINEERING WORKSHOP</div>
          <h2>FROM SKETCH <i>TO DESK.</i></h2>
          <div className="workbench">
            <div>
              <p>Start with one question you can answer on the bench. Tell Pal what you’re building, what you have and what you need to measure.</p>
              <a className="action" href="studio.html">OPEN STUDIO <span>↗</span></a>
            </div>
            <div>
              <div className="issue">TRY ASKING PAL</div>
              <p>“I’m building a folding phone stand. I have cardboard, tape and a ruler. How can I test whether it’ll tip when I tap the screen?”</p>
            </div>
          </div>
        </section>
        {showBench && <section id="recipes" className="hub">
          <div className="issue">04 / BENCH RIGS</div><h2>AI ON THE <i>BENCH</i></h2>
          <p className="hint">It’s good at datasheets, first-draft firmware and reading logs. It’s bad at pin numbers, layout and anything with mains. It drafts and you measure.</p>
          <div className="savebar"><span data-cache="" role="status">{offline.label}</span> <button data-install="" hidden={!offline.installVisible} onClick={offline.install}>Install app</button></div>
          <p id="install-help" hidden={!offline.helpVisible}>Open the browser menu and choose Install app or Add to Home Screen. On iPhone, use Share → Add to Home Screen in Safari.</p>
        </section>}
        <section className="spread" id="about">
          <div><div className="issue">04 / ABOUT US</div><h2>GOT A SPARE<br /><i>CABLE?</i></h2></div>
          <div><p>Sometimes you just need a mate who’s got the right cable.</p><p>PALWARE started with a simple idea: building things is more fun with friends. One of us knows how to solder. Someone else has an old laptop. And the person trying it for the first time spots the step we forgot to write down.</p><strong>pull up a chair.</strong></div>
        </section>
        {showFieldNotes && <section className="spread" id="manifesto">
          <div><div className="issue">06 / FIELD NOTES</div><h2>WHAT WORKS<br />FOR US.</h2><a href="manifesto.txt" className="action" download="palware-field-notes.txt">FIELD-NOTES.TXT <span>↓</span></a></div>
          <div><details><summary><small>01</small>Keep it local.</summary><p>your AI runs on your own machine. ask it to read a page of your diary and that page stays in the room.</p></details>
            <details><summary><small>02</small>Give the robot a day job.</summary><p>we want a humanoid robot that does the laundry without livestreaming the flat. give it a physical switch that cuts power to the camera and mic.</p></details>
            <details><summary><small>03</small>Make the easy way private.</summary><p>you shouldn’t need a computer science degree to keep a conversation to yourself. privacy comes switched on.</p></details>
            <details><summary><small>04</small>Leave us more capable.</summary><p>sometimes you want the washing done. sometimes you want to learn how to fix the washing machine. you decide which kind of help you need.</p></details>
            <details><summary><small>05</small>Build for the second-hand PC.</summary><p>if only a few people can afford the kit, we’ve got more work to do. start with the hardware people already have.</p></details>
            <details><summary><small>06</small>Share the plans.</summary><p>publish the wiring, the code and the cost. if somebody finds a way to build it for half the price, put their version on the front page.</p></details></div>
        </section>}
        <section id="stickers">
          <StickerGallery embedded />
        </section>
        <section id="build">
          <PalBuilder embedded />
        </section>
      </main>
      <footer><a href="#top">↑ PALWARE</a><span>NO TRACKERS. NO COOKIES.</span></footer>
      <PalChat />
      {offline.updateReady && <button className="update-ready" onClick={offline.reload}>Update ready · Reload</button>}
    </>
  );
}
