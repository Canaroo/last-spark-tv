// Every picture is sculpted ahead of time by tools/assets.py and lives in art/.
export const ANIMALS = [['fox', '#ffb27a'], ['frog', '#c9ea8e'], ['owl', '#d3bbf2'], ['lion', '#ffd96b'],
  ['rabbit', '#ffbccb'], ['elephant', '#aadcf2'], ['bear', '#e0b48c'], ['cow', '#efe8da']];
const src = (n) => `art/${n}.webp`;
export const img = (n, cls = '', alt = '') => `<img class="${cls}" src="${src(n)}" alt="${alt}" draggable="false">`;

// Face is an animal's number or a home-made mask ({ src, eyes }), which gets stick-on parts for its moods.
function faceImg(face, mood) {
  if (typeof face === 'number') return img(`${ANIMALS[face][0]}-${mood}`, 'face');
  const part = face.eyes ? `eyes-${mood}` : { worried: 'eyes-brows', out: 'eyes-lids' }[mood];
  return `<span class="face made ${mood}"><img src="${face.src}" alt="" draggable="false">${part ? img(part) : ''}</span>`;
}
// mood: happy, worried (one spark), out, champ. `candle` adds the candle, or turns anyone who is out into a ghost.
export function mask(face, mood = 'happy', cls = '', candle = false, i = 0) {
  const d = `style="--d:${-(((typeof face === 'number' ? face : i) * 0.37) % 1.6)}s"`;
  if (mood === 'out' && candle) return `<span class="mask ghost ${cls}" ${d}><span class="float">${img('ghost', 'sheet')}${faceImg(face, 'out')}</span></span>`;
  return `<span class="mask ${cls}" ${d}>${faceImg(face, mood === 'champ' ? 'happy' : mood)}${mood === 'champ' ? img('crown', 'crown') : ''}${candle ? `<span class="candle">${img('candle')}<i class="wick"></i></span>` : ''}</span>`;
}
export const fireSize = (n) => 0.5 + Math.min(1, n / 14) * 0.75;
export const bonfire = (n) => `<div class="glow"></div><i class="flames" style="--k:${fireSize(n)}"></i>${img('logs', 'logs')}`;

export function preload() {
  const names = [...ANIMALS.flatMap(([a]) => ['happy', 'worried', 'out'].map((m) => `${a}-${m}`)), 'ghost', 'eyes-happy', 'eyes-worried', 'eyes-out', 'eyes-brows', 'eyes-lids', 'candle', 'smoke', 'wick', 'spark', 'crown',
    'die-back', 'die-keep', 'die-left', 'die-right', 'die-fire', 'btn-red', 'btn-sand', 'btn-blue', 'btn-red-s', 'btn-sand-s', 'btn-blue-s', 'card', 'card-s', 'tag', 'paper', 'torn'];
  return names.map((n) => { const i = new Image(); i.src = src(n); return i; });
}
