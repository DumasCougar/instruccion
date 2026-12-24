// Instrucción · retos («¡Lo dudo, soldado!») y galón de honor
'use strict';
const HONOR_FROM = '2026-12-21';   // semana en la que el móvil empezó a contar repeticiones
const DUEL_POINTS = 15;
// ------------------------------------------------------------------ galón de honor
/** Parte verificada (contada por el móvil o con GPS) de lo hecho en las últimas cuatro semanas. null si aún no hay bastante. */
function honorOf(m) {
  if (!board?.duels && !Object.values(boards).some(b => b.duels)) return null;
  let all = 0, ok = 0; const from = addDays(mondayOf(todayIso()), -21);
  Object.entries(m.weeks || {}).forEach(([w, s]) => {
    if (w < from || w < HONOR_FROM) return;
    REPS.forEach(k => { all += (s[k] || 0) * POINTS[k]; ok += Math.min(s['v_' + k] || 0, s[k] || 0) * POINTS[k]; });
    ['walk', 'run', 'bike'].forEach(k => { const p = (s[k] || 0) * POINTS[k]; all += p; ok += p; });
  });
  if (all < 3) return null;
  const pct = Math.round(ok / all * 100);
  return { pct, c: pct >= 90 ? 'oro' : pct >= 60 ? 'plata' : pct >= 30 ? 'bronce' : '' };
}
const GAL = { oro: '#C8975A', plata: '#8E99AB', bronce: '#9A5B34' };
/** El avatar con su galón. */
function badged(m) {
  const h = honorOf(m); if (!h?.c) return face(m);
  return `<span class="avw">${face(m)}<svg class="gal" viewBox="0 0 20 20" role="img" aria-label="Galón de ${h.c}"><circle cx="10" cy="10" r="10" fill="#fff"/><circle cx="10" cy="10" r="8.6" fill="${GAL[h.c]}"/><path d="M5.4 9.6 10 6l4.6 3.6M5.4 13.4 10 9.8l4.6 3.6" fill="none" stroke="#fff" stroke-width="1.9"/></svg></span>`;
}
const honorText = m => { const h = honorOf(m); return h ? `<small class="hon">${h.pct} % verificado</small>` : ''; };
const HONOR_HELP = '<h3 style="margin-top:16px">Galón de honor</h3><p class="soft small">Es la parte de tus repeticiones y kilómetros de las últimas cuatro semanas que ha contado el móvil o el GPS. Bronce desde el 30 %, plata desde el 60 % y oro desde el 90 %. Los kilómetros en cinta ni suman ni restan. No cambia los puntos: solo dice cuánto se puede fiar de ti la unidad.</p>';

// ------------------------------------------------------------------ retos
const memberOf = (bd, id) => bd.members.find(m => m.id === id);
const firstName = m => m ? esc(m.name.split(' ')[0]) : 'Alguien';
const KM = { walk: 'de marcha', run: 'corriendo', bike: 'en bici' };
const isKm = d => !!KM[d.metric];
const amount = d => isKm(d) ? `${d.target} km ${KM[d.metric]}` : `${d.target} ${METRICS[d.metric].t.toLowerCase()}`;
const leftText = d => { const h = (d.until * 1000 - Date.now()) / 36e5; return h <= 0 ? 'se acaba el plazo' : h < 1 ? 'queda menos de 1 hora' : `quedan ${Math.floor(h)} h`; };
/** El reto abierto contra ti, en cualquiera de tus unidades. */
function myDuel() {
  for (const bd of Object.values(boards)) { const me = bd.members?.find(m => m.me); const d = me && bd.duels?.find(x => x.to === me.id && x.state === 'open' && x.until * 1000 > Date.now()); if (d && store.get(gKey('duelSent'), null)?.id !== d.id) return { d, bd }; }
  return null;
}
function duelBanner() {
  const x = myDuel(); if (!x) return '';
  return `<div class="card duel"><div class="eyebrow">¡Lo dudo, soldado!</div><h2>${firstName(memberOf(x.bd, x.d.from))} te reta: ${amount(x.d)}</h2>
    <p class="soft">${isKm(x.d) ? `Hazlos con GPS; puedes sumarlos en varias salidas. Llevas ${es(x.d.have || 0)} de ${x.d.target} km.` : 'Hazlas seguidas y que las cuente el móvil.'} Si lo demuestras, +${DUEL_POINTS} puntos. Si dejas pasar el plazo, −${DUEL_POINTS}. ${leftText(x.d)[0].toUpperCase() + leftText(x.d).slice(1)}.</p>
    <button class="btn primary wide" id="duGo">${isKm(x.d) ? { walk: 'Empezar la marcha', run: 'Empezar a correr', bike: 'Empezar la salida' }[x.d.metric] : 'Demostrarlo'}</button><button class="btn link" data-duhelp>Cómo funciona</button></div>`;
}
// ------------------------------------------------------------------ «Al fallo»: quién hace más
const metricName = k => METRICS[k].t.toLowerCase();
const mineOf = (bd, v) => { const me = bd.members?.find(m => m.me)?.id; return v.from === me ? { done: v.fromDone, n: v.fromN, on: v.toN, foe: v.to } : v.to === me ? { done: v.toDone, n: v.toN, on: v.fromN, foe: v.from } : null; };
const vsSent = () => store.get(gKey('vsSent'), []);
/** El «Al fallo» en el que te falta hacer tu serie. */
function myVersus() {
  for (const bd of Object.values(boards)) { const v = bd.versus?.find(x => x.state === 'open' && x.until * 1000 > Date.now() && mineOf(bd, x) && !mineOf(bd, x).done && !vsSent().some(s => s.id === x.id)); if (v) return { v, bd, me: mineOf(bd, v) }; }
  return null;
}
const vsPoints = (n, o) => n == null ? -15 : o == null || n > o ? 15 : n === o ? 10 : 5;
const signed = n => (n < 0 ? '−' : '+') + Math.abs(n);
function versusBanner() {
  const x = myVersus(); if (!x) return ''; const mine = x.v.from !== x.me.foe, left = leftText(x.v);
  return `<div class="card duel"><div class="eyebrow">Al fallo</div><h2>${firstName(memberOf(x.bd, x.me.foe))} contra ti: ${metricName(x.v.metric)}</h2>
    <p class="soft">Una serie hasta que no puedas más, contada por el móvil. Gana quien haga más. ${left[0].toUpperCase() + left.slice(1)}.</p>
    <div class="actions"><button class="btn primary" id="vsGo">Hacer mi serie</button>${mine ? '' : '<button class="btn ghost" id="vsNo">Rechazar</button>'}</div><button class="btn link" data-duhelp>Cómo funciona</button></div>`;
}
function versusLine(v) {
  const a = memberOf(board, v.from), b = memberOf(board, v.to); if (!a || !b) return '';
  const nm = m => m.me ? 'Tú' : firstName(m), mark = (n, o) => n == null ? 'no se presentó' : `${n} (${signed(vsPoints(n, o))})`;
  const st = v.state === 'no' ? 'rechazado' : v.state === 'open' ? leftText(v) : v.fromN === v.toN && v.fromN != null ? 'empate' : v.fromN == null && v.toN == null ? 'nadie se presentó' : (w => w.me ? 'ganas tú' : 'gana ' + firstName(w))(vsPoints(v.fromN, v.toN) === 15 ? a : b);
  const sub = v.state === 'end' ? `${nm(a)}: ${mark(v.fromN, v.toN)} · ${nm(b)}: ${mark(v.toN, v.fromN)}`
    : v.state === 'no' ? 'Sin puntos para nadie' : v.fromDone || v.toDone ? `Falta ${v.fromDone ? nm(b).replace('Tú', 'tu serie') : nm(a).replace('Tú', 'tu serie')}` : 'Faltan los dos';
  return `<li><span><b>${nm(a)}</b> contra <b>${b.me ? 'ti' : nm(b)}</b>, ${metricName(v.metric)} al fallo<br><small class="soft">${sub}</small></span><span>${st}</span></li>`;
}
function versusSheet() {
  const L = board.members.filter(m => !m.me); let who = L.length === 1 ? L[0].id : '', what = '';
  const b = openSheet(`<h2>Al fallo</h2><p class="soft">Los dos hacéis una serie hasta no poder más, cada uno cuando quiera en 48 horas. Gana quien haga más.</p>
    ${D.profile.soft ? '<div class="note">En tu cuestionario de salud marcaste algo a tener en cuenta. Ir al fallo es exigente: consúltalo antes con tu médico.</div>' : ''}
    <div class="field"><label>¿Contra quién?</label><div class="chips" id="vW">${L.map(m => `<button class="chip${m.id === who ? ' on' : ''}" data-v="${esc(m.id)}">${firstName(m)}</button>`).join('')}</div></div>
    <div class="field"><label>¿A qué?</label><div class="chips" id="vM">${REPS.map(k => `<button class="chip" data-v="${k}">${METRICS[k].t}</button>`).join('')}</div></div>
    <button class="btn primary wide" id="vOk">Lanzar el reto</button>`);
  const pick = (id, f) => { b.querySelector(id).onclick = e => { const c = e.target.closest('.chip'); if (!c) return; b.querySelectorAll(id + ' .chip').forEach(x => x.classList.toggle('on', x === c)); f(c.dataset.v); }; };
  pick('#vW', v => { who = v; }); pick('#vM', v => { what = v; });
  b.querySelector('#vOk').onclick = async e => {
    if (!who || !what) return toast(who ? 'Elige el ejercicio' : 'Elige contra quién');
    e.target.disabled = true;
    try { await cloud.rpc('instr_versus_new', { g: grp.id, p_to: who, p_metric: what }); } catch (err) { e.target.disabled = false; return toast(err.message, 5000); }
    const s = openSheet(`<h2>Reto lanzado</h2><p class="soft">A ${esc(memberOf(board, who).name)} le saldrá al abrir Instrucción. Tú también tienes 48 horas para hacer tu serie.</p><div class="actions"><button class="btn primary" id="duTell">Avisarle</button><button class="btn ghost" id="duOk">Cerrar</button></div>`);
    s.querySelector('#duOk').onclick = closeSheet;
    s.querySelector('#duTell').onclick = () => tellDuel(`Al fallo: tú contra mí, a ${metricName(what)}. Una serie hasta no poder más y gana quien haga más. Tienes 48 horas en Instrucción.`);
    refreshBoard();
  };
}
function playVersus() {
  const x = myVersus(); if (!x) return render(); const { v } = x, name = metricName(v.metric);
  const go = () => startCounter({ k: v.metric, title: 'Al fallo', idle: 10, done: n => {
    if (n) { addVerified(todayIso(), { [v.metric]: n }); save(); } render();
    if (!n) return toast('No he contado ninguna. Prueba con «Más sensible».', 4500);
    const b = openSheet(`<h2>${n} ${name}</h2><p>¿Mando esta serie? Una vez enviada no se cambia. Si el móvil ha contado mal, descarta y repite cuando hayas descansado.</p><div class="actions"><button class="btn primary" id="vsOk">Enviar</button><button class="btn ghost" id="vsBad">Descartar</button></div>`);
    b.querySelector('#vsBad').onclick = closeSheet;
    b.querySelector('#vsOk').onclick = async () => {
      store.set(gKey('vsSent'), [...vsSent(), { id: v.id, n }].slice(-20)); closeSheet(); render();
      toast(await flushVersus() ? 'Serie enviada. Verás la suya cuando los dos hayáis cumplido.' : 'Guardada. Se enviará en cuanto haya conexión.', 4500); refreshBoard();
    };
  } });
  if (!D.profile.soft) return go();
  askSheet('Piénsalo antes', 'En tu cuestionario de salud marcaste algo a tener en cuenta, y una serie al fallo es de lo más exigente que hay. Si no lo has consultado con tu médico, mejor recházalo: no pierdes puntos.', 'Seguir igualmente', () => { closeSheet(); go(); });
}
async function flushVersus() {
  let ok = true;
  for (const s of vsSent().filter(x => !x.ok)) {
    let end = false;
    try { await cloud.rpc('instr_versus_send', { p_id: s.id, n: s.n }); end = true; }
    catch (err) { if (navigator.onLine && /reto/i.test(err.message)) { end = true; toast(err.message, 5000); } else ok = false; }
    if (end) store.set(gKey('vsSent'), vsSent().map(x => x.id === s.id ? { ...x, ok: 1 } : x));
  }
  return ok;
}
/** Avisa una vez de cómo ha acabado cada «Al fallo» tuyo. */
function versusNews(bd) {
  const seen = store.get(gKey('vsSeen'), []);
  for (const v of bd.versus || []) {
    const m = mineOf(bd, v); if (!m || v.state === 'open' || seen.includes(v.id)) continue;
    seen.push(v.id); store.set(gKey('vsSeen'), seen.slice(-40)); const foe = firstName(memberOf(bd, m.foe));
    if (v.state === 'no') { if (v.to === m.foe) toast(`${foe} ha rechazado tu «Al fallo».`, 5000); continue; }
    const p = vsPoints(m.n, m.on);
    toast(m.n == null ? `No te presentaste al fallo contra ${foe}. ${signed(p)} puntos.` : `Al fallo contra ${foe}: ${m.n} a ${m.on ?? 0}. ${p === 15 ? 'Ganas tú' : p === 10 ? 'Empate' : 'Esta vez ganó ' + foe}. ${signed(p)} puntos.`, 6000);
  }
}
/** Resumen de lo que tienes pendiente, para saber si hay que repintar. */
const pendingKey = () => { const d = myDuel()?.d; return [d?.id, d?.have, myVersus()?.v.id].join('|'); };

function duelsCard() {
  if (!board.duels || board.members.length < 2) return '';
  const rest = board.duels.filter(d => d.id !== myDuel()?.d.id), vs = (board.versus || []).filter(v => v.id !== myVersus()?.v.id);
  const line = d => { const a = memberOf(board, d.from), b = memberOf(board, d.to); if (!b) return '';
    const st = d.state === 'ok' ? `lo demostró · +${DUEL_POINTS}` : d.state === 'ko' ? `no respondió · −${DUEL_POINTS}` : leftText(d);
    return `<li><span><b>${b.me ? 'Tú' : firstName(b)}</b>: ${amount(d)}<br><small class="soft">${a?.me ? 'Lo dudaste tú' : 'Lo dudó ' + firstName(a)}</small></span><span>${st}</span></li>`; };
  const spent = [!board.mayDoubt && '«Lo dudo»', board.versus && !board.mayVersus && '«Al fallo»'].filter(Boolean);
  return duelBanner() + versusBanner() + `<div class="card"><div class="eyebrow">Retos</div>
    ${rest.length + vs.length ? `<ul class="exlist">${rest.map(line).join('')}${vs.map(versusLine).join('')}</ul>` : '<p class="soft small">¿No te crees lo que ha apuntado alguien, o quieres que se mueva? Ponle a prueba.</p>'}
    ${board.mayDoubt || board.mayVersus ? `<div class="actions">${board.mayDoubt ? '<button class="btn ghost" id="duNew">¡Lo dudo!</button>' : ''}${board.mayVersus ? '<button class="btn ghost" id="vsNew">Al fallo</button>' : ''}</div>` : ''}
    ${spent.length ? `<p class="soft small">Esta semana ya has lanzado ${spent.join(' y ')}. El lunes tienes más.</p>` : ''}
    ${myDuel() || myVersus() ? '' : '<button class="btn link" data-duhelp>Cómo funciona</button>'}</div>`;
}
function wireDuels() {
  if ($('duGo')) $('duGo').onclick = () => { const x = myDuel(); if (x) proveDuel(x.d); else render(); };
  $('view').querySelectorAll('[data-duhelp]').forEach(b => { b.onclick = duelHelp; });
  if ($('duNew')) $('duNew').onclick = duelSheet;
  if ($('vsNew')) $('vsNew').onclick = versusSheet;
  if ($('vsGo')) $('vsGo').onclick = playVersus;
  if ($('vsNo')) $('vsNo').onclick = () => askSheet('¿Rechazar el reto?', 'No pierdes puntos. La unidad verá que lo has rechazado.', 'Rechazar', async () => { const x = myVersus(); try { if (x) await cloud.rpc('instr_versus_decline', { p_id: x.v.id }); closeSheet(); await refreshBoard(); } catch (err) { toast(err.message, 5000); } });
}
function duelHelp() {
  const li = (a, b) => `<li><b>${a}</b><span>${b}</span></li>`;
  openSheet(`<h2>Los retos</h2><p class="soft">Hay dos. Cada semana puedes lanzar uno de cada en cada unidad; el lunes se renuevan.</p>
    <h3>¡Lo dudo, soldado!</h3><p class="soft small">Alguien de tu unidad tiene que demostrar lo que dice.</p>
    <ol class="duh">${li('Eliges a quién y qué', 'Repeticiones que no te crees, o kilómetros de marcha, carrera o bici.')}
      ${li('Tiene 48 horas', 'El reto le sale al abrir Instrucción. También puedes avisarle tú.')}
      ${li('Lo demuestra', 'Las repeticiones, en una sola serie y contadas por el móvil. Los kilómetros, con GPS y sumando las salidas que quiera; los de cinta no valen.')}
      ${li(`+${DUEL_POINTS} o −${DUEL_POINTS} puntos`, 'Los gana si lo consigue y los pierde si se acaba el plazo. Quien reta ni gana ni pierde.')}</ol>
    <h3>Cuánto se pide en «Lo dudo»</h3><p class="soft small">Lo calcula la app, no quien reta.</p>
    <p class="soft small"><b>Repeticiones:</b> unas 3 de cada 10 de las que no estaban verificadas en su mejor día de los últimos 7. Si te las cuenta el móvil, nadie puede dudar de ellas.</p>
    <p class="soft small"><b>Kilómetros:</b> la mitad de su mejor día del último mes, entre 2 y 8 de marcha, 1 y 5 corriendo, y 5 y 25 en bici. Carrera y bici solo se pueden pedir a quien las ha hecho ese mes.</p>
    <h3>Al fallo</h3><p class="soft small">Uno contra uno, a ver quién hace más.</p>
    <ol class="duh">${li('Eliges rival y ejercicio', 'Sentadillas, flexiones, zancadas, dominadas, burpees o abdominales.')}
      ${li('Una serie cada uno', 'Hasta no poder más, contada por el móvil y cuando quiera cada uno en 48 horas. Si te paras 10 segundos, se acaba.')}
      ${li('Marcas a ciegas', 'Nadie ve la del otro hasta que los dos han cumplido o se acaba el plazo.')}
      ${li('Puntos', 'Quien gana, +15. Quien pierde, +5 por dar la cara. Empate, +10 cada uno. Quien no se presenta, −15.')}
      ${li('Se puede rechazar', 'Quien recibe el reto puede decir que no sin perder puntos.')}</ol>
    <p class="soft small">Nadie puede tener abiertos dos retos del mismo tipo en la misma unidad. Si estás lesionado o malo, no lo hagas: 15 puntos no valen una lesión. Al fallo significa parar cuando ya no te sale bien, no seguir con mala postura.</p>`);
}
function duelSheet() {
  const L = board.members.filter(m => !m.me), opts = m => Object.entries(m.doubt || {});
  const b = openSheet(`<h2>¡Lo dudo, soldado!</h2><p class="soft">Elige a quién y qué dudas. Tendrá 48 horas para demostrarlo. Tienes un reto a la semana.</p>
    ${L.map(m => `<div class="field"><div class="person">${badged(m)}<span>${esc(m.name)}${honorText(m)}</span></div>${
      board.duels.some(d => d.to === m.id && d.state === 'open') ? '<p class="soft small">Ya tiene un reto pendiente.</p>' :
      opts(m).length ? `<div class="chips">${opts(m).map(([k, n]) => `<button class="chip" data-u="${esc(m.id)}" data-k="${k}" data-n="${n}">${amount({ metric: k, target: n })}</button>`).join('')}</div>` : '<p class="soft small">Ahora mismo no hay nada que pedirle.</p>'}</div>`).join('')}`);
  b.querySelectorAll('[data-u]').forEach(x => x.onclick = () => { const m = memberOf(board, x.dataset.u), k = x.dataset.k, what = amount({ metric: k, target: +x.dataset.n });
    askSheet('¿Lanzar el reto?', `${m.name} tendrá que demostrar ${what} en 48 horas. Si lo consigue, gana ${DUEL_POINTS} puntos; si no, los pierde.`, 'Lo dudo', async () => {
      try { await cloud.rpc('instr_doubt', { g: grp.id, p_to: m.id, p_metric: k }); } catch (err) { return toast(err.message, 5000); }
      const s = openSheet(`<h2>Reto lanzado</h2><p class="soft">Le saldrá al abrir Instrucción. Si quieres que se entere ya, avísale tú.</p><div class="actions"><button class="btn primary" id="duTell">Avisarle</button><button class="btn ghost" id="duOk">Cerrar</button></div>`);
      s.querySelector('#duOk').onclick = closeSheet;
      s.querySelector('#duTell').onclick = () => tellDuel(`¡Lo dudo, soldado! Te reto a demostrar ${what} en Instrucción. Tienes 48 horas.`);
      refreshBoard();
    }); });
}
async function tellDuel(text) {
  const url = location.origin + location.pathname;
  try { if (navigator.share) { await navigator.share({ text, url }); return closeSheet(); } } catch (e) { if (e.name === 'AbortError') return; }
  window.open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url), '_blank'); closeSheet();
}
function proveDuel(d) {
  if (d.metric === 'run') { const t = todayPlan(); return startSession('run', t?.kind === 'run' ? t : null, 0, 'gps'); }
  if (isKm(d)) return goAvanzada(d.metric, null);
  startCounter({ k: d.metric, target: d.target, auto: true, title: 'Demuéstralo', done: async n => {
    if (n) { addVerified(todayIso(), { [d.metric]: n }); save(); }
    if (n < d.target) { render(); return toast(n ? `${n} de ${d.target}. Descansa y vuelve a intentarlo: aún tienes plazo.` : 'No he contado ninguna. Prueba con «Más sensible».', 5000); }
    store.set(gKey('duelSent'), { id: d.id, n }); render();
    toast(await flushDuel() ? `Demostrado. +${DUEL_POINTS} puntos y a callar bocas.` : 'Demostrado. Se enviará en cuanto haya conexión.', 5000);
    refreshBoard();
  } });
}
/** Envía el reto superado; si no hay red, se queda guardado y se reintenta. */
async function flushDuel() {
  const p = store.get(gKey('duelSent'), null); if (!p || p.ok) return true;
  try { await cloud.rpc('instr_prove', { p_id: p.id, n: p.n }); store.set(gKey('duelSent'), { id: p.id, ok: 1 }); return true; }
  catch (err) { if (navigator.onLine && /reto/i.test(err.message)) { store.set(gKey('duelSent'), { id: p.id, ok: 1 }); toast(err.message, 5000); } return false; }
}
