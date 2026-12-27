// Photo en plein écran : deux doigts ou molette pour zoomer, glisser pour se déplacer.
const dlg = document.querySelector('#viewer');
const stage = dlg.querySelector('.stage');
const img = stage.querySelector('img');
const points = new Map();
let s = 1, x = 0, y = 0, moved = 0, lastTap = 0;

function paint() {
  const mx = Math.max(0, (img.offsetWidth * s - stage.clientWidth) / 2);
  const my = Math.max(0, (img.offsetHeight * s - stage.clientHeight) / 2);
  x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
  img.style.transform = `translate(${x}px,${y}px) scale(${s})`;
}
// Zoome en gardant sous le doigt le point visé (compté depuis le centre).
function zoom(to, px = 0, py = 0) {
  const next = Math.min(8, Math.max(1, to));
  x = px - (px - x) * next / s; y = py - (py - y) * next / s; s = next;
  paint();
}
const fromCenter = (cx, cy) => { const r = stage.getBoundingClientRect(); return [cx - r.left - r.width / 2, cy - r.top - r.height / 2]; };
const spread = () => { const [a, b] = [...points.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; };

stage.addEventListener('pointerdown', (e) => {
  if (e.isPrimary) points.clear(); // un doigt resté « posé » par erreur est oublié
  if (!points.size) moved = 0;
  points.set(e.pointerId, { x: e.clientX, y: e.clientY, onImage: e.target === img });
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
  const p = points.get(e.pointerId);
  if (!p) return;
  const before = points.size === 2 ? spread() : null;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  moved += Math.abs(dx) + Math.abs(dy);
  if (before) {
    const now = spread();
    moved += 100;
    x += now.cx - before.cx; y += now.cy - before.cy;
    zoom(s * now.d / (before.d || now.d), ...fromCenter(now.cx, now.cy));
  } else if (points.size === 1) { x += dx; y += dy; paint(); }
});
const release = (e) => {
  const p = points.get(e.pointerId);
  points.delete(e.pointerId);
  if (!p || points.size || moved > 8 || e.type !== 'pointerup') return;
  if (!p.onImage) return dlg.close();
  if (Date.now() - lastTap < 350) { lastTap = 0; zoom(s > 1 ? 1 : 3, ...fromCenter(e.clientX, e.clientY)); } else lastTap = Date.now();
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('wheel', (e) => { e.preventDefault(); zoom(s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), ...fromCenter(e.clientX, e.clientY)); }, { passive: false });
dlg.querySelector('[data-zoom="in"]').onclick = () => zoom(s * 1.5);
dlg.querySelector('[data-zoom="out"]').onclick = () => zoom(s / 1.5);
dlg.querySelector('[data-zoom="close"]').onclick = () => dlg.close();

document.addEventListener('click', (e) => {
  const photo = e.target.closest('.photos img');
  if (!photo) return;
  e.preventDefault();
  img.src = photo.src; img.alt = photo.alt;
  s = 1; x = 0; y = 0; points.clear();
  dlg.showModal();
  paint();
});
