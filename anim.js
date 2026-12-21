// Instrucción · animaciones de los ejercicios (figura de perfil, mirando a la derecha)
// Cada ejercicio son dos posturas (A y B) y la figura va y vuelve entre ellas.
// Ángulos en grados: 0 = hacia abajo, 90 = hacia delante, 180 = hacia arriba, -90 = hacia atrás.
// t = inclinación del tronco (0 = recto, 90 = tumbado boca abajo hacia delante, -90 = boca arriba).
// a/b = brazo cercano/lejano [brazo, antebrazo]; l/m = pierna cercana/lejana [muslo, espinilla].
// H/Hb = punto donde apoya la mano cercana/lejana (si lo hay), F = pie lejano. El pie cercano está en (0,0).
(function () {
  const L = { T: 46, N: 5, R: 9, UA: 24, FA: 22, TH: 28, SH: 29 };
  const rad = d => d * Math.PI / 180;
  const dir = d => [Math.sin(rad(d)), Math.cos(rad(d))];
  const add = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
  function ik(S, T, a, b, bend) {
    const dx = T[0] - S[0], dy = T[1] - S[1]; let d = Math.hypot(dx, dy); d = Math.min(d, a + b - .01);
    const base = Math.atan2(dy, dx), off = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
    const ang = base + bend * off; const E = [S[0] + a * Math.cos(ang), S[1] + a * Math.sin(ang)];
    const ang2 = Math.atan2(dy, dx); return [E, [S[0] + Math.cos(ang2) * Math.min(Math.hypot(dx, dy), a + b), S[1] + Math.sin(ang2) * Math.min(Math.hypot(dx, dy), a + b)]];
  }
  function solve(p) {
    const F1 = [0, p.fy || 0];
    const K1 = add(F1, dir(p.l[1]), -L.SH), Hp = add(K1, dir(p.l[0]), -L.TH);
    const td = [Math.sin(rad(p.t)), -Math.cos(rad(p.t))];
    const Sh = add(Hp, td, L.T);
    const hd = [Math.sin(rad(p.t + (p.h || 0))), -Math.cos(rad(p.t + (p.h || 0)))];
    const Hd = add(Sh, hd, L.N + L.R);
    let K2, F2;
    if (p.F) [K2, F2] = ik(Hp, p.F, L.TH, L.SH, p.Fb || -1); else { K2 = add(Hp, dir(p.m[0]), L.TH); F2 = add(K2, dir(p.m[1]), L.SH); }
    const arm = (ang, T, bend) => {
      if (T) return ik(Sh, T, L.UA, L.FA, bend || 1);
      const E = add(Sh, dir(ang[0]), L.UA); return [E, add(E, dir(ang[1]), L.FA)];
    };
    const [E1, W1] = arm(p.a, p.H, p.Hk), [E2, W2] = arm(p.b, p.Hb || p.H, p.Hk);
    let P = { Hp, Sh, Hd, K1, F1, K2, F2, E1, W1, E2, W2 };
    if (p.hang != null && p.H) {                 // colgado de la barra: el hombro queda a p.hang por debajo de las manos
      const dy = p.H[1] + p.hang - Sh[1];
      for (const k of ['Hp', 'Sh', 'Hd', 'K1', 'F1', 'K2', 'F2']) P[k] = [P[k][0], P[k][1] + dy];
      const [e1, w1] = ik(P.Sh, p.H, L.UA, L.FA, p.Hk || 1), [e2, w2] = ik(P.Sh, p.Hb || p.H, L.UA, L.FA, p.Hk || 1);
      Object.assign(P, { E1: e1, W1: w1, E2: e2, W2: w2 });
    } else if (p.ground !== false) {
      let low = Math.max(F1[1], F2[1], K1[1], K2[1], W1[1], W2[1], Hp[1] + 4, Sh[1] + 4, Hd[1] + L.R);
      const dy = -low - (p.lift || 0);
      for (const k in P) P[k] = [P[k][0], P[k][1] + dy];
    }
    return P;
  }
  const mix = (A, B, k) => { const o = {}; for (const key of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const a = A[key] ?? B[key], b = B[key] ?? A[key];
    o[key] = typeof a === 'number' && typeof b === 'number' ? a + (b - a) * k
      : Array.isArray(a) && Array.isArray(b) ? a.map((x, i) => x + (b[i] - x) * k) : (k < .5 ? a : b);
  } return o; };

  // ---------------------------------------------------------------- posturas base
  const ST = { t: 0, a: [6, 10], b: [-6, -2], l: [2, 0], m: [-2, 0] };
  const S = (o) => Object.assign({}, ST, o);
  const SQUAT = S({ t: 42, a: [88, 88], b: [84, 84], l: [82, -28], m: [80, -28] });
  const ARMS_FWD = S({ a: [88, 88], b: [84, 84] });

  const X = {
    // calentamiento
    'Círculos de brazos': { A: S({ a: [90, 90], b: [-90, -90] }), B: S({ a: [-90, -90], b: [90, 90] }), dur: 1.2, mid: S({ a: [180, 180], b: [0, 0] }) },
    'Rotación de cadera': { A: S({ t: -8, a: [30, 150], b: [30, 150] }), B: S({ t: 8, a: [30, 150], b: [30, 150], l: [8, 4], m: [4, 2] }), dur: 1.4 },
    'Sentadilla suave': { A: S({}), B: S({ t: 30, a: [70, 70], b: [66, 66], l: [60, -22], m: [58, -22] }), dur: 2.4 },
    'Marcha con brazos': { A: S({ a: [-40, 20], b: [50, 110], l: [80, 0], m: [-4, 0] }), B: S({ a: [50, 110], b: [-40, 20], l: [-4, 0], m: [80, 0] }), dur: 1.1, near: 'both' },
    // piernas
    'Sentadilla a la silla': { A: ARMS_FWD, B: S({ t: 34, a: [88, 88], b: [84, 84], l: [84, -12], m: [82, -12] }), dur: 2.6, props: [['chair', -30, -30]] },
    'Sentadilla': { A: ARMS_FWD, B: SQUAT, dur: 2.2 },
    'Sentadilla con pausa': { A: ARMS_FWD, B: SQUAT, dur: 3.4, hold: .35 },
    'Zancada alterna': { A: S({ l: [4, 0], m: [-18, -18] }), B: S({ t: 4, a: [10, 20], b: [-10, 0], l: [82, 2], m: [-22, -100] }), dur: 2.4 },
    'Sentadilla búlgara': { A: S({ l: [12, 2], F: [-52, -28], Fb: 1 }), B: S({ t: 14, a: [20, 30], b: [10, 20], l: [70, -4], F: [-52, -28], Fb: 1 }), dur: 2.4, props: [['chair', -58, -28]] },
    'Sentadilla con salto': { A: SQUAT, B: S({ a: [170, 175], b: [166, 172], lift: 14 }), dur: 1.2 },
    // empuje
    'Flexión en la pared': { A: { t: 20, l: [-20, -20], m: [-20, -20], H: [74, -92] }, B: { t: 30, l: [-30, -30], m: [-30, -30], H: [74, -92], Hk: -1 }, dur: 2.2, props: [['wall', 78]], ground: false },
    'Flexión inclinada': { A: { t: 46, l: [-46, -46], m: [-46, -46], H: [88, -40] }, B: { t: 58, l: [-58, -58], m: [-58, -58], H: [88, -40], Hk: -1 }, dur: 2.2, props: [['bench', 88, -40]], ground: false },
    'Flexión de rodillas': { A: { t: 52, l: [-52, -90], m: [-52, -90], H: [87, 0] }, B: { t: 70, l: [-70, -90], m: [-70, -90], H: [87, 0], Hk: -1 }, dur: 2.2, ground: false },
    'Flexión': { A: { t: 63, l: [-63, -63], m: [-63, -63], H: [92, 0] }, B: { t: 80, l: [-80, -80], m: [-80, -80], H: [92, 0], Hk: -1 }, dur: 2.2, ground: false },
    'Flexión declinada': { A: { fy: -30, t: 81, l: [-81, -81], m: [-81, -81], H: [102, 0] }, B: { fy: -30, t: 96, l: [-96, -96], m: [-96, -96], H: [102, 0], Hk: -1 }, dur: 2.2, props: [['chair', -6, -30]], ground: false },
    'Flexión diamante': { A: { t: 63, l: [-63, -63], m: [-63, -63], H: [94, 0] }, B: { t: 79, l: [-79, -79], m: [-79, -79], H: [94, 0], Hk: -1 }, dur: 2.4, ground: false },
    // cadera
    'Puente de glúteo': { A: { t: -88, l: [135, 20], m: [132, 20], a: [92, 92], b: [90, 90] }, B: { t: -62, l: [102, 20], m: [100, 20], a: [96, 96], b: [94, 94], ground: false }, dur: 2.2 },
    'Puente de glúteo con pausa': { A: { t: -88, l: [135, 20], m: [132, 20], a: [92, 92], b: [90, 90] }, B: { t: -62, l: [102, 20], m: [100, 20], a: [96, 96], b: [94, 94], ground: false }, dur: 3.4, hold: .4 },
    'Puente a una pierna': { A: { t: -88, l: [135, 20], m: [120, 120], a: [92, 92], b: [90, 90] }, B: { t: -62, l: [102, 20], m: [118, 118], a: [96, 96], b: [94, 94], ground: false }, dur: 2.2 },
    'Peso muerto con mochila': { A: S({ a: [0, 0], b: [0, 0] }), B: S({ t: 70, a: [12, 12], b: [10, 10], l: [-14, -8], m: [-14, -8] }), dur: 2.4, bag: 1 },
    'Peso muerto a una pierna': { A: S({ a: [0, 0], b: [0, 0] }), B: S({ t: 84, a: [4, 4], b: [2, 2], l: [-4, 0], m: [-92, -92] }), dur: 2.6 },
    // tirón
    'Superman': { A: { t: 90, l: [-90, -90], m: [-90, -90], a: [90, 90], b: [88, 88] }, B: { t: 100, h: -12, arch: -6, l: [-100, -100], m: [-100, -100], a: [104, 104], b: [102, 102] }, dur: 2.2 },
    'Remo con mochila': { A: S({ t: 55, a: [6, 6], b: [4, 4], l: [20, -10], m: [20, -10] }), B: S({ t: 55, a: [-70, 30], b: [-72, 28], l: [20, -10], m: [20, -10] }), dur: 2, bag: 1 },
    'Remo con banda': { A: S({ t: 0, a: [90, 90], b: [88, 88], l: [30, -20], m: [28, -20] }), B: S({ t: -4, a: [-30, 90], b: [-32, 88], l: [30, -20], m: [28, -20] }), dur: 2, band: 1 },
    'Remo invertido bajo la mesa': { A: { t: -75, l: [75, 75], m: [75, 75], H: [-99, -72] }, B: { t: -55, l: [55, 55], m: [55, 55], H: [-99, -72], Hk: 1 }, dur: 2.2, props: [['table', -84, -72]], ground: false },
    'Dominada negativa': { A: { t: 2, l: [8, -6], m: [12, -14], H: [6, -150], hang: 8, Hk: -1 }, B: { t: 0, l: [6, -4], m: [10, -12], H: [6, -150], hang: 44, Hk: -1 }, dur: 3.2, props: [['bar', 6, -150]], ground: false },
    'Dominada': { A: { t: 0, l: [6, -4], m: [10, -12], H: [6, -150], hang: 44, Hk: -1 }, B: { t: 2, l: [8, -6], m: [12, -14], H: [6, -150], hang: 8, Hk: -1 }, dur: 2.4, props: [['bar', 6, -150]], ground: false },
    // core
    'Plancha de rodillas': { A: { t: 70, l: [-70, -90], m: [-70, -90], a: [-4, 86], b: [-6, 84] }, B: { t: 71, l: [-71, -90], m: [-71, -90], a: [-4, 86], b: [-6, 84] }, dur: 3, knees: 1 },
    'Plancha': { A: { t: 86, l: [-86, -86], m: [-86, -86], a: [-4, 86], b: [-6, 84] }, B: { t: 87, l: [-87, -87], m: [-87, -87], a: [-4, 86], b: [-6, 84] }, dur: 3 },
    'Plancha con toque de hombro': { A: { t: 63, l: [-63, -63], m: [-63, -63], H: [92, 0] }, B: { t: 63, l: [-63, -63], m: [-63, -63], H: [92, 0], Hb: [80, -44] }, dur: 1.4, ground: false },
    'Hollow': { A: { t: -66, h: 10, arch: 6, l: [112, 112], m: [110, 110], a: [-150, -150], b: [-148, -148] }, B: { t: -60, h: 12, arch: 8, l: [118, 118], m: [116, 116], a: [-156, -156], b: [-154, -154] }, dur: 2.6 },
    'Plancha lateral con elevación': { A: { t: 76, l: [-76, -76], m: [-76, -76], a: [-4, 86], b: [180, 180] }, B: { t: 62, l: [-62, -62], m: [-62, -62], a: [-4, 86], b: [180, 180] }, dur: 2 },
    // cardio
    'Marcha en el sitio': { A: S({ a: [-40, 30], b: [60, 120], l: [88, 0], m: [-2, 0] }), B: S({ a: [60, 120], b: [-40, 30], l: [-2, 0], m: [88, 0] }), dur: 1, near: 'both' },
    'Jumping jack sin salto': { A: S({}), B: S({ a: [150, 165], b: [-150, -165], l: [2, 0], m: [-28, -28] }), dur: 1.4 },
    'Escaladores': { A: { t: 72, l: [-72, -72], m: [70, -60], a: [0, 0], b: [-2, -2] }, B: { t: 72, l: [70, -60], m: [-72, -72], a: [0, 0], b: [-2, -2] }, dur: .9, near: 'both', ground: false },
    'Jumping jacks': { A: S({}), B: S({ a: [150, 165], b: [-150, -165], l: [12, 12], m: [-12, -12], lift: 8 }), dur: 1 },
    'Burpee': { A: S({ a: [170, 175], b: [166, 172], lift: 16 }), B: { t: 63, l: [-63, -63], m: [-63, -63], a: [6, 6], b: [4, 4] }, mid: SQUAT, dur: 2.2 },
    // vuelta a la calma y estiramientos
    'Estiramiento de cuádriceps': { A: S({ a: [-20, 140], m: [-10, -160], b: [90, 90] }), B: S({ a: [-20, 140], m: [-10, -164], b: [92, 92] }), dur: 3 },
    'Estiramiento de isquios': { A: S({ t: 30, a: [40, 40], b: [40, 40], l: [40, 20], m: [-10, -10] }), B: S({ t: 50, a: [60, 60], b: [60, 60], l: [40, 20], m: [-10, -10] }), dur: 3 },
    'Estiramiento de pecho y hombros': { A: S({ a: [-30, -30], b: [-30, -30] }), B: S({ t: -6, a: [-50, -50], b: [-50, -50] }), dur: 3 },
    'Cuello': { A: S({ h: 0 }), B: S({ h: 24 }), dur: 3 },
    'Hombros': { A: S({ a: [90, 90], b: [60, 150] }), B: S({ a: [86, 86], b: [56, 146] }), dur: 3 },
    'Pecho': { A: S({ a: [-30, -30], b: [-30, -30] }), B: S({ t: -6, a: [-50, -50], b: [-50, -50] }), dur: 3 },
    'Espalda': { A: S({ t: 10, h: 20, arch: 6, a: [90, 90], b: [90, 90] }), B: S({ t: 22, h: 34, arch: 10, a: [94, 94], b: [94, 94] }), dur: 3 },
    'Cuádriceps': { A: S({ a: [-20, 140], m: [-10, -160], b: [90, 90] }), B: S({ a: [-20, 140], m: [-10, -164], b: [92, 92] }), dur: 3 },
    'Isquiotibiales': { A: S({ t: 30, a: [40, 40], b: [40, 40], l: [40, 20], m: [-10, -10] }), B: S({ t: 50, a: [60, 60], b: [60, 60], l: [40, 20], m: [-10, -10] }), dur: 3 },
    'Gemelos': { A: { t: 30, l: [-30, -30], m: [10, -10], H: [70, -100] }, B: { t: 36, l: [-36, -36], m: [14, -10], H: [70, -100] }, dur: 3, props: [['wall', 74]], ground: false },
    'Cadera': { A: S({ t: 0, a: [10, 10], b: [10, 10], l: [80, 0], m: [-40, -95] }), B: S({ t: -4, a: [12, 12], b: [12, 12], l: [86, -4], m: [-50, -95] }), dur: 3 },
    'Glúteo': { A: { t: -88, l: [140, 20], m: [150, 95], a: [130, 150], b: [128, 148] }, B: { t: -86, l: [165, 60], m: [170, 110], a: [150, 165], b: [148, 163] }, dur: 3.2 },
    'Postura del niño': { A: { t: 104, h: 12, arch: 6, l: [69, -90], m: [69, -90], a: [96, 92], b: [94, 90] }, B: { t: 108, h: 14, arch: 7, l: [72, -90], m: [72, -90], a: [97, 93], b: [95, 91] }, dur: 4 },
    // yoga
    'Respiración sentado': { A: { t: 0, l: [90, -90], m: [90, -90], a: [40, 80], b: [40, 80] }, B: { t: -3, l: [90, -90], m: [90, -90], a: [42, 82], b: [42, 82] }, dur: 4 },
    'Gato y vaca': { A: { t: 70, h: 45, arch: 10, l: [0, -90], m: [0, -90], H: [72, 0] }, B: { t: 70, h: -35, arch: -9, l: [0, -90], m: [0, -90], H: [72, 0] }, dur: 3.4, ground: false },
    'Perro boca abajo': { A: { t: 120, h: 0, l: [-35, -35], m: [-35, -35], H: [110, 0] }, B: { t: 124, h: 0, l: [-38, -38], m: [-38, -38], H: [110, 0] }, dur: 3.5, ground: false },
    'Montaña': { A: S({ a: [2, 2], b: [-2, -2] }), B: S({ a: [2, 2], b: [-2, -2], lift: 1 }), dur: 4 },
    'Guerrero I (derecha)': { A: S({ a: [178, 180], b: [176, 178], l: [60, -10], m: [-40, -40] }), B: S({ a: [178, 180], b: [176, 178], l: [64, -12], m: [-42, -42] }), dur: 3.5 },
    'Guerrero II (derecha)': { A: S({ a: [90, 90], b: [-90, -90], l: [60, -10], m: [-40, -40], h: 0 }), B: S({ a: [90, 90], b: [-90, -90], l: [64, -12], m: [-42, -42] }), dur: 3.5 },
    'Árbol (derecha)': { A: S({ a: [165, -165], b: [163, -163], m: [60, -110] }), B: S({ a: [167, -167], b: [165, -165], m: [62, -112] }), dur: 3.5 },
    'Cobra': { A: { t: 86, l: [-90, -90], m: [-90, -90], H: [94, 0], Hk: -1 }, B: { t: 55, h: -28, arch: -8, l: [-90, -90], m: [-90, -90], H: [94, 0], Hk: -1 }, dur: 3.2, ground: false },
    'Paloma (derecha)': { A: { t: 2, l: [80, -90], m: [-88, -90], a: [12, 8], b: [10, 6] }, B: { t: 72, h: 10, arch: 5, l: [80, -90], m: [-88, -90], a: [92, 90], b: [90, 88] }, dur: 4 },
    'Torsión tumbado': { A: { t: -88, l: [150, 25], m: [146, 25], a: [-95, -95], b: [-90, -90] }, B: { t: -88, l: [118, 70], m: [112, 70], a: [-95, -95], b: [-90, -90] }, dur: 3.6 },
    'Relajación final': { A: { t: -88, l: [90, 90], m: [88, 88], a: [80, 80], b: [78, 78] }, B: { t: -87, l: [90, 90], m: [88, 88], a: [80, 80], b: [78, 78] }, dur: 4.5 },
    // carrera
    'Corre': { A: S({ t: 10, a: [-50, 40], b: [60, 140], l: [60, -30], m: [-30, -100] }), B: S({ t: 10, a: [60, 140], b: [-50, 40], l: [-30, -100], m: [60, -30], lift: 6 }), dur: .7, near: 'both' },
  };
  const alias = { 'Andar a paso vivo': 'Marcha con brazos', 'Anda': 'Marcha con brazos', 'Andar suave': 'Marcha con brazos', 'Trote suave': 'Corre', 'Ritmo vivo': 'Corre',
    'Guerrero I (izquierda)': 'Guerrero I (derecha)', 'Guerrero II (izquierda)': 'Guerrero II (derecha)', 'Árbol (izquierda)': 'Árbol (derecha)', 'Paloma (izquierda)': 'Paloma (derecha)' };
  const find = n => X[n] || X[alias[n]] || null;

  // ---------------------------------------------------------------- dibujo
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  function frameBox(ex) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9;
    for (const p of [ex.A, ex.B, ex.mid].filter(Boolean)) {
      const P = solve(Object.assign({}, p, ex.ground === false ? { ground: p.ground ?? false } : {}));
      for (const k in P) { x0 = Math.min(x0, P[k][0]); x1 = Math.max(x1, P[k][0]); y0 = Math.min(y0, P[k][1]); }
    }
    for (const pr of ex.props || []) { x0 = Math.min(x0, pr[1] - 12); x1 = Math.max(x1, pr[1] + 12); }
    return { x0, x1, y0 };
  }
  function make(name, opts = {}) {
    const ex = find(name);
    const svg = el('svg', { viewBox: '0 0 200 150', class: 'ex-anim', role: 'img', 'aria-label': 'Cómo se hace: ' + name });
    svg.appendChild(el('rect', { x: 10, y: 134, width: 180, height: 3, rx: 1.5, fill: '#E3DCCB' }));
    if (!ex) { svg.classList.add('ex-none'); return { el: svg, stop() {} }; }
    const bx = frameBox(ex); const ox = 100 - (bx.x0 + bx.x1) / 2; const GY = 134;
    const sc = Math.min(1, 122 / Math.max(1, -bx.y0 + 12), 170 / Math.max(1, bx.x1 - bx.x0 + 20));
    const g = el('g', { transform: `translate(${100} ${GY}) scale(${sc}) translate(${ox - 100} 0)` });
    const C = { far: '#8E99B3', farD: '#7A86A3', near: '#13213F', prop: '#C8975A', propD: '#A87B43', cap: '#C8975A', mat: '#EFE6D2' };
    // esterilla en los ejercicios de suelo
    if (ex.mat || -bx.y0 < 72) g.appendChild(el('rect', { x: bx.x0 - 10, y: -3, width: bx.x1 - bx.x0 + 20, height: 4, rx: 2, fill: C.mat }));
    const shadow = el('ellipse', { cy: 1, ry: 3, fill: 'rgba(19,33,63,.10)' }); g.appendChild(shadow);
    const P1 = (d, w) => el('path', { d, fill: 'none', stroke: C.prop, 'stroke-width': w || 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    for (const [kind, px, py] of ex.props || []) {
      if (kind === 'chair') { g.appendChild(P1(`M${px - 13} ${py} v${-py} M${px + 13} ${py} v${-py} M${px - 13} ${py} v-34`, 3.5)); g.appendChild(P1(`M${px - 15} ${py} h30`, 5)); }
      if (kind === 'bench') { g.appendChild(P1(`M${px - 18} ${py} v${-py} M${px + 18} ${py} v${-py}`, 3.5)); g.appendChild(P1(`M${px - 24} ${py} h48`, 6)); }
      if (kind === 'table') { g.appendChild(P1(`M${px - 34} ${py} v${-py} M${px + 26} ${py} v${-py}`, 3.5)); g.appendChild(P1(`M${px - 40} ${py} h72`, 6)); }
      if (kind === 'wall') { g.appendChild(el('rect', { x: px, y: -140, width: 10, height: 140, fill: '#E3DCCB' })); g.appendChild(el('path', { d: `M${px} -140 v140`, stroke: '#D2C8B2', 'stroke-width': 1.5 })); }
      if (kind === 'bar') { g.appendChild(P1(`M${px - 36} ${py} h72`, 4.5)); g.appendChild(P1(`M${px - 36} ${py} v-14 M${px + 36} ${py} v-14`, 3)); }
    }
    const seg = (w, c) => el('path', { fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const dot = (r, c) => el('circle', { r, fill: c });
    const limb = (c, w1, w2, w3, hand) => ({ a: seg(w1, c), b: seg(w2, c), c: hand ? dot(w3, c) : seg(w3, c) });
    const fl = limb(C.far, 11, 8.5, 5.5), fa = limb(C.far, 8, 6.5, 3.4, 1), nl = limb(C.near, 11, 8.5, 5.5), na = limb(C.near, 8, 6.5, 3.4, 1);
    const torso = seg(17, C.near), neck = seg(6, C.near), belt = seg(17, C.prop);
    belt.setAttribute('stroke-dasharray', '0 100'); belt.setAttribute('stroke-linecap', 'butt');
    const headG = el('g', {}); headG.appendChild(el('circle', { r: L.R + .5, fill: C.near }));
    headG.appendChild(el('path', { d: `M${-L.R - 1} -1.5 A${L.R + 1} ${L.R + 1} 0 0 1 ${L.R + 1} -1.5 Z`, fill: C.cap }));   // gorra
    headG.appendChild(el('path', { d: `M${L.R - 2} -3 L${L.R + 7} -1.2 L${L.R - 1} 0.6 Z`, fill: C.propD }));          // visera
    const bag = ex.bag ? el('rect', { width: 15, height: 17, rx: 4, fill: C.prop }) : null;
    const add2 = (o) => [o.a, o.b, o.c].forEach(x => g.appendChild(x));
    add2(fl); add2(fa); g.appendChild(neck); g.appendChild(torso); g.appendChild(headG); add2(nl); add2(na); if (bag) g.appendChild(bag);
    svg.appendChild(g);
    const f = n => n.toFixed(1);
    const line2 = (p, a, b) => p.setAttribute('d', `M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}`);
    const toe = (K, F) => { const vx = F[0] - K[0], vy = F[1] - K[1], n = Math.hypot(vx, vy) || 1; return [F[0] + vy / n * 8, F[1] - vx / n * 8]; };
    function draw(k) {
      let pose;
      if (ex.mid) pose = k < .5 ? mix(ex.A, ex.mid, k * 2) : mix(ex.mid, ex.B, k * 2 - 1);
      else pose = mix(ex.A, ex.B, k);
      if (ex.ground === false && pose.ground === undefined) pose.ground = false;
      const P = solve(pose);
      const legs = [[fl, P.K2, P.F2], [nl, P.K1, P.F1]];
      for (const [o, K, F] of legs) { line2(o.a, P.Hp, K); line2(o.b, K, F); line2(o.c, F, toe(K, F)); }
      for (const [o, E, W] of [[fa, P.E2, P.W2], [na, P.E1, P.W1]]) { line2(o.a, P.Sh, E); line2(o.b, E, W); o.c.setAttribute('cx', f(W[0])); o.c.setAttribute('cy', f(W[1])); }
      // tronco algo curvo (arch > 0 redondea la espalda, < 0 la arquea)
      const ux = P.Sh[0] - P.Hp[0], uy = P.Sh[1] - P.Hp[1], n = Math.hypot(ux, uy) || 1, ar = pose.arch || 0;
      const cx = (P.Hp[0] + P.Sh[0]) / 2 + uy / n * ar, cy = (P.Hp[1] + P.Sh[1]) / 2 - ux / n * ar;
      const tp = `M${f(P.Hp[0])} ${f(P.Hp[1])} Q${f(cx)} ${f(cy)} ${f(P.Sh[0])} ${f(P.Sh[1])}`;
      torso.setAttribute('d', tp);
      const hx = P.Hd[0] - P.Sh[0], hy = P.Hd[1] - P.Sh[1], hn = Math.hypot(hx, hy) || 1;
      line2(neck, P.Sh, [P.Sh[0] + hx / hn * 6, P.Sh[1] + hy / hn * 6]);
      headG.setAttribute('transform', `translate(${f(P.Hd[0])} ${f(P.Hd[1])}) rotate(${f(Math.atan2(hx, -hy) * 180 / Math.PI)})`);
      if (bag) { bag.setAttribute('x', f(P.W1[0] - 7.5)); bag.setAttribute('y', f(P.W1[1] - 1)); }
      const xs = [P.F1[0], P.F2[0], P.Hp[0], P.Sh[0]], lowY = Math.max(P.F1[1], P.F2[1], P.Hp[1]);
      shadow.setAttribute('cx', f((Math.min(...xs) + Math.max(...xs)) / 2)); shadow.setAttribute('rx', f(Math.max(12, (Math.max(...xs) - Math.min(...xs)) / 2 + 8)));
      shadow.setAttribute('opacity', f(Math.max(0, 1 - Math.max(0, -lowY) / 30)));
    }
    const per = (ex.dur || 2) * 1000, hold = ex.hold || .15; let raf = 0, t0 = performance.now(), on = true;
    let seen = false;
    function loop(now) {
      if (!on) return;
      if (svg.isConnected) seen = true; else if (seen) { on = false; return; }   // se ha quitado de la pantalla
      let u = ((now - t0) % per) / per;            // 0..1 ida y vuelta, con pequeñas pausas en los extremos
      let k = u < .5 ? u * 2 : 2 - u * 2;
      k = Math.min(1, Math.max(0, (k - hold / 2) / (1 - hold)));
      draw(.5 - Math.cos(Math.PI * k) / 2);
      raf = requestAnimationFrame(loop);
    }
    if (opts.still) draw(opts.still); else raf = requestAnimationFrame(loop);
    return { el: svg, stop() { on = false; cancelAnimationFrame(raf); } };
  }
  window.ExAnim = { make, has: n => !!find(n), names: () => Object.keys(X).concat(Object.keys(alias)) };
})();
