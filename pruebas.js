// Instrucción · la prueba de la semana: quién va ganando en la unidad, dibujado cada semana con un deporte distinto
'use strict';
// Puntos por cada unidad de medida; «days» = cada día con algo hecho
const POINTS = { days: 10, squat: .1, lunge: .1, abs: .1, push: .2, burpee: .3, pull: .5, plank: 2 / 60, walk: 3, run: 5, tread: 2.5, bike: 1, box: 3, duel: 1 };
const weekPoints = s => s ? Math.max(0, Math.round(Object.entries(POINTS).reduce((a, [k, p]) => a + (s[k] || 0) * p, 0))) : 0;
const SCENES = [
  { id: 'monte', t: 'La escalada', goal: 'a la cumbre' },
  { id: 'pista', t: 'La carrera', goal: 'a la meta' },
  { id: 'remo', t: 'La regata', goal: 'a la boya final' },
  { id: 'cuerda', t: 'La cuerda', goal: 'a la campana' },
  { id: 'bici', t: 'La etapa ciclista', goal: 'a la meta' },
  { id: 'piscina', t: 'La natación', goal: 'a tocar la pared' },
  { id: 'esqui', t: 'El eslalon', goal: 'a la meta' },
  { id: 'pesas', t: 'La halterofilia', goal: 'a lo más alto' },
  { id: 'arco', t: 'El tiro con arco', goal: 'al centro' },
  { id: 'globo', t: 'La carrera de globos', goal: 'a las nubes' },
];
/** El deporte de cada semana sale al azar: el mismo para toda la unidad y sin repetir hasta que han salido todos. */
function shuffled(seed) {
  let h = 2166136261; for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const L = SCENES.map((_, i) => i);
  for (let i = L.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h ^ (h >>> 13)) >>> 0; const k = h % (i + 1); [L[i], L[k]] = [L[k], L[i]]; }
  return L;
}
function sceneOf(monday, unit) {
  const N = SCENES.length, n = Math.round((Date.parse(monday + 'T12:00:00Z') - Date.parse('2026-12-21T12:00:00Z')) / 6048e5), c = Math.floor(n / N);
  // los tres últimos de la tanda anterior no salen al empezar la siguiente
  const L = shuffled(unit + '|' + c), late = shuffled(unit + '|' + (c - 1)).slice(-3), head = L.slice(0, N - 3);
  return SCENES[[...head.filter(i => !late.includes(i)), ...head.filter(i => late.includes(i)), ...L.slice(-3)][n - c * N]];
}
let wkOff = 0, wkSeen = '';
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

const colName = (x, n) => n > 6 ? (x.m.me ? 'Tú' : short(x.m.name).slice(0, 4)) : x.m.me ? 'Tú' : short(x.m.name);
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
  bici(L, F) {
    const lh = 56, top = 66, h = top + lh * L.length + 10, X = f => 42 + f * 262;
    return { h, s: `${clips(13)}<rect width="360" height="${h}" fill="#E4EEF4"/><circle cx="300" cy="22" r="13" fill="#F6D58E"/><path d="M0,60 L50,24 L96,52 L150,14 L214,54 L268,30 L330,56 L360,44 V72 H0 Z" fill="#B9CBB4"/><path d="M150,14 l-14,11 9,-2 6,6 7,-6 9,4 Z" fill="#fff"/><path d="M0,58 Q90,44 190,58 T360,54 V72 H0 Z" fill="#98B48C"/>${pine(24, 30, .9)}${pine(112, 34, .8)}${pine(236, 34, .9)}
      <rect y="${top}" width="360" height="${lh * L.length}" fill="#C3C6CC"/><path d="M0,${top} H360 M0,${top + lh * L.length} H360" stroke="#fff" stroke-width="3"/>${L.slice(1).map((_, i) => `<path d="M0,${top + lh * (i + 1)} H360" stroke="#fff" stroke-width="2.4" stroke-dasharray="16 12"/>`).join('')}<rect y="${top + lh * L.length + 1.5}" width="360" height="10" fill="#98B48C"/>
      <path d="M334,${top} V${top + lh * L.length}" stroke="#fff" stroke-width="10"/><path d="M331.5,${top} V${top + lh * L.length}" stroke="${NAVY}" stroke-width="5" stroke-dasharray="5 5"/><path d="M336.5,${top + 5} V${top + lh * L.length}" stroke="${NAVY}" stroke-width="5" stroke-dasharray="5 5"/>${flag(334, top, 30)}
      ${L.map((x, i) => { const y = top + lh * i + 21, px = X(F[i]), c = x.m.me ? GOLD : NAVY; const wheel = cx => `<g transform="translate(${cx},20)"><circle r="8.5" fill="#fff" fill-opacity=".5" stroke="${NAVY}" stroke-width="2.4"/><path class="wk-spin" d="M-7,0 H7 M0,-7 V7" stroke="${NAVY}" stroke-width="1.2"/></g>`;
        return mover([[42, y], [+px.toFixed(1), y]], `<ellipse cy="30" rx="26" ry="2.6" fill="#1B1A22" opacity=".18"/>${wheel(-15)}${wheel(15)}<path d="M-15,20 L-6,8 H10 L15,20 M-6,8 L1,20 L10,8 M10,8 l-1,-5 h6 M-15,20 H1" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/><g transform="translate(-2,-6)">${headSvg(x.m, 13)}</g>${tag(px, px > 170 ? 32 : 32, x.m)}`); }).join('')}` };
  },
  piscina(L, F) {
    const lh = 50, top = 26, h = top + lh * L.length + 14, X = f => 76 + f * 244;
    return { h, s: `${clips(13)}<rect width="360" height="${h}" fill="#EFE8D8"/><path d="M0,13 H360" stroke="#DDD2BA" stroke-width="2" stroke-dasharray="24 3"/><rect x="24" y="${top}" width="314" height="${lh * L.length}" fill="#8CCFE0"/>
      <g class="wk-wave">${L.map((_, i) => `<path d="M${36 + i * 13 % 30},${top + lh * i + 13} q8,-4 16,0 t16,0 M${190 + i * 29 % 60},${top + lh * i + 40} q8,-4 16,0 t16,0 M${110 + i * 37 % 50},${top + lh * i + 37} q8,-4 16,0 t16,0" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".6"/>`).join('')}</g>
      ${L.slice(1).map((_, i) => `<path d="M24,${top + lh * (i + 1)} H338" stroke="#fff" stroke-width="4"/><path d="M24,${top + lh * (i + 1)} H338" stroke="#D9683F" stroke-width="4" stroke-dasharray="9 9"/>`).join('')}
      <rect x="24" y="${top}" width="314" height="${lh * L.length}" fill="none" stroke="#fff" stroke-width="3"/><rect x="336" y="${top}" width="6" height="${lh * L.length}" fill="${GOLD}"/>
      ${L.map((x, i) => { const y = top + lh * i + 25, px = X(F[i]), c = x.m.me ? GOLD : NAVY; return `<rect x="3" y="${y - 12}" width="19" height="24" rx="4" fill="${NAVY}"/><text x="12.5" y="${y + 5}" text-anchor="middle" class="wk-n" style="fill:#fff">${i + 1}</text>` + mover([[76, y], [+px.toFixed(1), y]], `<path d="M-14,2 H-34" stroke="${c}" stroke-width="7" stroke-linecap="round"/><g fill="#fff" class="wk-kick"><circle cx="-39" cy="-2" r="3.4"/><circle cx="-44" cy="4" r="2.6"/><circle cx="-38" cy="7" r="2.2"/></g><path class="wk-crawl" d="M-6,-9 Q6,-24 17,-13" stroke="${c}" stroke-width="5" stroke-linecap="round" fill="none"/>${headSvg(x.m, 13)}<path d="M-17,11 q8.5,-5 17,0 t17,0 V17 H-17 Z" fill="#8CCFE0"/><path d="M-17,11 q8.5,-5 17,0 t17,0" stroke="#fff" stroke-width="2" fill="none"/>${tag(px, px > 170 ? 52 : 26, x.m)}`); }).join('')}` };
  },
  esqui(L, F) {
    const n = L.length, w = 344 / n, r = Math.min(15, Math.floor(w / 2) - 4), H = 296, amp = Math.min(13, w / 2 - r - 1), T = 62, D = 172;
    const at = (cx, f) => [+(cx + Math.sin(f * Math.PI * 4) * amp).toFixed(1), +(T + f * D).toFixed(1)];
    return { h: H, s: `${clips(r)}<rect width="360" height="${H}" fill="#F4F8FB"/><rect width="360" height="44" fill="#D5E6F0"/><path d="M0,44 L46,14 L88,38 L140,8 L196,40 L250,16 L304,42 L360,20 V52 H0 Z" fill="#B5CAD8"/><path d="M0,46 Q180,34 360,46 V60 H0 Z" fill="#F4F8FB"/>${pine(10, 44, .8)}${pine(350, 46, .8)}
      <path d="M0,120 Q180,108 360,122 M0,190 Q180,178 360,192" stroke="#DCE8EF" stroke-width="3" fill="none"/>
      ${L.map((x, i) => { const cx = 8 + w * (i + .5), side = Math.min(w / 2 - 3, r + amp + 5);
        const gates = [.125, .375, .625, .875].map((f, k) => { const gx = cx + (k % 2 ? -1 : 1) * side, gy = T + f * D; return `<path d="M${gx.toFixed(1)},${gy + 9} v-19" stroke="${NAVY}" stroke-width="1.8"/><path d="M${gx.toFixed(1)},${gy - 10} l${k % 2 ? 9 : -9},4 ${k % 2 ? -9 : 9},4 Z" fill="${k % 2 ? '#2F6B9A' : '#D9683F'}"/>`; }).join('');
        const steps = Math.max(1, Math.round(F[i] * 24)), P = [...Array(steps + 1)].map((_, k) => at(cx, F[i] * k / steps));
        return `${gates}<polyline points="${P.map(q => q.join(',')).join(' ')}" fill="none" stroke="#BCD2DF" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` + mover(P, `<path d="M-6,${r - 2} V${r + 15} M6,${r - 2} V${r + 15}" stroke="${x.m.me ? GOLD : NAVY}" stroke-width="4" stroke-linecap="round"/><path d="M${-r + 1},2 L${-r - 4},${r + 9} M${r - 1},2 L${r + 4},${r + 9}" stroke="${NAVY}" stroke-width="2" stroke-linecap="round"/>${headSvg(x.m, r)}`) + `<text x="${cx.toFixed(1)}" y="287" text-anchor="middle" class="wk-n">${colName(x, n)}</text>`; }).join('')}
      <path d="M0,266 H360" stroke="${NAVY}" stroke-width="7"/><path d="M0,264.3 H360 M6,267.7 H360" stroke="#fff" stroke-width="3.4" stroke-dasharray="6 6"/>` };
  },
  pesas(L, F) {
    const n = L.length, w = 344 / n, r = Math.min(17, Math.floor(w / 2) - 6), H = 262, half = Math.min(46, w / 2 - 3), Y = f => 172 - f * 104;
    return { h: H, s: `${clips(r)}<rect width="360" height="${H}" fill="#EFE8D8"/><path d="M0,40 H360 M0,72 H360 M0,104 H360 M0,136 H360 M0,168 H360" stroke="#E1D7C0" stroke-width="2"/><path d="M0,60 H360" stroke="${GOLD}" stroke-width="2.4" stroke-dasharray="7 6"/><rect y="214" width="360" height="48" fill="#B98F5E"/><path d="M0,214 H360" stroke="#96703F" stroke-width="3"/>
      ${L.map((x, i) => { const cx = +(8 + w * (i + .5)).toFixed(1), y = +Y(F[i]).toFixed(1), c = x.m.me ? GOLD : NAVY, pl = 8 + F[i] * 9, ax = Math.min(r + 3, half - 7);
        return `<path d="M${cx - 5},196 L${cx - 9},215 M${cx + 5},196 L${cx + 9},215" stroke="${NAVY}" stroke-width="7" stroke-linecap="round"/><clipPath id="wkp${i}"><rect x="${cx - w / 2}" y="0" width="${w}" height="184"/></clipPath>
        <g clip-path="url(#wkp${i})">${mover([[cx, 172], [cx, y]], `<path d="M${-ax},0 V130 M${ax},0 V130" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`)}</g><path d="M${cx - ax},184 Q${cx},${190} ${cx + ax},184 L${cx + 7},202 H${cx - 7} Z" fill="${c}" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>
        <g transform="translate(${cx},164)">${headSvg(x.m, r)}</g>` + mover([[cx, 172], [cx, y]], `<path d="M${-half},0 H${half}" stroke="#5E626D" stroke-width="3.6" stroke-linecap="round"/>${[-1, 1].map(k => `<rect x="${k * (half - 5) - 3}" y="${-pl}" width="6" height="${2 * pl}" rx="2.5" fill="#D9683F"/><rect x="${k * (half - 10.5) - 2}" y="${-pl * .7}" width="4" height="${1.4 * pl}" rx="2" fill="${NAVY}"/><circle cx="${k * ax}" r="4" fill="#E9BD9C"/>`).join('')}`) + `<text x="${cx}" y="242" text-anchor="middle" class="wk-n">${colName(x, n)}</text>`; }).join('')}` };
  },
  arco(L, F) {
    const n = L.length, cx = 180, cy = 148, R = 124, min = n > 1 ? Math.min(46, 18 / Math.sin(Math.PI / n)) : 0, tie = n > 1 && F[0] === F[1];
    const pos = L.map((_, i) => { const a = -Math.PI / 2 + .5 + i * 2 * Math.PI / n, d = i || tie ? min + (1 - F[i]) * (R - 6 - min) : (1 - F[i]) * (R - 6); return [a, d]; });
    const pt = (a, d) => [+(cx + Math.cos(a) * d).toFixed(1), +(cy + Math.sin(a) * d).toFixed(1)];
    return { h: 304, s: `${clips(14)}<rect width="360" height="304" fill="#DCE9D3"/><path d="M0,222 Q90,204 190,220 T360,212 V304 H0 Z" fill="#B7CDA6"/>${pine(26, 176, 1.5)}${pine(336, 180, 1.4)}<path d="M112,232 L84,300 M248,232 L276,300" stroke="#8F6B45" stroke-width="9" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${cy}" r="${R + 5}" fill="#C9A86E"/>${[['#fff', 1], ['#E4E2DC', .8], ['#8DB8D4', .6], ['#D9785A', .4], ['#EBC766', .2]].map(([f, k]) => `<circle cx="${cx}" cy="${cy}" r="${R * k}" fill="${f}" stroke="#fff" stroke-width="1.5"/>`).join('')}<path d="M${cx - 5},${cy} h10 M${cx},${cy - 5} v10" stroke="${NAVY}" stroke-width="1.6"/>
      ${L.map((x, i) => { const [a, d] = pos[i], P = pt(a, d); return mover([pt(a, R + 22), P], `<path d="M0,0 L20,-20" stroke="#8F6B45" stroke-width="3" stroke-linecap="round"/><path d="M16,-16 l2,-9 5,-3 -1,6 6,-1 -3,5 Z" fill="${x.m.me ? GOLD : NAVY}"/>${headSvg(x.m, 14)}<text y="27" text-anchor="middle" class="wk-n halo">${x.m.me ? 'Tú' : short(x.m.name)}</text>`); }).reverse().join('')}` };
  },
  globo(L, F) {
    const n = L.length, w = 344 / n, R = Math.min(25, w / 2 - 1.5), r = Math.floor(R - 6), H = 304, Y = f => 214 - f * 156, C = ['#D9785A', '#2F6B66', '#8A6430', '#5B7FA6', '#7B3B2E', '#6F8F6A', '#A0688A', NAVY];
    return { h: H, s: `${clips(r)}<rect width="360" height="${H}" fill="#DCEBF3"/><circle cx="318" cy="96" r="17" fill="#F6D58E"/><g fill="#fff" class="wk-cloud"><ellipse cx="50" cy="16" rx="56" ry="15"/><ellipse cx="140" cy="10" rx="52" ry="15"/><ellipse cx="228" cy="15" rx="58" ry="14"/><ellipse cx="318" cy="10" rx="58" ry="17"/></g><path d="M0,236 L66,196 L128,232 L196,188 L270,234 L322,206 L360,226 V${H} H0 Z" fill="#C4D6CF"/><path d="M0,262 Q90,246 180,260 T360,256 V${H} H0 Z" fill="#A9C09B"/>
      ${L.map((x, i) => { const cx = +(8 + w * (i + .5)).toFixed(1), y = +Y(F[i]).toFixed(1), c = x.m.me ? GOLD : C[i % C.length], k = R / 25;
        return mover([[cx, 214], [cx, y]], `<g class="wk-boat" style="animation-delay:${-i * .6}s"><path d="M${-9 * k},${R + 1} L-5,${R + 13} M${9 * k},${R + 1} L5,${R + 13}" stroke="#8F6B45" stroke-width="1.6"/><path d="M${-R},-2 C${-R},${-R * 1.4} ${R},${-R * 1.4} ${R},-2 C${R},${R * .6} ${9 * k},${R * .85} ${8 * k},${R + 3} H${-8 * k} C${-9 * k},${R * .85} ${-R},${R * .6} ${-R},-2 Z" fill="${c}"/><path d="M${-R + 1},-7 Q0,${-R * .55} ${R - 1},-7" stroke="#fff" stroke-width="2.4" fill="none" opacity=".65"/><g transform="translate(0,-1)">${headSvg(x.m, r)}</g><rect x="-6.5" y="${R + 12}" width="13" height="9" rx="2" fill="#8F6B45"/></g>`) + `<text x="${cx}" y="292" text-anchor="middle" class="wk-n">${colName(x, n)}</text>`; }).join('')}` };
  },
};

// ------------------------------------------------------------------ tarjeta en la pestaña Unidad
const dayMonth = iso => new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
function weekCard() {
  if (!board.members.some(m => m.weeks)) return '';
  const mon = wkMonday(), all = weekRank(board, mon), S = sceneOf(mon, grp.id);
  // en el dibujo caben 8: los primeros y, si no estás, tú
  let L = all.slice(0, 8); const me = all.find(x => x.m.me); if (me && !L.includes(me)) L = [...L.slice(0, 7), me];
  const F = weekProgress(all, mon), pic = DRAW[S.id](L, L.map(x => F[all.indexOf(x)]));
  const first = all.filter(x => x.pos === 1 && x.v), names = first.map(x => x.m.me ? 'tú' : esc(x.m.name.split(' ')[0]));
  const who = names.length > 1 ? names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1] : names[0];
  const say = !first.length ? (wkOff ? 'Esa semana nadie sumó puntos.' : 'Todos en la salida. El primero que se mueva, se pone en cabeza.')
    : names.length > 1 ? `${wkOff ? 'Empate' : 'Empatados en cabeza'}: ${who}.`
    : wkOff ? (first[0].m.me ? '🏆 Ganaste tú.' : `🏆 Ganó ${who}.`) : (first[0].m.me ? 'Vas en cabeza. ' : `${who} va en cabeza. `) + `El domingo se llega ${S.goal}.`;
  const older = board.members.some(m => Object.keys(m.weeks || {}).some(w => w < mon));
  return `<div class="card"><div class="wk-top"><button class="btn ghost" id="wkPrev" aria-label="Semana anterior"${older ? '' : ' disabled'}>‹</button>
      <div><div class="eyebrow">${wkOff === 0 ? 'Esta semana' : wkOff === 1 ? 'La semana pasada' : `${dayMonth(mon)} – ${dayMonth(addDays(mon, 6))}`}</div><h2>${S.t}</h2></div>
      <button class="btn ghost" id="wkNext" aria-label="Semana siguiente"${wkOff ? '' : ' disabled'}>›</button></div>
    <svg class="wk" id="wkPic" viewBox="0 0 360 ${pic.h}" role="img" aria-label="${S.t}: ${all.map(x => `${esc(x.m.name)}, ${x.v} puntos`).join('; ')}">${pic.s}</svg>
    <p><b>${say}</b></p>
    <div>${all.map(x => `<div class="wk-r${x.m.me ? ' me' : ''}"><span class="rkn">${x.v ? x.pos + '.º' : '—'}</span>${badged(x.m)}<b>${esc(x.m.name)}${x.m.me ? ' (tú)' : ''}${honorText(x.m)}</b><span>${x.v} ${x.v === 1 ? 'punto' : 'puntos'}</span></div>`).join('')}</div>
    <button class="btn link" id="wkHow">Cómo se puntúa</button></div>`;
}
function wireWeek() {
  if (!$('wkPic')) return;
  const go = f => { f(); render(); };
  $('wkPrev').onclick = () => go(() => { wkOff++; });
  $('wkNext').onclick = () => go(() => { wkOff--; });
  $('wkHow').onclick = pointsSheet;
  // se mueven desde la salida solo la primera vez que se ve ese dibujo con esos puntos
  const key = [grp.id, wkOff, weekRank(board, wkMonday()).map(x => x.v)].join('|');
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
    <ul class="exlist">${row('Cada día con algo hecho', '10 puntos')}${row('10 sentadillas, zancadas o abdominales', '1 punto')}${row('10 flexiones', '2 puntos')}${row('10 burpees', '3 puntos')}${row('10 dominadas', '5 puntos')}${row('1 minuto de plancha', '2 puntos')}${row('1 km de marcha', '3 puntos')}${row('1 km corriendo', '5 puntos')}${row('1 km en cinta', '2,5 puntos')}${row('1 km en bici', '1 punto')}${row('1 asalto de Fit Boxing, con foto o confirmado', '3 puntos')}${board.duels ? row('Superar un «Lo dudo»', '+15 puntos') + row('Ganar un «Al fallo»', '+15 puntos') + row('Perderlo dando la cara', '+5 puntos') + row('No responder a un reto', '−15 puntos') : ''}</ul>${board.duels ? HONOR_HELP : ''}`);
}
