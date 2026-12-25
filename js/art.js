// Every picture is sculpted ahead of time by tools/assets.py and lives in art/.
export const ANIMALS = [['fox', '#ffb27a'], ['frog', '#c9ea8e'], ['owl', '#d3bbf2'], ['lion', '#ffd96b'],
  ['rabbit', '#ffbccb'], ['elephant', '#aadcf2'], ['bear', '#e0b48c'], ['cow', '#efe8da']];
const src = (n) => `art/${n}.webp`;
export const img = (n, cls = '', alt = '') => `<img class="${cls}" src="${src(n)}" alt="${alt}" draggable="false">`;

// mood: happy, worried (one spark), out, champ. `candle` adds the candle that goes out with them.
export function mask(i, mood = 'happy', cls = '', candle = false) {
  const face = mood === 'champ' ? 'happy' : mood;
  return `<span class="mask ${cls}" style="--d:${-(i * 0.37)}s">${img(`${ANIMALS[i][0]}-${face}`, 'face')}${mood === 'champ' ? img('crown', 'crown') : ''}${candle ? `<span class="candle">${img('candle')}${mood === 'out' ? img('smoke', 'smoke') : '<i class="wick"></i>'}</span>` : ''}</span>`;
}
export const fireSize = (n) => 0.5 + Math.min(1, n / 14) * 0.75;
export const bonfire = (n) => `<div class="glow"></div><i class="flames" style="--k:${fireSize(n)}"></i>${img('logs', 'logs')}`;

export function preload() {
  const names = [...ANIMALS.flatMap(([a]) => ['happy', 'worried', 'out'].map((m) => `${a}-${m}`)), 'candle', 'smoke', 'wick', 'spark', 'crown',
    'die-back', 'die-keep', 'die-left', 'die-right', 'die-fire', 'btn-red', 'btn-sand', 'btn-blue', 'btn-red-s', 'btn-sand-s', 'btn-blue-s', 'card', 'card-s', 'tag', 'paper', 'torn'];
  return names.map((n) => { const i = new Image(); i.src = src(n); return i; });
}
