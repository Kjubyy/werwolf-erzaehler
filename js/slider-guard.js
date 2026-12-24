// js/slider-guard.js
// Schützt Regler vor Fehlbedienung beim Scrollen: Ein Touch-Wischen, das senkrecht beginnt,
// verändert den Wert nicht. Waagerechtes Ziehen, Maus und Tastatur funktionieren wie gewohnt.

export function gestureAxis(dx, dy, threshold = 8) {
  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return null;
  return Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
}

export function guardSlider(el) {
  let start = null;
  let axis = null;
  const down = (e) => {
    if (e.pointerType !== 'touch') { start = null; return; }
    start = { x: e.clientX, y: e.clientY, value: el.value };
    axis = null;
  };
  const move = (e) => {
    if (!start || axis) return;
    axis = gestureAxis(e.clientX - start.x, e.clientY - start.y);
  };
  const input = (e) => {
    if (!start || axis === 'x') return;
    el.value = start.value;
    e.stopImmediatePropagation();
  };
  const up = () => {
    if (start && axis !== 'x') el.value = start.value;
    start = null;
    axis = null;
  };
  const pairs = [['pointerdown', down], ['pointermove', move], ['input', input], ['pointerup', up], ['pointercancel', up]];
  for (const [type, fn] of pairs) el.addEventListener(type, fn, type === 'input' ? { capture: true } : undefined);
  return () => { for (const [type, fn] of pairs) el.removeEventListener(type, fn, type === 'input' ? { capture: true } : undefined); };
}
