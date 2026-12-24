// Photos and film from a drone's own camera, to look at and keep. Nothing is saved until somebody asks for it.
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import type { Deck } from "../control/deck";
import type { MachineView } from "../machine/view";

type Shot = { kind: "photo" | "film"; url: string; name: string; says: string };
const KINDS = ["video/mp4", "video/webm;codecs=vp9", "video/webm"];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const size = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} KB`);

export function useShots(o: { deck?: Deck | null; view: RefObject<MachineView | null> /** What to film. */; canvas: () => HTMLCanvasElement | null /** Which of its eyes takes them. */; eye: () => number /** Filming is about to begin, or has ended. */; ready: (on: boolean, eye: number) => void }): {
  long: string;
  last: ReactNode;
} {
  const [shot, setShot] = useState<Shot | null>(null),
    [long, setLong] = useState("0:00"),
    now = useRef(o);
  now.current = o;
  const { deck } = o;
  useEffect(() => {
    if (!deck) return;
    let photos = deck.link.news().photos,
      reel: { r: MediaRecorder; at: number } | null = null,
      starting = 0,
      gone = false,
      n = 0;
    const keep = (kind: Shot["kind"], blob: Blob, ext: string, says: string) => {
      if (!gone) setShot({ kind, url: URL.createObjectURL(blob), name: `drone-${kind}-${++n}.${ext}`, says: `${says}, ${size(blob.size)}` });
    };
    const photo = async () => {
      const c = await now.current.view.current?.snap(now.current.eye());
      c?.toBlob((b) => b && keep("photo", b, "jpg", `${c.width} × ${c.height}`), "image/jpeg", 0.92);
    };
    const roll = () => {
      const c = now.current.canvas(),
        type = typeof MediaRecorder === "undefined" ? undefined : KINDS.find((k) => MediaRecorder.isTypeSupported(k));
      if (!c || !type) return;
      const bits: Blob[] = [],
        r = new MediaRecorder(c.captureStream(24), { mimeType: type, videoBitsPerSecond: 12e6 }),
        at = performance.now();
      r.ondataavailable = (e) => bits.push(e.data);
      r.onstop = () => {
        for (const t of r.stream.getTracks()) t.stop();
        if (bits.length) keep("film", new Blob(bits, { type }), type.includes("mp4") ? "mp4" : "webm", clock((performance.now() - at) / 1000));
      };
      r.start(1000);
      reel = { r, at };
    };
    const t = setInterval(() => {
      const news = deck.link.news();
      if (news.photos > photos) void photo();
      photos = news.photos;
      if (news.filming && !reel && !starting) {
        setLong("0:00");
        now.current.ready(true, now.current.eye());
        // The picture gets bigger first, and that takes a moment.
        starting = window.setTimeout(() => {
          starting = 0;
          roll();
        }, 250);
      } else if (!news.filming && (reel || starting)) {
        clearTimeout(starting);
        starting = 0;
        reel?.r.stop();
        reel = null;
        now.current.ready(false, 0);
      }
      if (reel) setLong(clock((performance.now() - reel.at) / 1000));
    }, 100);
    return () => {
      gone = true;
      clearInterval(t);
      clearTimeout(starting);
      reel?.r.stop();
      now.current.ready(false, 0);
    };
  }, [deck]);
  useEffect(() => () => void (shot && URL.revokeObjectURL(shot.url)), [shot]);
  return {
    long,
    last: shot && (
      <div className="h-shot">
        {shot.kind === "photo" ? (
          <img src={shot.url} alt="The last one taken" />
        ) : (
          <video src={shot.url} muted autoPlay loop playsInline aria-label="The last film">
            <track kind="captions" />
          </video>
        )}
        <span>
          <a href={shot.url} download={shot.name}>
            Save the {shot.kind}
          </a>
          <small>{shot.says}</small>
        </span>
      </div>
    ),
  };
}
