// Instrucción · pestaña «Deportes» y Fit Boxing. Se apuntan a mano; para puntuar en la unidad hace falta foto o un compañero que lo confirme
'use strict';
const BOX_MIN = 47, BOX_ROUNDS = 8;
const BOX_INT = { 0: 'Suave', 1: 'Normal', 2: 'A tope' };
const BOX_MET = [6.5, 8, 9.5];   // gasto por kilo y hora según la intensidad
const roundsText = n => `${n} ${n === 1 ? 'asalto' : 'asaltos'}`;
/** Calorías orientativas de la clase, o 0 si no hay peso apuntado. */
const boxKcal = (min, i) => D.profile?.weight ? Math.round(BOX_MET[i] * D.profile.weight * min / 60 / 10) * 10 : 0;
const boxOf = date => D.log.find(l => l.kind === 'box' && l.d === date);
/** La clase solo da calorías de más si va por encima de las sesiones de la semana: las otras ya están en el cálculo diario. */
const boxExtra = () => { const l = boxOf(todayIso()); return l?.kcal && weekCount('train') > D.profile.days ? l.kcal : 0; };

// ------------------------------------------------------------------ el plan de la semana
/** La clase ocupa el día y el siguiente se afloja. Devuelve cómo estaban los días tocados, por si se borra. */
function boxPlan(date) {
  const W = D.week.days, i = W.findIndex(x => x.date === date), undo = []; let msg = '';
  if (i < 0) return { undo, msg };
  const keep = d => undo.push(JSON.parse(JSON.stringify(d))), day = W[i], next = W[i + 1];
  if (!day.done && ['train', 'rest', 'box'].includes(day.kind)) { keep(day); day.kind = 'box'; day.done = true; }
  if (next && next.kind === 'train' && !next.done) {
    const soft = W.map((d, k) => k).filter(k => k > i + 1 && !W[k].done && ['rest', 'yoga', 'stretch', 'walk'].includes(W[k].kind));
    const near = k => [k - 1, k + 1].filter(n => n !== i + 1 && W[n]?.kind === 'train').length;
    const to = soft.sort((a, b) => near(a) - near(b) || a - b)[0];
    if (to != null) {
      keep(next); keep(W[to]);
      const a = { kind: next.kind, variant: next.variant, min: next.min }, b = { kind: W[to].kind, variant: W[to].variant, min: W[to].min };
      Object.assign(next, b); Object.assign(W[to], a);
      msg = `Paso la instrucción del ${DAYS_L[i + 1]} al ${DAYS_L[to]}, para que te recuperes.`;
    } else if (minutesOf(next) > 15) { keep(next); next.min = 15; msg = `El ${DAYS_L[i + 1]}, instrucción corta de 15 minutos.`; }
  }
  return { undo, msg };
}
function boxUnplan(l) {
  (l.undo || []).forEach(o => { const k = D.week.days.findIndex(x => x.date === o.date); if (k >= 0 && (o.date === l.d || !D.week.days[k].done)) D.week.days[k] = o; });
}

// ------------------------------------------------------------------ apuntar la clase
/** Reduce la foto para que pese poco. */
async function boxPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    for (const [side, q] of [[900, .65], [720, .55], [540, .5]]) {
      const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const s = c.toDataURL('image/jpeg', q); if (s.length < 180000) return s;
    }
  } finally { URL.revokeObjectURL(url); }
  throw new Error('grande');
}
function boxSheet(date = todayIso()) {
  const today = todayIso(), yest = addDays(today, -1), cur = boxOf(date); let photo = null;
  const b = openSheet(`<div class="eyebrow">Deportes</div><h2>Fit Boxing</h2>
    ${[today, yest].includes(date) ? `<div class="chips"><button class="chip${date === today ? ' on' : ''}" data-d="${today}">Hoy</button><button class="chip${date === yest ? ' on' : ''}" data-d="${yest}">Ayer</button></div>` : ''}
    <div class="field"><label>Asaltos completados</label><div class="chips mini" id="bxR">${Array.from({ length: BOX_ROUNDS }, (_, i) => `<button class="chip${i + 1 === (cur?.rounds || BOX_ROUNDS) ? ' on' : ''}" data-v="${i + 1}" aria-pressed="${i + 1 === (cur?.rounds || BOX_ROUNDS)}">${i + 1}</button>`).join('')}</div></div>
    <div class="field"><label>Intensidad</label><div class="chips" id="bxI">${Object.entries(BOX_INT).map(([k, v]) => `<button class="chip${+k === (cur?.int ?? 1) ? ' on' : ''}" data-v="${k}" aria-pressed="${+k === (cur?.int ?? 1)}">${v}</button>`).join('')}</div></div>
    <div><div class="markrow"><label for="bxM">Minutos</label><input id="bxM" type="number" inputmode="numeric" min="5" max="90" value="${cur?.min || BOX_MIN}"></div>
    <div class="markrow"><label for="bxS">Puntuación (opcional)</label><input id="bxS" type="text" inputmode="decimal" maxlength="8" autocomplete="off" value="${cur?.score ? String(cur.score).replace('.', ',') : ''}"></div></div>
    <p class="soft small" id="bxK"></p>
    ${groupsReady ? `<div class="field"><label for="bxF">Foto de la pantalla con tu puntuación</label><input id="bxF" type="file" accept="image/*"><img id="bxP" class="bxp" alt="Foto elegida" hidden>
      <p class="soft small">Con foto, los asaltos puntúan en la unidad. Sin ella, hasta que lo confirme un compañero que estuviera en clase. La foto la ve tu unidad y se borra a las dos semanas: que no salga nadie más.</p></div>` : ''}
    <button class="btn primary wide" id="bxOk">${cur ? 'Guardar cambios' : 'Apuntar la clase'}</button>
    ${cur ? '<button class="btn link" id="bxDel">Borrar esta clase</button>' : ''}`);
  const val = id => +b.querySelector(`#${id} .chip.on`).dataset.v, $b = id => b.querySelector('#' + id);
  const kcal = () => { const k = boxKcal(clamp(+$b('bxM').value || 0, 0, 90), val('bxI')); $b('bxK').textContent = k ? `Unas ${k.toLocaleString('es-ES')} kcal, según tu peso y la intensidad. Es orientativo.` : 'Pon tu peso en tu perfil y te calculo las calorías.'; }; kcal();
  ['bxR', 'bxI'].forEach(id => { $b(id).onclick = e => { const c = e.target.closest('.chip'); if (!c) return; $b(id).querySelectorAll('.chip').forEach(x => { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', x === c); }); kcal(); }; });
  $b('bxM').oninput = kcal;
  b.querySelectorAll('[data-d]').forEach(x => x.onclick = () => boxSheet(x.dataset.d));
  let reading = null;
  if ($b('bxF')) $b('bxF').onchange = e => { const f = e.target.files[0]; photo = null; $b('bxP').hidden = true; if (!f) { reading = null; return; }
    reading = boxPhoto(f).then(s => { photo = s; $b('bxP').src = s; $b('bxP').hidden = false; }, () => { e.target.value = ''; toast('No he podido leer esa foto. Prueba con otra.', 4000); }); };
  $b('bxOk').onclick = async () => {
    const min = Math.round(+$b('bxM').value), rounds = val('bxR'), raw = $b('bxS').value.trim().replace(',', '.'), score = raw ? Number(raw) : 0;
    if (!(min >= 5 && min <= 90)) return toast('Pon los minutos de la clase, entre 5 y 90.');
    if (min < rounds * 3) return toast(`No cuela. En ${min} minutos no caben ${roundsText(rounds)}.`, 4000);
    if (!(score >= 0 && score <= 100000)) return toast('Esa puntuación no es válida. Pon solo el número.');
    $b('bxOk').disabled = true; await reading;
    let plan = { undo: cur?.undo || [], msg: '' }; if (!cur) plan = boxPlan(date);
    D.log = D.log.filter(l => l !== cur); D.log.forEach(l => { if (l.undo && l.d < D.week.start) delete l.undo; });
    D.log.push(Object.assign({ d: date, kind: 'box', min, rounds, int: val('bxI') }, score ? { score: Math.round(score * 100) / 100 } : {}, boxKcal(min, val('bxI')) ? { kcal: boxKcal(min, val('bxI')) } : {}, plan.undo.length ? { undo: plan.undo } : {}));
    D.log.sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0); D.log = D.log.slice(-300);
    boxQueue(date, { rounds, score: score || null, photo });
    save(); closeSheet(); render(); toast(`${cur ? 'Clase corregida' : 'Clase apuntada'} ✓ ${plan.msg}`, plan.msg ? 5000 : 2600); if (tab === 'hoy' || tab === 'deporte') scrollTo(0, 0);
    boxSend();
  };
  if (cur) $b('bxDel').onclick = () => askSheet('¿Borrar esta clase?', 'Se quita de tu registro y de la unidad, y tu semana vuelve a como estaba.', 'Borrar', () => {
    boxUnplan(cur); D.log = D.log.filter(l => l !== cur); boxQueue(date, { del: true }); save(); closeSheet(); render(); toast('Clase borrada'); boxSend();
  });
}

// ------------------------------------------------------------------ envío a la unidad (si no hay conexión, espera en el móvil)
const boxQ = () => store.get(gKey('boxQ'), {});
function boxQueue(date, o) { const q = boxQ(); q[date] = Object.assign({ at: Date.now() }, o, !o.photo && q[date]?.photo && !o.del ? { photo: q[date].photo } : {}); store.set(gKey('boxQ'), q); }
let boxJob = null;
function flushBox() { return boxJob = (boxJob || Promise.resolve()).then(boxNow, boxNow); }
async function boxNow() {
  if (!groupsReady || !session) return;
  for (const [day, o] of Object.entries(boxQ())) {
    try {
      if (day >= addDays(todayIso(), -13)) { if (o.del) await cloud.rpc('instr_box_del', { p_day: day }); else await cloud.rpc('instr_box_save', { p_day: day, p_rounds: o.rounds, p_score: o.score, p_photo: o.photo || null }); }
    } catch (err) { if (!/no válid/i.test(err.message)) return; toast(err.message, 5000); }
    const q = boxQ(); if (q[day]?.at === o.at) { delete q[day]; store.set(gKey('boxQ'), q); }
  }
}
async function boxSend() { await flushBox(); await refreshBoard(); if ((tab === 'hoy' || tab === 'deporte') && $('player').hidden && $('counter').hidden && $('sheet').hidden) render(); }

// ------------------------------------------------------------------ pantallas
/** Cómo está la clase de cara a la unidad. */
function boxState(date) {
  if (!grp) return '';
  if (boxQ()[date]) return 'Guardada en tu móvil. Falta enviarla a la unidad.';
  const x = board?.boxes?.find(y => y.day === date && board.members.some(m => m.me && m.id === y.id)); if (!x) return '';
  return x.ok ? 'Confirmada por un compañero: puntúa en la unidad.' : x.proof ? 'Con foto: puntúa en la unidad.' : 'Aún no puntúa en la unidad: añade la foto o pide a un compañero que la confirme.';
}
/** Deportes de la pestaña «Deportes». Para añadir otro: una línea aquí con su ficha y sus eventos. */
const SPORTS = [{ k: 'box', card: boxCard, wire: wireBox }];
function viewSport() {
  $('view').innerHTML = `<div class="card navy">${sarge('Aquí apuntas los deportes que haces por tu cuenta. Todo suma para tu semana y tu racha.')}</div>${SPORTS.map(s => s.card()).join('')}`;
  SPORTS.forEach(s => s.wire());
}
function boxCard() {
  const t = todayIso(), l = boxOf(t), all = D.log.filter(x => x.kind === 'box').reverse(), best = Math.max(0, ...all.map(x => x.score || 0));
  const month = all.filter(x => x.d.slice(0, 7) === t.slice(0, 7)), st = l && boxState(t);
  return `<div class="card"><div class="between"><div><div class="eyebrow">Clase de 8 asaltos</div><h2>Fit Boxing</h2></div>${l ? '<span class="pill ok">Hoy hecho ✓</span>' : '<span class="pill gold">47 min</span>'}</div>
    ${all.length ? `<div class="stats"><div class="stat"><b>${month.length}</b><small>${month.length === 1 ? 'clase' : 'clases'} este mes</small></div><div class="stat"><b>${month.reduce((n, x) => n + x.rounds, 0)}</b><small>asaltos este mes</small></div><div class="stat"><b>${best ? es(best) : '—'}</b><small>mejor puntuación</small></div></div>` : '<p class="soft">Cuando salgas de clase, apúntala aquí: asaltos, intensidad y tu puntuación.</p>'}
    ${st ? `<p class="soft small">${st}</p>` : ''}
    <button class="btn ${l ? 'ghost' : 'primary'} wide" id="bxGo">${l ? 'Corregir o añadir foto' : 'Apuntar una clase'}</button>
    ${all.length ? `<div><div class="eyebrow">Últimas clases</div>${all.slice(0, 8).map(x => { const edit = x.d >= addDays(t, -13), tag = edit ? 'button' : 'div';
      return `<${tag} class="spl"${edit ? ` data-bxe="${x.d}"` : ''}><span>${x.d === t ? 'Hoy' : dayMonth(x.d)} · ${roundsText(x.rounds)}<small>${x.min} min · ${BOX_INT[x.int].toLowerCase()}${x.score ? ` · puntuación ${es(x.score)}` : ''}${x.kcal ? ` · unas ${x.kcal.toLocaleString('es-ES')} kcal` : ''}</small></span>${edit ? '<span class="soft small">Corregir</span>' : ''}</${tag}>`; }).join('')}</div>` : ''}</div>`;
}
/** Clases de la última semana en la unidad. */
function boxesCard() {
  const L = (board?.boxes || []).map(x => ({ x, m: board.members.find(m => m.id === x.id) })).filter(y => y.m); if (!L.length) return '';
  return `<div class="card"><div class="eyebrow">Fit Boxing · clases de la unidad</div>
    ${L.map(({ x, m }) => `<div class="bxr"><div class="person">${face(m)}<span>${m.me ? 'Tú' : esc(m.name)}<small>${dayMonth(x.day)} · ${roundsText(x.rounds)}${x.score ? ` · ${es(x.score)}` : ''}</small></span><span class="pill${x.ok || x.proof ? ' ok' : ''}">${x.ok ? 'Confirmada ✓' : x.proof ? 'Con foto ✓' : 'Sin confirmar'}</span></div>
      ${x.photo || !m.me && !x.ok && !x.proof ? `<div class="actions">${x.photo ? `<button class="btn ghost" data-bxp="${x.id}|${x.day}">Ver la foto</button>` : ''}${!m.me && !x.ok && !x.proof ? `<button class="btn primary" data-bxc="${x.id}|${x.day}">Yo estaba: confirmar</button>` : ''}</div>` : ''}</div>`).join('')}</div>`;
}
function wireBox() {
  if ($('bxGo')) $('bxGo').onclick = () => boxSheet();
  if ($('bxPlan')) $('bxPlan').onclick = () => boxSheet();
  $('view').querySelectorAll('[data-bxe]').forEach(e => e.onclick = () => boxSheet(e.dataset.bxe));
  $('view').querySelectorAll('[data-bxp]').forEach(e => e.onclick = async () => {
    const [u, d] = e.dataset.bxp.split('|');
    try { const p = await cloud.rpc('instr_box_photo', { p_user: u, p_day: d }); if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p || '')) return toast('Esa foto ya no está.'); openSheet(`<h2>Foto de la clase</h2><img class="bxp" src="${p}" alt="Pantalla con la puntuación">`); }
    catch (err) { toast(err.message, 4000); }
  });
  $('view').querySelectorAll('[data-bxc]').forEach(e => e.onclick = () => {
    const [u, d] = e.dataset.bxc.split('|'), m = board.members.find(x => x.id === u);
    askSheet('¿Estabas en esa clase?', `Confirma solo si viste a ${m.name.split(' ')[0]} hacerla. Sus asaltos empezarán a puntuar.`, 'Sí, lo vi', async () => { try { await cloud.rpc('instr_box_ok', { p_user: u, p_day: d }); closeSheet(); toast('Confirmada ✓'); await refreshBoard(); } catch (err) { toast(err.message, 5000); } });
  });
}
