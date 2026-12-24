// What a part is called when there's little room, or when somebody talks about it.
/** "Upper leg", from "Upper leg, 132 mm", and "propeller", from "6 × 2.9 propeller, 2 blades". */
export const short = (name: string) => { const t = name.split(/[,:(]| (?:with|behind) /)[0].trim(), bare = t.replace(/^(?:(?:M?\d[\w./-]*|×|mAh|mm|MP|KV|V|A)\s+)+/, ""); return bare.length > 2 ? bare : t; };
/** Commas in figures, as people type them: 1,000 is a thousand, and 1,5 is one and a half. */
export const uncomma = (t: string) => t.replace(/(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+(?![\d,])/g, (m) => m.replace(/,/g, "")).replace(/(?<![\d.,])(\d+),(\d{1,3})(?![\d,])/g, "$1.$2");
