// All drawings are inline SVG made here.
export const COLORS = [['#ffc233', '#fff0a8'], ['#4fc3f7', '#d6f4ff'], ['#ff6fa5', '#ffd6e5'], ['#8ddc5a', '#e6ffc9'],
  ['#b18cff', '#e9ddff'], ['#ff8a3d', '#ffdfb8'], ['#3fd9b8', '#ccfff2'], ['#f4f1ff', '#ffffff']];

// A flame character. mood: happy, worried (one spark), out, champ
export function flame(i, mood = 'happy', cls = '') {
  const [c, l] = COLORS[i];
  if (mood === 'out') {
    return `<svg class="${cls}" viewBox="0 0 60 68" aria-hidden="true"><path d="M31 30c-8-7 7-10 0-19" fill="none" stroke="#cbb9d6" stroke-width="3" stroke-linecap="round"/><path d="M7 58q-1-21 21-23t25 21q-2 9-23 9T7 58Z" fill="#574566"/><path d="M11 57q1-15 17-18" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/><path d="M18 52q4 3 8 0M34 52q4 3 8 0" fill="none" stroke="#fff4e0" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  }
  const mouth = mood === 'worried' ? '<path d="M25 56q5-5 10 0" fill="none" stroke="#35183f" stroke-width="2.6" stroke-linecap="round"/>'
    : '<path d="M23 51q7 9 14 0Z" fill="#35183f"/>';
  const crown = mood === 'champ' ? '<path d="M15 14 12-3l10 7 8-11 8 11 10-7-3 17Z" fill="#d93a1f" stroke="#fff4e0" stroke-width="2"/>' : '';
  return `<svg class="${cls}" viewBox="0 0 60 68" aria-hidden="true"><g class="lit"><path d="M33 2c3 13 23 20 22 41-1 15-12 23-25 23S4 57 5 42c0-11 8-14 9-25 6 3 8 7 9 11 6-6 11-14 10-26Z" fill="${c}"/><path d="M55 40c1 17-12 26-25 26-8 0-15-3-20-9 16 6 38 4 45-17Z" fill="#35183f" opacity=".16"/><path d="M31 27c2 7 14 11 13 22-1 9-7 13-14 13s-14-5-14-13c0-9 12-12 15-22Z" fill="${l}"/><circle cx="23" cy="43" r="3.4" fill="#35183f"/><circle cx="37" cy="43" r="3.4" fill="#35183f"/><circle cx="24" cy="42" r="1.1" fill="#fff"/><circle cx="38" cy="42" r="1.1" fill="#fff"/>${mouth}</g>${crown}</svg>`;
}

export function bonfire(size) {
  const k = 0.45 + Math.min(1, size / 14) * 0.8;
  return `<svg viewBox="0 0 100 104" aria-hidden="true"><circle cx="50" cy="60" r="95" fill="url(#glow)"/><g class="big" style="transform:scale(${k})"><g class="lit"><path d="M54 0c4 20 34 32 32 62-1 18-16 28-36 28S14 80 14 60c0-16 13-20 14-38 9 5 12 10 13 17C50 30 56 18 54 0Z" fill="#ef4a23"/><path d="M52 27c3 14 22 20 20 41-1 13-10 21-22 21S28 81 28 67c0-11 9-14 10-25 6 3 7 7 8 11 5-7 7-15 6-26Z" fill="#ff9a2e"/><path d="M51 52c2 8 11 12 10 23-1 8-5 13-11 13s-11-5-11-12c0-9 10-13 12-24Z" fill="#fff0a8"/></g></g><path d="m17 84 65 15" stroke="#3c1d2e" stroke-width="12" stroke-linecap="round"/><path d="m83 84-65 15" stroke="#6b3432" stroke-width="12" stroke-linecap="round"/><circle cx="18" cy="99" r="4" fill="#d99a68"/></svg>`;
}

export const SPARK = '<svg viewBox="0 0 50 50" aria-hidden="true"><path d="M25 2q3 18 23 23-20 5-23 23Q22 30 2 25 22 20 25 2Z" fill="#f5a500"/><path d="M25 14q2 9 11 11-9 2-11 11-2-9-11-11 9-2 11-11Z" fill="#ffe680"/></svg>';
const arrow = (flip) => `<svg viewBox="0 0 50 50" aria-hidden="true"><path ${flip ? 'transform="matrix(-1 0 0 1 50 0)"' : ''} d="M23 6 4 25l19 19V32h23V18H23Z" fill="${flip ? '#0b7f8f' : '#7b2fd0'}"/></svg>`;
export const FACE = {
  left: arrow(false), right: arrow(true), keep: SPARK,
  fire: '<svg viewBox="0 0 50 50" aria-hidden="true"><path d="M27 2c2 10 16 16 15 30-1 10-8 16-17 16S8 42 8 31c0-8 6-10 7-19 5 2 6 5 7 9 4-5 6-11 5-19Z" fill="#d93a1f"/><path d="M26 25c1 5 8 7 7 14-1 5-4 7-8 7s-8-3-8-7c0-6 8-8 9-14Z" fill="#ffc233"/></svg>',
};

export function pines() {
  const tree = (x, y, h) => `<path d="M${x} ${y - h}l${h * .2} ${h * .38}h-${h * .08}l${h * .16} ${h * .3}h-${h * .08}l${h * .16} ${h * .34}h-${h * .72}l${h * .16}-${h * .34}h-${h * .08}l${h * .16}-${h * .3}h-${h * .08}Z"/>`;
  const line = (n, y, h) => Array.from({ length: n }, (_, i) => tree((i + .3) * 400 / n, y, h * (0.75 + ((i * 7) % 5) / 9))).join('');
  document.getElementById('pinesFar').innerHTML = line(13, 275, 85);
  document.getElementById('pines').innerHTML = [[12, 318, 170], [62, 300, 110], [340, 300, 115], [392, 318, 180]].map((a) => tree(...a)).join('');
}
