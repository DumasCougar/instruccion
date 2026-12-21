// Instrucción · Diana: despertador con toque de corneta y la voz del Sargento
// Una web no puede sonar con el móvil bloqueado o la app cerrada: por eso existe el «modo mesilla»,
// que deja Instrucción abierta con la pantalla atenuada y suena a la hora fijada.
'use strict';
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const WAKE = [
    '¡Arriba, recluta! ¡Fuera de ese catre! ¡Ya, ya, ya!',
    '¡En pie! ¡He dicho en pie! ¿Te crees que esto es un hotel?',
    '¡Diana! ¡Diana! ¡Quiero esos pies en el suelo antes de que acabe de hablar!',
    '¡Arriba, gusano! ¡La almohada no te va a defender!',
    '¡Firmes! ¡Mírame cuando te hablo! ¡Cama hecha en dos minutos!',
    '¡Levanta! ¡El enemigo ya está despierto y tú sigues roncando!',
    '¡Arriba, marine! ¡Aquí nadie duerme mientras el Sargento está despierto!',
    '¡Fuera de las sábanas, recluta! ¡Muévete, muévete, muévete!',
    '¡Toque de diana! ¡El último en levantarse limpia las letrinas!',
    '¡En pie, soldado! ¡No te he oído! ¡Más alto: señor, sí, señor!',
    '¡Arriba! ¡Las excusas, al cubo de la basura! ¡Ya!',
    '¡Despierta, recluta! ¡Hoy no se negocia! ¡Hoy se suda!',
    '¡A formar! ¡Cara lavada, botas puestas y la vista al frente!',
    '¡Arriba, holgazán! ¡Ese colchón no te ha ascendido nunca!',
    '¡Levántate, soldado! ¡Cinco minutos más es como se pierden las guerras!',
    '¡Diana! ¡Te quiero en pie, vestido y con ganas! ¡En ese orden!',
    '¡Arriba, recluta! ¡El café no se va a beber solo!',
    '¡En pie! ¡A esta unidad se viene a ganar, no a dormir!',
    '¡Fuera del catre! ¡Cuento hasta tres y no voy a llegar al dos!',
    '¡Arriba, marine! ¡Hoy toca sudar y quiero oírte respirar fuerte!',
    '¡Despierta! ¡La pereza es el enemigo y tú la estás abrazando!',
    '¡Toque de diana! ¡Arriba esas sábanas, que no te las pienso hacer yo!',
    '¡En pie, recluta! ¡Hoy te ganas el rango o te ganas mi cara de enfado!',
    '¡Arriba! ¡Ni gruñidos, ni quejas, ni bostezos! ¡A la orden y punto!',
    '¡Levanta, soldado! ¡El día ha empezado sin ti y eso me ofende!',
    '¡Diana! ¡Primera orden: levantarte! ¡Segunda orden: no volver a la cama!',
    '¡Arriba, recluta! ¡Quiero ver esa disciplina desde el primer minuto!',
    '¡En pie! ¡Si te duele algo, es que ayer trabajaste! ¡Arriba igualmente!',
    '¡Fuera de la piltra, marine! ¡Agua, desayuno y a por el día!',
    '¡Arriba! ¡Arriba! ¡Arriba! ¡No me hagas subir el volumen!',
  ];
  const SNOOZE = [
    '¿Cinco minutos más? ¡Concedidos! ¡Pero lo apunto en tu hoja de servicio!',
    '¡Cinco minutos, recluta! ¡Ni uno más! ¿Me has oído?',
    '¿Cinco minutos? ¡El enemigo no te los daría! ¡Yo sí, por esta vez!',
    '¡Cinco minutos de gracia! ¡Luego vuelvo, y vuelvo peor!',
  ];
  const AGAIN = [ '¡Se acabó la prórroga, recluta! ¡Arriba, ya!', '¡Ya está bien de sábanas, soldado! ¡En pie!', '¡Segundo aviso! ¡El tercero no lo quieres oír! ¡Arriba!',  ];
  const dayNo = () => { const d = new Date(); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); };
  const pickI = (list, salt = 0) => (dayNo() * 7 + salt) % list.length;
  const pick = (list, salt = 0) => list[pickI(list, salt)];
  const OK_LINE = '¡Así me gusta, soldado! ¡A por la instrucción de hoy! ¡Rompan filas!';
  // Audios grabados: corneta de verdad (muestras de trompeta) y la voz del Sargento a grito
  const BUF = {};
  const BASE = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, '') + 'audio/';
  async function load(name) {
    if (BUF[name]) return BUF[name];
    try { const r = await fetch(BASE + name + '.mp3'); const a = await r.arrayBuffer(); BUF[name] = await new Promise((ok, ko) => ac.decodeAudioData(a, ok, ko)); } catch { BUF[name] = null; }
    return BUF[name];
  }
  const clip = (k, i) => k + String(i + 1).padStart(2, '0');
  function playBuf(buf, cb) {
    if (!buf || !ac) return cb && setTimeout(cb, 10);
    master = master || (() => { const m = ac.createGain(); m.gain.value = 1; m.connect(ac.destination); return m; })();
    const s = ac.createBufferSource(); s.buffer = buf; s.connect(master); s.onended = () => cb && cb(); s.start(); cur = s; return s;
  }
  let cur = null;
  // Voces grabadas por el usuario (se guardan solo en este móvil)
  const idb = () => new Promise((ok, ko) => { const r = indexedDB.open('instruccion-diana', 1); r.onupgradeneeded = () => r.result.createObjectStore('voz', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  async function myClips() { try { const db = await idb(); return await new Promise(ok => { const q = db.transaction('voz').objectStore('voz').getAll(); q.onsuccess = () => ok(q.result || []); q.onerror = () => ok([]); }); } catch { return []; } }
  async function saveClip(c) { const db = await idb(); await new Promise(ok => { const t = db.transaction('voz', 'readwrite'); t.objectStore('voz').put(c); t.oncomplete = ok; }); }
  async function delClip(id) { const db = await idb(); await new Promise(ok => { const t = db.transaction('voz', 'readwrite'); t.objectStore('voz').delete(id); t.oncomplete = ok; }); }
  async function loadClip(c) { try { const a = await c.blob.arrayBuffer(); return await new Promise((ok, ko) => ac.decodeAudioData(a, ok, ko)); } catch { return null; } }

  // ------------------------------------------------ corneta (sintetizada: corneta natural en Do, sin pistones)
  let ac = null, master = null, playing = false, loopT = null;
  const NOTE = { G3: 196, C4: 261.63, E4: 329.63, G4: 392, C5: 523.25, E5: 659.25, G5: 783.99 };
  function unlock() {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0); } catch {}
    try { if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(''); speechSynthesis.speak(u); } } catch {}
  }
  function brass(f, t, dur, vol = .35) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(), vib = ac.createOscillator(), vg = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = f; o2.frequency.value = f * 1.002;
    vib.frequency.value = 5.5; vg.gain.value = f * .006; vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(f * 6, t + .05); lp.frequency.linearRampToValueAtTime(f * 3.5, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .025); g.gain.setValueAtTime(vol * .85, t + Math.max(.03, dur - .06)); g.gain.linearRampToValueAtTime(0, t + dur);
    const m2 = ac.createGain(); m2.gain.value = .35;
    o.connect(lp); o2.connect(m2); m2.connect(lp); lp.connect(g); g.connect(master);
    [o, o2, vib].forEach(x => { x.start(t); x.stop(t + dur + .02); });
  }
  // Toque original de estilo diana: arpegios rápidos de la corneta, frase alta, cierre largo
  const CALL = [
    ['G4', 1], ['C5', 1], ['E5', 1], ['G5', 3], ['E5', 1], ['C5', 1], ['E5', 3],
    ['G4', 1], ['C5', 1], ['E5', 1], ['G5', 2], ['G5', 1], ['E5', 1], ['C5', 3],
    ['E5', 1], ['E5', 1], ['G5', 2], ['E5', 1], ['C5', 1], ['G4', 2], ['C5', 1], ['E5', 1], ['G5', 3],
    ['G5', 1], ['E5', 1], ['C5', 1], ['G4', 1], ['C5', 1], ['E5', 1], ['C5', 5],
  ];
  function bugle(times = 2) {
    if (!ac) unlock();
    master = master || (() => { const m = ac.createGain(); m.gain.value = .9; const c = ac.createDynamicsCompressor(); m.connect(c); c.connect(ac.destination); return m; })();
    const beat = .13; let t = ac.currentTime + .1;
    for (let k = 0; k < times; k++) { for (const [n, b] of CALL) { brass(NOTE[n], t, b * beat * .92); t += b * beat; } t += .5; }
    return (t - ac.currentTime) * 1000;
  }
  function say(text, cb) {
    if (!('speechSynthesis' in window)) return cb && cb();
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'es-ES'; u.rate = 1.05; u.pitch = .7; u.volume = 1;
      const v = speechSynthesis.getVoices().filter(x => /^es(-|_)ES/i.test(x.lang)); u.voice = v.find(x => /male|hombre|jorge|pablo|alvaro|enrique|diego/i.test(x.name)) || v[0] || null;
      u.onend = () => cb && cb(); u.onerror = () => cb && cb(); speechSynthesis.speak(u); } catch { cb && cb(); }
  }
  async function sequence(text, voice) {
    playing = true; if (!ac) unlock();
    const mine = await myClips();
    const own = !snoozed && mine.length ? mine[dayNo() % mine.length] : null;
    const [horn, v] = await Promise.all([load('corneta'), own ? loadClip(own) : voice ? load(voice) : null]);
    const hornThen = cb => horn ? playBuf(horn, cb) : (loopT = setTimeout(cb, bugle(1) + 300));
    const speak = cb => v ? playBuf(v, cb) : say(text, cb);
    (function step() {
      if (!playing) return;
      hornThen(() => { if (!playing) return; loopT = setTimeout(() => { if (!playing) return; speak(() => { if (playing) loopT = setTimeout(step, 1500); }); }, 400); });
    })();
  }
  async function shout(voice, text) { if (!ac) unlock(); const v = await load(voice); v ? playBuf(v) : say(text); }
  function stop() { playing = false; clearTimeout(loopT); try { cur && cur.stop(); } catch {} try { speechSynthesis.cancel(); } catch {} try { master && master.disconnect(); master = null; } catch {} }

  // ------------------------------------------------ programación
  let api = null; // { get(), set(alarm), name(), onStart() }
  const DAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const cfg = () => Object.assign({ on: false, time: '07:00', days: [0, 1, 2, 3, 4] }, api.get() || {});
  function nextRing(c = cfg(), from = new Date()) {
    if (!c.on || !c.days.length) return null;
    const [h, m] = c.time.split(':').map(Number);
    for (let i = 0; i < 8; i++) { const d = new Date(from); d.setDate(d.getDate() + i); d.setHours(h, m, 0, 0); const wd = (d.getDay() + 6) % 7; if (d > from && c.days.includes(wd)) return d; }
    return null;
  }
  const fmtNext = d => { if (!d) return 'Sin diana'; const now = new Date(); const t = d.toTimeString().slice(0, 5); const same = d.toDateString() === now.toDateString(); const tom = new Date(now); tom.setDate(tom.getDate() + 1);
    return (same ? 'Hoy' : d.toDateString() === tom.toDateString() ? 'Mañana' : ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][d.getDay()]) + ' a las ' + t; };

  // ------------------------------------------------ modo mesilla
  let wake = null, tick = null, ringAt = null, snoozed = 0;
  async function keepAwake() { try { wake = await navigator.wakeLock?.request('screen'); } catch {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !$('mesilla').hidden) keepAwake(); });
  function mesilla() {
    unlock(); keepAwake(); snoozed = 0; ringAt = nextRing();
    ['corneta', clip('w', pickI(WAKE)), clip('ok', 0), clip('s', pickI(SNOOZE, 1)), clip('a', 0)].forEach(load);
    if (!ringAt) { api.toast('Activa la diana y elige días primero'); return settings(); }
    const el = $('mesilla'); el.hidden = false; document.body.style.overflow = 'hidden';
    try { document.documentElement.requestFullscreen?.(); } catch {}
    const draw = () => {
      const now = new Date();
      el.innerHTML = `<div class="ms-clock">${now.toTimeString().slice(0, 5)}</div>
        <div class="ms-next">Diana: ${esc(fmtNext(ringAt))}</div>
        <p class="ms-tip">Deja el móvil enchufado y con esta pantalla abierta. Si la cierras o bloqueas el móvil, la diana no sonará.</p>
        <button class="btn ghost" id="msOut">Salir del modo mesilla</button>`;
      $('msOut').onclick = closeMesilla;
      if (now >= ringAt) ring();
    };
    draw(); clearInterval(tick); tick = setInterval(() => { if (!playing) draw(); }, 5000);
  }
  function closeMesilla() { stop(); clearInterval(tick); try { wake?.release(); } catch {} try { document.fullscreenElement && document.exitFullscreen(); } catch {} $('mesilla').hidden = true; document.body.style.overflow = ''; }
  function ring(test) {
    clearInterval(tick);
    const wi = snoozed ? (snoozed - 1) % AGAIN.length : pickI(WAKE);
    const text = snoozed ? AGAIN[wi] : WAKE[wi];
    const voice = clip(snoozed ? 'a' : 'w', wi);
    const el = test ? $('mesilla') : $('mesilla'); el.hidden = false; document.body.style.overflow = 'hidden';
    el.innerHTML = `<div class="ms-ring"><div class="eyebrow">Toque de diana</div><div class="ms-clock">${new Date().toTimeString().slice(0, 5)}</div>
      <q class="ms-say">${esc(text)}</q>
      <button class="btn gold ms-big" id="msOk">¡A la orden!</button>
      ${test ? '' : '<button class="btn ghost" id="msSnooze">5 minutos más</button>'}</div>`;
    sequence(text, voice);
    setTimeout(() => { if (playing) stop(); }, 5 * 60000);
    $('msOk').onclick = () => {
      stop();
      if (test) return closeMesilla();
      shout(clip('ok', 0), OK_LINE);
      el.innerHTML = `<div class="ms-ring"><div class="eyebrow">Buenos días</div><q class="ms-say">${esc(OK_LINE)}</q><p style="color:#C8975A;font-weight:700">Hoy toca ${esc(api.today())}.</p>
        <button class="btn gold ms-big" id="msGo">Ver la instrucción de hoy</button><button class="btn ghost" id="msBack">Seguir en modo mesilla</button></div>`;
      $('msGo').onclick = () => { closeMesilla(); api.onStart(); };
      $('msBack').onclick = () => { snoozed = 0; ringAt = nextRing(cfg(), new Date(Date.now() + 60000)); mesilla(); };
    };
    $('msSnooze')?.addEventListener('click', () => {
      stop(); snoozed++; const si = pickI(SNOOZE, snoozed); const t = SNOOZE[si]; shout(clip('s', si), t);
      ringAt = new Date(Date.now() + 5 * 60000);
      setTimeout(() => { $('mesilla').hidden = false; tick = setInterval(() => { if (!playing) { const now = new Date(); if (now >= ringAt) ring(); else { const c = $('mesilla').querySelector('.ms-clock'); if (c) c.textContent = now.toTimeString().slice(0, 5); } } }, 5000);
        $('mesilla').innerHTML = `<div class="ms-clock">${new Date().toTimeString().slice(0, 5)}</div><div class="ms-next">Vuelvo a las ${ringAt.toTimeString().slice(0, 5)}</div><q class="ms-say">${esc(t)}</q><button class="btn ghost" id="msOut">Salir del modo mesilla</button>`;
        $('msOut').onclick = closeMesilla; }, 200);
    });
  }

  // ------------------------------------------------ ajustes
  function settings() {
    const c = cfg();
    const b = api.sheet(`<div class="eyebrow">Diana del Sargento</div><h2>Despertador</h2>
      <p class="soft">Toque de corneta y el Sargento te despierta con una frase distinta cada día.</p>
      <div class="between"><label for="dOn">Diana activada</label><input id="dOn" type="checkbox" ${c.on ? 'checked' : ''} style="width:26px;min-height:26px"></div>
      <div class="field"><label for="dTime">Hora</label><input id="dTime" type="time" value="${esc(c.time)}"></div>
      <div class="field"><label>Días</label><div class="chips" id="dDays">${DAYS.map((d, i) => `<button type="button" class="chip${c.days.includes(i) ? ' on' : ''}" data-d="${i}" aria-pressed="${c.days.includes(i)}">${d}</button>`).join('')}</div></div>
      <div class="note">Para que suene, por la noche pulsa «Modo mesilla» y deja el móvil enchufado con Instrucción abierta. Con el móvil bloqueado o la app cerrada una web no puede sonar.</div>
      <div class="actions"><button class="btn primary" id="dSave">Guardar</button><button class="btn ghost" id="dTest">Probar diana</button></div>
      <div class="field" style="border-top:1px solid var(--line);padding-top:14px"><label>Tu propio Sargento</label>
        <p class="soft small">Graba a alguien gritando órdenes de verdad (tú, un amigo…). Si hay grabaciones, la diana usa una distinta cada día en lugar de la voz del Sargento. Se guardan solo en este móvil.</p>
        <div id="dClips" class="exlist"></div>
        <button class="btn gold" id="dRec">🎙 Grabar una orden</button></div>`);
    const paintClips = async () => {
      const L = await myClips(); const box = b.querySelector('#dClips'); if (!box) return;
      box.innerHTML = L.length ? L.map((c, i) => `<li><span>Orden ${i + 1} · ${Math.round(c.secs || 0)} s</span><span><button class="btn link" data-play="${c.id}">Oír</button> · <button class="btn link" data-del="${c.id}">Borrar</button></span></li>`).join('') : '<li><span class="soft">Aún no hay grabaciones.</span></li>';
      box.querySelectorAll('[data-play]').forEach(x => x.onclick = async () => { unlock(); const c = L.find(z => z.id === x.dataset.play); playBuf(await loadClip(c)); });
      box.querySelectorAll('[data-del]').forEach(x => x.onclick = async () => { await delClip(x.dataset.del); paintClips(); });
    };
    paintClips();
    let rec = null, t0 = 0;
    b.querySelector('#dRec').onclick = async () => {
      const btn = b.querySelector('#dRec');
      if (rec) { rec.stop(); return; }
      try {
        const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const parts = []; rec = new MediaRecorder(st); rec.ondataavailable = e => parts.push(e.data);
        rec.onstop = async () => { st.getTracks().forEach(x => x.stop()); const blob = new Blob(parts, { type: rec.mimeType || 'audio/webm' }); const secs = (Date.now() - t0) / 1000; rec = null; btn.textContent = '🎙 Grabar otra orden';
          if (secs > 0.6) { await saveClip({ id: Date.now().toString(36), blob, secs, at: Date.now() }); api.toast('Orden guardada ✓'); } paintClips(); };
        t0 = Date.now(); rec.start(); btn.textContent = '⏹ Parar (grabando…)';
        setTimeout(() => rec && rec.state === 'recording' && rec.stop(), 15000);
      } catch { api.toast('No se pudo usar el micrófono'); }
    };
    b.querySelector('#dDays').onclick = e => { const x = e.target.closest('.chip'); if (!x) return; x.classList.toggle('on'); x.setAttribute('aria-pressed', x.classList.contains('on')); };
    b.querySelector('#dSave').onclick = () => {
      const days = [...b.querySelectorAll('#dDays .chip.on')].map(x => +x.dataset.d);
      api.set({ on: b.querySelector('#dOn').checked, time: b.querySelector('#dTime').value || '07:00', days }); api.close(); api.render();
      api.toast(b.querySelector('#dOn').checked ? 'Diana: ' + fmtNext(nextRing()) : 'Diana apagada');
    };
    b.querySelector('#dTest').onclick = () => { unlock(); api.close(); ring(true); };
  }
  function card() {
    const c = cfg(), n = nextRing(c);
    return `<div class="card"><div class="between"><div><div class="eyebrow">Diana</div><h2>${c.on ? esc(fmtNext(n)) : 'Despertador apagado'}</h2></div><span class="pill gold">🎺</span></div>
      <p class="soft small">${c.on ? 'Toque de corneta y la voz del Sargento. Por la noche, deja el móvil en modo mesilla.' : 'Que te despierte el Sargento con toque de diana.'}</p>
      <div class="actions">${c.on ? '<button class="btn primary" id="dMes">Modo mesilla</button>' : ''}<button class="btn ghost" id="dSet">${c.on ? 'Ajustar' : 'Activar diana'}</button></div></div>`;
  }
  function wire() { $('dMes')?.addEventListener('click', mesilla); $('dSet')?.addEventListener('click', settings); }
  window.Diana = { init(a) { api = a; }, card, wire, settings, mesilla, ring };
})();
