// Hands a design from the Bench's page in a browser to the Bench app on the same Mac. The whole design is in the address, as it is in a share link, so there's nothing to connect first.
import { desk } from "./desk";
import "./model.css";

/** The address that opens a share link's design in the app, or null if there's no design in it. desktop/src/app.rs takes the same three. */
export const forApp = (link: string): string | null => { const to = /[#&]([mcb]=[\w-]+)/.exec(link)?.[1]; return to ? `bench-design:${to}` : null; };
/** For the page's Share window. There's nothing to show inside the app itself, or on anything but a Mac. A browser doesn't say whether the app is there, so the words have to. */
export function OpenInApp({ link }: { link: string }) { const to = forApp(link); if (desk() || !to || !/Mac/.test(navigator.platform) || navigator.maxTouchPoints) return null; return <div className="m-send"><a className="b-alt" href={to}>Open it in the Bench app</a><p>That's the app for this Mac. If nothing happens, it isn't here yet.</p></div>; }
