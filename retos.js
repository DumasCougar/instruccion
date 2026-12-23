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
const HONOR_HELP = '<h3 style="margin-top:16px">Galón de honor</h3><p class="soft small">Es la parte de tus repeticiones y kilómetros de las últimas cuatro semanas que ha contado el móvil o el GPS. Bronce desde el 30 %, plata desde el 60 % y oro desde el 90 %. No cambia los puntos: solo dice cuánto se puede fiar de ti la unidad.</p>';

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
function duelsCard() {
  if (!board.duels || board.members.length < 2) return '';
  const rest = board.duels.filter(d => d.id !== myDuel()?.d.id);
  const line = d => { const a = memberOf(board, d.from), b = memberOf(board, d.to); if (!b) return '';
    const st = d.state === 'ok' ? `lo demostró · +${DUEL_POINTS}` : d.state === 'ko' ? `no respondió · −${DUEL_POINTS}` : leftText(d);
    return `<li><span><b>${b.me ? 'Tú' : firstName(b)}</b>: ${amount(d)}<br><small class="soft">${a?.me ? 'Lo dudaste tú' : 'Lo dudó ' + firstName(a)}</small></span><span>${st}</span></li>`; };
  return duelBanner() + `<div class="card"><div class="eyebrow">Retos</div>
    ${rest.length ? `<ul class="exlist">${rest.map(line).join('')}</ul>` : '<p class="soft small">¿No te crees lo que ha apuntado alguien, o quieres que se mueva? Ponle a prueba.</p>'}
    ${board.mayDoubt ? '<button class="btn ghost wide" id="duNew">¡Lo dudo, soldado!</button>' : '<p class="soft small">Ya has gastado tu reto de esta semana. El lunes tienes otro.</p>'}
    ${myDuel() ? '' : '<button class="btn link" data-duhelp>Cómo funciona</button>'}</div>`;
}
function wireDuels() {
  if ($('duGo')) $('duGo').onclick = () => { const x = myDuel(); if (x) proveDuel(x.d); else render(); };
  $('view').querySelectorAll('[data-duhelp]').forEach(b => { b.onclick = duelHelp; });
  if ($('duNew')) $('duNew').onclick = duelSheet;
}
function duelHelp() {
  const li = (a, b) => `<li><b>${a}</b><span>${b}</span></li>`;
  openSheet(`<h2>¡Lo dudo, soldado!</h2><p class="soft">Pon a prueba a alguien de tu unidad. Tienes un reto a la semana en cada unidad; el lunes se renueva.</p>
    <ol class="duh">${li('Eliges a quién y qué', 'Repeticiones que no te crees, o kilómetros de marcha, carrera o bici.')}
      ${li('Tiene 48 horas', 'El reto le sale al abrir Instrucción. También puedes avisarle tú.')}
      ${li('Lo demuestra', 'Las repeticiones, en una sola serie y contadas por el móvil. Los kilómetros, con GPS y sumando las salidas que quiera.')}
      ${li(`+${DUEL_POINTS} o −${DUEL_POINTS} puntos`, 'Los gana si lo consigue y los pierde si se acaba el plazo. Quien reta ni gana ni pierde.')}</ol>
    <h3>Cuánto se pide</h3><p class="soft small">Lo calcula la app, no quien reta.</p>
    <p class="soft small"><b>Repeticiones:</b> unas 3 de cada 10 de las que no estaban verificadas en su mejor día de los últimos 7. Si te las cuenta el móvil, nadie puede dudar de ellas.</p>
    <p class="soft small"><b>Kilómetros:</b> la mitad de su mejor día del último mes, entre 2 y 8 de marcha, 1 y 5 corriendo, y 5 y 25 en bici. Carrera y bici solo se pueden pedir a quien las ha hecho ese mes.</p>
    <p class="soft small">Nadie puede tener dos retos abiertos a la vez en la misma unidad. Si estás lesionado o malo, no lo hagas: 15 puntos no valen una lesión.</p>`);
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
  if (d.metric === 'run') { const t = todayPlan(); return startSession('run', t?.kind === 'run' ? t : null); }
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
