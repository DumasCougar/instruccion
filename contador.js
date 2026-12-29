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
  const b = openSheet(`<h2>Contar con el móvil</h2><p class="soft">Las repeticiones quedan verificadas y suben tu galón de honor.</p>
    ${REPS.map(k => `<button class="day" data-c="${k}"><div class="what">${METRICS[k].t}<small>${HOW[k].where}</small></div></button>`).join('')}
    <button class="day" id="ctTread"><div class="what">Correr en cinta<small>En el bolsillo o en el brazo. Cuento tus pasos y al acabar pones los kilómetros.</small></div></button>
    <p class="soft small">La cinta suma a tu racha y a tus kilómetros, pero no al galón: la distancia la pones tú.</p>`);
  b.querySelector('#ctTread').onclick = treadStart;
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
// ------------------------------------------------------------------ carrera en cinta: zancadas con el sensor de movimiento
/** Cuenta pasos andando o corriendo con el móvil encima. En la bandeja de la cinta solo tiembla, y eso no llega al mínimo. */
class StepDetector {
  constructor() { this.n = 0; this.active = 0; this.t = null; this.last = -9; this.row = []; }
  add(t, x, y, z) {
    const m = Math.hypot(x, y, z); if (!(m > 0)) return;
    if (this.t === null) { this.t = t; this.f = this.g = m; return; }
    const gap = t - this.t; if (gap <= 0) return; const dt = Math.min(.2, gap); this.t = t;
    this.f += (1 - Math.exp(-dt / .04)) * (m - this.f); this.g += (1 - Math.exp(-dt / 1)) * (m - this.g);
    const w = this.f - this.g;
    if (w < -.9) this.arm = true;
    else if (this.arm && w > 1.6 && t - this.last >= .25) { this.arm = false; this.step(t); }
  }
  /** Solo valen los pasos con ritmo: seis seguidos a menos de 1,1 s uno de otro. */
  step(t) {
    const d = t - this.last; this.last = t;
    if (d > 1.1) { this.row = [t]; return; }
    if (this.row) { this.row.push(t); if (this.row.length < 6) return; this.n += this.row.length; this.active += t - this.row[0]; this.row = null; return; }
    this.n++; this.active += d;
  }
}
const Cinta = {
  det: null, on: false, state: 'off', h: null,
  start() {
    this.stop(); this.det = new StepDetector(); this.on = true; this.state = 'wait'; let shown = 0;
    this.h = e => { const a = e.accelerationIncludingGravity; if (!a || a.x === null) return; this.state = 'ok'; if (P?.paused) return;
      const t = performance.now(); this.det.add(t / 1000, a.x, a.y, a.z); if (t - shown > 500) { shown = t; this.show(); } };
    window.addEventListener('devicemotion', this.h);
    this.wait = setTimeout(() => { if (this.state === 'wait') { this.state = 'no'; this.show(); } }, 4000);
  },
  stop() { clearTimeout(this.wait); if (this.h) window.removeEventListener('devicemotion', this.h); this.h = null; this.on = false; unlockScreen(); },
  text() { return this.state === 'no' ? 'Sin sensor de movimiento: esta carrera no va a contar' : `Cinta · ${(this.det?.n || 0).toLocaleString('es-ES')} pasos`; },
  show() { ['pGps', 'lkS'].forEach(i => { const e = document.getElementById(i); if (e) { e.textContent = this.text(); e.classList.toggle('ko', this.state === 'no'); } }); },
  /** Lo más que se puede haber corrido con esos pasos (1,5 m cada uno) y ese tiempo en movimiento (20 km/h). */
  maxKm() { const d = this.det; return d ? Math.floor(Math.min(d.n * 1.5 / 1000, d.active / 3600 * 20) * 100) / 100 : 0; },
};
/** El iPhone pide permiso para el sensor, y solo deja pedirlo al pulsar un botón. */
async function motionAllowed() {
  if (!('DeviceMotionEvent' in window)) { toast('Este aparato no tiene sensor de movimiento. Hazlo desde el móvil.', 4500); return false; }
  if (!DeviceMotionEvent.requestPermission) return true;
  let r = 'denied'; try { r = await DeviceMotionEvent.requestPermission(); } catch {}
  if (r !== 'granted') toast('Sin permiso para el sensor de movimiento no puedo contar.', 4500);
  return r === 'granted';
}
// ------------------------------------------------------------------ cinta por libre, desde «Contar con el móvil»
const TREAD_MIN = 300;   // menos de cinco minutos en movimiento no es una carrera
let T = null;
function treadStart() {
  closeSheet(); const el = $('counter'); el.hidden = false; el.className = 'counter'; document.body.style.overflow = 'hidden';
  el.innerHTML = `<div class="c-mid"><div class="p-phase">Contar con el móvil</div><div class="p-name">Correr en cinta</div>
      <div class="c-pic">${PIC.pocket}</div><p class="p-desc">Lleva el móvil en el bolsillo o en el brazo; en la bandeja de la cinta no cuenta. No apagues la pantalla: si se apaga, dejo de contar.</p></div>
    <div class="actions"><button class="btn primary" id="cGo">Preparado</button><button class="btn ghost" id="cNo">Cancelar</button></div>`;
  $('cNo').onclick = treadClose;
  $('cGo').onclick = async () => { beep(660, 1); if (await motionAllowed()) treadRun(); };
}
function treadClose() {
  clearInterval(T?.timer); T = null; Cinta.stop(); const el = $('counter'); el.hidden = true; el.innerHTML = '';
  document.body.style.overflow = ''; try { wake?.release(); } catch {}
}
function treadRun() {
  const el = $('counter'); T = { at: Date.now() }; keepAwake(); Cinta.start();
  el.className = 'counter motion';
  el.innerHTML = `<div class="c-mid"><div class="p-phase">Correr en cinta</div><div class="c-n lk-t" id="trT">0:00</div><div class="pill" id="lkS"></div><p>Móvil al bolsillo o al brazo y a correr.</p></div>
    <button class="c-end" id="cEnd"><i></i><span>Mantén pulsado para terminar</span></button>`;
  Cinta.show();
  T.timer = setInterval(() => { $('trT').textContent = clock(Math.floor((Date.now() - T.at) / 1000)); }, 500);
  const end = $('cEnd'); let hold = null; const off = () => { clearTimeout(hold); end.classList.remove('on'); };
  end.onpointerdown = e => { e.preventDefault(); end.classList.add('on'); hold = setTimeout(treadEnd, 900); };
  end.onpointerup = end.onpointerleave = end.onpointercancel = off;
  end.onkeydown = e => { if (e.key === 'Enter') treadEnd(); };
}
function treadEnd() {
  if (!T || T.over) return; T.over = true; clearInterval(T.timer); Cinta.stop(); beep(1200, 300);
  const el = $('counter'), d = Cinta.det, pasos = d.n.toLocaleString('es-ES'), min = Math.max(1, Math.round((Date.now() - T.at) / 60000));
  el.className = 'counter';
  const why = Cinta.state !== 'ok' ? 'El móvil no tiene sensor de movimiento o no me deja usarlo. Sin contar tus pasos no hay carrera que valga.'
    : d.active < TREAD_MIN ? `He contado ${pasos} pasos. Para que valga tienes que correr al menos 5 minutos con el móvil encima.` : null;
  if (why) { el.innerHTML = `<div class="c-mid"><div class="p-phase">No cuenta como carrera</div>${sarge(why)}</div><div class="actions"><button class="btn primary" id="cNo">Entendido</button></div>`; $('cNo').onclick = treadClose; return; }
  el.innerHTML = `<div class="c-mid"><div class="p-phase">Carrera en cinta</div><div class="p-name">¡Buen trabajo!</div><p class="p-desc">${min} minutos y ${pasos} pasos.</p>
      <div class="fin"><div class="markrow"><label for="ckm">Kilómetros que marca la cinta</label><input id="ckm" type="text" inputmode="decimal" maxlength="6" placeholder="0,0" autocomplete="off"></div></div></div>
    <div class="actions"><button class="btn primary" id="cGo">Guardar</button><button class="btn ghost" id="cNo">Descartar</button></div>`;
  $('cNo').onclick = () => { if (confirm('¿Descartar esta carrera? No se guardará.')) treadClose(); };
  $('cGo').onclick = () => {
    const v = Number($('ckm').value.trim().replace(',', '.'));
    if (!(v > 0)) return toast('Pon los kilómetros que marca la cinta.');
    if (v > Cinta.maxKm()) return toast(`No me cuadra. Con ${pasos} pasos y ese tiempo, como mucho ${Cinta.maxKm().toLocaleString('es-ES')} km.`, 5000);
    D.log.push({ d: todayIso(), kind: 'run', min, km: Math.round(v * 100) / 100, src: 'cinta' }); D.log = D.log.slice(-300);
    // si hoy tocaba correr y se ha hecho al menos la mitad, el día queda cumplido
    const day = todayPlan(); if (day?.kind === 'run' && !day.done && d.active >= buildFlow('run').secs / 2) markDone(day);
    save(); treadClose(); render(); toast('Anotado: carrera en cinta ✓');
  };
}
/** ¿Dónde se corre? En la calle mide el GPS; en la cinta, el sensor. */
function runSheet(day) {
  const duel = myDuel()?.d.metric === 'run';
  const b = openSheet(`<h2>¿Dónde corres?</h2>
    <button class="day" id="rOut"><div class="what">En la calle<small>Mide los kilómetros el GPS. Lleva la pantalla encendida.</small></div></button>
    <button class="day" id="rIn"><div class="what">Corro en cinta<small>El móvil cuenta tus pasos y al acabar pones los kilómetros que marca la cinta.</small></div></button>
    <p class="soft small">En cinta, el móvil va contigo: en el bolsillo o en el brazo. En la bandeja no cuenta. En la unidad, esos kilómetros valen igual que los de la calle, pero no sirven para los retos.</p>
    ${duel ? '<div class="note">Tienes un reto de carrera abierto. Para superarlo hay que correr en la calle, con GPS.</div>' : ''}`);
  b.querySelector('#rOut').onclick = () => { closeSheet(); startSession('run', day, 0, 'gps'); };
  b.querySelector('#rIn').onclick = async () => { beep(660, 1); if (await motionAllowed()) { closeSheet(); startSession('run', day, 0, 'cinta'); } };
}
/** Pantalla bloqueada, para que el bolsillo no toque nada. Se quita manteniendo pulsado. */
function lockScreen() {
  unlockScreen(); const el = document.createElement('div'); el.id = 'lock'; el.className = 'counter motion';
  el.innerHTML = `<div class="c-mid"><div class="p-phase" id="lkP"></div><div class="p-name" id="lkN"></div><div class="c-n lk-t" id="lkT"></div><div class="pill" id="lkS"></div><p>Móvil al bolsillo o al brazo. No apagues la pantalla: si se apaga, dejo de contar.</p></div>
    <button class="c-end" id="lkEnd"><i></i><span>Mantén pulsado para desbloquear</span></button>`;
  document.body.append(el); lockDraw(); Cinta.show();
  const end = $('lkEnd'); let hold = null; const off = () => { clearTimeout(hold); end.classList.remove('on'); };
  end.onpointerdown = e => { e.preventDefault(); end.classList.add('on'); hold = setTimeout(unlockScreen, 900); };
  end.onpointerup = end.onpointerleave = end.onpointercancel = off;
  end.onkeydown = e => { if (e.key === 'Enter') unlockScreen(); };
}
function unlockScreen() { document.getElementById('lock')?.remove(); }
function lockDraw() {
  const st = P?.s.steps[P.i]; if (!st || !$('lkN')) return;
  $('lkP').textContent = P.paused ? 'En pausa' : st.phase || ''; $('lkN').textContent = P.swap || st.side ? '¡Cambia de lado!' : st.n || 'Descanso'; $('lkT').textContent = clock(P.swap || P.left);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Cinta.on) keepAwake(); });
/** Por qué no vale una carrera en cinta, o null si vale. */
function cintaBad(p) {
  if (Cinta.state !== 'ok') return 'El móvil no tiene sensor de movimiento o no me deja usarlo. Sin contar tus pasos no hay carrera que valga.';
  let need = 0; p.s.steps.forEach((s, i) => { if (p.doneSteps.has(i) && s.phase !== 'Estiramientos') need += s.t || 0; });
  return Cinta.det.active < Math.max(60, need / 2) ? `Solo he contado ${Cinta.det.n.toLocaleString('es-ES')} pasos. O el móvil iba en la bandeja, o la cinta ha corrido sola.` : null;
}

/** Lo grabado con Avanzada: ¿es creíble como marcha o como bici? Devuelve el motivo si no lo es. */
function notCredible(it) {
  const bike = it.kind === 'bike', km = +it.km || 0, v = it.min > 0 ? km / (it.min / 60) : km ? 999 : 0;
  if (km < (bike ? 1 : .5)) return `El GPS solo ha visto ${es(km)} km. Con eso no hay ${bike ? 'salida' : 'marcha'} que valga.`;
  if (v > (bike ? 45 : 9)) return `Has ido a ${v > 900 ? 'una velocidad imposible' : `una media de ${Math.round(v)} km/h`}. Eso no es ${bike ? 'ir en bici' : 'andar'}, eso es ir motorizado.`;
  return null;
}
