// Schrittleiste „Glühwürmchen-Pfad“ (nur auf breiten Bildschirmen): Ein Glühwürmchen fliegt von Schritt zu Schritt,
// hinter ihm entsteht eine weiche Leuchtlinie. Sichtbar sind vergangene Schritte, der aktuelle und der nächste.
// Liest nur den Spielstand, entscheidet nie etwas. Bewegt sich nur mit Effekten „Voll“; in Ruhe schwebt es rein per CSS.

// --- Rechnen (ohne Browser testbar) -------------------------------------
// Zeilen gleichmäßig verteilen; vor dem ersten Tag-Schritt bleibt eine Zeile für die Sonne frei. Alles passt ohne Scrollen.
export function rows(steps, height) {
  const row = Math.min(46, height / (steps.length + 1));
  const day = steps.findIndex((s) => s.phase === 'day');
  return { row, ys: steps.map((_, i) => row * (i + 0.5 + (day >= 0 && i >= day ? 1 : 0))), sun: day < 0 ? null : row * (day + 0.5) };
}

// Zwei lange Wellen mit zufälliger Lage und Länge: unregelmäßig, aber ohne Knick (höchstens 8 px neben der Mitte)
export const MID = 13;
export const randomWave = (rnd = Math.random) => [rnd() * 7, 24 + rnd() * 10, rnd() * 7, 13 + rnd() * 5];
export const bend = ([a, la, b, lb], y) => MID + 5 * Math.sin(y / la + a) + 3 * Math.sin(y / lb + b);
const slope = ([a, la, b, lb], y) => (5 / la) * Math.cos(y / la + a) + (3 / lb) * Math.cos(y / lb + b);

export function curve(wave, from, to) {
  const n = Math.max(1, Math.ceil((to - from) / 12));
  const h = (to - from) / n;
  const f = (v) => v.toFixed(2);
  let d = `M${f(bend(wave, from))} ${f(from)}`;
  for (let i = 1; i <= n; i++) {
    const a = from + h * (i - 1);
    const b = a + h;
    d += `C${f(bend(wave, a) + (slope(wave, a) * h) / 3)} ${f(a + h / 3)} ${f(bend(wave, b) - (slope(wave, b) * h) / 3)} ${f(b - h / 3)} ${f(bend(wave, b))} ${f(b)}`;
  }
  return d;
}

const smooth = (t) => t * t * t * (t * (6 * t - 15) + 10);
export const flightMs = (distance) => Math.min(2800, 1300 + Math.abs(distance) * 3.5);
// Flug zum Zeitpunkt t (0–1): Höhe auf dem Pfad und leichte Abweichung (höchstens etwa 3 px).
// keep: Rest der Abweichung aus einem unterbrochenen Flug, läuft weich aus
export function flightAt({ from, to, seed = 0, ox = 0, oy = 0 }, t) {
  const e = smooth(Math.min(1, Math.max(0, t)));
  const env = Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
  const keep = (1 - e) ** 2;
  const way = Math.abs(to - from) * e;
  return {
    y: from + (to - from) * e,
    ox: (Math.sin(way / 17 + seed) * 1.8 + Math.sin(way / 7.3 + seed * 2) * 0.8) * env + ox * keep,
    oy: Math.sin(way / 11 + seed * 3) * 1.5 * env + oy * keep,
  };
}

// --- Oberfläche ----------------------------------------------------------
const TAIL_MS = 1150; // so lange bleibt der Lichtschweif
const PAD = 40; // Luft der Schweif-Fläche um die Leiste
const SWAP_MS = 350; // Ausblenden der alten Runde (styles.css: .swap)

const MARKUP = `
<div class="trail-box">
  <svg class="trail" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="path-flow" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="200"><stop offset="0" stop-opacity=".3"/><stop offset=".55" stop-opacity=".55"/><stop offset="1"/></linearGradient>
      <radialGradient id="path-soft"><stop offset=".5" class="hole"/><stop offset="1" class="hole" stop-opacity="0"/></radialGradient>
      <clipPath id="path-clip"><rect x="-20" y="-20" width="120" height="0"/></clipPath>
      <mask id="path-hole" maskUnits="userSpaceOnUse" x="-20" y="-20" width="120" height="4000"><rect x="-20" y="-20" width="120" height="4000" fill="#fff"/><circle r="24" fill="url(#path-soft)"/></mask>
    </defs>
    <g mask="url(#path-hole)"><g clip-path="url(#path-clip)"><path class="halo" stroke="url(#path-flow)"/><path class="line" stroke="url(#path-flow)"/></g></g>
    <g class="dawn"><path d="M-9 5H9M-5.2 5a5.2 5.2 0 0 1 10.4 0M0-4.5V-8M-6.7-1.7l-2.5-2.5M6.7-1.7l2.5-2.5"/></g>
  </svg>
  <ol></ol>
  <canvas aria-hidden="true"></canvas>
  <div class="fly" aria-hidden="true"><div class="hover"><div class="glow"></div>
    <svg viewBox="0 0 22 26" focusable="false"><g class="wings"><ellipse cx="5.6" cy="9" rx="5.4" ry="2.7" transform="rotate(28 5.6 9)"/><ellipse cx="16.4" cy="9" rx="5.4" ry="2.7" transform="rotate(-28 16.4 9)"/></g><path class="body" d="M11 4.2c1.7 0 2.6 1.2 2.6 2.8v4.5H8.4V7c0-1.6.9-2.8 2.6-2.8Z"/><path class="feelers" d="M9.9 4.5 8.3 2M12.1 4.5 13.7 2"/><path class="lamp" d="M7.9 11h6.2v3.5c0 2.7-1.3 4.7-3.1 4.7s-3.1-2-3.1-4.7Z"/></svg>
  </div></div>
</div>`;

export class FireflyPath {
  // quality(): aktuelle Effekt-Stufe; art(id): Figur als SVG; text(label): Name mit Trennstellen
  constructor(box, { quality, art, text = (s) => s }) {
    Object.assign(this, { box, quality, art, text });
    this.steps = null;
    this.key = '';
    this.y = null; // Stelle auf dem Pfad
    this.ox = 0;
    this.oy = 0;
    this.flight = null;
    this.tail = [];
    this.tilt = 0;
    this.raf = 0;
    this.swap = 0;
    this.frame = this.frame.bind(this);
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => this.resize()).observe(box);
  }

  // steps: alle Schritte der Runde; null: Spiel zu Ende, Leiste leer
  render(steps, index = 0, round = 1) {
    if (!steps) return this.clear();
    const quality = this.quality();
    this.box.dataset.fx = quality;
    const key = `${round}:${steps.map((s) => s.id).join()}`;
    const first = !this.key;
    const newRound = first || this.round !== round;
    Object.assign(this, { steps, index, round });
    if (first) this.mount();
    if (key !== this.key) {
      this.key = key;
      clearTimeout(this.swap);
      this.swap = 0;
      if (newRound && !first && quality === 'voll' && this.box.clientHeight) {
        this.stop(); // Schweif und Flug enden, das Glühwürmchen wartet, bis die neue Runde steht
        this.box.classList.add('swap');
        this.swap = setTimeout(() => {
          this.swap = 0;
          const up = this.index === 0 && this.y !== null;
          this.build(true);
          this.box.classList.remove('swap');
          this.box.classList.toggle('fresh', up); // neue Nacht: Der Pfad beginnt leer, sobald es oben ankommt
          this.mark();
        }, SWAP_MS);
        return;
      }
      this.box.classList.remove('swap');
      this.build(newRound);
    }
    if (!this.swap) this.mark();
  }

  clear() {
    clearTimeout(this.swap);
    this.stop();
    this.swap = 0;
    this.key = '';
    this.steps = null;
    this.y = null;
    this.ox = this.oy = 0;
    this.box.classList.remove('swap', 'fresh', 'sun');
    this.box.replaceChildren();
  }

  mount() {
    this.box.innerHTML = MARKUP; // fester Text, keine Eingaben
    const q = (s) => this.box.querySelector(s);
    this.el = {
      inner: q('.trail-box'), svg: q('.trail'), ol: q('ol'), fly: q('.fly'), hover: q('.hover'), bug: q('.fly svg'), canvas: q('canvas'),
      flow: q('#path-flow'), clip: q('#path-clip rect'), hole: q('#path-hole circle'), lines: this.box.querySelectorAll('.halo, .line'), dawn: q('.dawn'),
    };
    this.ctx = this.el.canvas.getContext('2d');
  }

  build(newWave) {
    if (newWave || !this.wave) this.wave = randomWave();
    this.shown = this.steps;
    this.el.ol.replaceChildren(...this.steps.map((s) => {
      const li = document.createElement('li');
      const i = document.createElement('i');
      const name = document.createElement('span');
      i.append(this.art(s.art));
      name.textContent = this.text(s.label);
      if (s.label.length > 18) name.className = 'long';
      li.append(i, name);
      return li;
    }));
    this.layout();
  }

  // Innen wird in px gerechnet; auf großen Bildschirmen (Grundschrift 125 %/160 %) wächst alles gemeinsam mit
  layout() {
    const height = this.box.clientHeight;
    if (!height || !this.shown) return false;
    const k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;
    const h = height / k;
    const { row, ys, sun } = rows(this.shown, h);
    const { inner, svg, ol, canvas, hole, dawn, lines } = this.el;
    this.ys = ys;
    this.sun = sun ?? Infinity;
    inner.style.transform = k === 1 ? '' : `scale(${k})`;
    inner.style.width = `${this.box.clientWidth / k}px`;
    inner.style.height = `${h}px`;
    inner.style.setProperty('--row', `${row}px`);
    inner.style.setProperty('--ico', `${Math.max(16, Math.min(25, row - 5))}px`);
    inner.classList.toggle('snug', row < 42); // lange Namen einzeilig, sonst stoßen sie an den nächsten
    inner.classList.toggle('tight', row < 30);
    [...ol.children].forEach((li, i) => { li.style.top = `${ys[i] - row / 2}px`; });
    const d = curve(this.wave, ys[0], ys.at(-1));
    lines.forEach((l) => l.setAttribute('d', d));
    svg.style.height = `${h}px`;
    dawn.style.display = sun === null ? 'none' : '';
    if (sun !== null) {
      const x = bend(this.wave, sun);
      dawn.setAttribute('transform', `translate(${x} ${sun})`);
      hole.setAttribute('cx', x);
      hole.setAttribute('cy', sun);
    }
    const dpr = Math.min(2, (devicePixelRatio || 1) * k);
    canvas.width = 150 * dpr;
    canvas.height = (h + 2 * PAD) * dpr;
    canvas.style.height = `${h + 2 * PAD}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // kürzere Liste: Es bleibt sichtbar an seiner Stelle und fliegt von dort los
    if (this.y !== null) {
      const y = Math.min(this.y, ys.at(-1));
      this.oy += this.y - y;
      this.y = y;
    }
    return true;
  }

  resize() {
    if (!this.key || this.swap || !this.layout()) return;
    this.stop();
    this.box.classList.remove('fresh');
    this.place(this.ys[this.index]);
  }

  mark() {
    [...this.el.ol.children].forEach((li, i) => {
      const d = i - this.index;
      li.className = [d < 0 && 'past', d === 0 && 'now', d === 1 && 'next', d > 1 && 'far', this.steps[i].optional && 'opt'].filter(Boolean).join(' ');
      if (d === 0) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
    if (this.box.clientHeight) this.goTo(this.ys[this.index]);
  }

  place(y, ox = 0, oy = 0) {
    Object.assign(this, { y, ox, oy });
    const x = bend(this.wave, y) + ox;
    this.el.fly.style.transform = `translate(${x}px, ${y + oy}px)`;
    this.el.clip.setAttribute('height', Math.max(0, y + 22));
    this.el.flow.setAttribute('y1', y - 220);
    this.el.flow.setAttribute('y2', y);
    this.box.classList.toggle('sun', y > this.sun - 14);
    return [x, y + oy];
  }

  goTo(y) {
    const quality = this.quality();
    if (this.y === null || quality !== 'voll') {
      const move = this.y !== null && Math.abs(this.y - y) >= 1;
      this.stop();
      this.box.classList.remove('fresh');
      this.place(y);
      if (move && quality === 'sparsam') this.el.fly.animate([{ opacity: 0 }, { opacity: 1 }], 400); // taucht am neuen Schritt auf
      return;
    }
    if (this.flight ? Math.abs(this.flight.to - y) < 1 : Math.abs(this.y - y) < 1) return;
    this.flight = { from: this.y, to: y, ox: this.ox, oy: this.oy, seed: Math.random() * 100, start: performance.now(), ms: flightMs(y - this.y) };
    this.color = getComputedStyle(this.box).getPropertyValue('--fly').trim();
    this.el.fly.classList.add('flying');
    if (!this.raf) {
      this.last = performance.now();
      this.x = null;
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.flight = null;
    this.tail = [];
    this.tilt = 0;
    if (!this.key || !this.el) return;
    this.el.fly.classList.remove('flying');
    this.el.bug.style.transform = '';
    this.ctx.clearRect(0, 0, 150, 4000);
  }

  // Läuft nur, solange es fliegt oder der Schweif verglimmt
  frame(now) {
    const dt = Math.min(50, Math.max(0, now - this.last));
    this.last = now;
    if (this.flight) {
      const t = Math.min(1, Math.max(0, (now - this.flight.start) / this.flight.ms));
      const p = flightAt(this.flight, t);
      const [x, y] = this.place(p.y, p.ox, p.oy);
      // das Schweben kommt aus CSS: mitlesen, damit der Schweif am Glühwürmchen bleibt
      const [hx = 0, hy = 0] = (getComputedStyle(this.el.hover).translate.match(/-?[\d.]+/g) ?? []).map(Number);
      const last = this.tail.at(-1);
      if (!last || Math.hypot(last.x - x - hx, last.y - y - hy) > 1.2) this.tail.push({ x: x + hx, y: y + hy, at: now });
      if (t > 0.93) this.box.classList.remove('fresh');
      if (t === 1) {
        this.flight = null;
        this.el.fly.classList.remove('flying');
      }
    }
    const x = bend(this.wave, this.y) + this.ox;
    const vx = this.x === null || !dt ? 0 : ((x - this.x) / dt) * 1000;
    this.x = x;
    this.tilt += (Math.max(-38, Math.min(38, vx * 0.3)) - this.tilt) * Math.min(1, dt / 110);
    this.el.bug.style.transform = `rotate(${this.tilt.toFixed(2)}deg)`;
    this.drawTail(now);
    if (this.flight || this.tail.length || Math.abs(this.tilt) > 0.2) this.raf = requestAnimationFrame(this.frame);
    else this.stop();
  }

  // Lichtschweif: ein weiches Band, das hinter dem Glühwürmchen schmaler wird und ausläuft
  drawTail(now) {
    const c = this.ctx;
    c.clearRect(0, 0, 150, 4000);
    const tail = this.tail = this.tail.filter((p) => now - p.at < TAIL_MS);
    const n = tail.length;
    if (n < 4) return;
    const a = tail[0];
    const z = tail[n - 1];
    const fade = 1 - (now - z.at) / TAIL_MS;
    const left = [];
    const right = [];
    tail.forEach((p, i) => {
      const u = tail[Math.max(0, i - 3)];
      const v = tail[Math.min(n - 1, i + 3)];
      const len = Math.hypot(v.x - u.x, v.y - u.y) || 1;
      const w = (0.3 + 2.7 * (i / (n - 1)) * (0.4 + 0.6 * fade)) * Math.min(1, 0.2 + (n - 1 - i) / 6);
      const nx = ((v.y - u.y) / len) * w;
      const ny = ((v.x - u.x) / len) * w;
      left.push([p.x + PAD - nx, p.y + PAD + 3 + ny]);
      right.unshift([p.x + PAD + nx, p.y + PAD + 3 - ny]);
    });
    const g = c.createLinearGradient(a.x + PAD, a.y + PAD + 3, z.x + PAD, z.y + PAD + 3);
    g.addColorStop(0, `${this.color}00`);
    g.addColorStop(0.5, `${this.color}60`);
    g.addColorStop(1, `${this.color}b8`);
    c.globalAlpha = Math.max(0, fade);
    c.fillStyle = g;
    c.shadowColor = this.color;
    c.shadowBlur = 18;
    c.beginPath();
    [...left, ...right].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
    c.shadowBlur = 0;
  }
}
