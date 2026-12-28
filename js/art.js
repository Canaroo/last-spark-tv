// Masks, scenery and dice are sculpted (pictures from tools/assets.py, in art/). Symbols are flat and bold on top,
// and the surface behind any word stays plain.
const ARROW = '<path d="M21 5 3 24l18 19V31h24V17H21Z"/>';
const SHAPE = {
  keep: '<path d="M24 1q3 20 23 23-20 3-23 23Q21 27 1 24 21 21 24 1Z"/>', left: ARROW, right: `<g transform="matrix(-1 0 0 1 48 0)">${ARROW}</g>`,
  fire: '<path fill-rule="evenodd" d="M26 1c2 10 16 16 15 30-1 10-8 16-17 16S7 42 7 31c0-8 6-10 7-19 5 2 6 5 7 9 4-5 6-12 5-20ZM25 27c-1 5-7 6-7 11 0 3 3 5 6 5s6-2 6-6c0-4-4-6-5-10Z"/>',
  steal: '<path fill-rule="evenodd" d="M3 14c7-4 14-2 21 1 7-3 14-5 21-1 1 11-2 21-11 21-5 0-7-5-10-5s-5 5-10 5C5 35 2 25 3 14ZM9 20c1 6 5 7 11 6-1-5-5-7-11-6ZM39 20c-6-1-10 1-11 6 6 1 10 0 11-6Z"/>',
  give: '<path d="M4 15h17v9H4ZM27 15h17v9H27ZM7 27h14v17H7ZM27 27h14v17H27ZM23 13C18-1 5 4 11 13ZM25 13C30-1 43 4 37 13Z"/>',
  swap: '<path d="M32 3 46 15 32 27v-8H4v-8h28ZM16 21v8h28v8H16v8L2 33Z"/>',
  split: '<path d="M21 4v40A20 20 0 0 1 21 4ZM27 4a20 20 0 0 1 0 40Z"/>',
  raid: '<path d="M4 21v-5C4 9 9 5 15 5h18c6 0 11 4 11 11v5H31v-3H17v3ZM4 25h13v6h14v-6h13v18H4ZM21 21h6v7h-6Z"/>',
  chaos: '<path d="M27 1 6 27h13l-5 20 28-29H27L36 1Z"/>',
  double: '<path d="M4 18l5-5 6 6 6-6 5 5-6 6 6 6-5 5-6-6-6 6-5-5 6-6ZM28 18C28 10 32 6 38 6s9 4 9 10c0 7-7 10-10 15h10v8H27v-6c0-9 11-13 11-18 0-2-3-2-3 3Z"/>',
  reverse: '<path d="M17 3 2 17l15 14v-9h12c4 0 7 2 7 6s-3 6-7 6H12v9h18c9 0 16-6 16-15s-7-15-16-15H17Z"/>',
  potato: '<path fill-rule="evenodd" d="M8 25c7-10 25-12 33-3 7 8 3 21-10 23-16 3-32-5-23-20ZM17 29a3 3 0 1 0 .1 0ZM30 26a3 3 0 1 0 .1 0ZM26 36a3 3 0 1 0 .1 0ZM14 14c-5-5 3-7 0-13h6c3 6-4 8 0 13ZM28 13c-5-5 3-7 0-12h6c3 6-4 8 0 12Z"/>',
  mercy: '<path fill-rule="evenodd" d="M24 2C12 2 4 10 4 21c0 7 3 11 8 14v10h6v-5h3v5h6v-5h3v5h6V35c5-3 8-7 8-14C44 10 36 2 24 2ZM16 17a5.500 5.500 0 1 0 .1 0ZM32 17a5.500 5.500 0 1 0 .1 0ZM24 28l3 6h-6Z"/>',
  back: '<path d="M14 17Q15 5 25 5q11 0 11 10c0 8-9 9-9 16h-7c0-10 8-10 8-15 0-3-2-4-4-4-3 0-4 2-4 5ZM19 36h9v8h-9Z"/>',
};
const DIE = { keep: 'keep', left: 'send', right: 'send', fire: 'fire', back: 'back' };
export const tile = (f, label = '&nbsp;') => `<i class="cube t-${f} c-${DIE[f] || 'wild'}"><svg viewBox="0 0 48 48" aria-hidden="true">${SHAPE[f]}</svg></i><small>${label}</small>`;

export const icon = (f) => `<svg viewBox="0 0 48 48" aria-hidden="true">${SHAPE[f]}</svg>`;

export const ANIMALS = [['fox', '#ffb27a'], ['frog', '#c9ea8e'], ['owl', '#d3bbf2'], ['lion', '#ffd96b'],
  ['rabbit', '#ffbccb'], ['elephant', '#aadcf2'], ['bear', '#e0b48c'], ['cow', '#efe8da'],
  ['panda', '#cfe3b4'], ['pig', '#ffc9b8'], ['tiger', '#ffcf7d'], ['penguin', '#bcdcf5'], ['monkey', '#ecc9a0'], ['shark', '#9fd8dc'], ['dragon', '#a5e0c6'], ['chicken', '#f7dc8a']];
const src = (n) => `art/${n}.webp`;
export const img = (n, cls = '', alt = '') => `<img class="${cls}" src="${src(n)}" alt="${alt}" draggable="false">`;

// Face is an animal's number or a home-made mask ({ src, eyes }), which gets stick-on parts for its moods.
function faceImg(face, mood) {
  if (typeof face === 'number') return img(`${ANIMALS[face][0]}-${mood}`, 'face');
  const part = face.eyes ? `eyes-${mood}` : { worried: 'eyes-brows', out: 'eyes-lids', joy: 'eyes-blush', sad: 'eyes-tears', angry: 'eyes-frown' }[mood];
  return `<span class="face made ${mood}"><img src="${face.src}" alt="" draggable="false">${part ? img(part) : ''}</span>`;
}
// mood: happy, worried (one spark), out, champ, or a passing feeling: joy, sad, angry. `candle` adds the candle, or turns anyone who is out into a ghost.
export function mask(face, mood = 'happy', cls = '', candle = false, i = 0) {
  const d = `style="--d:${-(((typeof face === 'number' ? face : i) * 0.37) % 1.6)}s"`;
  if (mood === 'out' && candle) return `<span class="mask ghost ${cls}" ${d}><span class="float">${img('ghost', 'sheet')}${faceImg(face, 'out')}</span></span>`;
  return `<span class="mask ${cls}" ${d}>${faceImg(face, mood === 'champ' ? 'happy' : mood)}${mood === 'champ' ? img('crown', 'crown') : ''}${candle ? `<span class="candle">${img('candle')}<i class="wick"></i></span>` : ''}</span>`;
}
export const fireSize = (n) => 0.5 + (1 - Math.exp(-n / 6)) * 0.85;   // the first few sparks show the most
// A little phone that acts out what to do: 'shake', or tip 'left', 'right' or 'fire' (top edge away from you).
export const phone = (does) => `<span class="phone do-${does}" aria-hidden="true"><i><svg viewBox="0 0 48 48">${SHAPE.keep}</svg></i></span>`;
export const arrow = (way) => `<svg class="arrow" viewBox="0 0 48 48" aria-hidden="true">${SHAPE[way]}</svg>`;
export const bonfire = (n) => `<div class="glow"></div><i class="flames" style="--k:${fireSize(n)}"></i>${img('logs', 'logs')}`;

// Only the animals being worn, so a phone never holds all sixteen at once.
export function preload(faces) {
  const names = [...ANIMALS.filter(([a]) => faces.includes(a)).flatMap(([a]) => ['happy', 'worried', 'out', 'joy', 'sad', 'angry'].map((m) => `${a}-${m}`)), 'ghost', 'eyes-happy', 'eyes-worried', 'eyes-out', 'eyes-brows', 'eyes-lids', 'eyes-joy', 'eyes-sad', 'eyes-angry', 'eyes-blush', 'eyes-tears', 'eyes-frown', 'candle', 'smoke', 'wick', 'spark', 'token', 'match', 'burnt', 'crown', 'spray', 'puff', 'die-keep', 'die-send', 'die-fire', 'die-back', 'die-wild', 'card', 'edge', 'grain', 'frame'];
  return names.map((n) => { const i = new Image(); i.src = src(n); return i; });
}
