// Instrucción · aquí no se hacen trampas: tiempos creíbles, repeticiones contadas por el móvil y kilómetros con GPS
'use strict';
// Segundos que tarda, como poco, una repetición de verdad
const MIN_REP = { squat: 1.2, push: 1, lunge: 1.2, pull: 1.5, burpee: 2.2, abs: 1 };
/** Lo mínimo que se tarda en hacer un ejercicio de repeticiones de la sesión. */
function minSecs(st) {
  const m = metricOf(st.n), one = (m ? MIN_REP[m[0]] || 1.2 : 1.2) + (/pausa/i.test(st.n) ? 2 : 0);
  return Math.ceil(st.r * (/una pierna|búlgara/i.test(st.n) ? 2 : 1) * one);
}
const minsText = s => s < 60 ? `${Math.ceil(s)} segundos` : s < 120 ? 'más de 1 minuto' : `unos ${Math.round(s / 60)} minutos`;

// ------------------------------------------------------------------ cómo cuenta el móvil cada ejercicio
const HOW = {
  push: { by: 'touch', where: 'En el suelo, bajo la cara', tip: 'Pon el móvil en el suelo, con la pantalla hacia arriba, justo debajo de la cara. En cada bajada toca la pantalla con la nariz o la barbilla.' },
  squat: { by: 'motion', where: 'En el bolsillo delantero', tip: 'Mete el móvil en el bolsillo delantero del pantalón, o sujétalo contra el pecho. Quédate de pie y quieto hasta oír la señal.' },
  lunge: { by: 'motion', where: 'Contra el pecho o en el bolsillo', tip: 'Sujeta el móvil contra el pecho o mételo en el bolsillo. Quédate de pie y quieto hasta oír la señal.' },
  burpee: { by: 'motion', where: 'En el bolsillo delantero', tip: 'Mete el móvil en el bolsillo delantero del pantalón, que no se caiga. Quédate de pie y quieto hasta oír la señal.' },
  abs: { by: 'motion', where: 'Sujeto en el pecho', tip: 'Túmbate boca arriba y sujeta el móvil plano sobre el pecho con las dos manos. Quédate quieto hasta oír la señal.' },
  pull: { by: 'motion', where: 'En el bolsillo', tip: 'Mete el móvil en el bolsillo y cuélgate de la barra. Quédate quieto hasta oír la señal.' },
};
/** Ejercicio de la sesión → marca que sabe contar el móvil (contra la pared o en una mesa no hay dónde tocar). */
function countable(n) {
  if (/pared|inclinada|negativa/i.test(n)) return null;
  const m = metricOf(n); return m && HOW[m[0]] ? m[0] : null;
}

/** Cuenta repeticiones con el acelerómetro. add(t en segundos, x, y, z con la gravedad) → true si ha hecho una más. */
class RepDetector {
  constructor(k, sens) {
    this.k = k; this.gap = MIN_REP[k] * .6; this.n = 0; this.t0 = null;
    this.tilt = { squat: [40, 20], burpee: [45, 25], abs: [25, 12] }[k] || null; this.wave = k !== 'burpee' && k !== 'abs';
    [this.lo, this.hi] = sens ? [.25, .4] : [.4, .7]; if (sens && this.tilt) this.tilt = this.tilt.map(a => a * .7);
    this.tn = 0; this.wn = 0; this.tLast = -9; this.wLast = -9; this.fast = 0;
  }
  /** Empieza a contar desde cero con la postura de referencia ya tomada. */
  go() { this.n = this.tn = this.wn = 0; this.down = this.arm = false; this.tLast = this.wLast = -9; }
  add(t, x, y, z) {
    const m = Math.hypot(x, y, z); if (!(m > 0)) return false;
    if (this.t0 === null) { this.t0 = this.t = t; this.v = [x, y, z]; this.b = [x, y, z]; this.a1 = this.a2 = this.g = m; return false; }
    const dt = Math.min(.2, Math.max(.001, t - this.t)); this.t = t;
    const f = tau => 1 - Math.exp(-dt / tau), warm = t - this.t0 < .7;
    const kv = f(.18); this.v = this.v.map((o, i) => o + kv * ([x, y, z][i] - o));
    this.a1 += f(.12) * (m - this.a1); this.a2 += f(.12) * (this.a1 - this.a2); this.g += f(warm ? .4 : 4) * (m - this.g);
    if (warm) { const kb = f(.25); this.b = this.b.map((o, i) => o + kb * (this.v[i] - o)); return false; }
    if (this.tilt) {   // el muslo o el tronco se inclina y vuelve
      const dot = this.v.reduce((s, o, i) => s + o * this.b[i], 0), ang = Math.acos(Math.max(-1, Math.min(1, dot / (Math.hypot(...this.v) * Math.hypot(...this.b))))) * 57.3;
      if (ang > this.tilt[0]) this.down = true;
      else if (ang < this.tilt[1]) {
        if (this.down) { this.down = false; if (t - this.tLast >= this.gap) this.tn++; else this.fast = t; this.tLast = t; }
        const kb = f(5); this.b = this.b.map((o, i) => o + kb * (this.v[i] - o));
      }
    }
    if (this.wave) {   // baja (pesa menos) y empuja (pesa más)
      const w = this.a2 - this.g;
      if (w < -this.lo) this.arm = true;
      else if (this.arm && w > this.hi) { this.arm = false; if (t - this.wLast >= this.gap) this.wn++; else this.fast = t; this.wLast = t; }
    }
    const n = Math.max(this.n, this.tn || this.wn), up = n > this.n; this.n = n; return up;
  }
}

// ------------------------------------------------------------------ pantalla de contar
let C = null;
/** o = { k, target, secs, title, auto, done(n) }. auto: termina solo al llegar al objetivo. */
function startCounter(o) {
  const h = HOW[o.k]; closeSheet();
  C = Object.assign({ n: 0, on: false, timers: [], last: 0, sens: store.get('sens', false) }, o);
  const el = $('counter'); el.hidden = false; el.className = 'counter'; document.body.style.overflow = 'hidden';
  el.innerHTML = `<div class="c-mid"><div class="p-phase">${esc(o.title || 'Contar con el móvil')}</div><div class="p-name">${o.target ? o.target + ' ' + METRICS[o.k].t.toLowerCase() : METRICS[o.k].t}</div>
      <div class="c-pic">${h.by === 'touch' ? PIC.touch : o.k === 'abs' ? PIC.chest : PIC.pocket}</div><p class="p-desc">${h.tip}</p>
      ${h.by === 'motion' ? `<button class="chip${C.sens ? ' on' : ''}" id="cSens" aria-pressed="${C.sens}">¿No te cuenta alguna? Más sensible</button>` : ''}</div>
    <div class="actions"><button class="btn primary" id="cGo">Preparado</button><button class="btn ghost" id="cNo">Cancelar</button></div>`;
  $('cNo').onclick = () => endCounter(true);
  if ($('cSens')) $('cSens').onclick = e => { C.sens = !C.sens; store.set('sens', C.sens); e.target.classList.toggle('on', C.sens); e.target.setAttribute('aria-pressed', C.sens); };
  $('cGo').onclick = async () => {
    beep(660, 1);
    if (h.by === 'motion') {
      if (!('DeviceMotionEvent' in window)) return toast('Este aparato no tiene sensor de movimiento. Hazlo desde el móvil.', 4500);
      // el iPhone pide permiso para usar el sensor
      if (DeviceMotionEvent.requestPermission) { let r = 'denied'; try { r = await DeviceMotionEvent.requestPermission(); } catch {} if (r !== 'granted') return toast('Sin permiso para el sensor de movimiento no puedo contar.', 4500); }
    }
    if (C) countdown(h.by === 'touch' ? 3 : 6);
  };
}
const PIC = {
  touch: '<svg viewBox="0 0 120 80" aria-hidden="true"><rect x="8" y="68" width="104" height="3" rx="1.5" fill="#C8975A"/><rect x="20" y="62" width="26" height="6" rx="2" fill="#071230"/><circle cx="34" cy="42" r="9" fill="#071230"/><path d="M42 46 100 60" stroke="#071230" stroke-width="9" stroke-linecap="round"/><path d="M50 48 54 66" stroke="#071230" stroke-width="6" stroke-linecap="round"/><path d="M34 53v7" stroke="#C8975A" stroke-width="2.5" stroke-dasharray="2.5 2.5"/></svg>',
  pocket: '<svg viewBox="0 0 120 80" aria-hidden="true"><circle cx="60" cy="10" r="8" fill="#071230"/><path d="M60 20v26M60 46 52 76M60 46 68 76" stroke="#071230" stroke-width="9" stroke-linecap="round" fill="none"/><rect x="62" y="48" width="9" height="15" rx="2" fill="#C8975A" transform="rotate(-14 66 55)"/><path d="M92 28v26m0 0-6-7m6 7 6-7M28 54V28m0 0-6 7m6-7 6 7" stroke="#C8975A" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  chest: '<svg viewBox="0 0 120 80" aria-hidden="true"><rect x="8" y="68" width="104" height="3" rx="1.5" fill="#C8975A"/><path d="M62 60 38 34" stroke="#071230" stroke-width="10" stroke-linecap="round"/><circle cx="30" cy="22" r="8" fill="#071230"/><path d="M62 60 84 42 98 62" stroke="#071230" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="47" y="30" width="7" height="16" rx="2" fill="#C8975A" transform="rotate(-43 50 38)"/></svg>',
};
function countdown(s) {
  const el = $('counter'), h = HOW[C.k]; let left = s; keepAwake();
  el.innerHTML = `<div class="c-mid"><div class="p-phase">Colócate</div><div class="c-n" id="cN">${left}</div></div><div class="actions"><button class="btn ghost" id="cNo">Cancelar</button></div>`;
  $('cNo').onclick = () => endCounter(true);
  const t = setInterval(() => { left--; if (left === 2 && h.by === 'motion') listenMotion(); if (left > 0) { $('cN').textContent = left; beep(770); return; } clearInterval(t); beep(1200, 400); counting(h.by); }, 1000);
  C.timers.push(t);
}
/** La postura de referencia se toma en los dos últimos segundos de la cuenta atrás, con la persona quieta. */
function listenMotion() {
  const det = C.det = new RepDetector(C.k, C.sens);
  C.motion = e => { const a = e.accelerationIncludingGravity; if (!a || a.x === null) return; C.seen = true; const f = det.fast, up = det.add(performance.now() / 1000, a.x, a.y, a.z); if (!C.on) return; if (up) oneMore(); else if (det.fast !== f) msgFast(); };
  window.addEventListener('devicemotion', C.motion);
}
function counting(by) {
  const el = $('counter'); C.on = true; C.left = C.secs || 0; C.began = Date.now();
  el.className = 'counter ' + by;
  el.innerHTML = `<div class="c-mid"><div class="p-phase">${METRICS[C.k].t}</div><div class="c-n" id="cN" role="status">0</div>
      <p id="cMsg">${C.target ? `Objetivo: ${C.target}` : C.idle ? `Hasta que no puedas más. ${C.idle} segundos parado y se acaba.` : by === 'touch' ? 'Toca la pantalla en cada bajada' : 'Pitido en cada una que cuento'}</p>${C.secs ? `<b class="c-t" id="cT">${clock(C.left)}</b>` : ''}</div>
    <button class="c-end" id="cEnd"><i></i><span>Mantén pulsado para terminar</span></button>`;
  if (by === 'touch') {
    C.touch = e => { e.preventDefault(); if (e.target.closest('#cEnd')) return; const now = performance.now() / 1000; if (now - C.last < MIN_REP[C.k] * .7) { msgFast(); return; } C.last = now; oneMore(); };
    el.addEventListener('pointerdown', C.touch);
  } else {
    C.det.go();
    C.timers.push(setTimeout(() => { if (C && !C.seen) { toast('Este aparato no tiene sensor de movimiento. Hazlo desde el móvil.', 4500); endCounter(true); } }, 2500));
  }
  if (C.secs) C.timers.push(setInterval(() => { C.left--; if (C.left <= 3 && C.left > 0) beep(770); if (C.left <= 0) { beep(1200, 300); return endCounter(); } $('cT').textContent = clock(C.left); }, 1000));
  // terminar: un segundo pulsado, para que no salte con la nariz ni en el bolsillo
  const end = $('cEnd'); let hold = null; const off = () => { clearTimeout(hold); end.classList.remove('on'); };
  end.onpointerdown = e => { e.preventDefault(); end.classList.add('on'); hold = setTimeout(() => endCounter(), 900); C.timers.push(hold); };
  end.onpointerup = end.onpointerleave = end.onpointercancel = off;
  end.onkeydown = e => { if (e.key === 'Enter') endCounter(); };
}
/** Al fallo no se descansa: 10 segundos parado y se acaba la serie. */
function idleGuard() { if (!C?.idle) return; clearTimeout(C.idleT); C.idleT = setTimeout(() => { beep(500, 500); endCounter(); }, C.idle * 1000); C.timers.push(C.idleT); }
function oneMore() {
  C.n++; idleGuard(); $('cN').textContent = C.n; beep(C.n % 10 ? 880 : 1200, C.n % 10 ? 110 : 320);
  if (!C.target) return;
  if (C.n === C.target) { $('cMsg').textContent = '¡Objetivo cumplido!'; if (C.auto) { C.on = false; C.timers.push(setTimeout(() => endCounter(), 700)); } }
  else if (C.n < C.target) $('cMsg').textContent = `Te faltan ${C.target - C.n}`;
}
function msgFast() { const m = $('cMsg'); if (m) m.textContent = 'Demasiado rápido: esa no la cuento.'; }
function endCounter(cancel) {
  const c = C; if (!c) return; C = null;
  c.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
  if (c.motion) window.removeEventListener('devicemotion', c.motion);
  const el = $('counter'); if (c.touch) el.removeEventListener('pointerdown', c.touch);
  el.hidden = true; el.innerHTML = '';
  if (!P) { document.body.style.overflow = ''; try { wake?.release(); } catch {} }
  if (cancel) c.cancel?.(); else c.done(c.n);
}
/** Repeticiones que ha contado el móvil: suman al día y quedan como verificadas. */
function addVerified(day, o) {
  addMarks(day, o); D.ver = D.ver || {}; const v = D.ver[day] = D.ver[day] || {};
  Object.entries(o).forEach(([k, n]) => { if (n > 0) v[k] = (v[k] || 0) + n; });
  if (!Object.keys(v).length) delete D.ver[day];
}
function countSheet() {
  const b = openSheet(`<h2>Contar con el móvil</h2><p class="soft">Estas repeticiones quedan verificadas y suben tu galón de honor.</p>
    ${REPS.map(k => `<button class="day" data-c="${k}"><div class="what">${METRICS[k].t}<small>${HOW[k].where}</small></div></button>`).join('')}`);
  b.querySelectorAll('[data-c]').forEach(x => x.onclick = () => { const k = x.dataset.c; startCounter({ k, done: n => {
    if (!n) return toast('No he contado ninguna. Prueba con «Más sensible».', 4000);
    addVerified(todayIso(), { [k]: n }); save(); render(); toast(`${n} ${METRICS[k].t.toLowerCase()} verificadas ✓`, 3500);
  } }); });
}

// ------------------------------------------------------------------ GPS de la carrera guiada
const Gps = {
  id: null, m: 0, bad: 0, a: null, state: 'off',
  start() {
    Object.assign(this, { m: 0, bad: 0, a: null, state: 'wait' });
    if (!navigator.geolocation) { this.state = 'no'; return; }
    this.id = navigator.geolocation.watchPosition(p => this.point(p.coords.latitude, p.coords.longitude, p.coords.accuracy, p.timestamp / 1000), e => { this.state = e.code === 1 ? 'no' : this.m ? 'ok' : 'wait'; this.show(); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  },
  stop() { if (this.id !== null) navigator.geolocation.clearWatch(this.id); this.id = null; },
  /** Suma tramos creíbles; por encima de 23 km/h nadie va corriendo. */
  point(lat, lon, acc, t) {
    if (acc > 40) return; this.state = 'ok';
    if (P?.paused || !this.a) { this.a = [lat, lon, t]; return this.show(); }
    const r = Math.PI / 180, dy = (lat - this.a[0]) * r, dx = (lon - this.a[1]) * r * Math.cos(lat * r), d = 6371000 * Math.hypot(dx, dy), dt = t - this.a[2];
    if (d < Math.max(8, acc * .6) || dt <= 0) return this.show();
    if (d / dt > 6.4) this.bad += d; else this.m += d;
    this.a = [lat, lon, t]; this.show();
  },
  km() { return this.bad > this.m ? 0 : Math.round(this.m / 10) / 100; },
  text() { return this.state === 'no' ? 'Sin GPS: esta carrera no va a contar' : this.state === 'wait' ? 'Buscando GPS…' : `GPS · ${es(Math.round(this.m / 10) / 100)} km`; },
  show() { const e = document.getElementById('pGps'); if (e) { e.textContent = this.text(); e.classList.toggle('ko', this.state === 'no'); } },
};
/** Lo grabado con Avanzada: ¿es creíble como marcha o como bici? Devuelve el motivo si no lo es. */
function notCredible(it) {
  const bike = it.kind === 'bike', km = +it.km || 0, v = it.min > 0 ? km / (it.min / 60) : km ? 999 : 0;
  if (km < (bike ? 1 : .5)) return `El GPS solo ha visto ${es(km)} km. Con eso no hay ${bike ? 'salida' : 'marcha'} que valga.`;
  if (v > (bike ? 45 : 9)) return `Has ido a ${v > 900 ? 'una velocidad imposible' : `una media de ${Math.round(v)} km/h`}. Eso no es ${bike ? 'ir en bici' : 'andar'}, eso es ir motorizado.`;
  return null;
}
