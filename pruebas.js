// Instrucción · la prueba de la semana: quién va ganando en la unidad, dibujado de cuatro formas que se van turnando
'use strict';
// Puntos por cada unidad de medida; «days» = cada día con algo hecho
const POINTS = { days: 10, squat: .1, lunge: .1, abs: .1, push: .2, burpee: .3, pull: .5, plank: 2 / 60, walk: 3, run: 5, bike: 1 };
const weekPoints = s => s ? Math.round(Object.entries(POINTS).reduce((a, [k, p]) => a + (s[k] || 0) * p, 0)) : 0;
const SCENES = [
  { id: 'monte', t: 'La escalada', goal: 'la cumbre' },
  { id: 'pista', t: 'La carrera', goal: 'la meta' },
  { id: 'remo', t: 'La regata', goal: 'la boya final' },
  { id: 'cuerda', t: 'La cuerda', goal: 'la campana' },
];
const sceneOf = monday => { const n = Math.round((Date.parse(monday + 'T12:00:00Z') - Date.parse('2026-12-21T12:00:00Z')) / 6048e5); return ((n % 4) + 4) % 4; };
let wkOff = 0, wkScene = null, wkSeen = '';
const wkMonday = () => addDays(mondayOf(todayIso()), -7 * wkOff);
function weekRank(bd, monday) {
  const L = bd.members.map(m => ({ m, v: weekPoints(m.weeks?.[monday]) })).sort((a, b) => b.v - a.v);
  L.forEach((x, i) => { x.pos = i && L[i - 1].v === x.v ? L[i - 1].pos : i + 1; });
  return L;
}
/** Hasta dónde ha llegado cada uno (0 a 1). El primero avanza con los días: el domingo toca la meta. */
function weekProgress(L, monday) {
  const top = L[0].v; if (!top) return L.map(() => 0);
  const day = monday === mondayOf(todayIso()) ? (new Date().getDay() + 6) % 7 + 1 : 7;
  const lead = .3 + .7 * (day - 1) / 6;
  return L.map(x => x.v / top * lead);
}

// ------------------------------------------------------------------ dibujos (SVG de 360 de ancho)
const NAVY = '#13213F', GOLD = '#C8975A';
const headSvg = (m, r) => `<circle r="${r + 1.8}" fill="${m.me ? GOLD : '#fff'}"/><g clip-path="url(#wkc${r})">${Avatar.of(m.me && D?.avatar || m.avatar, m.id).replace('<svg ', `<svg x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" `)}</g>`;
const clips = (...rs) => `<defs>${rs.map(r => `<clipPath id="wkc${r}"><circle r="${r}"/></clipPath>`).join('')}</defs>`;
const short = n => { const s = (n || '').split(' ')[0]; return esc(s.length > 11 ? s.slice(0, 10) + '…' : s); };
const mover = (path, inner) => `<g class="wk-m" transform="translate(${path[path.length - 1].join(',')})" data-path='${JSON.stringify(path)}'>${inner}</g>`;
const tag = (x, off, m) => { const back = x > 170; return `<text x="${back ? -off : off}" y="4" text-anchor="${back ? 'end' : 'start'}" class="wk-n">${m.me ? 'Tú' : short(m.name)}</text>`; };
const flag = (x, y, h) => `<path d="M${x},${y} v${-h}" stroke="${NAVY}" stroke-width="2.4" stroke-linecap="round"/><path class="wk-flag" d="M${x + 1},${y - h} l19,6 -19,7 Z" fill="${GOLD}"/>`;
const pine = (x, y, s) => `<path d="M${x},${y} l${7 * s},${13 * s} h${-14 * s} Z M${x},${y + 7 * s} l${9 * s},${15 * s} h${-18 * s} Z" fill="#6F8F6A"/><path d="M${x},${y + 21 * s} v${5 * s}" stroke="#7A5A3A" stroke-width="${2.4 * s}"/>`;

const DRAW = {
  monte(L, F) {
    const T = [[48, 230], [262, 208], [118, 172], [252, 138], [160, 106], [226, 80], [206, 50]];
    const seg = T.slice(1).map((p, i) => Math.hypot(p[0] - T[i][0], p[1] - T[i][1])), tot = seg.reduce((a, b) => a + b, 0);
    const upTo = f => { let d = f * tot; const out = [T[0]]; for (let i = 0; i < seg.length; i++) { if (d <= seg[i]) { const k = d / seg[i]; out.push([+(T[i][0] + (T[i + 1][0] - T[i][0]) * k).toFixed(1), +(T[i][1] + (T[i + 1][1] - T[i][1]) * k).toFixed(1)]); return out; } d -= seg[i]; out.push(T[i + 1]); } return out; };
    const put = [];
    const men = L.map((x, i) => {
      const path = upTo(F[i]), [px, py] = path[path.length - 1];
      // si se pisan, se busca el hueco libre más cercano, a los lados o por encima
      const free = [-24, -40, -56, -72, -88].flatMap(dy => [0, 16, -16, 32, -32, 48, -48].map(dx => [dx, dy])).sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]))
        .find(([dx, dy]) => px + dx > 17 && px + dx < 343 && !put.some(q => Math.hypot(q[0] - px - dx, q[1] - py - dy) < 32)) || [0, -24];
      const [dx, dy] = free; put.push([px + dx, py + dy]);
      return { stem: mover(path, `<path d="M0,0 L${dx},${dy + 12}" stroke="${NAVY}" stroke-width="1.8" stroke-linecap="round"/><circle r="3.4" fill="${NAVY}"/>`), head: mover(path, `<g transform="translate(${dx},${dy})">${headSvg(x.m, 14)}</g>`) };
    }).reverse();
    return { h: 262, s: `${clips(14)}<rect width="360" height="262" fill="#E4EEF4"/><circle cx="58" cy="50" r="19" fill="#F6D58E"/>
      <g fill="#fff" class="wk-cloud"><ellipse cx="292" cy="46" rx="26" ry="8"/><ellipse cx="306" cy="39" rx="15" ry="9"/><ellipse cx="112" cy="72" rx="20" ry="6"/></g>
      <path d="M0,190 L70,118 L128,180 L176,140 L250,196 L318,126 L360,168 V262 H0 Z" fill="#CBD8DD"/>
      <path d="M8,246 L206,36 L352,246 Z" fill="#CDBE9E"/><path d="M206,36 L352,246 H232 L214,176 L226,118 Z" fill="#B7A684"/>
      <path d="M206,36 L166,78.5 L180,75 L191,85 L203,74 L216,86 L224,75 L236,80 Z" fill="#fff"/>
      <path d="M0,238 Q90,222 180,238 T360,234 V262 H0 Z" fill="#A9C09B"/>
      <polyline points="${T.map(p => p.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" opacity=".75"/><polyline points="${T.map(p => p.join(',')).join(' ')}" fill="none" stroke="#8A6430" stroke-width="1.8" stroke-dasharray="1 6" stroke-linecap="round"/>
      ${pine(22, 206, 1.2)}${pine(330, 204, 1.3)}${pine(306, 214, .9)}<path d="M66,250 l15,-20 15,20 Z" fill="${GOLD}"/><path d="M81,230 l-5,20 h10 Z" fill="#8A6430"/>${flag(206, 40, 26)}${men.map(m => m.stem).join('')}${men.map(m => m.head).join('')}` };
  },
  pista(L, F) {
    const lh = 50, top = 40, h = top + lh * L.length + 14, X = f => 30 + f * 284;
    const chk = []; for (let y = top, i = 0; y < top + lh * L.length; y += 6.25, i++) chk.push(`<rect x="${316 + (i % 2) * 6}" y="${y}" width="6" height="6.25" fill="${NAVY}"/>`);
    return { h, s: `${clips(14)}<rect width="360" height="${h}" fill="#BFD3AE"/><rect y="0" width="360" height="22" fill="#E4EEF4"/>${[18, 52, 92, 130, 171, 208, 246, 290, 334].map((x, i) => `<circle cx="${x}" cy="${20 + i % 2 * 3}" r="${11 + i % 3 * 2}" fill="${i % 2 ? '#8FAE86' : '#9DBA92'}"/>`).join('')}
      <rect y="${top - 12}" width="360" height="12" fill="#fff"/><path d="M0,${top - 6} H360" stroke="${GOLD}" stroke-width="4" stroke-dasharray="18 12"/>
      <rect y="${top}" width="360" height="${lh * L.length}" fill="#E3A882"/>${L.map((_, i) => `<path d="M0,${top + lh * i} H360" stroke="#fff" stroke-width="2"/>`).join('')}<path d="M0,${top + lh * L.length} H360 M30,${top} V${top + lh * L.length}" stroke="#fff" stroke-width="2"/>
      <rect x="316" y="${top}" width="12" height="${lh * L.length}" fill="#fff"/>${chk.join('')}${flag(322, top, 30)}
      ${L.map((x, i) => { const y = top + lh * i + 20, px = X(F[i]); return mover([[30, y], [+px.toFixed(1), y]], `<ellipse cy="26" rx="13" ry="2.6" fill="#7A3F22" opacity=".28"/><g stroke="${NAVY}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path class="wk-leg" d="M-2,13 L4,19 L1,25"/><path class="wk-leg b" d="M2,13 L-4,19 L-9,21"/></g>${x.v ? '<path d="M-24,-5 h-9 M-23,3 h-13" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>' : ''}${headSvg(x.m, 14)}${tag(px, x.v && px > 170 ? 42 : 24, x.m)}`); }).join('')}` };
  },
  remo(L, F) {
    const lh = 54, top = 42, h = top + lh * L.length + 6, X = f => 44 + f * 262;
    const wave = (y, o) => `<path d="M${-20 + o},${y} ${'q10,-5 20,0 t20,0 '.repeat(11)}" fill="none" stroke="#fff" stroke-width="1.8" opacity=".55"/>`;
    return { h, s: `${clips(13)}<rect width="360" height="${h}" fill="#B9DDE6"/><rect width="360" height="24" fill="#E4EEF4"/><path d="M0,26 Q60,10 120,22 T240,18 T360,24 V34 H0 Z" fill="#A9C09B"/>${pine(40, -2, .9)}${pine(62, 2, .7)}${pine(196, -4, .9)}${pine(268, 0, .8)}<path d="M0,34 H360" stroke="#E6D3A8" stroke-width="5"/>
      <g class="wk-wave">${L.map((_, i) => wave(top + lh * i + 12, i * 9 % 20) + wave(top + lh * i + 44, 10 + i * 7 % 20)).join('')}</g>
      ${L.slice(1).map((_, i) => [...Array(12)].map((__, k) => `<circle cx="${14 + k * 30}" cy="${top + lh * (i + 1)}" r="2.6" fill="${k % 2 ? '#fff' : '#D9683F'}"/>`).join('')).join('')}
      <path d="M340,${top - 2} V${h - 4}" stroke="${NAVY}" stroke-width="2" stroke-dasharray="5 5"/><circle cx="340" cy="${h - 8}" r="6" fill="#D9683F"/>${flag(334, top + 2, 30)}
      ${L.map((x, i) => { const y = top + lh * i + 24, px = X(F[i]); return mover([[44, y], [+px.toFixed(1), y]], `<g class="wk-boat" style="animation-delay:${-i * .7}s"><path class="wk-oar" d="M-3,8 L-20,23" stroke="#8A6430" stroke-width="3" stroke-linecap="round"/><g transform="translate(0,-5)">${headSvg(x.m, 13)}</g><path d="M-36,8 H38 Q32,20 18,20 H-22 Q-33,19 -36,8 Z" fill="${x.m.me ? GOLD : NAVY}"/><path d="M-32,12 H34" stroke="#fff" stroke-width="1.6" opacity=".7"/><path class="wk-oar" d="M4,10 L-12,27" stroke="#A87A42" stroke-width="3.4" stroke-linecap="round"/><path class="wk-oar" d="M-12,27 l-6,5" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>${tag(px, px > 170 ? 44 : 46, x.m)}`); }).join('')}` };
  },
  cuerda(L, F) {
    const n = L.length, w = 344 / n, r = Math.min(17, Math.floor(w / 2) - 3), H = 286, Y = f => 222 - f * 148;
    return { h: H, s: `${clips(r)}<rect width="360" height="${H}" fill="#E9E4D6"/><path d="M0,210 Q90,190 180,206 T360,198 V${H} H0 Z" fill="#CBD6B9"/><rect y="252" width="360" height="34" fill="#C9AE82"/><path d="M0,252 H360" stroke="#A98C5E" stroke-width="2"/>
      <path d="M12,256 V22 M348,256 V22" stroke="#7A5A3A" stroke-width="10" stroke-linecap="round"/><path d="M12,40 L40,22 M348,40 L320,22" stroke="#7A5A3A" stroke-width="6"/><rect x="2" y="14" width="356" height="12" rx="3" fill="#8F6B45"/>
      ${L.map((x, i) => { const cx = +(8 + w * (i + .5)).toFixed(1), y = +Y(F[i]).toFixed(1); return `<path d="M${cx},26 V244" stroke="#B08A55" stroke-width="5"/><path d="M${cx},26 V244" stroke="#E2C795" stroke-width="2" stroke-dasharray="4 5"/><ellipse cx="${cx}" cy="253" rx="${Math.min(24, w / 2 - 2)}" ry="5" fill="${NAVY}" opacity=".85"/><path d="M${cx - 7},42 q1,-12 7,-12 t7,12 Z" fill="${GOLD}"/><circle cx="${cx}" cy="43" r="2.4" fill="#8A6430"/>` + mover([[cx, 222], [cx, y]], `<path d="M-6,${r - 2} L-2,${r + 9} L3,${r + 13} M6,${r - 2} L3,${r + 9} L-3,${r + 13}" stroke="${NAVY}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M${-r + 3},${r - 6} Q${-r - 5},${-r + 4} -1,${-r - 5} M${r - 3},${r - 6} Q${r + 5},${-r + 2} 1,${-r - 11}" stroke="${NAVY}" stroke-width="4.4" stroke-linecap="round" fill="none"/><circle cy="${-r - 5}" r="4" fill="#E9BD9C"/><circle cy="${-r - 11}" r="4" fill="#E9BD9C"/>${headSvg(x.m, r)}`) + `<text x="${cx}" y="275" text-anchor="middle" class="wk-n">${n > 6 ? short(x.m.name).slice(0, 4) : x.m.me ? 'Tú' : short(x.m.name)}</text>`; }).join('')}` };
  },
};

// ------------------------------------------------------------------ tarjeta en la pestaña Unidad
const dayMonth = iso => new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
function weekCard() {
  if (!board.members.some(m => m.weeks)) return '';
  const mon = wkMonday(), all = weekRank(board, mon), S = SCENES[(wkScene ?? sceneOf(mon)) % 4];
  // en el dibujo caben 8: los primeros y, si no estás, tú
  let L = all.slice(0, 8); const me = all.find(x => x.m.me); if (me && !L.includes(me)) L = [...L.slice(0, 7), me];
  const F = weekProgress(all, mon), pic = DRAW[S.id](L, L.map(x => F[all.indexOf(x)]));
  const first = all.filter(x => x.pos === 1 && x.v), names = first.map(x => x.m.me ? 'tú' : esc(x.m.name.split(' ')[0]));
  const who = names.length > 1 ? names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1] : names[0];
  const say = !first.length ? (wkOff ? 'Esa semana nadie sumó puntos.' : 'Todos en la salida. El primero que se mueva, se pone en cabeza.')
    : names.length > 1 ? `${wkOff ? 'Empate' : 'Empatados en cabeza'}: ${who}.`
    : wkOff ? (first[0].m.me ? '🏆 Ganaste tú.' : `🏆 Ganó ${who}.`) : (first[0].m.me ? 'Vas en cabeza. ' : `${who} va en cabeza. `) + `El domingo se llega a ${S.goal}.`;
  const older = board.members.some(m => Object.keys(m.weeks || {}).some(w => w < mon));
  return `<div class="card"><div class="wk-top"><button class="btn ghost" id="wkPrev" aria-label="Semana anterior"${older ? '' : ' disabled'}>‹</button>
      <div><div class="eyebrow">${wkOff === 0 ? 'Esta semana' : wkOff === 1 ? 'La semana pasada' : `${dayMonth(mon)} – ${dayMonth(addDays(mon, 6))}`}</div><h2>${S.t}</h2></div>
      <button class="btn ghost" id="wkNext" aria-label="Semana siguiente"${wkOff ? '' : ' disabled'}>›</button></div>
    <svg class="wk" id="wkPic" viewBox="0 0 360 ${pic.h}" role="img" aria-label="${S.t}: ${all.map(x => `${esc(x.m.name)}, ${x.v} puntos`).join('; ')}">${pic.s}</svg>
    <p><b>${say}</b></p>
    <div>${all.map(x => `<div class="wk-r${x.m.me ? ' me' : ''}"><span class="rkn">${x.v ? x.pos + '.º' : '—'}</span>${face(x.m)}<b>${esc(x.m.name)}${x.m.me ? ' (tú)' : ''}</b><span>${x.v} ${x.v === 1 ? 'punto' : 'puntos'}</span></div>`).join('')}</div>
    <div class="between"><button class="btn link" id="wkHow">Cómo se puntúa</button><button class="btn link" id="wkAlt">Ver con otro dibujo</button></div></div>`;
}
function wireWeek() {
  if (!$('wkPic')) return;
  const go = f => { f(); render(); };
  $('wkPrev').onclick = () => go(() => { wkOff++; wkScene = null; });
  $('wkNext').onclick = () => go(() => { wkOff--; wkScene = null; });
  $('wkAlt').onclick = () => go(() => { wkScene = ((wkScene ?? sceneOf(wkMonday())) + 1) % 4; });
  $('wkHow').onclick = pointsSheet;
  // se mueven desde la salida solo la primera vez que se ve ese dibujo con esos puntos
  const key = [grp.id, wkOff, wkScene, weekRank(board, wkMonday()).map(x => x.v)].join('|');
  if (key === wkSeen || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  wkSeen = key;
  $('wkPic').querySelectorAll('.wk-m').forEach(g => {
    const P = JSON.parse(g.dataset.path); if (P.length < 2 || !g.animate) return;
    const d = [0]; for (let i = 1; i < P.length; i++) d.push(d[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const tot = d[d.length - 1]; if (!tot) return;
    g.animate(P.map((p, i) => ({ transform: `translate(${p[0]}px,${p[1]}px)`, offset: d[i] / tot })), { duration: 1700, easing: 'ease-out' });
  });
}
function pointsSheet() {
  const row = (a, b) => `<li><span>${a}</span><span>${b}</span></li>`;
  openSheet(`<h2>Cómo se puntúa</h2><p class="soft">Todo lo que haces de lunes a domingo suma. El lunes se vuelve a la salida.</p>
    <ul class="exlist">${row('Cada día con algo hecho', '10 puntos')}${row('10 sentadillas, zancadas o abdominales', '1 punto')}${row('10 flexiones', '2 puntos')}${row('10 burpees', '3 puntos')}${row('10 dominadas', '5 puntos')}${row('1 minuto de plancha', '2 puntos')}${row('1 km de marcha', '3 puntos')}${row('1 km corriendo', '5 puntos')}${row('1 km en bici', '1 punto')}</ul>`);
}
