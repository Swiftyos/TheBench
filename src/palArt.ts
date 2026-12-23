import QRCode from "qrcode";

// Vector components adapted from public/assets/buddy.svg.
const patterns = `<defs><pattern id="dot" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="3" cy="3" r="2.3" fill="#131310"/></pattern><pattern id="lines" width="6" height="5" patternUnits="userSpaceOnUse"><path stroke="#666" d="M0 0H6"/></pattern></defs>`;
const classic = `<path d="M112 552Q115 419 253 425L420 396Q530 384 592 547L464 605 213 607Z" fill="#131310" stroke="#f6f2e4" stroke-width="22"/>
<path d="M333 424Q526 308 592 547L464 605Z"/><path fill="url(#dot)" d="M494 435Q575 473 592 547L464 605Z"/>
<path d="M164 604l-10-78q0-61 44-72l209-38q49-4 66 66l12 96-254 39Z"/><path fill="url(#dot)" d="M163 604l-9-78q-1-49 48-70l42 161Z"/>
<path d="M224 491l242-39M233 510l18 90M273 536l74-13"/><path fill="#131310" d="M227 397l17 68 146-25-12-65Z"/>`;
const peace = `<g transform="translate(18 30) rotate(-14 105 442)">
<path d="M75 486l-40-58 7-45 23-8-8-122q1-33 30-25 17 4 21 38l11 78 52-90q15-26 36-12 18 12 4 42l-48 90q57 47-5 119l-37 29Z" stroke="#f6f2e4" stroke-width="27"/>
<path d="M75 486l-40-58 7-45 23-8-8-122q1-33 30-25 17 4 21 38l11 78 52-90q15-26 36-12 18 12 4 42l-48 90q57 47-5 119l-37 29Z"/>
<path d="M61 247l13 105 32 26-43 9Z" fill="url(#dot)" stroke="none"/>
<path d="M57 432Q69 490 152 465L147 502 74 513Z" fill="url(#dot)"/>
<rect x="26" y="375" width="45" height="73" rx="21" transform="rotate(-26 47 410)"/><rect x="62" y="352" width="47" height="82" rx="22" transform="rotate(-30 85 393)"/>
<path d="M171 466q32-53-5-84l-43-17q-32-9-33 18-1 16 33 29-23 11-15 40"/>
<rect x="55" y="485" width="128" height="47" rx="16" fill="#131310"/><path stroke="#eeeade" d="M72 510h95"/></g>`;
const tube = `<rect x="81" y="133" width="427" height="280" rx="61" stroke="#f6f2e4" stroke-width="24"/>
<rect x="81" y="133" width="427" height="280" rx="61"/><rect x="81" y="133" width="427" height="280" rx="61" fill="url(#dot)"/>
<rect x="161" y="133" width="347" height="280" rx="53"/>
<path d="M194 210Q197 172 239 169Q325 161 431 170Q475 172 477 215L477 326Q475 365 437 369Q342 379 239 369Q194 363 194 322Z" fill="#11110f"/>
<rect x="202" y="181" width="268" height="180" rx="40" fill="url(#lines)" stroke="none"/>`;
const spark = `<path fill="#151512" d="M76 109l7 34 34 8-34 7-7 34-8-34-34-7 34-8ZM539 25l10 49 49 11-49 10-10 49-11-49-49-10 49-11Z"/>`;

export const parts = {
  Face: ["Wink", "Love", "Happy", "Sleep", "Glitch", "Cool"],
  Monitor: ["CRT", "Wide", "Bubble"],
  Body: ["Desktop", "Tower", "Boombox"],
  Hand: ["Peace", "Wave", "Rock", "None"],
  Speakers: ["Pods", "Stereo", "Grilles", "None"],
  Antenna: ["Ball", "Twin", "None"],
  Colour: ["Lime", "Orange", "Lilac", "Pink", "Sky", "Paper"],
};
export const colours = ["#ceff35", "#ff501d", "#b7a5ff", "#ff88ab", "#7ddfff", "#fff9e9"];
export type Build = Record<keyof typeof parts, number>;
export const initial: Build = { Face: 0, Monitor: 0, Body: 0, Hand: 0, Speakers: 0, Antenna: 0, Colour: 0 };

const eyes = [
  "M246 217l48 48m0-48-48 48M379 265v-41h35v41",
  "M244 232l12-12 14 12 14-12 12 12-26 28Z M371 232l12-12 14 12 14-12 12 12-26 28Z",
  "M245 254l25-25 25 25M372 254l25-25 25 25",
  "M245 243h48M373 243h48",
  "M245 220l48 44m0-44-48 44M373 220l48 44m0-44-48 44",
  "M224 226h220M240 230l13 29h43l12-29ZM356 230l13 29h43l12-29Z",
];
const monitors = [tube,
  '<rect x="92" y="146" width="454" height="250" rx="18"/><rect x="92" y="146" width="44" height="250" rx="16" fill="url(#dot)"/><rect x="152" y="164" width="374" height="206" rx="11" fill="#141411"/><path d="M305 383h60"/>',
  '<rect x="104" y="111" width="435" height="311" rx="150"/><path d="M173 170Q80 304 213 390" fill="none"/><rect x="189" y="157" width="297" height="222" rx="102" fill="#141411"/>',
];
function cone(x: number, y: number, r: number) {
  return `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x}" cy="${y}" r="${r - 12}" fill="url(#dot)"/><circle cx="${x}" cy="${y}" r="${r / 3}" fill="#141411"/>`;
}
const bodies = [classic,
  '<rect x="205" y="358" width="246" height="263" rx="18"/><rect x="205" y="358" width="54" height="263" rx="16" fill="url(#dot)"/><path d="M284 454h138v38H284zM296 475h90M284 555h82m-82 20h82m-82 20h82"/><circle cx="403" cy="527" r="12" fill="#ff501d"/>',
  '<rect x="90" y="402" width="495" height="209" rx="29"/>'+cone(193,510,77)+cone(480,510,77)+'<path d="M288 476h98v81h-98zM306 498h60M306 517h60M306 536h60"/>',
];
const speakers = [
  '<rect x="56" y="211" width="80" height="122" rx="29"/><rect x="56" y="211" width="43" height="122" rx="21" fill="url(#dot)"/><rect x="490" y="212" width="64" height="121" rx="19"/>',
  cone(100,272,62)+cone(556,272,62),
  [69,517].map(x => `<g transform="translate(${x} 208)"><rect width="62" height="130" rx="12"/><path d="M15 23h32m-32 21h32m-32 21h32m-32 21h32m-32 21h32"/></g>`).join(""), "",
];
const antenna = ['<path d="M272 145L219 39"/><circle cx="214" cy="34" r="20" fill="#ff501d"/>',
  '<path d="M238 53l92 99 87-99" fill="none"/><circle cx="238" cy="53" r="15"/><circle cx="417" cy="53" r="15"/>', ""];
function glove(fingers: string) {
  return `<g transform="translate(10 45) rotate(-14 105 442)"><path d="M58 490Q23 459 29 382V303Q48 273 69 303${fingers}V390Q215 351 221 383Q191 464 148 490Z"/><path d="M73 399Q113 368 164 399L130 441" fill="none"/><rect x="53" y="483" width="114" height="44" rx="14" fill="#141411"/><path stroke="white" d="M70 505h80"/></g>`;
}
const hands = [peace, glove("V258Q87 225 105 258L107 310L110 241Q126 212 144 241L145 310L149 272Q165 245 184 272"),
  glove("V358Q87 322 106 358Q126 322 145 358V252Q165 221 184 252"), ""];

export function drawPal(build: Build, slogan: string, code: string) {
  const { Face, Monitor, Hand, Body, Speakers, Antenna, Colour } = build;
  const caption = slogan.trim().replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const ink = Face === 1 ? colours[3] : Colour === 5 ? colours[0] : colours[Colour];
  const mouth = Face === 3 ? "M308 311h51" : "M265 288v16h18v15h23v13h59v-13h25v-15h16v-16";
  const art = `    <g transform="${code ? 'translate(74 8) scale(1.02)' : 'translate(98 60) scale(.92)'}">
      ${spark}
      <g stroke="#141411" stroke-width="9" stroke-linejoin="round" fill="#fff9e9">
        ${bodies[Body]}
        <g transform="rotate(-8 304 262)">
          ${antenna[Antenna]}${monitors[Monitor]}${speakers[Speakers]}
          <path stroke="${ink}" stroke-width="16" fill="${Face === 1 || Face === 5 ? ink : 'none'}" d="${eyes[Face]}"/>
          <path stroke="${ink}" stroke-width="15" fill="none" d="${mouth}"/>
        </g>
        ${hands[Hand]}
      </g>
    </g>
`;
  const label = `      <text x="400" y="709" text-anchor="middle" fill="#fff9e9" font-family="Arial,sans-serif" font-weight="900" font-size="58" textLength="${Math.min(580, 41 * (slogan.trim().length || 7))}" lengthAdjust="spacingAndGlyphs">${caption || 'PALWARE'}</text>`;
  if (code) return hiddenQR(code, art, label, colours[Colour]);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1800" viewBox="0 0 800 800">
    ${patterns}
    <rect x="10" y="10" width="780" height="780" rx="86" fill="white"/>
    <rect x="32" y="32" width="736" height="736" rx="68" stroke="#141411" stroke-width="11" fill="${colours[Colour]}"/>
    ${art}
    <g transform="rotate(-2 400 690)"><rect x="82" y="644" width="636" height="88" fill="#141411"/>
      ${label}
    </g></svg>`;
}

// Keep the centre of every data cell readable over the drawing. Function
// patterns and the four-module quiet zone must stay free of artwork.
function hiddenQR(code: string, art: string, label: string, colour: string) {
  const options = { errorCorrectionLevel: "H" as const };
  const auto = QRCode.create(code, options);
  const version = 6;
  const { modules } = auto.version < version ? QRCode.create(code, { ...options, version }) : auto;
  const n = modules.size;
  const paths = ["", ""];
  modules.data.forEach((bit, i) => {
    const x = i % n, y = Math.floor(i / n);
    const reserved = modules.isReserved(y, x);
    const u = (x + .5) / n, v = (y + .5) / n;
    // Leave a small window for Pal's face, never covering alignment marks.
    if (!reserved && Math.abs(u - .52) < .13 && Math.abs(v - .43) < .095) return;
    const edge = Math.min(x, y, n - 1 - x, n - 1 - y);
    if (!reserved && edge >= 2) {
      paths[bit] += `M${x + .24} ${y + .5}a.26 .26 0 1 0 .52 0a.26 .26 0 1 0 -.52 0Z`;
      return;
    }
    paths[bit] += `M${x} ${y}h1v1h-1Z`;
  });
  const step = 700 / (n + 8);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1800" viewBox="0 0 800 800">
    ${patterns}
    <rect x="6" y="6" width="788" height="788" rx="54" fill="${colour}" stroke="#141411" stroke-width="10"/>
    <rect x="50" y="16" width="700" height="700" rx="12" fill="white"/>
    <g transform="translate(50 16) scale(${step}) translate(4 4)">
      <rect width="${n}" height="${n}" fill="${colour}"/>
      <g transform="scale(${n / 800}) translate(0 66)">${art}</g>
      <path d="${paths[0]}" fill="white"/>
      <path d="${paths[1]}" fill="#10100e"/>
    </g>
    <g transform="translate(80 203) scale(.8)"><rect x="0" y="643" width="800" height="86" fill="#141411"/>${label}</g>
  </svg>`;
}
