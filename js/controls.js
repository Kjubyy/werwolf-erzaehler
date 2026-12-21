// Eigene Bedienelemente: Regler zeigen ihre goldene Spur bis zum Griff.
// Die Spur liest die CSS-Variable --fill (0–100 %). Firefox braucht sie nicht (::-moz-range-progress),
// Chrome und Safari schon. Auch Werte, die die App per Skript setzt (el.value = …), werden nachgezogen.

const fillOf = (el) => {
  const min = Number(el.min || 0), max = Number(el.max || 100);
  const v = Number(el.value);
  return max > min ? Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100)) : 0;
};

export function syncRange(el) {
  el.style.setProperty('--fill', `${fillOf(el)}%`);
}

function watch(el) {
  if (el.dataset.controls) return;
  el.dataset.controls = '1';
  const VALUE = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  // gesetzte Werte (Gespeichertes laden, zweiter Regler gleicher Bedeutung) ebenfalls anzeigen
  Object.defineProperty(el, 'value', {
    configurable: true,
    get() { return VALUE.get.call(this); },
    set(v) { VALUE.set.call(this, v); syncRange(this); },
  });
  syncRange(el);
}

export function initControls(root = document) {
  root.querySelectorAll('input[type="range"]').forEach(watch);
  root.addEventListener('input', (e) => {
    if (e.target instanceof HTMLInputElement && e.target.type === 'range') syncRange(e.target);
  });
}
