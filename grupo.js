// Instrucción · grupos: se conectan igual que los hogares de Rancho (código de 6 letras o enlace) y compiten entre sí
'use strict';
// u: r = repeticiones, s = segundos, km = kilómetros, d = días seguidos
const METRICS = {
  streak: { t: 'Días seguidos', u: 'd' },
  squat: { t: 'Sentadillas', u: 'r' },
  push: { t: 'Flexiones', u: 'r' },
  lunge: { t: 'Zancadas', u: 'r' },
  pull: { t: 'Dominadas', u: 'r' },
  burpee: { t: 'Burpees', u: 'r' },
  abs: { t: 'Abdominales', u: 'r' },
  plank: { t: 'Plancha', u: 's' },
  walk: { t: 'Marcha', u: 'km' },
  run: { t: 'Carrera', u: 'km' },
  bike: { t: 'Bici', u: 'km' },
  tread: { t: 'Cinta', u: 'km' },
  box: { t: 'Fit Boxing', u: 'a' },
  boxs: { t: 'Puntuación en Fit Boxing', u: 'n' },
};
const REPS = Object.keys(METRICS).filter(k => METRICS[k].u === 'r');
const RIVAL = Object.keys(METRICS).filter(k => k !== 'boxs');   // la puntuación del saco es solo entre quienes van a clase
const PERIODS = { week: 'Esta semana', month: 'Este mes', all: 'Siempre' };
const MARK_DAYS = 14;   // días que se guardan en el móvil; lo anterior ya está en la base de datos
const es = n => (Math.round(n * 10) / 10).toLocaleString('es-ES');
const fmtMark = (k, v) => { const u = METRICS[k].u; return u === 'a' ? roundsText(v) : u === 'd' ? `${v} ${v === 1 ? 'día' : 'días'}` : u === 'km' ? es(v) + ' km' : u === 's' ? (v >= 60 ? `${Math.floor(v / 60)} min${v % 60 ? ' ' + Math.round(v % 60) + ' s' : ''}` : Math.round(v) + ' s') : es(v); };

// ------------------------------------------------------------------ marcas propias
/** A qué marca suma un ejercicio de la sesión y cuántas veces (los que van por pierna cuentan doble). */
function metricOf(n) {
  if (/sentadilla/i.test(n)) return ['squat', /búlgara/i.test(n) ? 2 : 1];
  if (/flexión/i.test(n)) return ['push', 1];
  if (/zancada/i.test(n)) return ['lunge', 1];
  if (/dominada/i.test(n)) return ['pull', 1];
  if (/burpee/i.test(n)) return ['burpee', 1];
  if (/^plancha/i.test(n)) return ['plank', 1];
  return null;
}
/** Lo contado en la sesión guiada. byTime = las pone el usuario; ver = contadas por el móvil; top = las que daba tiempo a hacer. */
function countSession(p) {
  const got = {}, byTime = {}, ver = {}, secs = {}, top = {};
  p.s.steps.forEach((st, i) => {
    if (!st.p || !p.doneSteps.has(i)) return;
    const m = metricOf(st.n); if (!m) return; const k = m[0], c = p.cnt[i];
    if (k === 'plank') { got.plank = (got.plank || 0) + (st.t || 0); return; }
    if (c !== undefined) { got[k] = (got[k] || 0) + c; ver[k] = (ver[k] || 0) + c; }
    else if (st.r) got[k] = (got[k] || 0) + st.r * m[1];
    else byTime[k] = 1;
    secs[k] = (secs[k] || 0) + (st.t || Math.min(p.secs[i] || 0, st.r * 6));
  });
  Object.keys(secs).forEach(k => { top[k] = Math.max(got[k] || 0, Math.floor(secs[k] / MIN_REP[k])); });
  return { got, byTime, ver, top };
}
/** Guarda las repeticiones de la sesión sin pasar de lo creíble. Devuelve en qué se había pasado, si es el caso. */
function saveCounted(c, vals) {
  let over = ''; const o = { plank: c.got.plank || 0 }, ver = {};
  Object.entries(vals).forEach(([k, n]) => { if (k === 'plank') return; const top = c.top[k] || 0; if (n > top) over = METRICS[k].t.toLowerCase(); o[k] = Math.min(n, top); });
  Object.entries(c.ver).forEach(([k, n]) => { ver[k] = Math.min(n, o[k] ?? n); o[k] = (o[k] ?? n) - ver[k]; });
  addMarks(todayIso(), o); addVerified(todayIso(), ver);
  return over;
}
function addMarks(day, o) {
  D.marks = D.marks || {}; const m = D.marks[day] = D.marks[day] || {};
  Object.entries(o).forEach(([k, v]) => { if (v > 0) m[k] = (m[k] || 0) + v; });
  if (!Object.keys(m).length) delete D.marks[day];
}
/** Lo que se hizo un día: marcas apuntadas + km del registro. null si no hizo nada. */
function dayStats(day) {
  const s = Object.assign({}, D.marks?.[day]); let act = Object.values(s).some(v => v > 0);
  D.log.forEach(l => { if (l.d !== day) return; act = true; if (l.km && ['walk', 'run', 'bike'].includes(l.kind)) { const k = l.src === 'cinta' ? 'tread' : l.kind; s[k] = Math.round(((s[k] || 0) + l.km) * 100) / 100; } });
  Object.entries(D.ver?.[day] || {}).forEach(([k, n]) => { const v = Math.min(n, s[k] || 0); if (v > 0) s['v_' + k] = v; });
  return act ? s : null;
}
function repsFields(vals, hint) {
  return Object.keys(vals).map(k => `<div class="markrow"><label for="mk_${k}">${METRICS[k].t}</label><input id="mk_${k}" data-mk="${k}" type="number" inputmode="numeric" min="0" max="5000" value="${vals[k] || ''}" placeholder="${hint || 0}"></div>`).join('');
}
const readReps = root => { const o = {}; root.querySelectorAll('[data-mk]').forEach(i => { o[i.dataset.mk] = clamp(Math.round(+i.value) || 0, 0, 5000); }); return o; };
function marksSheet(day = todayIso()) {
  const cur = D.marks?.[day] || {}, ver = D.ver?.[day] || {}; const yest = addDays(todayIso(), -1);
  const vals = {}; REPS.forEach(k => { vals[k] = cur[k] || 0; });
  const b = openSheet(`<h2>Apuntar a mano</h2>
    <div class="chips"><button class="chip${day !== yest ? ' on' : ''}" data-d="${todayIso()}">Hoy</button><button class="chip${day === yest ? ' on' : ''}" data-d="${yest}">Ayer</button></div>
    <p class="soft small">Pon el total del día. Lo de las sesiones ya está sumado. Lo apuntado a mano no sube tu galón de honor, y te pueden retar a demostrarlo.</p>
    <div>${repsFields(vals).replace(/(<input id="mk_(\w+)"[^>]*>)/g, '$1<button type="button" class="btn ghost" data-plus="$2" aria-label="Sumar 10">+10</button>')}</div>
    <button class="btn primary wide" id="mkOk">Guardar</button>`);
  b.querySelectorAll('[data-d]').forEach(x => x.onclick = () => marksSheet(x.dataset.d));
  b.querySelectorAll('[data-plus]').forEach(x => x.onclick = () => { const i = b.querySelector('#mk_' + x.dataset.plus); i.value = (+i.value || 0) + 10; });
  b.querySelector('#mkOk').onclick = () => {
    const m = Object.assign({}, cur, readReps(b)); Object.keys(ver).forEach(k => { m[k] = Math.max(m[k] || 0, ver[k]); });
    // para apuntar algo hoy tiene que haber dado tiempo a hacerlo desde la última vez
    const need = REPS.reduce((a, k) => a + Math.max(0, (m[k] || 0) - (cur[k] || 0)) * MIN_REP[k], 0), dayStart = new Date(todayIso() + 'T00:00:00').getTime();
    const had = day === todayIso() ? (Date.now() - Math.max(dayStart, D.mkAt || 0)) / 1000 : 7200;
    if (need > had) return toast(day === todayIso() ? `¿Ya? Para eso hacen falta ${minsText(need)} y han pasado ${minsText(Math.max(1, had))} desde lo último.` : 'Ni un batallón entero hace todo eso en un día. Baja la cifra.', 5000);
    if (need && day === todayIso()) D.mkAt = Date.now();
    Object.keys(m).forEach(k => { if (!m[k]) delete m[k]; });
    D.marks = D.marks || {}; if (Object.keys(m).length) D.marks[day] = m; else delete D.marks[day];
    save(); closeSheet(); render(); toast('Repeticiones guardadas ✓');
  };
}
function marksCard() {
  const m = D.marks?.[todayIso()] || {}, ver = D.ver?.[todayIso()] || {}; const has = REPS.filter(k => m[k]);
  return `<div class="card"><div class="eyebrow">Mis repeticiones de hoy</div>
    ${has.length ? `<ul class="exlist">${has.map(k => `<li><span>${METRICS[k].t}</span><span>${es(m[k])}${ver[k] ? ` · ${ver[k] >= m[k] ? '' : es(ver[k]) + ' '}verificadas ✓` : ''}</span></li>`).join('')}</ul>` : '<p class="soft small">¿Flexiones o sentadillas por tu cuenta? Deja que las cuente el móvil y quedan verificadas.</p>'}
    <button class="btn primary wide" id="mkCount">Contar con el móvil</button><button class="btn link" id="mkGo">Apuntar a mano</button></div>`;
}
function wireMarks() { $('mkGo').onclick = () => marksSheet(); $('mkCount').onclick = countSheet; }

// ------------------------------------------------------------------ datos de los grupos
let groups = [], grp = null, board = null, boards = {}, period = 'week';
let groupsReady = false;   // la pestaña aparece cuando la base de datos ya tiene los grupos
const gKey = k => k + '.' + (session?.user?.id || 'x');
function groupsBoot() { period = store.get('period', 'week'); groupsReady = store.get('groupsReady', false); groupTabShow(); }
function groupTabShow() {
  const b = document.querySelector('.tabs [data-tab="grupo"]'); b.hidden = !groupsReady;
  b.parentElement.style.gridTemplateColumns = `repeat(${groupsReady ? 6 : 5},1fr)`;
  if (!groupsReady && tab === 'grupo') tab = 'hoy';
}
function groupsReset() { groups = []; grp = null; board = null; boards = {}; lastSync = ''; }
async function groupsStart() {
  groups = store.get(gKey('groups'), []); grp = groups.find(g => g.id === store.get(gKey('grp'), '')) || groups[0] || null; boards = store.get(gKey('boards'), {}); board = boards[grp?.id] || null; store.set(gKey('board'), null);
  groupTabShow();
  try { await loadGroups(); groupsReady = true; }
  catch (err) { if (/could not find the function|schema cache/i.test(err.message)) groupsReady = false; }
  store.set('groupsReady', groupsReady); groupTabShow();
  if (!groupsReady) return;
  await syncDays(); await flushBox();
  const code = store.get('join', null);
  if (code) { store.set('join', null); return groupJoinSheet(code); }
  if (tab === 'grupo') render();
  await refreshBoard(); if (tab === 'hoy' && $('player').hidden && $('counter').hidden && (myDuel() || myVersus())) render();
}
async function loadGroups() {
  groups = await cloud.rpc('instr_my_groups') || []; store.set(gKey('groups'), groups);
  grp = groups.find(g => g.id === (grp?.id || store.get(gKey('grp'), ''))) || groups[0] || null;
  Object.keys(boards).forEach(id => { if (!groups.some(g => g.id === id)) delete boards[id]; });
  board = boards[grp?.id] || null;
}
function pickGroup(id) { grp = groups.find(g => g.id === id) || grp; store.set(gKey('grp'), grp?.id || null); board = boards[grp?.id] || null; wkOff = 0; }
let lastSync = '', syncing = null;
/** Sube las marcas de las dos últimas semanas; la primera vez en este móvil, también lo antiguo sin pisar nada. */
function syncDays() { return syncing = (syncing || Promise.resolve()).then(syncNow, syncNow); }
async function syncNow() {
  if (!groupsReady || !D?.profile || !session) return;
  const t = todayIso(), days = {};
  for (let i = 0; i < MARK_DAYS; i++) { const d = addDays(t, -i); days[d] = dayStats(d); }
  const js = JSON.stringify([days, D.avatar]); if (js === lastSync) return;
  try {
    if (!store.get(gKey('syncOld'), false)) {
      const old = {}; D.log.forEach(l => { if (!(l.d in days) && l.d < t) old[l.d] = dayStats(l.d); });
      if (Object.keys(old).length) await cloud.rpc('instr_sync', { p_days: old, p_over: false });
      store.set(gKey('syncOld'), true);
    }
    await cloud.rpc('instr_sync', { p_days: days, p_over: true });
    if (Avatar.valid(D.avatar) && store.get(gKey('avatarSent'), '') !== D.avatar) { await cloud.rpc('instr_set_avatar', { p_avatar: D.avatar }); store.set(gKey('avatarSent'), D.avatar); }
    lastSync = js;
  } catch {}
}
let boardJob = null;
/** Si ya se está cargando ese mismo grupo, se espera a esa carga. */
function refreshBoard() {
  if (!grp || !groupsReady) return Promise.resolve();
  const id = grp.id; if (boardJob?.id === id) return boardJob.p;
  const job = { id }; boardJob = job;
  return job.p = fetchBoard(id).finally(() => { if (boardJob === job) boardJob = null; });
}
async function fetchBoard(id) {
  try {
    await syncDays(); await flushBox(); await flushDuel(); await flushVersus();
    const b = await cloud.rpc('instr_board', { g: id, p_today: todayIso() });
    keepBoard(id, b);
    // el resto de tus grupos, para ver de un vistazo cómo vas en cada uno
    await Promise.all(groups.filter(g => g.id !== id).map(async g => { try { keepBoard(g.id, await cloud.rpc('instr_board', { g: g.id, p_today: todayIso() })); } catch {} }));
  } catch (err) { if (/no perteneces/i.test(err.message)) { await loadGroups().catch(() => {}); render(); } else if (!board) toast(navigator.onLine ? err.message : 'Sin conexión: no se puede ver la unidad'); }
}

function keepBoard(id, b) {
  const g = groups.find(x => x.id === id); if (!g || !b) return; const was = myDuel()?.d, key = pendingKey();
  boards[id] = b; Object.assign(g, b.group); if (grp?.id === id) { grp = g; board = b; }
  store.set(gKey('boards'), boards); store.set(gKey('groups'), groups); const quiet = $('player').hidden && $('counter').hidden;
  if (tab === 'grupo' || (tab === 'hoy' && quiet && pendingKey() !== key)) render();
  if (was && isKm(was) && b.duels?.some(d => d.id === was.id && d.state === 'ok')) toast(`Reto superado con GPS. +${DUEL_POINTS} puntos.`, 5000);
  if (quiet) versusNews(b);
}

// ------------------------------------------------------------------ avatares
const face = (m, cls = '') => `<span class="av ${cls}">${Avatar.of(m.me && D?.avatar || m.avatar, m.id)}</span>`;
const myFace = () => Avatar.of(D?.avatar, session?.user?.id);
function avatarSheet(code) {
  let c = code || (Avatar.valid(D.avatar) ? D.avatar : Avatar.auto(session.user.id));
  const b = openSheet(`<h2>Mi avatar</h2><div class="avbig" id="avP"></div>
    <p class="soft small" style="text-align:center">Toca cada parte para ir cambiándola.</p>
    <div class="chips">${Avatar.PARTS.map(([n], i) => `<button class="chip" data-p="${i}">${n}</button>`).join('')}</div>
    <div class="actions"><button class="btn primary" id="avOk">Guardar</button><button class="btn ghost" id="avR">Al azar</button></div>`);
  const draw = () => { b.querySelector('#avP').innerHTML = Avatar.svg(c); }; draw();
  b.querySelectorAll('[data-p]').forEach(x => x.onclick = () => { c = Avatar.cycle(c, +x.dataset.p); draw(); });
  b.querySelector('#avR').onclick = () => { c = Avatar.random(); draw(); };
  b.querySelector('#avOk').onclick = () => { D.avatar = c; save(); closeSheet(); render(); toast('Avatar guardado ✓'); };
}

// ------------------------------------------------------------------ clasificación
const markOf = (m, k) => k === 'streak' ? m.streak : (m[period]?.[k] || 0);
/** Ordenados de más a menos; los empates comparten puesto. */
function ranking(k, bd = board) {
  const L = bd.members.map(m => ({ m, v: markOf(m, k) })).sort((a, b) => b.v - a.v);
  L.forEach((x, i) => { x.pos = i && L[i - 1].v === x.v ? L[i - 1].pos : i + 1; });
  return L;
}
function sargeGroup() {
  if (board.members.length < 2) return 'Un pelotón de uno no compite con nadie. Pasa el código y trae refuerzos.';
  const R = RIVAL.map(k => ({ k, L: ranking(k) })).filter(x => x.L[0].v > 0);
  if (!R.length) return 'Aquí nadie ha hecho nada todavía. El primero que se mueva, manda.';
  const lead = R.filter(x => { const me = x.L.find(y => y.m.me); return me && me.v > 0 && me.pos === 1; });
  if (lead.length === R.length) return 'Vas primero en todo. No te duermas, que vienen por detrás.';
  if (lead.length) return `Mandas en ${lead.slice(0, 2).map(x => METRICS[x.k].t.toLowerCase()).join(' y ')}. Quedan ${R.length - lead.length} por conquistar.`;
  const near = R.map(x => ({ k: x.k, d: x.L[0].v - (x.L.find(y => y.m.me)?.v || 0), top: x.L[0].v })).sort((a, b) => a.d / a.top - b.d / b.top)[0];
  return `Te faltan ${fmtMark(near.k, Math.round(near.d * 10) / 10)} para alcanzar al primero en ${METRICS[near.k].t.toLowerCase()}. ¿A qué esperas?`;
}
/** Cómo vas en un grupo: en cuántas pruebas con marca vas primero. */
function standing(bd) {
  const R = RIVAL.map(k => ranking(k, bd)).filter(L => L[0].v > 0);
  const n = R.filter(L => L.some(x => x.m.me && x.pos === 1)).length;
  return bd.members.length < 2 ? 'Solo tú, falta gente' : !R.length ? 'Sin marcas todavía' : n ? `Mandas en ${n} de ${R.length}` : 'Aún no mandas en ninguna';
}
function groupRow(g) {
  const bd = boards[g.id], on = g.id === grp.id, M = bd?.members || [];
  return `<button class="day grow${on ? ' today' : ''}" data-g="${g.id}" aria-pressed="${on}"><span class="avs">${M.slice(0, 3).map(m => face(m)).join('')}${M.length > 3 ? `<span class="av more">+${M.length - 3}</span>` : ''}</span>
    <div class="what">${esc(g.name)}<small>${bd ? standing(bd) : 'Cargando…'}</small></div>${on ? '<span class="pill gold">Invitar</span>' : ''}</button>`;
}
function viewGroup() {
  if (!grp) return viewNoGroup();
  const head = `<div class="week">${groups.map(groupRow).join('')}
    <div class="between"><span class="soft small">${groups.length > 1 ? 'Lo que haces cuenta en todas tus unidades.' : 'Puedes competir en varias unidades a la vez.'}</span><button class="btn link" id="gMore">+ Otra unidad</button></div></div>`;
  const wire = () => {
    $('view').querySelectorAll('.grow').forEach(b => b.onclick = () => { if (b.dataset.g === grp.id) return groupSheet(); pickGroup(b.dataset.g); render(); refreshBoard(); });
    $('gMore').onclick = otherGroupSheet;
  };
  if (!board) { $('view').innerHTML = head + '<div class="card"><p class="soft">Cargando la clasificación…</p></div>'; return wire(); }
  const row = k => {
    const L = ranking(k), top = L[0], me = L.find(x => x.m.me);
    const firsts = L.filter(x => x.pos === 1);
    const who = !top.v ? 'Nadie todavía' : firsts.length > 1 ? `Empate a ${fmtMark(k, top.v)}` : `${top.m.me ? 'Vas tú' : esc(top.m.name.split(' ')[0])} · ${fmtMark(k, top.v)}`;
    const mine = !me || !me.v ? '—' : me.pos === 1 ? '1.º' : `${me.pos}.º`;
    return `<button class="rk" data-k="${k}">${top.v ? face(top.m) : '<span class="av none"></span>'}<span class="rk-t"><b>${METRICS[k].t}</b><small>${who}</small></span><span class="rk-me${me?.v && me.pos === 1 ? ' first' : ''}"><b>${mine}</b><small>${me?.v ? 'tú: ' + fmtMark(k, me.v) : 'sin marca'}</small></span></button>`;
  };
  $('view').innerHTML = `${head}${duelsCard()}${weekCard()}${boxesCard()}<div class="card navy">${sarge(sargeGroup())}</div>
    <div class="card"><div class="between"><div class="eyebrow">Racha</div></div>${row('streak')}</div>
    <div class="card"><div class="chips" id="gP">${Object.entries(PERIODS).map(([k, v]) => `<button class="chip${k === period ? ' on' : ''}" data-v="${k}" aria-pressed="${k === period}">${v}</button>`).join('')}</div>
      <div>${Object.keys(METRICS).filter(k => k !== 'streak' && (!k.startsWith('box') || ranking(k)[0].v)).map(row).join('')}</div>
      <p class="soft small">Toca una prueba para ver la clasificación entera.</p></div>
    ${marksCard()}`;
  wire(); wireWeek(); wireDuels(); wireBox();
  $('gP').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; period = b.dataset.v; store.set('period', period); render(); };
  $('view').querySelectorAll('.rk').forEach(b => b.onclick = () => rankSheet(b.dataset.k));
  wireMarks();
}
function rankSheet(k) {
  const L = ranking(k).filter(x => k !== 'boxs' || x.v), top = L[0]?.v || 1;
  openSheet(`<div class="eyebrow">${k === 'streak' ? 'Ahora mismo' : PERIODS[period]}</div><h2>${METRICS[k].t}</h2>
    <div>${L.map(x => `<div class="rkp${x.m.me ? ' me' : ''}"><span class="rkn">${x.v ? x.pos + '.º' : '—'}</span>${badged(x.m)}<div class="rkb"><div class="between"><b>${esc(x.m.name)}${x.m.me ? ' (tú)' : ''}</b><span>${x.v ? fmtMark(k, x.v) : 'sin marca'}</span></div><div class="bar"><i style="width:${x.v / top * 100}%"></i></div>${k === 'streak' && x.m.best > x.m.streak ? `<small class="soft">Su mejor racha: ${fmtMark(k, x.m.best)}</small>` : ''}</div></div>`).join('')}</div>
    <p class="soft small">${k === 'streak' ? 'Cuenta cualquier día con algo hecho: instrucción, marcha, bici, yoga, estiramientos, clase de Fit Boxing o repeticiones apuntadas. El día de hoy no rompe la racha hasta que acaba.' : k === 'box' ? 'Asaltos de las clases de Fit Boxing. Solo suman los que llevan foto de la puntuación o los ha confirmado un compañero.' : k === 'boxs' ? 'La mejor puntuación de una clase, solo entre quienes van a Fit Boxing y la han demostrado. No da puntos.' : k === 'tread' ? 'Carrera en cinta: el móvil cuenta los pasos y cada uno pone los kilómetros que marca su cinta. Vale la mitad que correr en la calle y no sirve para los retos.' : METRICS[k].u === 'km' ? 'Solo suma lo grabado con GPS: marcha y bici con Avanzada, y la carrera guiada con la ubicación activada.' : k === 'plank' ? 'Suma la plancha de las sesiones con el Sargento.' : 'Suman las de las sesiones con el Sargento y las que apuntas por tu cuenta.'}</p>`);
}

// ------------------------------------------------------------------ crear, invitar y unirse (como en Rancho)
function viewNoGroup() {
  $('view').innerHTML = `<div class="card navy">${sarge('Solo se entrena. En pelotón se compite. Monta tu unidad y a ver quién manda.')}</div>
    <div class="card"><h2>Tu unidad</h2><p class="soft">Compite con tu familia o tus amigos: sentadillas, flexiones, días seguidos, kilómetros andando o en bici.</p>
      <button class="btn primary wide" id="gNew">Crear mi unidad</button></div>
    <div class="card"><h3>¿Te han invitado?</h3><p class="soft small">Escribe el código que te han pasado.</p>
      <div class="addrow"><input id="gCode" placeholder="Código, p. ej. 7F3A9C" maxlength="6" autocapitalize="characters" autocomplete="off" aria-label="Código de la unidad"><button class="btn primary" id="gJoin">Unirme</button></div></div>
    ${marksCard()}`;
  $('gNew').onclick = () => {
    const b = openSheet(`<h2>Crear unidad</h2><div class="field"><label for="gN">Nombre</label><input id="gN" placeholder="La Guarnición" maxlength="60" value="Mi unidad"></div><button class="btn primary wide" id="gOk">Crear</button>`);
    b.querySelector('#gOk').onclick = () => createGroup(b.querySelector('#gN').value);
  };
  $('gJoin').onclick = () => joinGroup($('gCode').value);
  wireMarks();
}
async function enterGroup(id, msg) { grp = { id }; await loadGroups(); pickGroup(id); closeSheet(); goTab('grupo'); toast(msg); await refreshBoard(); }
async function createGroup(name) { try { await enterGroup(await cloud.rpc('instr_create_group', { p_name: name }), 'Unidad creada ✓'); if (tab === 'grupo' && board) groupSheet(); } catch (err) { toast(err.message, 5000); } }
async function joinGroup(code) {
  if (!code || code.trim().length < 6) return toast('Escribe el código de 6 letras');
  try { await enterGroup(await cloud.rpc('instr_join', { p_code: code.trim() }), '¡Ya estás dentro! A competir'); } catch (err) { toast(err.message, 5000); }
}
function groupJoinSheet(code) {
  const b = openSheet(`<h2>Unirte a una unidad</h2><p>Te han invitado con el código:</p><div class="code">${esc(code)}</div>
    <p class="soft">La unidad verá tu nombre, tu avatar, tus días seguidos, tu galón de honor tus totales de repeticiones y kilómetros, y tus clases de Fit Boxing con su foto, si la pones. Nada más: ni tu peso, ni tu perfil, ni tus rutas.</p>
    <div class="actions"><button class="btn primary" id="jOk">Unirme</button><button class="btn ghost" id="jNo">Ahora no</button></div>`);
  b.querySelector('#jOk').onclick = () => joinGroup(code); b.querySelector('#jNo').onclick = closeSheet;
}
async function shareInvite() {
  const url = location.origin + location.pathname + '?unirse=' + grp.code, title = 'Únete a mi unidad en Instrucción';
  const text = `Te reto en «${grp.name}», en Instrucción: a ver quién hace más sentadillas, flexiones y kilómetros. Código: ${grp.code}`;
  try { if (navigator.share) { await navigator.share({ title, text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + '\n' + url); toast('Invitación copiada. Pégala donde quieras', 3500); }
  catch { window.open('https://wa.me/?text=' + encodeURIComponent(text + '\n' + url), '_blank'); }
}
function askSheet(t, text, ok, fn) {
  const b = openSheet(`<h2>${esc(t)}</h2><p>${esc(text)}</p><div class="actions"><button class="btn primary" id="aOk">${esc(ok)}</button><button class="btn ghost" id="aNo">Cancelar</button></div>`);
  b.querySelector('#aOk').onclick = fn; b.querySelector('#aNo').onclick = closeSheet;
}
function otherGroupSheet() {
  const s = openSheet(`<h2>Otra unidad</h2><p class="soft">Sigues en las que ya tienes. Lo que hagas cuenta en todas.</p>
    <div class="field"><label for="ng">Crear una nueva</label><div class="addrow"><input id="ng" placeholder="Nombre" maxlength="60"><button class="btn primary" id="ngOk">Crear</button></div></div>
    <div class="field"><label for="jc">O unirme a otra con un código</label><div class="addrow"><input id="jc" placeholder="Código" maxlength="6" autocapitalize="characters" autocomplete="off"><button class="btn primary" id="jcOk">Unirme</button></div></div>`);
  s.querySelector('#ngOk').onclick = () => createGroup(s.querySelector('#ng').value);
  s.querySelector('#jcOk').onclick = () => joinGroup(s.querySelector('#jc').value);
}
function groupSheet() {
  if (!grp) { goTab('grupo'); return; }
  const M = board?.members || [];
  const b = openSheet(`<h2>${esc(grp.name)}</h2>
    <div class="field"><label>Quién está</label><div>${M.map(m => `<div class="person">${badged(m)}<span>${esc(m.name)}${honorText(m)}</span>${m.me ? '<span class="pill">Tú</span>' : ''}</div>`).join('')}</div></div>
    <div class="field"><label>Invitar</label><div class="code">${esc(grp.code)}</div></div>
    <p class="soft small">Quien tenga cuenta en Avanzada o Rancho puede entrar con este código o con el enlace. La unidad ve el nombre, el avatar, los días seguidos, el galón de honor, los totales y las clases de Fit Boxing de cada uno, con su foto si la pone; nada más.</p>
    <button class="btn primary wide" id="inv">Enviar invitación</button>
    <div class="actions"><button class="btn ghost" id="gRen">Renombrar</button><button class="btn ghost" id="gCod">Cambiar código</button><button class="btn ghost" id="gOut">Salir de la unidad</button></div>`);
  const fail = err => toast(err.message, 5000);
  b.querySelector('#inv').onclick = shareInvite;
  b.querySelector('#gRen').onclick = () => {
    const s = openSheet(`<h2>Renombrar unidad</h2><input id="rn" value="${esc(grp.name)}" maxlength="60" aria-label="Nombre de la unidad"><button class="btn primary wide" id="rnOk">Guardar</button>`);
    s.querySelector('#rnOk').onclick = async () => { try { await cloud.rpc('instr_rename', { g: grp.id, p_name: s.querySelector('#rn').value }); closeSheet(); await refreshBoard(); } catch (err) { fail(err); } };
  };
  b.querySelector('#gCod').onclick = () => askSheet('¿Cambiar el código?', 'El código y el enlace de invitación anteriores dejarán de funcionar. Quien ya está dentro sigue dentro.', 'Cambiar', async () => { try { grp.code = await cloud.rpc('instr_new_code', { g: grp.id }); await refreshBoard(); groupSheet(); } catch (err) { fail(err); } });
  b.querySelector('#gOut').onclick = () => askSheet('¿Salir de la unidad?', M.length > 1 ? 'Dejarás de ver la clasificación y la unidad dejará de ver tus marcas. Puedes volver con el código.' : 'Eres la única persona: la unidad se borrará. Tus marcas no se pierden.', 'Salir', async () => {
    try { await cloud.rpc('instr_leave', { g: grp.id }); grp = null; board = null; await loadGroups(); store.set(gKey('boards'), boards); closeSheet(); goTab('grupo'); } catch (err) { fail(err); }
  });
}
