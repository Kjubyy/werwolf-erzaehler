// tests/slider-guard.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gestureAxis, guardSlider } from '../js/slider-guard.js';

test('gestureAxis: unter der Schwelle noch keine Richtung', () => {
  assert.equal(gestureAxis(3, 5), null);
});

test('gestureAxis: waagerecht und senkrecht', () => {
  assert.equal(gestureAxis(12, 4), 'x');
  assert.equal(gestureAxis(-2, -30), 'y');
});

function fakeSlider(value) {
  const handlers = {};
  return {
    value,
    addEventListener: (type, fn) => { (handlers[type] ||= []).push(fn); },
    removeEventListener: (type, fn) => { handlers[type] = (handlers[type] || []).filter((h) => h !== fn); },
    fire(type, ev = {}) {
      let stopped = false;
      const e = { pointerType: 'touch', clientX: 0, clientY: 0, ...ev, stopImmediatePropagation: () => { stopped = true; } };
      for (const h of handlers[type] || []) h(e);
      return stopped;
    },
  };
}

test('guardSlider: senkrechtes Wischen setzt den Wert zurück und schluckt input', () => {
  const el = fakeSlider('0.7');
  guardSlider(el);
  el.fire('pointerdown', { clientX: 100, clientY: 300 });
  el.fire('pointermove', { clientX: 102, clientY: 250 });
  el.value = '0.5';
  assert.equal(el.fire('input'), true);
  assert.equal(el.value, '0.7');
  el.fire('pointerup', { clientX: 102, clientY: 50 });
  assert.equal(el.value, '0.7');
});

test('guardSlider: waagerechtes Ziehen ändert den Wert', () => {
  const el = fakeSlider('0.7');
  guardSlider(el);
  el.fire('pointerdown', { clientX: 100, clientY: 300 });
  el.fire('pointermove', { clientX: 140, clientY: 302 });
  el.value = '0.9';
  assert.equal(el.fire('input'), false);
  el.fire('pointerup', { clientX: 140, clientY: 302 });
  assert.equal(el.value, '0.9');
});

test('guardSlider: Maus und Tastatur bleiben unberührt', () => {
  const el = fakeSlider('0.7');
  guardSlider(el);
  el.fire('pointerdown', { pointerType: 'mouse', clientX: 100, clientY: 300 });
  el.value = '0.2';
  assert.equal(el.fire('input'), false);
  assert.equal(el.value, '0.2');
});
