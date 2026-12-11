// Font choices for the Settings screen. Every family listed here must also
// be in the Google Fonts link in index.html and FONT_CSS in sw.js.
//
// TEXT_FONTS set the body text (lists, labels, countdown digits).
// HEAD_FONTS set titles, exercise names and buttons.
// bold: the heaviest weight loaded for that family, used for emphasis.

export const TEXT_FONTS = [
  { id: 'lato', name: 'Lato', css: "'Lato', system-ui, sans-serif", bold: 700 },
  { id: 'figtree', name: 'Figtree', css: "'Figtree', system-ui, sans-serif", bold: 600 },
  { id: 'dm-sans', name: 'DM Sans', css: "'DM Sans', system-ui, sans-serif", bold: 600 },
  { id: 'source-sans', name: 'Source Sans 3', css: "'Source Sans 3', system-ui, sans-serif", bold: 600 },
  { id: 'eb-garamond', name: 'EB Garamond', css: "'EB Garamond', Georgia, serif", bold: 500 },
];

export const HEAD_FONTS = [
  { id: 'fell-french-canon', name: 'IM Fell French Canon', css: "'IM Fell French Canon', Georgia, serif" },
  { id: 'fell-english', name: 'IM Fell English', css: "'IM Fell English', Georgia, serif" },
  { id: 'fell-double-pica', name: 'IM Fell Double Pica', css: "'IM Fell Double Pica', Georgia, serif" },
  { id: 'fell-great-primer', name: 'IM Fell Great Primer', css: "'IM Fell Great Primer', Georgia, serif" },
  { id: 'fell-dw-pica', name: 'IM Fell DW Pica', css: "'IM Fell DW Pica', Georgia, serif" },
  { id: 'match-text', name: 'Same as text font', css: null },
];

export const SIZE_MIN = 80;
export const SIZE_MAX = 140;
export const SIZE_STEP = 5;

export const TYPE_DEFAULTS = { textFont: 'lato', headFont: 'fell-french-canon', textSize: 100, headSize: 100 };

const pick = (list, id) => list.find((f) => f.id === id) ?? list[0];
const clampSize = (n) => (Number.isFinite(n) ? Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round(n))) : 100);

export function sanitizeType(t) {
  t = t && typeof t === 'object' ? t : {};
  return {
    textFont: pick(TEXT_FONTS, t.textFont).id,
    headFont: pick(HEAD_FONTS, t.headFont).id,
    textSize: clampSize(t.textSize ?? 100),
    headSize: clampSize(t.headSize ?? 100),
  };
}

// The CSS font stack for headers (resolves "Same as text font").
export function headFontCss(t) {
  return pick(HEAD_FONTS, t.headFont).css ?? pick(TEXT_FONTS, t.textFont).css;
}

export function textFontCss(t) {
  return pick(TEXT_FONTS, t.textFont).css;
}

export function applyType(t, root = document.documentElement) {
  const text = pick(TEXT_FONTS, t.textFont);
  root.style.setProperty('--body', text.css);
  root.style.setProperty('--bw', String(text.bold));
  root.style.setProperty('--display', headFontCss(t));
  root.style.setProperty('--ts', String(t.textSize / 100));
  root.style.setProperty('--hs', String(t.headSize / 100));
}
