// Instrucción · el Sargento te entrena (familia Trinchera)
'use strict';
const APP_VERSION = '0.25.0';
const SUPA = 'https://gnhwgcsafiugqzkexblj.supabase.co';
const SUPA_KEY = 'sb_publishable_YuSfwgApmlm0xcBwTAvN_Q_8KMisif4';
const RANCHO_URL = 'https://dumascougar.github.io/rancho/';
const AVANZADA_URL = 'https://dumascougar.github.io/senda-web/';
const DEMO = /[?&]demo\b/.test(location.search);

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('instruccion.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem('instruccion.' + k) : localStorage.setItem('instruccion.' + k, JSON.stringify(v)); } catch {} },
};
const isoDay = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const todayIso = () => isoDay(new Date());
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDay(d); };
const mondayOf = iso => { const d = new Date(iso + 'T12:00:00'); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return isoDay(d); };
const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DAYS_L = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clock = s => s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : String(s);
const fmtMin = s => s >= 60 ? Math.round(s / 60) + ' min' : s + ' s';

// ------------------------------------------------------------------ cuenta (Supabase, la misma de Avanzada y Rancho)
let session = store.get('session', null);
async function authFetch(path, body, method = 'POST', token) {
  const h = { apikey: SUPA_KEY, 'Content-Type': 'application/json' };
  if (token) h.Authorization = 'Bearer ' + token;
  const r = await fetch(SUPA + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || j.message || 'Error ' + r.status);
  return j;
}
function saveSession(j) {
  session = { access_token: j.access_token, refresh_token: j.refresh_token,
    expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: { id: j.user.id, email: j.user.email } };
  store.set('session', session);
}
async function fresh() {
  if (!session) throw new Error('Sin sesión');
  if (session.expires_at - 60 > Date.now() / 1000) return;
  saveSession(await authFetch('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token }));
}
let cloud = {
  login: (email, password) => authFetch('/auth/v1/token?grant_type=password', { email, password }),
  async rpc(fn, args) { await fresh(); return authFetch('/rest/v1/rpc/' + fn, args || {}, 'POST', session.access_token); },
  async load() { await fresh(); const u = await authFetch('/auth/v1/user', null, 'GET', session.access_token); return { data: u.user_metadata?.instruccion || null, name: u.user_metadata?.name || '', user: u }; },
  async save(data) { await fresh(); await authFetch('/auth/v1/user', { data: { instruccion: data } }, 'PUT', session.access_token); },
  async inbox() { await fresh(); const u = await authFetch('/auth/v1/user', null, 'GET', session.access_token); return u.user_metadata?.instruccion_inbox || []; },
  async setInbox(a) { await fresh(); await authFetch('/auth/v1/user', { data: { instruccion_inbox: a } }, 'PUT', session.access_token); },
  logout(tok) { fetch(SUPA + '/auth/v1/logout', { method: 'POST', headers: { apikey: SUPA_KEY, Authorization: 'Bearer ' + tok } }).catch(() => {}); },
};
if (DEMO && window.InstruccionDemo) cloud = window.InstruccionDemo(cloud);

// ------------------------------------------------------------------ biblioteca de ejercicios
// Cada patrón es una escalera: del más fácil al más difícil. t = por tiempo (segundos) o r = repeticiones.
// alt = ejercicios del mismo escalón: se van turnando cada semana (ver turnOf).
const LADDERS = {
  legs: [
    { n: 'Sentadilla a la silla', d: 'Siéntate y levántate de una silla sin ayudarte de las manos. Pecho alto.', r: 12, alt: [
      { n: 'Silla en la pared', d: 'Espalda contra la pared, muslos paralelos al suelo. Aguanta quieto.', t: 20 },
    ] },
    { n: 'Sentadilla', d: 'Pies a la anchura de los hombros, baja como si te sentaras y sube empujando el suelo.', r: 15, alt: [
      { n: 'Sentadilla sumo', d: 'Pies muy abiertos y puntas hacia fuera. Baja recto, con las rodillas mirando a las puntas.', r: 15 },
    ] },
    { n: 'Sentadilla con pausa', d: 'Baja, aguanta 2 segundos abajo y sube con fuerza.', r: 12, alt: [
      { n: 'Zancada atrás', d: 'Paso largo hacia atrás, baja la rodilla casi hasta el suelo y vuelve. Alterna piernas.', r: 14 },
    ] },
    { n: 'Zancada alterna', d: 'Paso largo adelante, baja hasta casi tocar con la rodilla y vuelve. Alterna piernas.', r: 16, alt: [
      { n: 'Zancada lateral', d: 'Pies muy abiertos. Lleva el peso a un lado doblando esa rodilla y luego al otro.', r: 16 },
    ] },
    { n: 'Sentadilla búlgara', d: 'Pie de atrás apoyado en una silla. Baja recto con la pierna de delante. Las reps son por pierna.', r: 10, alt: [
      { n: 'Zancada con rodilla arriba', d: 'Zancada atrás y, al subir, lleva esa rodilla al pecho. Reps por pierna.', r: 10 },
    ] },
    { n: 'Sentadilla con salto', d: 'Sentadilla y salto explosivo. Aterriza suave, con las rodillas dobladas.', r: 12, jump: 1, alt: [
      { n: 'Zancada con salto', d: 'En zancada, salta y cambia de pierna en el aire. Cae suave, con las rodillas dobladas.', r: 12, jump: 1 },
    ] },
  ],
  push: [
    { n: 'Flexión en la pared', d: 'Manos en la pared a la altura del pecho, cuerpo recto. Acerca el pecho y empuja.', r: 15, alt: [
      { n: 'Flexión en la pared con pausa', d: 'Baja hacia la pared, aguanta 2 segundos cerca y empuja.', r: 12 },
    ] },
    { n: 'Flexión inclinada', d: 'Manos en una mesa o un banco. Cuerpo en bloque, del talón a la cabeza.', r: 12, alt: [
      { n: 'Flexión inclinada con pausa', d: 'Manos en una mesa firme. Aguanta 2 segundos abajo y empuja.', r: 9 },
    ] },
    { n: 'Flexión de rodillas', d: 'Rodillas en el suelo, cadera alineada. Baja el pecho hasta casi tocar.', r: 12, alt: [
      { n: 'Flexión de rodillas cerrada', d: 'Rodillas en el suelo y manos juntas bajo el pecho. Codos pegados al cuerpo.', r: 10 },
    ] },
    { n: 'Flexión', d: 'Manos bajo los hombros, abdomen firme. Baja controlado y empuja.', r: 10, alt: [
      { n: 'Flexión con manos abiertas', d: 'Manos bastante más abiertas que los hombros. Trabaja más el pecho.', r: 10 },
    ] },
    { n: 'Flexión declinada', d: 'Pies sobre una silla o un banco. Más carga en hombros y pecho.', r: 10, alt: [
      { n: 'Flexión en pica', d: 'Cadera arriba, en V. Baja la cabeza hacia el suelo entre las manos y empuja.', r: 8 },
    ] },
    { n: 'Flexión diamante', d: 'Manos juntas formando un rombo bajo el pecho. Codos pegados.', r: 8, alt: [
      { n: 'Flexión con toque de hombro', d: 'Haz una flexión y, arriba, toca un hombro con la mano contraria. Alterna manos.', r: 10 },
    ] },
  ],
  hinge: [
    { n: 'Puente de glúteo', d: 'Tumbado boca arriba, rodillas dobladas. Sube la cadera apretando glúteos.', r: 15, alt: [
      { n: 'Patada de glúteo', d: 'A cuatro patas, sube una pierna doblada con la planta hacia el techo. Reps por pierna.', r: 12 },
    ] },
    { n: 'Puente de glúteo con pausa', d: 'Sube la cadera y aguanta 3 segundos arriba.', r: 12, alt: [
      { n: 'Puente marchando', d: 'Con la cadera arriba, levanta una rodilla y luego la otra sin que baje la cadera.', r: 16 },
    ] },
    { n: 'Puente a una pierna', d: 'Una pierna estirada al aire, sube la cadera con la otra. Reps por pierna.', r: 10, alt: [
      { n: 'Puente con pies en alto', d: 'Talones en un escalón o un asiento que no se mueva. Sube la cadera apretando glúteos.', r: 14 },
    ] },
    { n: 'Peso muerto con mochila', d: 'Mochila cargada en las manos, espalda recta. Lleva la cadera atrás y vuelve.', r: 12, eq: 'mochila', alt: [
      { n: 'Balanceo con mochila', d: 'Mochila bien cerrada y agarrada. Cadera atrás y golpe de cadera adelante para subirla al pecho.', r: 15, eq: 'mochila' },
    ] },
    { n: 'Peso muerto a una pierna', d: 'De pie sobre una pierna, inclina el tronco con la espalda recta y vuelve. Reps por pierna.', r: 10, alt: [
      { n: 'Puente a una pierna con pausa', d: 'Sube la cadera con una sola pierna y aguanta 3 segundos arriba. Reps por pierna.', r: 10 },
    ] },
  ],
  pull: [
    { n: 'Superman', d: 'Boca abajo, levanta brazos y piernas a la vez y aguanta un segundo arriba.', r: 12, alt: [
      { n: 'Nadador', d: 'Boca abajo, levanta un brazo y la pierna contraria. Cambia sin parar, como si nadaras.', r: 20 },
    ] },
    { n: 'Remo con mochila', d: 'Inclinado, espalda recta, tira de la mochila hacia el ombligo.', r: 12, eq: 'mochila', alt: [
      { n: 'Remo con mochila con pausa', d: 'Tira de la mochila hacia el ombligo y aguanta 2 segundos arriba.', r: 10, eq: 'mochila' },
    ] },
    { n: 'Remo con banda', d: 'Banda sujeta delante, tira hacia el pecho juntando omóplatos.', r: 15, eq: 'banda', alt: [
      { n: 'Apertura con banda', d: 'Brazos estirados delante. Abre la banda hasta el pecho juntando omóplatos.', r: 15, eq: 'banda' },
    ] },
    { n: 'Remo invertido bajo la mesa', d: 'Tumbado bajo una mesa robusta, agárrate al borde y sube el pecho. Comprueba que la mesa aguanta.', r: 10, alt: [
      { n: 'Ángel boca abajo', d: 'Boca abajo con el pecho despegado, lleva los brazos de delante a la cadera y vuelve.', r: 14 },
    ] },
    { n: 'Dominada negativa', d: 'Sube de un salto a la barra y baja lo más lento que puedas.', r: 5, eq: 'barra', alt: [
      { n: 'Aguante en la barra', d: 'Sube de un salto y aguanta con la barbilla por encima de la barra.', t: 15, eq: 'barra' },
    ] },
    { n: 'Dominada', d: 'Desde colgado, sube hasta pasar la barbilla de la barra.', r: 5, eq: 'barra', alt: [
      { n: 'Dominada supina', d: 'Palmas mirando hacia ti. Sube hasta pasar la barbilla de la barra.', r: 5, eq: 'barra' },
    ] },
  ],
  core: [
    { n: 'Plancha de rodillas', d: 'Antebrazos y rodillas en el suelo, abdomen apretado.', t: 30, alt: [
      { n: 'Bicho muerto', d: 'Boca arriba, estira un brazo atrás y la pierna contraria. Vuelve y cambia. Lumbar pegada.', t: 30 },
    ] },
    { n: 'Plancha', d: 'Antebrazos y puntas de los pies, cuerpo recto como una tabla.', t: 30, alt: [
      { n: 'Pájaro-perro', d: 'A cuatro patas, estira un brazo y la pierna contraria. Aguanta un segundo y cambia.', t: 40 },
    ] },
    { n: 'Plancha con toque de hombro', d: 'En plancha alta, toca el hombro contrario sin mover la cadera.', t: 40, alt: [
      { n: 'Bicicleta de abdominales', d: 'Boca arriba, lleva el codo hacia la rodilla contraria y cambia, sin tirar del cuello.', t: 40 },
    ] },
    { n: 'Hollow', d: 'Boca arriba, brazos y piernas estirados y despegados del suelo. Zona lumbar pegada.', t: 30, alt: [
      { n: 'Elevación de piernas', d: 'Boca arriba, sube las piernas estiradas y bájalas despacio sin que toquen el suelo.', t: 30 },
    ] },
    { n: 'Plancha lateral con elevación', d: 'De lado sobre un antebrazo, sube y baja la cadera. Cambia de lado a la mitad.', t: 40, alt: [
      { n: 'Navaja', d: 'Tumbado, sube a la vez piernas y tronco para tocarte los pies. Baja despacio.', t: 35 },
    ] },
  ],
  cardio: [
    { n: 'Marcha en el sitio', d: 'Rodillas arriba y brazos activos, a buen ritmo.', t: 40, alt: [
      { n: 'Escaladores inclinados', d: 'Manos en una mesa firme. Lleva una rodilla al pecho y luego la otra, a tu ritmo.', t: 40 },
    ] },
    { n: 'Jumping jack sin salto', d: 'Abre una pierna y los brazos a un lado, luego al otro.', t: 40, alt: [
      { n: 'Boxeo al aire', d: 'En guardia, lanza un puño y luego el otro girando la cintura. Vuelve siempre a la guardia.', t: 40 },
    ] },
    { n: 'Escaladores', d: 'En plancha alta, lleva las rodillas al pecho alternando, a ritmo.', t: 40, alt: [
      { n: 'Escaladores cruzados', d: 'En plancha alta, lleva cada rodilla hacia el codo contrario, a ritmo.', t: 40 },
      { n: 'Paso del oso', d: 'Manos y puntas de los pies en el suelo, rodillas despegadas. Avanza unos pasos y vuelve.', t: 35 },
    ] },
    { n: 'Jumping jacks', d: 'Salta abriendo piernas y brazos, y vuelve.', t: 40, jump: 1, alt: [
      { n: 'Skipping', d: 'Corre en el sitio subiendo las rodillas a la altura de la cadera.', t: 40, jump: 1 },
      { n: 'Patinador', d: 'Salta de lado de una pierna a la otra, cruzando la de atrás.', t: 40, jump: 1 },
      { n: 'Saltos en plancha', d: 'En plancha alta, abre y cierra los pies con saltos cortos. Cadera quieta.', t: 35, jump: 1 },
    ] },
    { n: 'Burpee', d: 'Agáchate, pies atrás a plancha, vuelve y salta arriba.', t: 40, jump: 1, alt: [
      { n: 'Rana', d: 'De plancha alta, salta con los pies hasta fuera de las manos y vuelve atrás.', t: 40, jump: 1 },
    ] },
  ],
};
const PATTERN_NAME = { legs: 'piernas', push: 'empuje', hinge: 'cadera', pull: 'tirón', core: 'core', cardio: 'cardio' };
const VARIANTS = {
  A: { title: 'Instrucción A', sub: 'Piernas, empuje y core', p: ['legs', 'push', 'core', 'cardio'] },
  B: { title: 'Instrucción B', sub: 'Cadera, tirón y core', p: ['hinge', 'pull', 'core', 'cardio'] },
  F: { title: 'Instrucción completa', sub: 'Todo el cuerpo', p: ['legs', 'push', 'pull', 'hinge', 'core'] },
};
const WARMUP = [
  { n: 'Círculos de brazos', d: 'Círculos amplios hacia delante y hacia atrás.', t: 30 },
  { n: 'Rotación de cadera', d: 'Manos en la cintura, círculos grandes con la cadera.', t: 30 },
  { n: 'Sentadilla suave', d: 'Sentadillas lentas, sin forzar, para despertar las piernas.', t: 40 },
  { n: 'Marcha con brazos', d: 'Marcha en el sitio moviendo bien los brazos.', t: 40 },
];
const COOLDOWN = [
  { n: 'Estiramiento de cuádriceps', d: 'De pie, lleva el talón al glúteo. Cambia de pierna a la mitad.', t: 40 },
  { n: 'Estiramiento de isquios', d: 'Pierna estirada adelante, inclínate con la espalda recta. Cambia a la mitad.', t: 40 },
  { n: 'Estiramiento de pecho y hombros', d: 'Manos entrelazadas detrás, abre el pecho y respira hondo.', t: 30 },
];
const YOGA = [
  { n: 'Respiración sentado', d: 'Sentado cómodo, espalda larga. Inspira en 4 tiempos y suelta en 6.', t: 60 },
  { n: 'Gato y vaca', d: 'A cuatro patas: redondea la espalda al soltar el aire y arquéala al cogerlo.', t: 60 },
  { n: 'Perro boca abajo', d: 'Manos y pies en el suelo, cadera arriba formando una V. Talones hacia el suelo.', t: 45 },
  { n: 'Montaña', d: 'De pie, pies juntos, brazos a los lados. Crece hacia arriba y respira.', t: 30 },
  { n: 'Guerrero I (derecha)', d: 'Pierna derecha adelante doblada, la izquierda atrás estirada. Brazos arriba.', t: 40 },
  { n: 'Guerrero I (izquierda)', d: 'Cambia: pierna izquierda adelante doblada. Brazos arriba.', t: 40 },
  { n: 'Guerrero II (derecha)', d: 'Piernas abiertas, rodilla derecha doblada, brazos en cruz mirando a la mano derecha.', t: 40 },
  { n: 'Guerrero II (izquierda)', d: 'Lo mismo hacia la izquierda.', t: 40 },
  { n: 'Árbol (derecha)', d: 'Sobre la pierna derecha, planta del pie izquierdo en el tobillo o el muslo. Manos al pecho.', t: 30 },
  { n: 'Árbol (izquierda)', d: 'Cambia de pierna.', t: 30 },
  { n: 'Cobra', d: 'Boca abajo, manos bajo los hombros. Sube el pecho sin forzar la zona lumbar.', t: 30 },
  { n: 'Postura del niño', d: 'De rodillas, siéntate sobre los talones y estira los brazos adelante. Descansa.', t: 45 },
  { n: 'Paloma (derecha)', d: 'Pierna derecha doblada delante, la izquierda estirada atrás. Baja el tronco si puedes.', t: 45 },
  { n: 'Paloma (izquierda)', d: 'Cambia de lado.', t: 45 },
  { n: 'Torsión tumbado', d: 'Boca arriba, lleva las rodillas a un lado y mira al contrario. Cambia a la mitad.', t: 60 },
  { n: 'Relajación final', d: 'Tumbado boca arriba, brazos sueltos, ojos cerrados. Solo respira.', t: 90 },
];
const STRETCH = [
  { n: 'Cuello', d: 'Lleva la oreja al hombro despacio. Cambia de lado a la mitad.', t: 40 },
  { n: 'Hombros', d: 'Cruza un brazo por delante del pecho y sujétalo con el otro. Cambia a la mitad.', t: 40 },
  { n: 'Pecho', d: 'Manos entrelazadas a la espalda, abre el pecho y respira hondo.', t: 30 },
  { n: 'Espalda', d: 'Manos entrelazadas delante, empuja hacia fuera y redondea la espalda.', t: 30 },
  { n: 'Cuádriceps', d: 'De pie, lleva el talón al glúteo. Cambia de pierna a la mitad.', t: 50 },
  { n: 'Isquiotibiales', d: 'Pierna estirada sobre un escalón, inclínate con la espalda recta. Cambia a la mitad.', t: 50 },
  { n: 'Gemelos', d: 'Manos en la pared, una pierna atrás con el talón en el suelo. Cambia a la mitad.', t: 50 },
  { n: 'Cadera', d: 'Zancada baja con la rodilla de atrás en el suelo, empuja la cadera adelante. Cambia a la mitad.', t: 60 },
  { n: 'Glúteo', d: 'Tumbado, cruza un tobillo sobre la rodilla contraria y tira del muslo. Cambia a la mitad.', t: 60 },
  { n: 'Postura del niño', d: 'De rodillas, siéntate sobre los talones y estira los brazos. Respira.', t: 45 },
];
// Sesiones que se turnan cada semana. La primera es la completa; las otras se montan con las mismas posturas.
const pose = (n, t, L = [...YOGA, ...STRETCH]) => Object.assign({}, L.find(x => x.n === n), { t });
const PUENTE = { n: 'Puente', d: 'Boca arriba, pies en el suelo. Sube la cadera despacio y respira arriba.', t: 45 };
const YOGAS = [
  { sub: 'Movilidad, equilibrio y respiración', L: YOGA },
  { sub: 'Fuerza y equilibrio', L: [pose('Respiración sentado', 45), pose('Gato y vaca', 45), pose('Perro boca abajo', 40),
    { n: 'Plancha', d: 'Antebrazos y puntas de los pies, cuerpo recto. Respira sin prisa.', t: 30 }, pose('Cobra', 30), pose('Perro boca abajo', 40), pose('Montaña', 30),
    pose('Guerrero I (derecha)', 45), pose('Guerrero I (izquierda)', 45), pose('Guerrero II (derecha)', 45), pose('Guerrero II (izquierda)', 45),
    pose('Árbol (derecha)', 45), pose('Árbol (izquierda)', 45), PUENTE, pose('Postura del niño', 45), pose('Relajación final', 90)] },
  { sub: 'Cadera y espalda', L: [pose('Respiración sentado', 60), pose('Gato y vaca', 75), pose('Postura del niño', 45), pose('Cobra', 40), pose('Perro boca abajo', 45),
    pose('Paloma (derecha)', 60), pose('Paloma (izquierda)', 60), pose('Cadera', 60), PUENTE, pose('Glúteo', 60), pose('Torsión tumbado', 75), pose('Relajación final', 90)] },
];
const STRETCHES = [
  { sub: 'Todo el cuerpo, de arriba abajo', L: STRETCH },
  { sub: 'Piernas y cadera', L: [pose('Cuádriceps', 50), pose('Gemelos', 50), pose('Isquiotibiales', 50), pose('Cadera', 60), pose('Perro boca abajo', 45), pose('Paloma (derecha)', 40), pose('Paloma (izquierda)', 40), pose('Glúteo', 60), pose('Postura del niño', 45)] },
  { sub: 'Cuello, hombros y espalda', L: [pose('Cuello', 50), pose('Hombros', 50), pose('Pecho', 40), pose('Espalda', 40), pose('Gato y vaca', 60), pose('Cobra', 40), pose('Postura del niño', 60), pose('Torsión tumbado', 60), pose('Montaña', 30)] },
];
const WARMUPS = [WARMUP, [
  { n: 'Círculos de brazos', d: 'Círculos amplios hacia delante y hacia atrás.', t: 30 },
  { n: 'Zancada suave', d: 'Zancadas cortas y lentas, alternando piernas, sin bajar del todo.', t: 30 },
  { n: 'Boxeo al aire', d: 'Puños sueltos al aire, sin fuerza, girando la cintura.', t: 40 },
  { n: 'Jumping jack sin salto', d: 'Abre una pierna y los brazos a un lado, luego al otro.', t: 40 },
]];
const COOLDOWNS = [COOLDOWN, [pose('Cadera', 40), pose('Gemelos', 40), pose('Espalda', 30)]];
const RUN = [
  { title: 'Andar y correr', sub: '8 × (1 min corriendo + 2 andando)', reps: 8, on: 60, off: 120 },
  { title: 'Intervalos de carrera', sub: '6 × (3 min corriendo + 1 andando)', reps: 6, on: 180, off: 60 },
  { title: 'Carrera continua', sub: '25 min a ritmo cómodo', reps: 1, on: 1500, off: 0 },
  { title: 'Carrera con cambios', sub: '5 × (4 min a ritmo vivo + 2 suave)', reps: 5, on: 240, off: 120 },
];
const KINDS = {
  walk: { t: 'Marcha', sub: 'Caminata de 45 min o más con Avanzada', ico: '⛰' },
  yoga: { t: 'Yoga', sub: 'Sesión guiada · unos 12 min', ico: '☯' },
  stretch: { t: 'Estiramientos', sub: 'Sesión guiada · unos 8 min', ico: '〰' },
  run: { t: 'Carrera', sub: 'En la calle con Avanzada, o en cinta', ico: '»' },
  bike: { t: 'Bici', sub: 'Salida de 45 a 90 min', ico: '◎' },
  box: { t: 'Fit Boxing', sub: 'Clase de 8 asaltos · 47 min', ico: '●' },
  rest: { t: 'Descanso', sub: 'Recuperar', ico: '·' },
};
const ACTS = { yoga: 'Yoga', estiramientos: 'Estiramientos', correr: 'Salir a correr', bici: 'Bici' };
const GOALS = { grasa: 'Perder grasa', fuerza: 'Ganar fuerza', resistencia: 'Más resistencia', forma: 'Ponerme en forma' };
const LEVELS = { 0: 'Empiezo de cero', 1: 'Hago algo de deporte', 2: 'Estoy en forma' };
const EQUIP = { banda: 'Banda elástica', mochila: 'Mochila con peso', mancuernas: 'Mancuernas', barra: 'Barra de dominadas', comba: 'Comba', banco: 'Banco o silla firme' };
const HEALTH = [
  ['heart', '¿Algún médico te ha dicho que tienes un problema de corazón o de tensión?'],
  ['chest', '¿Notas dolor en el pecho al hacer esfuerzo o en reposo?'],
  ['dizzy', '¿Pierdes el equilibrio por mareos o has perdido el conocimiento alguna vez?'],
  ['joint', '¿Tienes alguna lesión o problema de huesos o articulaciones que empeore con el ejercicio?'],
  ['meds', '¿Tomas medicación para el corazón o la tensión, o hay otro motivo médico para no hacer ejercicio?'],
];
const RANKS = [[0, 'Recluta'], [5, 'Soldado'], [15, 'Cabo'], [30, 'Cabo primero'], [50, 'Sargento'], [80, 'Sargento primero'], [120, 'Brigada'], [170, 'Subteniente'], [230, 'Teniente']];
const GYM = {
  A: [['Sentadilla con barra o multipower', 'legs'], ['Press de banca', 'push'], ['Remo con barra', 'pull'], ['Press militar con mancuernas', 'push'], ['Plancha', 'core']],
  B: [['Peso muerto rumano', 'hinge'], ['Jalón al pecho', 'pull'], ['Press inclinado con mancuernas', 'push'], ['Prensa de piernas', 'legs'], ['Elevaciones de piernas colgado', 'core']],
};

// ------------------------------------------------------------------ datos del usuario
let D = null; let userName = ''; let isAdmin = store.get('admin', false);
const blank = () => ({ v: 1, updatedAt: 0, profile: null, levels: {}, bonus: {}, week: null, log: [], weights: [], records: {}, turns: null, gym: { table: 'A', custom: [], loads: {} }, marks: {}, ver: {}, intensity: 0, weighEvery: 14, rancho: null, alarm: null });
const dataKey = () => 'data.' + (session?.user?.id || 'x');
let saveT = null, saving = false;
function save(remote = true) {
  D.updatedAt = Date.now(); if (D.week) delete D.week.auto; store.set(dataKey(), D);
  if (!remote) return;
  clearTimeout(saveT); saveT = setTimeout(pushCloud, 1200);
}
async function pushCloud() {
  if (saving) { saveT = setTimeout(pushCloud, 1500); return; }
  saving = true; let ch = false;
  const lim = addDays(todayIso(), -MARK_DAYS); [D.marks, D.ver].forEach(o => Object.keys(o || {}).forEach(d => { if (d <= lim) delete o[d]; }));
  try {
    ch = absorb((await cloud.load()).data).changed;   // antes de subir se mira si otro aparato ha guardado algo
    const snap = JSON.parse(JSON.stringify(D));
    await cloud.save(snap); setSeen(snap.updatedAt); store.set('pending', null);
  } catch { store.set('pending', true); }
  saving = false; if (!D) return;
  if (ch && idle()) render();
  const du = myDuel(); if (tab === 'grupo' || (du && isKm(du.d))) refreshBoard(); else syncDays();
}
// ---- la cara es la misma en Rancho, Avanzada e Instrucción (user_metadata.avatar). avatarT dice qué versión de la común tiene ya este perfil
function sameAvatar(user) {
  const a = Avatar.from(user);
  if (D.avatarPend || (a.t && a.t === D.avatarT && D.avatar !== a.c)) return putAvatar();   // cambiado aquí y sin subir
  if (a.t && a.t !== D.avatarT) { D.avatar = a.c; D.avatarT = a.t; save(); }                // cambiado en otra app
}
async function putAvatar() {
  if (DEMO || !Avatar.valid(D.avatar)) return;
  const t = D.avatarT = D.avatarPend || Date.now();
  try {
    await Avatar.store({ c: D.avatar, k: {}, t }, 'instruccion', async () => (await cloud.load()).user, async data => { await fresh(); await authFetch('/auth/v1/user', { data }, 'PUT', session.access_token); });
    if (D.avatarPend === t) { delete D.avatarPend; save(); }
  } catch {}
}
async function pullCloud() {
  let res = { changed: false, push: false };
  try { const r = await cloud.load(); userName = r.name || userName; res = absorb(r.data); synced = true; if (r.user) sameAvatar(r.user); } catch {}
  if (res.push) pushCloud();
  return res.changed;
}
// ---- varios aparatos con la misma cuenta: lo de uno nunca machaca lo del otro
let synced = false;   // ¿se ha leído ya la nube en esta visita?
const seenKey = () => 'seen.' + (session?.user?.id || 'x');
const setSeen = v => store.set(seenKey(), v);   // última versión de la nube que conoce este aparato
const idle = () => $('player').hidden && $('sheet').hidden;
/** Junta lo que hay en la nube con lo de este aparato. */
function absorb(remote) {
  if (!D) throw new Error('Sin datos');
  if (!remote) return { changed: false, push: !!D.profile };
  const mine = D.updatedAt || 0, theirs = remote.updatedAt || 0, seen = store.get(seenKey(), null);
  if (mine === theirs) { setSeen(theirs); return { changed: false, push: false }; }
  if (theirs === seen) return { changed: false, push: true };   // solo ha cambiado este aparato
  store.set('prev.' + dataKey(), D);   // copia por si acaso
  if (mine === seen || !D.profile) { adopt(remote); setSeen(theirs); store.set(dataKey(), D); return { changed: true, push: false }; }
  adopt(mergeData(...(mine > theirs ? [D, remote] : [remote, D])));
  D.updatedAt = Math.max(Date.now(), mine + 1, theirs + 1); setSeen(theirs); store.set(dataKey(), D);
  return { changed: true, push: true };
}
/** Los dos han cambiado: manda el más reciente (a) y se añade lo que solo tiene el otro (b). */
function mergeData(a, b) {
  const o = JSON.parse(JSON.stringify(Object.assign(blank(), a)));
  const key = l => l.id || (l.kind === 'box' ? 'box ' + l.d : JSON.stringify(Object.keys(l).sort().map(k => [k, l[k]])));
  const have = new Set(o.log.map(key));
  o.log = o.log.concat((b.log || []).filter(l => !have.has(key(l)))).sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0).slice(-300);
  const wd = new Set(o.weights.map(w => w.d));
  o.weights = o.weights.concat((b.weights || []).filter(w => !wd.has(w.d))).sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0).slice(-200);
  ['marks', 'ver'].forEach(m => Object.entries(b[m] || {}).forEach(([d, v]) => { o[m][d] = Object.assign({}, v, o[m][d]); }));
  const w = o.week, v = b.week;
  if (v && (!w || (v.start > w.start && !v.auto))) o.week = v;
  else if (v && w && v.start === w.start) {
    if (v.days.some(d => d.done) && !w.days.some(d => d.done)) o.week = v;   // la tabla buena es la que ya se está haciendo
    else w.days.forEach((d, i) => { if (v.days[i].done && !d.done && o.log.some(l => l.d === d.date)) Object.assign(d, v.days[i]); });
  }
  return o;
}
/** Cambia los datos sin cambiar los objetos: lo que haya abierto en pantalla sigue apuntando a su día. */
function adopt(n) {
  n = Object.assign(blank(), JSON.parse(JSON.stringify(n))); const w = D.week;
  if (w && n.week && w.start === n.week.start) {
    w.days.forEach((d, i) => { Object.keys(d).forEach(k => delete d[k]); Object.assign(d, n.week.days[i]); });
    n.week = Object.assign(w, { lastVariant: n.week.lastVariant }); if (!n.week.auto) delete w.auto;
  }
  Object.keys(D).forEach(k => delete D[k]); Object.assign(D, n);
}

// ------------------------------------------------------------------ el plan
const ladderFor = p => {
  const eq = D.profile?.equip || [], soft = !!D.profile?.soft;
  return LADDERS[p].filter(x => (!x.eq || eq.includes(x.eq)) && !(soft && x.jump));
};
// Cada semana tocan otros ejercicios del mismo escalón; dentro de la semana no cambian, para poder progresar. La B va un turno por delante de la A.
const ROT = { legs: 0, push: 1, hinge: 0, pull: 1, core: 0, cardio: 1 };
const weekNo = date => Math.round((Date.parse(mondayOf(date) + 'T12:00:00Z') - Date.parse('2026-12-28T12:00:00Z')) / 6048e5);
const optsOf = x => { const eq = D.profile?.equip || [], soft = !!D.profile?.soft; return [x, ...(x.alt || []).filter(a => (!a.eq || eq.includes(a.eq)) && !(soft && a.jump))]; };
const turnKey = (p, variant) => p + (variant === 'B' ? 'B' : '');
/** Turno de un patrón en una semana, más los cambios que haya pedido el usuario esa semana. */
function turnOf(p, variant, date) {
  const own = D.turns?.m === mondayOf(date) ? D.turns[turnKey(p, variant)] || 0 : 0;
  return weekNo(date) + ROT[p] + (variant === 'B' ? 1 : 0) + own;
}
const pickTurn = (L, k) => L[((k % L.length) + L.length) % L.length];
function exFor(p, variant, date = todayIso()) {
  const L = ladderFor(p); const lv = clamp(D.levels[p] ?? 0, 0, L.length - 1);
  const I = intensity(), up = I === 2 && lv < L.length - 1, mul = I === 2 ? (up ? 1.2 : 1.4) : I ? 1.2 : 1;   // la máxima sube además de ejercicio
  const { alt, ...x } = pickTurn(optsOf(L[up ? lv + 1 : lv]), turnOf(p, variant, date)); const bonus = up ? 0 : D.bonus[p] || 0;
  return Object.assign({ p }, x, x.r ? { r: Math.round((x.r + bonus) * mul) } : { t: Math.round((x.t + bonus * 5) * mul / 5) * 5 });
}
const INTENSITY = { 0: 'Normal', 1: 'Fuerte', 2: 'Máxima' };
const INT_TEXT = ['', 'Más repeticiones o más tiempo de trabajo y menos descanso.', 'Como «Fuerte» y, además, ejercicios un escalón más difíciles.'];
/** Con alguna respuesta de salud marcada, el plan sigue siendo suave. */
const intensity = () => D.profile?.soft ? 0 : clamp(D.intensity || 0, 0, 2);
// Cambio de lado: aviso y unos segundos para colocarte. En «a la mitad» el tiempo se parte en dos; entre (derecha) e (izquierda) se mete una pausa.
const SIDE_SECS = 6;
const twoSides = st => !!st.t && !st.rest && /a la mitad|por pierna/i.test(st.d || '');
const stepsSecs = steps => steps.reduce((a, s) => a + (s.rest || (s.t ? s.t + (twoSides(s) ? SIDE_SECS : 0) : s.r ? s.r * 3 + 5 : 0)), 0);
function sidePauses(steps) {
  for (let i = steps.length - 1; i > 0; i--) {
    const a = steps[i - 1], b = steps[i];
    if (a.t && b.t && / \(derecha\)$/.test(a.n) && b.n === a.n.replace('(derecha)', '(izquierda)')) steps.splice(i, 0, { rest: SIDE_SECS, side: 1 });
  }
  return steps;
}
const TIMES = [5, 10, 15, 20, 30, 45, 60];
const minutesOf = day => day?.min || D.profile.minutes || 30;
function presc(min = 30) {
  const g = D.profile.goal, I = intensity();
  if (g === 'grasa') return { mode: 'circuit', work: 40 + I * 5, rest: 20 - I * 5, roundRest: 60 - I * 10 };
  if (g === 'resistencia') return { mode: 'circuit', work: 45 + I * 5, rest: I ? 10 : 15, roundRest: 60 - I * 10 };
  if (min <= 15) return { mode: 'sets', rest: min <= 10 ? 20 : 30 };   // sesión corta: se descansa menos para que quepa
  return { mode: 'sets', rest: (g === 'fuerza' ? 75 : 60) - I * 10 };
}
function buildFlow(kind, date = todayIso()) {
  const steps = [];
  if (kind === 'yoga' || kind === 'stretch') {
    const S = pickTurn(kind === 'yoga' ? YOGAS : STRETCHES, weekNo(date)), L = S.L;
    L.forEach(x => steps.push({ phase: kind === 'yoga' ? 'Yoga' : 'Estiramientos', n: x.n, d: x.d, t: x.t }));
    sidePauses(steps);
    return { variant: kind, kind, title: KINDS[kind].t, sub: S.sub, exs: L, steps, mode: 'flow', secs: stepsSecs(steps) };
  }
  const r = RUN[clamp(D.levels.run ?? 0, 0, RUN.length - 1)];
  steps.push({ phase: 'Calentamiento', n: 'Andar a paso vivo', d: 'Ve soltando piernas y brazos.', t: 300 });
  for (let i = 1; i <= r.reps; i++) {
    steps.push({ phase: r.reps > 1 ? `Bloque ${i} de ${r.reps}` : 'Carrera', n: r.reps > 1 && r.on <= 240 && r.title.includes('cambios') ? 'Ritmo vivo' : 'Corre', d: 'Ritmo en el que puedas hablar a frases cortas.', t: r.on });
    if (r.off) steps.push({ phase: `Bloque ${i} de ${r.reps}`, n: r.title.includes('cambios') ? 'Trote suave' : 'Anda', d: 'Recupera el aliento sin pararte.', t: r.off });
  }
  steps.push({ phase: 'Vuelta a la calma', n: 'Andar suave', d: 'Baja pulsaciones poco a poco.', t: 240 });
  STRETCH.slice(4, 7).forEach(x => steps.push({ phase: 'Estiramientos', n: x.n, d: x.d, t: x.t }));
  return { variant: 'run', kind: 'run', title: r.title, sub: r.sub, exs: [], steps, mode: 'flow', secs: stepsSecs(steps) };
}
function buildSession(variant, day) {
  if (['yoga', 'stretch', 'run'].includes(variant)) return buildFlow(variant, day?.date);
  const v = VARIANTS[variant] || VARIANTS.A; const min = minutesOf(day), P = presc(min), short = min <= 10;
  const date = day?.date || todayIso(), exs = v.p.map(p => exFor(p, variant, date));
  const main = (short ? min - 1 : Math.max(8, min - 7)) * 60;
  const steps = [];
  const add = (phase, x, extra = {}) => steps.push(Object.assign({ phase, n: x.n, d: x.d, t: x.t, r: x.r }, extra));
  (short ? pickTurn(WARMUPS, weekNo(date)).slice(min <= 5 ? 3 : 2) : pickTurn(WARMUPS, weekNo(date))).forEach(x => add('Calentamiento', x));
  let rounds, sets;
  if (P.mode === 'circuit') {
    const rt = exs.length * (P.work + P.rest) + P.roundRest;
    rounds = clamp(Math.round(main / rt), min <= 5 ? 1 : 2, 8);
    for (let i = 1; i <= rounds; i++) {
      exs.forEach((x, k) => {
        add(`Ronda ${i} de ${rounds}`, x, { t: P.work, r: undefined, p: x.p });
        if (k < exs.length - 1) steps.push({ rest: P.rest });
      });
      if (i < rounds) steps.push({ rest: P.roundRest, long: 1 });
    }
  } else {
    sets = clamp(Math.round(main / (exs.length * (45 + P.rest))), short ? 1 : 2, 6);
    exs.forEach((x, k) => {
      for (let s = 1; s <= sets; s++) {
        add(`${x.n} · serie ${s} de ${sets}`, x, { p: x.p });
        if (!(k === exs.length - 1 && s === sets)) steps.push({ rest: P.rest });
      }
    });
  }
  if (!short) pickTurn(COOLDOWNS, weekNo(date)).forEach(x => add('Vuelta a la calma', x));
  steps.forEach((s, i) => { if (s.phase && s.phase.includes('serie')) s.phase = s.phase.replace(/^.* · /, ''); });
  const secs = stepsSecs(steps);
  return { variant, title: v.title, sub: v.sub, exs, steps, rounds, sets, mode: P.mode, P, secs };
}
const TRAIN_DAYS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
function newWeek(start) {
  const n = clamp(D.profile.days || 3, 2, 6); const td = TRAIN_DAYS[n];
  const vs = n <= 2 ? ['F', 'F'] : ['A', 'B'];
  let k = (D.week && D.week.lastVariant === 'A') ? 1 : 0;
  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    if (td.includes(i)) days.push({ date, kind: 'train', variant: vs[(k++) % vs.length], done: false });
    else days.push({ date, kind: 'rest', done: false });
  }
  // días libres (primero el fin de semana): marcha con Avanzada, bici, carrera, yoga y estiramientos; siempre queda un descanso
  const acts = D.profile.acts || ['yoga', 'estiramientos'];
  const free = days.map((d, i) => d.kind === 'rest' ? i : -1).filter(i => i >= 0).sort((a, b) => b - a);
  const queue = ['walk', ...(acts.includes('bici') ? ['bike'] : []), ...(acts.includes('correr') ? ['run'] : []), ...(acts.includes('yoga') ? ['yoga'] : [])];
  const usable = free.slice(0, Math.max(0, free.length - 1));
  usable.forEach((i, k) => { if (queue[k]) days[i].kind = queue[k]; else if (acts.includes('estiramientos')) days[i].kind = 'stretch'; });
  // el día de descanso que queda se aprovecha para algo suave: yoga si no ha cabido, o estiramientos
  const keep = free[free.length - 1];
  if (keep != null) { if (queue.slice(usable.length).includes('yoga')) days[keep].kind = 'yoga'; else if (acts.includes('estiramientos')) days[keep].kind = 'stretch'; }
  D.week = { start, days, lastVariant: days.filter(d => d.variant).slice(-1)[0]?.variant || 'A' };
}
function ensureWeek() {
  const m = mondayOf(todayIso());
  if (D.week && D.week.start === m) return;
  // La semana nueva sale sola: no cuenta como cambio del usuario, así un aparato atrasado no pisa lo hecho en otro
  newWeek(m); D.week.auto = 1; store.set(dataKey(), D);
  if (synced) { clearTimeout(saveT); saveT = setTimeout(pushCloud, 1200); }
}
const todayPlan = () => D.week?.days.find(d => d.date === todayIso());

// ------------------------------------------------------------------ cálculos
function targets() {
  const p = D.profile; if (!p || !p.weight || !p.height || !p.age || !p.sex) return null;
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'h' ? 5 : -161);
  const act = 1.3 + 0.05 * (p.days || 3);
  const adj = p.goal === 'grasa' ? 0.85 : p.goal === 'fuerza' ? 1.05 : 1;
  const kcal = Math.round(bmr * act * adj / 50) * 50;
  const protein = Math.round(p.weight * (p.goal === 'fuerza' ? 1.8 : p.goal === 'grasa' ? 1.7 : 1.4) / 5) * 5;
  return { kcal, protein };
}
const totalSessions = () => D.log.length;
function rank() {
  const n = totalSessions(); let i = 0;
  RANKS.forEach((r, k) => { if (n >= r[0]) i = k; });
  const next = RANKS[i + 1];
  return { name: RANKS[i][1], n, next: next ? next[1] : null, need: next ? next[0] : null, from: RANKS[i][0] };
}
const isTrain = l => ['train', 'gym', 'box'].includes(l.kind);
function weekCount(kind) { const s = D.week?.start; return D.log.filter(l => l.d >= s && (!kind || (kind === 'train' ? isTrain(l) : kind === 'act' ? !isTrain(l) && l.kind !== 'walk' : l.kind === kind))).length; }
function streakWeeks() {
  let n = 0; let w = mondayOf(todayIso());
  if (weekCount('train') < (D.profile?.days || 3)) w = addDays(w, -7);
  for (;;) {
    const e = addDays(w, 7);
    const c = D.log.filter(l => l.d >= w && l.d < e && isTrain(l)).length;
    if (c >= Math.min(2, D.profile?.days || 2)) { n++; w = addDays(w, -7); } else break;
    if (n > 200) break;
  }
  return n;
}

// ------------------------------------------------------------------ interfaz común
let toastT;
function toast(msg, ms = 2600) { const t = $('toast'); clearTimeout(toastT); t.textContent = msg; t.hidden = false; toastT = setTimeout(() => (t.hidden = true), ms); }
let sheetClose = null;
function openSheet(html, onClose) { $('sheetBody').innerHTML = html; $('sheet').hidden = false; sheetClose = onClose || null; $('sheet').querySelector('.sheet-card').scrollTop = 0; document.body.style.overflow = 'hidden'; return $('sheetBody'); }
function closeSheet() { if ($('sheet').hidden) return; $('sheet').hidden = true; document.body.style.overflow = ''; const f = sheetClose; sheetClose = null; if (f) f(); }
$('sheetX').onclick = closeSheet;
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });
const LOGO = '<svg width="26" height="29" viewBox="0 0 200 220" aria-hidden="true"><path d="M30,20 H170 V118 L100,208 L30,118 Z" fill="#071230"/><polyline points="62,78 100,44 138,78" fill="none" stroke="#C8975A" stroke-width="16"/><polyline points="62,110 100,76 138,110" fill="none" stroke="#fff" stroke-width="16"/><polyline points="62,142 100,108 138,142" fill="none" stroke="#fff" stroke-width="16"/></svg>';
const sarge = text => `<div class="sarge"><div class="badge">${LOGO}</div><div><div class="eyebrow">El Sargento</div><q>${esc(text)}</q></div></div>`;
function chipsHtml(name, opts, sel, multi) {
  return `<div class="chips" data-name="${name}" data-multi="${multi ? 1 : ''}">${Object.entries(opts).map(([k, v]) =>
    `<button type="button" class="chip${(multi ? (sel || []).includes(k) : String(sel) === String(k)) ? ' on' : ''}" data-v="${esc(k)}" aria-pressed="${(multi ? (sel || []).includes(k) : String(sel) === String(k))}">${esc(v)}</button>`).join('')}</div>`;
}
function wireChips(root) {
  root.querySelectorAll('.chips').forEach(c => c.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    if (!c.dataset.multi) c.querySelectorAll('.chip').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
    b.classList.toggle('on', c.dataset.multi ? !b.classList.contains('on') : true); b.setAttribute('aria-pressed', b.classList.contains('on'));
  }));
}
const chipVal = (root, name) => { const c = root.querySelector(`.chips[data-name="${name}"]`); const on = [...c.querySelectorAll('.chip.on')].map(b => b.dataset.v); return c.dataset.multi ? on : on[0]; };

// ------------------------------------------------------------------ alta
function onboarding(edit) {
  const p = D.profile || { goal: 'forma', level: 0, days: 3, minutes: 30, equip: [], health: {} };
  const b = openSheet(`
    <div class="eyebrow">${edit ? 'Tu perfil' : 'Alta en Instrucción'}</div>
    <h2>${edit ? 'Cambia lo que quieras' : 'Antes de empezar, el Sargento necesita conocerte'}</h2>
    <div class="field"><label>¿Qué buscas?</label>${chipsHtml('goal', GOALS, p.goal)}</div>
    <div class="field"><label>¿Cómo estás ahora?</label>${chipsHtml('level', LEVELS, p.level)}</div>
    <div class="field"><label>Días a la semana</label>${chipsHtml('days', { 2: '2', 3: '3', 4: '4', 5: '5', 6: '6' }, p.days)}</div>
    <div class="field"><label>Minutos por sesión</label>${chipsHtml('minutes', { 5: '5', 10: '10', 15: '15', 20: '20', 30: '30', 45: '45', 60: '60' }, p.minutes)}</div>
    <div class="field"><label>Además de la instrucción, ¿qué más quieres hacer?</label>${chipsHtml('acts', ACTS, p.acts || ['yoga', 'estiramientos'], true)}</div>
    <div class="field"><label>Material que tienes (si no tienes nada, no marques ninguno)</label>${chipsHtml('equip', EQUIP, p.equip, true)}</div>
    <div class="field"><label>Para calcular lo que debes comer (opcional)</label>
      <div class="grid2">
        <div class="field"><label for="oSex">Sexo</label><select id="oSex"><option value="">—</option><option value="h"${p.sex === 'h' ? ' selected' : ''}>Hombre</option><option value="m"${p.sex === 'm' ? ' selected' : ''}>Mujer</option></select></div>
        <div class="field"><label for="oAge">Edad</label><input id="oAge" type="number" inputmode="numeric" min="14" max="99" value="${p.age || ''}"></div>
        <div class="field"><label for="oH">Altura (cm)</label><input id="oH" type="number" inputmode="numeric" min="120" max="230" value="${p.height || ''}"></div>
        <div class="field"><label for="oW">Peso (kg)</label><input id="oW" type="number" inputmode="decimal" step="0.1" min="30" max="250" value="${p.weight || ''}"></div>
      </div></div>
    <div class="field"><label>Cuestionario de salud</label>
      ${HEALTH.map(([k, q]) => `<div class="qa"><span>${esc(q)}</span>${chipsHtml('h_' + k, { no: 'No', si: 'Sí' }, p.health?.[k] ? 'si' : 'no')}</div>`).join('')}
    </div>
    <button class="btn primary wide" id="oOk">${edit ? 'Guardar y rehacer el plan' : 'Preparar mi instrucción'}</button>`);
  b.querySelectorAll('.qa .chips').forEach(c => c.classList.add('yn'));
  wireChips(b);
  b.querySelector('#oOk').onclick = () => {
    const health = {}; HEALTH.forEach(([k]) => { health[k] = chipVal(b, 'h_' + k) === 'si'; });
    const np = {
      goal: chipVal(b, 'goal') || 'forma', level: +chipVal(b, 'level') || 0, days: +chipVal(b, 'days') || 3, minutes: +chipVal(b, 'minutes') || 30,
      equip: chipVal(b, 'equip'), acts: chipVal(b, 'acts'), sex: b.querySelector('#oSex').value, age: +b.querySelector('#oAge').value || null,
      height: +b.querySelector('#oH').value || null, weight: +b.querySelector('#oW').value || null, health,
      soft: Object.values(health).some(Boolean), voice: p.voice !== false, createdAt: p.createdAt || Date.now(),
    };
    const first = !D.profile;
    D.profile = np;
    if (first || np.level !== p.level) Object.keys(LADDERS).forEach(k => { D.levels[k] = clamp(np.level, 0, ladderFor(k).length - 1); });
    if (np.weight && (!D.weights.length || D.weights[D.weights.length - 1].kg !== np.weight)) D.weights.push({ d: todayIso(), kg: np.weight });
    const t = targets(); D.rancho = t ? Object.assign({ goal: np.goal }, t) : null;
    newWeek(mondayOf(todayIso())); save();
    sheetClose = null; closeSheet(); render();
    if (np.soft) healthNote(); else toast('Plan listo. A la orden ✓');
  };
}
function healthNote() {
  openSheet(`<h2>Primero, el médico</h2><div class="note">Has marcado alguna respuesta del cuestionario de salud. Antes de empezar, consulta con tu médico si puedes hacer ejercicio y con qué intensidad.</div>
    <p>Mientras tanto, el Sargento te prepara un plan suave: sin saltos y con ejercicios de menos impacto. Si algo te duele o te marea, para.</p>
    <button class="btn primary wide" id="hOk">Entendido</button>`).querySelector('#hOk').onclick = closeSheet;
}

// ------------------------------------------------------------------ vistas
let tab = store.get('tab', 'hoy');
let tabHist = [];
function goTab(t, fromBack) {
  closeSheet();
  if (t !== tab && !fromBack) tabHist.push(tab);
  tab = t; store.set('tab', tab); render(); window.scrollTo(0, 0);
  if (tab === 'grupo') refreshBoard();
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => goTab(b.dataset.tab));
// Botón «atrás» del móvil: cierra lo abierto o vuelve a la pantalla anterior, sin salirse de la app
let backArmed = 0;
function armBack() { try { if (!history.state?.ins) history.pushState({ ins: 1 }, ''); } catch {} }
window.addEventListener('popstate', () => {
  let handled = true;
  if (!$('counter').hidden) endCounter(true);
  else if (!$('player').hidden) { if (confirm('¿Salir de la sesión? Se perderá el progreso de hoy.')) closePlayer(); }
  else if (!$('sheet').hidden) closeSheet();
  else if (document.getElementById('mesilla') && !$('mesilla').hidden) { /* en modo mesilla no se sale con atrás */ }
  else if (tabHist.length) goTab(tabHist.pop(), true);
  else if (tab !== 'hoy') goTab('hoy', true);
  else if (Date.now() - backArmed > 2500) { backArmed = Date.now(); toast('Pulsa otra vez atrás para salir'); }
  else handled = false;
  if (handled) armBack();
});
armBack();
function render() {
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('meBtn').innerHTML = myFace();
  if (!D.profile) { $('view').innerHTML = `<div class="card">${sarge('Recluta, antes de nada tengo que conocerte. Son dos minutos.')}<button class="btn primary wide" id="goOn">Empezar el alta</button></div>`; $('goOn').onclick = () => onboarding(); return; }
  ensureWeek();
  ({ hoy: viewToday, semana: viewWeek, gym: viewGym, deporte: viewSport, grupo: viewGroup, progreso: viewProgress }[tab] || viewToday)();
}
const variantOf = d => VARIANTS[d.variant] || VARIANTS.A;
function dayLabel(d) { return d.kind === 'train' ? variantOf(d).title : (KINDS[d.kind] || KINDS.rest).t; }
const logLabel = l => l.src === 'cinta' ? `Carrera en cinta${l.km ? ` · ${es(l.km)} km` : ''}` : l.kind === 'box' ? `Fit Boxing · ${roundsText(l.rounds)}` : l.kind === 'gym' ? 'Gimnasio · tabla ' + l.v : l.kind === 'train' ? (VARIANTS[l.v]?.title || 'Instrucción') : (KINDS[l.kind]?.t || 'Actividad') + (l.km ? ` · ${l.km} km` : '');

function viewToday() {
  const d = todayPlan(); const r = rank(); const t = D.rancho;
  const name = (userName || '').split(' ')[0];
  let main = '';
  if (d.kind === 'train') {
    const s = buildSession(d.variant, d);
    const msg = d.done ? `Instrucción de hoy cumplida${name ? ', ' + name : ''}. Así se hace. Descansa y come bien.` : `${name ? name + ', te' : 'Te'} he preparado la instrucción de hoy. ${Math.round(s.secs / 60)} minutos. Sin excusas.`;
    main = `<div class="card navy">${sarge(msg)}</div>
      <div class="card"><div class="between"><div><div class="eyebrow">Hoy · ${esc(s.title)}</div><h2>${esc(s.sub)}</h2></div>${d.done ? '<span class="pill ok">Hecho ✓</span>' : `<span class="pill gold">${Math.round(s.secs / 60)} min</span>`}</div>
      <p class="soft small">${s.mode === 'circuit' ? `Circuito: ${s.rounds} ${s.rounds === 1 ? 'ronda' : 'rondas'} de ${s.P.work} s de trabajo y ${s.P.rest} s de descanso.` : `${s.sets} ${s.sets === 1 ? 'serie' : 'series'} de cada ejercicio, ${s.P.rest} s de descanso entre series.`}</p>
      <div class="field"><label>Tiempo para hoy (minutos)</label><div class="chips mini" id="tdMin">${TIMES.map(m => `<button class="chip${m === minutesOf(d) ? ' on' : ''}" data-v="${m}" aria-pressed="${m === minutesOf(d)}">${m}</button>`).join('')}</div></div>
      ${D.profile.soft ? '' : `<div class="field"><label>Intensidad</label><div class="chips" id="tdInt">${Object.entries(INTENSITY).map(([k, v]) => `<button class="chip${+k === intensity() ? ' on' : ''}" data-v="${k}" aria-pressed="${+k === intensity()}">${v}</button>`).join('')}</div>${intensity() ? `<p class="soft small">${INT_TEXT[intensity()]}</p>` : ''}</div>`}
      <p class="soft small">Toca un ejercicio para hacerlo más fácil, más difícil o cambiarlo por otro.</p>
      <ul class="exlist">${s.exs.map(x => `<li data-ex="${x.p}" role="button" tabindex="0"><i class="exa" data-n="${esc(x.n)}"></i><span>${esc(x.n)}</span><span>${x.r ? (s.mode === 'circuit' ? s.P.work + ' s' : x.r + ' reps') : (s.mode === 'circuit' ? s.P.work : x.t) + ' s'}</span></li>`).join('')}</ul>
      <button class="btn ${d.done ? 'ghost' : 'primary'} wide" id="goTrain">${d.done ? 'Repetir la sesión' : 'Empezar la instrucción'}</button></div>`;
  } else if (d.kind === 'walk') {
    main = `<div class="card navy">${sarge(d.done ? 'Marcha cumplida. Las piernas lo agradecerán mañana.' : 'Hoy toca marcha. Mínimo 45 minutos a buen paso, y si es por el monte, mejor.')}</div>
      <div class="card"><div class="eyebrow">Hoy · Marcha</div><h2>Caminata con Avanzada</h2>
      <p class="soft">${d.done ? 'Apuntada en tu semana.' : 'Pulsa «Empezar»: se abre Avanzada y graba la ruta con el reloj en marcha. Cuando termines y guardes, se apunta aquí sola. Solo cuenta lo grabado con GPS.'}</p>
      <div class="actions">${d.done ? '<span class="pill ok">Hecho ✓</span>' : '<button class="btn primary" id="walkGo">Empezar la marcha</button>'}</div></div>`;
  } else if (['yoga', 'stretch', 'run'].includes(d.kind)) {
    const s = buildFlow(d.kind);
    const msg = d.done ? 'Cumplido. Así se forja un soldado.' : d.kind === 'run' ? 'Hoy toca correr. Zapatillas puestas, en la calle o en la cinta. Tú eliges el terreno, yo no acepto excusas.' : d.kind === 'yoga' ? 'Hoy toca yoga. Un buen soldado también sabe respirar y moverse con control.' : 'Hoy toca estirar. Ocho minutos y tu cuerpo te lo agradece.';
    main = `<div class="card navy">${sarge(msg)}</div>
      <div class="card"><div class="between"><div><div class="eyebrow">Hoy · ${esc(KINDS[d.kind].t)}</div><h2>${esc(s.title)}</h2></div>${d.done ? '<span class="pill ok">Hecho ✓</span>' : `<span class="pill gold">${Math.round(s.secs / 60)} min</span>`}</div>
      <p class="soft">${esc(s.sub)}</p>${d.kind === 'run' && !d.done ? '<p class="soft small">En la calle, Avanzada graba la carrera con GPS y se apunta aquí sola. En la cinta, el móvil cuenta tus pasos y te aviso de cuándo correr y cuándo andar.</p>' : ''}
      <button class="btn ${d.done ? 'ghost' : 'primary'} wide" id="goFlow">${d.done ? 'Repetir' : 'Empezar'}</button></div>`;
  } else if (d.kind === 'box') {
    main = `<div class="card navy">${sarge(d.done ? 'Fit Boxing cumplido. Hoy ya has cumplido: descansa y come bien.' : 'Hoy toca Fit Boxing. Ocho asaltos, guantes puestos y sin bajar la guardia.')}</div>
      ${d.done ? '' : `<div class="card"><div class="between"><div><div class="eyebrow">Hoy · Deportes</div><h2>Fit Boxing</h2></div><span class="pill gold">47 min</span></div>
      <p class="soft">Cuando salgas de clase, apúntala aquí: asaltos, intensidad y tu puntuación.</p><button class="btn primary wide" id="bxPlan">Apuntar la clase</button></div>`}`;
  } else if (d.kind === 'bike') {
    main = `<div class="card navy">${sarge(d.done ? 'Salida en bici cumplida. Buen trabajo.' : 'Hoy toca bici. Entre 45 y 90 minutos a ritmo cómodo; si hay cuestas, mejor. Casco puesto.')}</div>
      <div class="card"><div class="eyebrow">Hoy · Bici</div><h2>Salida en bici</h2>
      <p class="soft">${d.done ? 'Apuntada en tu semana.' : 'Pulsa «Empezar»: Avanzada graba la salida con el reloj en marcha y, al terminar, se apunta aquí sola. Solo cuenta lo grabado con GPS.'}</p>
      <div class="actions">${d.done ? '<span class="pill ok">Hecho ✓</span>' : '<button class="btn primary" id="bikeGo">Empezar la salida</button>'}</div></div>`;
  } else {
    const next = D.week.days.find(x => x.date > d.date && x.kind === 'train');
    main = `<div class="card navy">${sarge('Hoy descanso. Descansar también es parte de la instrucción. Estira un poco y bebe agua.')}</div>
      <div class="card"><div class="eyebrow">Hoy · Descanso</div><h2>Recupera</h2><p class="soft">${next ? `La próxima instrucción es el ${DAYS_L[D.week.days.indexOf(next)]}.` : 'Esta semana ya no quedan sesiones.'}</p>
      <div class="actions"><button class="btn ghost" id="extra">Quiero hacer algo igualmente</button></div></div>`;
  }
  const goal = D.profile.days; const done = weekCount('train'); const walks = weekCount('walk');
  const walkGoal = D.week.days.filter(x => x.kind === 'walk').length;
  const actGoal = D.week.days.filter(x => ['yoga', 'stretch', 'run', 'bike'].includes(x.kind)).length; const acts = weekCount('act');
  $('view').innerHTML = duelBanner() + versusBanner() + main + weighCard() + `
    ${window.Diana ? Diana.card() : ''}
    <div class="card"><div class="eyebrow">Misión de la semana</div>
      <div class="between"><span>${goal} sesiones de instrucción</span><b>${Math.min(done, goal)} / ${goal}</b></div><div class="bar"><i style="width:${Math.min(100, done / goal * 100)}%"></i></div>
      <div class="between"><span>${walkGoal} ${walkGoal === 1 ? 'marcha' : 'marchas'} con Avanzada</span><b>${Math.min(walks, walkGoal)} / ${walkGoal}</b></div><div class="bar"><i style="width:${walkGoal ? Math.min(100, walks / walkGoal * 100) : 0}%"></i></div>
      ${actGoal ? `<div class="between"><span>${actGoal} de yoga, estiramientos, carrera o bici</span><b>${Math.min(acts, actGoal)} / ${actGoal}</b></div><div class="bar"><i style="width:${Math.min(100, acts / actGoal * 100)}%"></i></div>` : ''}</div>
    ${marksCard()}
    <div class="card"><div class="between"><div><div class="eyebrow">Tu rango</div><h2>${esc(r.name)}</h2></div><span class="pill gold">${r.n} sesiones</span></div>
      ${r.next ? `<p class="soft small">Te faltan ${r.need - r.n} para ${esc(r.next)}.</p><div class="bar"><i style="width:${(r.n - r.from) / (r.need - r.from) * 100}%"></i></div>` : '<p class="soft small">Rango máximo. Respeto.</p>'}</div>
    <div class="card"><div class="eyebrow">El rancho · comida</div>
      ${t ? `<h2>~${t.kcal.toLocaleString('es-ES')} kcal al día</h2><p class="soft">Con unos ${t.protein} g de proteína, para tu objetivo de ${esc(GOALS[D.profile.goal].toLowerCase())}. Es orientativo.</p>`
        : '<p class="soft">Pon tu edad, altura y peso en tu perfil y te calculo cuánto comer.</p>'}
      ${t && boxExtra() ? `<p class="soft small">Hoy puedes comer unas ${boxExtra().toLocaleString('es-ES')} kcal más: la clase va aparte de tus sesiones de la semana.</p>` : ''}
      <p class="soft small">Pronto Rancho te preguntará si quieres los menús acordes a Instrucción.</p>
      <div class="actions"><a class="btn gold" href="${RANCHO_URL}" target="_blank" rel="noopener">Abrir Rancho</a>${t ? '' : '<button class="btn ghost" id="toProf">Completar perfil</button>'}</div></div>`;
  $('goTrain')?.addEventListener('click', () => startSession(d.variant, d));
  const pickChip = (id, f) => { if ($(id)) $(id).onclick = e => { const c = e.target.closest('.chip'); if (c) { f(+c.dataset.v); save(); render(); } }; };
  pickChip('tdMin', v => { d.min = v; }); pickChip('tdInt', v => { D.intensity = v; });
  $('view').querySelectorAll('[data-ex]').forEach(li => { const open = () => exSheet(li.dataset.ex, todayPlan()?.variant); li.onclick = open; li.onkeydown = e => { if (e.key === 'Enter') open(); }; });
  wireWeigh();
  mountAnims($('view'));
  $('goFlow')?.addEventListener('click', () => startSession(d.kind, d));
  $('walkGo')?.addEventListener('click', () => goAvanzada('walk', d));
  $('bikeGo')?.addEventListener('click', () => goAvanzada('bike', d));
  $('extra')?.addEventListener('click', () => pickExtra());
  $('toProf')?.addEventListener('click', () => onboarding(true));
  wireMarks(); wireDuels(); wireBox();
  window.Diana && Diana.wire();
}
/** Subir o bajar un ejercicio concreto en su escalera de dificultad. */
function exSheet(p, variant) {
  const L = ladderFor(p), lv = clamp(D.levels[p] ?? 0, 0, L.length - 1), up = intensity() === 2 && lv < L.length - 1, x = exFor(p, variant), b0 = D.bonus[p] || 0;
  const at = up ? lv + 1 : lv, top = lv >= L.length - 1, opts = optsOf(L[at]), next = pickTurn(opts, turnOf(p, variant, todayIso()) + 1);
  const b = openSheet(`<div class="eyebrow">Escalón ${at + 1} de ${L.length} · ${PATTERN_NAME[p]}</div><h2>${esc(x.n)}</h2><i class="exa big" data-n="${esc(x.n)}"></i><p class="soft">${esc(x.d)}</p>
    ${up ? '<p class="soft small">Con la intensidad máxima ves un escalón por encima del tuyo.</p>' : ''}
    <p class="soft small">${at >= L.length - 1 ? 'Es el más difícil que tengo para ti. Puedo pedirte más cantidad.' : `Siguiente escalón: ${esc(pickTurn(optsOf(L[at + 1]), turnOf(p, variant, todayIso())).n)}.`}</p>
    ${opts.length > 1 ? `<button class="btn ghost wide" id="exSwap">Cambiar por: ${esc(next.n)}</button><p class="soft small">Es del mismo escalón y vale para esta semana. El lunes cambian solos.</p>` : ''}
    <div class="actions"><button class="btn ghost" id="exLo"${lv || b0 ? '' : ' disabled'}>Más fácil</button><button class="btn primary" id="exHi">Más difícil</button></div>`);
  mountAnims(b);
  const set = f => { f(); save(); render(); exSheet(p, variant); };
  b.querySelector('#exSwap')?.addEventListener('click', () => set(() => { const m = mondayOf(todayIso()), k = turnKey(p, variant); if (D.turns?.m !== m) D.turns = { m }; D.turns[k] = (D.turns[k] || 0) + 1; }));
  b.querySelector('#exHi').onclick = () => set(() => { if (top) D.bonus[p] = b0 + 2; else { D.levels[p] = lv + 1; D.bonus[p] = 0; } });
  b.querySelector('#exLo').onclick = () => set(() => { if (b0 > 0) D.bonus[p] = Math.max(0, b0 - 2); else D.levels[p] = Math.max(0, lv - 1); });
}
// ------------------------------------------------------------------ la báscula
const WEIGH = [[14, 'Cada 2 semanas'], [30, 'Cada mes'], [0, 'Nunca']];
/** Solo se pide a quien ya apuntó su peso alguna vez. */
function weighDue() {
  const w = D.weights[D.weights.length - 1], every = D.weighEvery ?? 14, t = todayIso();
  return !!w && every > 0 && addDays(w.d, every) <= t && !(D.weighSnooze > t);
}
function weighCard() {
  if (!weighDue()) return ''; const w = D.weights[D.weights.length - 1], n = Math.round((Date.parse(todayIso()) - Date.parse(w.d)) / 864e5);
  return `<div class="card"><div class="eyebrow">Toca báscula</div><p>Tu último peso es de hace ${n} días: <b>${es(w.kg)} kg</b>. Pésate por la mañana y te ajusto las calorías.</p>
    <div class="row"><input id="wgIn" type="number" inputmode="decimal" step="0.1" min="30" max="250" placeholder="Peso de hoy (kg)" aria-label="Peso de hoy en kilos" style="flex:1"><button class="btn primary" id="wgOk">Apuntar</button></div>
    <button class="btn link" id="wgNo">Recordármelo en 3 días</button></div>`;
}
function wireWeigh() {
  if (!$('wgOk')) return;
  $('wgOk').onclick = () => addWeight(parseFloat($('wgIn').value.replace(',', '.')));
  $('wgNo').onclick = () => { D.weighSnooze = addDays(todayIso(), 3); save(); render(); };
}
function addWeight(kg) {
  if (!(kg > 25 && kg < 260)) return toast('Pon un peso válido');
  const last = D.weights.filter(x => x.d !== todayIso()).pop(), was = D.rancho?.kcal;
  D.weights = D.weights.filter(x => x.d !== todayIso()); D.weights.push({ d: todayIso(), kg }); D.weights = D.weights.slice(-200);
  D.profile.weight = kg; const t = targets(); if (t) D.rancho = Object.assign({ goal: D.profile.goal }, t); save(); render();
  const df = last ? kg - last.kg : 0;
  toast(`Peso anotado ✓${last ? ` ${Math.abs(df) < .05 ? 'Igual que la última vez.' : `${df > 0 ? '+' : '−'}${es(Math.abs(df))} kg desde la última vez.`}` : ''}${t && was && was !== t.kcal ? ` Calorías: ${t.kcal.toLocaleString('es-ES')} al día.` : ''}`, 5000);
}
function pickExtra() {
  const b = openSheet(`<h2>Sesión extra</h2><p class="soft">Elige qué quieres trabajar hoy.</p>
    <div class="field"><label>Minutos de instrucción</label><div class="chips mini" id="xMin">${TIMES.map(m => `<button class="chip${m === minutesOf() ? ' on' : ''}" data-m="${m}">${m}</button>`).join('')}</div></div>
    ${Object.entries(VARIANTS).map(([k, v]) => `<button class="day" data-v="${k}"><div class="ico">▲</div><div class="what">${esc(v.title)}<small>${esc(v.sub)}</small></div></button>`).join('')}
    ${['yoga', 'stretch', 'run'].map(k => `<button class="day" data-v="${k}"><div class="ico">${KINDS[k].ico}</div><div class="what">${esc(KINDS[k].t)}<small>${esc(buildFlow(k).sub)}</small></div></button>`).join('')}
    <button class="day" data-v="box"><div class="ico">●</div><div class="what">Fit Boxing<small>Apuntar una clase</small></div></button>
    <button class="day" data-v="bike"><div class="ico">◎</div><div class="what">Bici<small>Se graba con Avanzada</small></div></button>
    <button class="day" data-v="walk"><div class="ico">⛰</div><div class="what">Marcha<small>Se graba con Avanzada</small></div></button>`);
  let xMin; b.querySelector('#xMin').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; xMin = +c.dataset.m; b.querySelectorAll('#xMin .chip').forEach(k => k.classList.toggle('on', k === c)); };
  b.querySelectorAll('[data-v]').forEach(x => x.onclick = () => { closeSheet(); const v = x.dataset.v;
    if (v === 'box') return boxSheet();
    if (v === 'bike' || v === 'walk') return goAvanzada(v, todayPlan()?.kind === v ? todayPlan() : null);
    startSession(v, todayPlan()?.kind === v ? todayPlan() : null, xMin); });
}
// Marcha, carrera o bici: se abre Avanzada grabando (la app de Android si está instalada; si no, la web)
function goAvanzada(kind, d) {
  const day = d?.date && d.date <= todayIso() ? d.date : todayIso();
  const web = AVANZADA_URL + '?instruccion=' + kind + '&d=' + day;
  store.set('waitAvz', Date.now());
  // las Avanzada antiguas mandan la carrera como «marcha»: aquí se recuerda lo que se pidió
  store.set('runAvz', kind === 'run' ? { d: day, at: Date.now() } : null);
  if (/android/i.test(navigator.userAgent)) {
    location.href = `intent://grabar?tipo=${kind}&d=${day}#Intent;scheme=avanzada;package=es.senda.app;S.browser_fallback_url=${encodeURIComponent(web)};end`;
  } else { const w = window.open(web, '_blank'); if (!w) location.href = web; }
  toast(`Abriendo Avanzada para grabar la ${{ bike: 'salida', run: 'carrera' }[kind] || 'marcha'}…`, 4000);
}
/** La próxima carrera, más dura o más suave según cómo haya ido. */
function runLevel(fb) { const n = { facil: 1, duro: -1 }[fb]; if (n) D.levels.run = clamp((D.levels.run ?? 0) + n, 0, RUN.length - 1); }
function runAsk(it) {
  const b = openSheet(`<h2>Carrera apuntada ✓</h2><p class="soft">${it.min} min y ${es(it.km)} km desde Avanzada. ¿Cómo te ha ido? El Sargento ajusta la próxima según lo que digas.</p>
    <div class="actions"><button class="btn ghost" data-fb="facil">Fácil</button><button class="btn primary" data-fb="justo">Justo</button><button class="btn ghost" data-fb="duro">Muy duro</button></div>`);
  b.querySelectorAll('[data-fb]').forEach(x => x.onclick = () => { const l = D.log.find(y => y.id === it.id); if (l) l.fb = x.dataset.fb; runLevel(x.dataset.fb); save(); closeSheet(); render(); });
}
// Lo que Avanzada ha grabado para Instrucción llega al «buzón» de la cuenta: se apunta y se vacía
let inboxBusy = false;
async function pullInbox() {
  if (inboxBusy || !D?.profile || !cloud.inbox) return;
  inboxBusy = true;
  try {
    const box = await cloud.inbox(); if (!box.length) return;
    const seen = new Set(D.log.map(l => l.id).filter(Boolean)); const got = [], bad = [];
    for (const it of box) {
      if (!it || seen.has(it.id)) continue;
      const ask = store.get('runAvz', null);
      if (it.kind === 'walk' && ask && ask.d === it.d && Date.now() - ask.at < 864e5) it.kind = 'run';
      if (it.kind === 'run') store.set('runAvz', null);
      const why = notCredible(it); if (why) { bad.push(why); continue; }
      D.log.push(Object.assign({ d: it.d || todayIso(), kind: ['bike', 'run'].includes(it.kind) ? it.kind : 'walk', min: it.min || 0, id: it.id, src: 'avanzada' }, it.km ? { km: it.km } : {}, it.gain ? { gain: it.gain } : {}));
      const day = D.week?.days.find(x => x.date === it.d && x.kind === it.kind) || (it.kind !== 'run' && D.week?.days.find(x => x.date === it.d && ['walk', 'bike'].includes(x.kind)));
      if (day) day.done = true;
      got.push(it);
    }
    D.log = D.log.slice(-300);
    await cloud.setInbox([]);
    if (got.length) {
      save(); render();
      const it = got[got.length - 1];
      if (it.kind === 'run' && $('player').hidden && $('counter').hidden) runAsk(it);
      else toast(`${KINDS[it.kind]?.t || 'Marcha'} de ${it.min} min${it.km ? ' y ' + String(it.km).replace('.', ',') + ' km' : ''} apuntada desde Avanzada ✓`, 5000);
    }
    if (bad.length && $('player').hidden) openSheet(`<h2>Esto no cuela</h2>${sarge(bad[bad.length - 1])}<p class="soft">No la apunto en Instrucción. La ruta sigue guardada en Avanzada.</p>`);
  } catch {} finally { inboxBusy = false; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && D && session) {
  if (tab === 'grupo') refreshBoard();
  (idle() ? pullCloud() : Promise.resolve(false)).then(ch => { if (D && idle() && (ch || (D.profile && D.week?.start !== mondayOf(todayIso())))) render(); return pullInbox(); });
} });
function viewWeek() {
  const today = todayIso();
  $('view').innerHTML = `<div class="card navy">${sarge(`Esta es tu semana: ${D.profile.days} instrucciones, marcha con Avanzada y ${(D.profile.acts || []).length ? 'tus actividades' : 'descanso'}. Toca un día para verlo o cambiarlo.`)}</div>
    <div class="week">${D.week.days.map((d, i) => {
      const s = d.kind === 'train' ? buildSession(d.variant, d) : null;
      return `<button class="day${d.date === today ? ' today' : ''}" data-i="${i}">
        <div class="dn">${DAYS[i]}<small>${+d.date.slice(8)}</small></div>
        <div class="what">${esc(dayLabel(d))}<small>${d.kind === 'train' ? esc(variantOf(d).sub) + ' · ' + Math.round(s.secs / 60) + ' min' : d.kind === 'run' ? esc(buildFlow('run').sub) : esc((KINDS[d.kind] || KINDS.rest).sub)}</small></div>
        <div class="ico${d.done ? ' done' : ''}">${d.done ? '✓' : d.kind === 'train' ? '▲' : (KINDS[d.kind] || KINDS.rest).ico}</div></button>`;
    }).join('')}</div>
    <div class="card"><h3>¿Te cambia la semana?</h3><p class="soft small">Rehaz el plan si cambias los días o el material. Lo ya hecho se queda.</p>
      <div class="actions"><button class="btn ghost" id="redo">Rehacer la semana</button><button class="btn ghost" id="prof">Mi perfil</button></div></div>`;
  $('view').querySelectorAll('.day').forEach(b => b.onclick = () => dayDetail(D.week.days[+b.dataset.i], +b.dataset.i));
  $('redo').onclick = () => { const done = D.week.days.filter(d => d.done).map(d => d.date); newWeek(D.week.start); D.week.days.forEach(d => { if (done.includes(d.date)) { d.done = true; if (boxOf(d.date) && d.kind !== 'walk') d.kind = 'box'; } }); save(); render(); toast('Semana rehecha'); };
  $('prof').onclick = () => onboarding(true);
}
function dayDetail(d, i) {
  if (d.kind !== 'train') {
    const b = openSheet(`<div class="eyebrow">${DAYS_L[i]} ${+d.date.slice(8)}</div><h2>${esc(dayLabel(d))}</h2>
      <p class="soft">${d.kind === 'walk' ? 'Caminata de 45 minutos o más. Pulsa «Empezar con Avanzada»: se abre Avanzada, graba la ruta con el reloj y, al terminar, se apunta aquí sola.' : d.kind === 'bike' ? 'Salida de 45 a 90 minutos. Pulsa «Empezar con Avanzada»: graba la salida con el reloj y, al terminar, se apunta aquí sola.' : d.kind === 'run' ? esc(buildFlow('run').title + ': ' + buildFlow('run').sub) : d.kind === 'rest' ? 'Día de descanso. Puedes estirar o dar un paseo tranquilo.' : esc(KINDS[d.kind].sub)}</p>
      <div class="actions">${['walk', 'bike'].includes(d.kind) && !d.done ? '<button class="btn primary" id="ag">Empezar con Avanzada</button>' : ''}${['yoga', 'stretch', 'run'].includes(d.kind) ? '<button class="btn primary" id="go">Empezar</button>' : ''}${d.kind === 'box' && d.date <= todayIso() && (d.done ? boxOf(d.date) : d.date >= addDays(todayIso(), -1)) ? `<button class="btn primary" id="bx">${boxOf(d.date) ? 'Ver o corregir' : 'Apuntar la clase'}</button>` : ''}</div>
      <label>Cambiar este día por</label>
      <div class="chips">${[['train', 'Instrucción'], ['walk', 'Marcha'], ['run', 'Carrera'], ['bike', 'Bici'], ['yoga', 'Yoga'], ['stretch', 'Estiramientos'], ['box', 'Fit Boxing'], ['rest', 'Descanso']].filter(([k]) => k !== d.kind).map(([k, v]) => `<button class="chip" data-k="${k}">${v}</button>`).join('')}</div>`);
    b.querySelector('#bx')?.addEventListener('click', () => boxSheet(d.date));
    b.querySelector('#ag')?.addEventListener('click', () => { closeSheet(); goAvanzada(d.kind, d); });
    b.querySelector('#go')?.addEventListener('click', () => { closeSheet(); startSession(d.kind, d); });
    b.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { d.kind = x.dataset.k; if (d.kind === 'train') d.variant = d.variant || 'A'; save(); closeSheet(); render(); });
    return;
  }
  const s = buildSession(d.variant, d);
  const b = openSheet(`<div class="eyebrow">${DAYS_L[i]} ${+d.date.slice(8)} · ${Math.round(s.secs / 60)} min</div><h2>${esc(s.title)}: ${esc(s.sub)}</h2>
    ${['A', 'B'].includes(d.variant) ? `<p class="abnote">Hay dos instrucciones y se van alternando para que cada músculo descanse: la <b>A</b> trabaja piernas, empuje y core; la <b>B</b>, cadera, espalda y core. Hoy toca la <b>${d.variant}</b>. Cada lunes cambian los ejercicios por otros de tu mismo nivel.</p>` : ''}
    <ul class="exlist">${s.exs.map(x => `<li><i class="exa" data-n="${esc(x.n)}"></i><span><b>${esc(x.n)}</b><br><small class="soft">${esc(x.d)}</small></span><span>${x.r ? x.r + ' reps' : x.t + ' s'}</span></li>`).join('')}</ul>
    <div class="actions"><button class="btn primary" id="go">Empezar</button>${['A', 'B'].includes(d.variant) ? `<button class="btn ghost" id="sw">Hacer la ${d.variant === 'A' ? 'B' : 'A'}</button>` : ''}<button class="btn ghost" id="rest">Descansar</button></div>
    <label>O cambiar este día por</label><div class="chips">${[['walk', 'Marcha'], ['run', 'Carrera'], ['bike', 'Bici'], ['yoga', 'Yoga'], ['stretch', 'Estiramientos'], ['box', 'Fit Boxing']].map(([k, v]) => `<button class="chip" data-k="${k}">${v}</button>`).join('')}</div>`);
  b.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { d.kind = x.dataset.k; save(); closeSheet(); render(); });
  b.querySelector('#go').onclick = () => { closeSheet(); startSession(d.variant, d); };
  mountAnims(b);
  b.querySelector('#sw')?.addEventListener('click', () => { d.variant = d.variant === 'A' ? 'B' : 'A'; save(); closeSheet(); render(); });
  b.querySelector('#rest').onclick = () => { d.kind = 'rest'; save(); closeSheet(); render(); };
}

// animaciones de los ejercicios (anim.js)
function mountAnims(root) {
  if (!window.ExAnim) return;
  root.querySelectorAll('.exa[data-n]').forEach(x => { if (!ExAnim.has(x.dataset.n)) { x.remove(); return; } x.replaceChildren(ExAnim.make(x.dataset.n, { small: !x.classList.contains('big'), flip: x.dataset.flip }).el); });
}

// ------------------------------------------------------------------ sesión guiada
let P = null;
let audio = null;
function beep(f = 880, ms = 140) {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = f; o.connect(g); g.connect(audio.destination); g.gain.setValueAtTime(.18, audio.currentTime); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + ms / 1000); o.start(); o.stop(audio.currentTime + ms / 1000); } catch {}
}
// Voz del Sargento: frases grabadas con voz de hombre (carpeta voz/). Si falta alguna, voz del sistema grave.
let VOZ = null, vozQ = [], vozEl = null;
fetch('voz/index.json').then(r => r.json()).then(j => { VOZ = j; }).catch(() => {});
function vozParts(text) {
  const k = t => VOZ && VOZ[t.trim().replace(/[.!]+$/, '').toLowerCase()];
  const out = [];
  for (const sen of text.split(/\.\s*/).filter(Boolean)) {
    if (k(sen)) { out.push(k(sen)); continue; }
    for (const part of sen.split(/,\s*/).filter(Boolean)) { if (!k(part)) return null; out.push(k(part)); }
  }
  return out;
}
function vozStop() { vozQ = []; try { vozEl && vozEl.pause(); } catch {} try { speechSynthesis.cancel(); } catch {} }
function vozNext() {
  const f = vozQ.shift(); if (!f) return;
  vozEl = vozEl || new Audio(); vozEl.src = 'voz/' + f + '.mp3?v=2'; vozEl.onended = () => setTimeout(vozNext, 120);
  vozEl.play().catch(() => {});
}
function say(text, append) {
  if (!D.profile.voice) return;
  const parts = vozParts(text);
  if (parts && append && vozEl && !vozEl.paused && !vozEl.ended) { vozQ.push(...parts); return; }
  vozStop();
  if (parts) { vozQ = parts; vozNext(); return; }
  if (!('speechSynthesis' in window)) return;
  try { const u = new SpeechSynthesisUtterance(text); u.lang = 'es-ES'; u.rate = .98; u.pitch = .55;
    const vs = speechSynthesis.getVoices().filter(x => /^es/i.test(x.lang));
    u.voice = vs.find(x => /male|hombre|masculin|jorge|pablo|alvaro|álvaro|enrique|diego|carlos|juan|x-eed|x-eef/i.test(x.name) && !/female/i.test(x.name)) || vs.find(x => /^es(-|_)ES/i.test(x.lang)) || null;
    speechSynthesis.speak(u); } catch {}
}
let wake = null;
async function keepAwake() { try { wake = await navigator.wakeLock?.request('screen'); } catch {} }
function startSession(variant, day, min, where) {
  if (variant === 'run' && !where) return runSheet(day);
  const s = buildSession(variant, day || { min });
  P = { s, day, cinta: where === 'cinta', i: 0, doneSteps: new Set(), cnt: {}, secs: {}, left: 0, paused: false, timer: null, started: Date.now() };
  beep(660, 1); keepAwake(); window.ExAnim?.preload(s.steps.filter(x => x.n).map(x => x.n));
  if (P.cinta) Cinta.start();
  $('player').hidden = false; document.body.style.overflow = 'hidden';
  say(s.mode === 'flow' ? `${s.title}. Empezamos.` : `Instrucción ${variant === 'F' ? 'completa' : variant}. Empezamos con el calentamiento.`);
  enterStep();
  if (P?.cinta) lockScreen();
}
function enterStep() {
  clearInterval(P.timer);
  const st = P.s.steps[P.i];
  if (!st) return finishSession();
  P.swap = 0; P.swapped = false;
  P.left = st.rest || st.t || 0; P.at = Date.now(); P.need = st.r && !P.doneSteps.has(P.i) ? minSecs(st) : 0;
  if (st.side) { sideBeep(); say(`Cambia de lado. ${P.s.steps[P.i + 1].n}.`); }
  else if (st.rest) { const nx = P.s.steps[P.i + 1]; say(`Descanso. Después, ${nx ? nx.n : 'terminamos'}.`); }
  else say(st.r ? `${st.n}. ${st.r} repeticiones.` : `${st.n}. ${st.t} segundos.`, P.i === 0);
  if (P.left) P.timer = setInterval(tick, 1000);
  drawPlayer();
  if (P.need) { P.timer = setInterval(lockDone, 250); lockDone(); }
}
/** «Hecho» no vale hasta que ha pasado el tiempo que se tarda de verdad. */
const lockLeft = () => Math.max(0, Math.ceil(P.need - (Date.now() - P.at) / 1000));
function lockDone() {
  const b = $('pDone'); if (!b) return; const n = lockLeft();
  b.textContent = n ? `Hecho · ${n} s` : 'Hecho'; b.classList.toggle('lock', n > 0); if (!n) clearInterval(P.timer);
}
const CAUGHT = ['¿Ya? ¿A quién quieres engañar, recluta?', 'Ni un helicóptero va tan rápido. Sigue.', 'He parpadeado más despacio. Termina la serie.', 'No cuela, soldado. Acaba las que te quedan.'];
function stepDone(n) { P.secs[P.i] = (Date.now() - P.at) / 1000; if (n !== undefined) P.cnt[P.i] = n; P.doneSteps.add(P.i); P.i++; enterStep(); }
/** El móvil cuenta las repeticiones de este ejercicio. */
function countStep() {
  const st = P.s.steps[P.i], k = countable(st.n), was = P.paused; P.paused = true; vozStop();
  startCounter({ k, title: st.n, target: st.r ? st.r * metricOf(st.n)[1] : 0, auto: !!st.r, secs: st.r ? 0 : P.left,
    done: n => { if (!P) return; P.paused = was; if (!n) { toast('No he contado ninguna. Prueba otra vez o usa «Hecho».', 3500); return drawPlayer(); } stepDone(n); },
    cancel: () => { if (P) { P.paused = was; drawPlayer(); if (P.need) lockDone(); } } });
}
/** Dos toques, distintos del pitido de cuenta atrás: toca cambiar de lado. */
function sideBeep() { beep(520, 180); setTimeout(() => beep(780, 320), 220); try { navigator.vibrate?.([200, 100, 200]); } catch {} }
function tick() {
  if (P.paused) return;
  const cur = P.s.steps[P.i], half = twoSides(cur) && !P.swapped ? Math.floor(cur.t / 2) : 0;
  if (P.swap) {
    P.swap--;
    if (P.swap <= 3 && P.swap > 0) beep(P.swap === 1 ? 990 : 770);
    if (!P.swap) { beep(1200, 300); return drawPlayer(); }
    const e = $('pTime'); if (e) e.textContent = clock(P.swap); lockDraw();
    return;
  }
  P.left--;
  if (half && P.left <= half) { P.swapped = true; P.swap = SIDE_SECS; sideBeep(); say('Cambia de lado.'); return drawPlayer(); }
  if (P.left <= 3 && P.left > 0) beep(P.left === 1 ? 990 : 770);
  if (P.left <= 0) { beep(1200, 300); return stepDone(); }
  const b = document.querySelector('#pTime'); if (b) b.textContent = clock(P.left); lockDraw();
  const c = document.querySelector('#pArc'); const st = P.s.steps[P.i]; const tot = st.rest || st.t;
  if (c) c.style.strokeDashoffset = String(603 * (1 - P.left / tot));
}
function drawPlayer() {
  const st = P.s.steps[P.i]; const tot = P.s.steps.length;
  const nx = P.s.steps.slice(P.i + 1).find(x => !x.rest);
  const ring = (secs, left = P.left) => `<div class="ring"><svg viewBox="0 0 210 210"><circle cx="105" cy="105" r="96" fill="none" stroke="#E6E1D5" stroke-width="12"/><circle id="pArc" cx="105" cy="105" r="96" fill="none" stroke="${st.rest || P.swap ? '#071230' : '#C8975A'}" stroke-width="12" stroke-linecap="round" stroke-dasharray="603" style="stroke-dashoffset:${603 * (1 - left / secs)}"/></svg><b id="pTime">${clock(left)}</b></div>`;
  $('player').innerHTML = `
    <div class="p-top"><button class="btn ghost" id="pX">Salir</button><span class="pill">${P.i + 1} / ${tot}</span><button class="btn ghost" id="pV" aria-label="Voz">${D.profile.voice ? '🔊' : '🔇'}</button></div>
    <div class="p-prog"><i style="width:${P.i / tot * 100}%"></i></div>
    <div class="p-mid ${st.rest || P.swap ? 'p-rest' : ''}">
      ${st.side || P.swap ? `<div class="p-phase">${esc(st.side ? nx.n : st.n)}</div><div class="p-name">¡Cambia de lado!</div>${st.side ? ring(SIDE_SECS) : ring(SIDE_SECS, P.swap)}<i class="exa big small" data-n="${esc(st.side ? nx.n : st.n)}"></i>`
        : st.rest ? `<div class="p-phase">${st.long ? 'Descanso entre rondas' : 'Descanso'}</div><div class="p-name">Respira</div>${ring(st.rest)}${nx ? `<i class="exa big small" data-n="${esc(nx.n)}"></i>` : ''}`
        : `<div class="p-phase">${esc(st.phase)}${twoSides(st) ? ` · ${P.swapped ? 'segundo' : 'primer'} lado` : ''}</div><div class="p-name">${esc(st.n)}</div><i class="exa big" data-n="${esc(st.n)}"${P.swapped ? ' data-flip="1"' : ''}></i><p class="p-desc">${esc(st.d)}</p>${st.r ? `<div class="reps">${st.r}<small>repeticiones</small></div>` : ring(st.t)}`}
      ${!st.rest && !P.swap && countable(st.n) ? '<button class="btn ghost" id="pCount">Contar con el móvil</button>' : ''}${P.cinta ? `<div class="pill" id="pGps">${Cinta.text()}</div>` : ''}${P.cinta ? '<button class="btn ghost" id="pLock">Bloquear pantalla</button>' : ''}
      <div class="p-next">${P.swap || (twoSides(st) && !P.swapped) ? 'Después: el otro lado' : nx ? 'Después: ' + esc(nx.n) : 'Último ejercicio'}</div>
    </div>
    <div class="p-bot"><button class="btn ghost" id="pB" aria-label="Anterior">◀</button>${st.r && !st.rest ? '<button class="btn primary" id="pDone">Hecho</button>' : `<button class="btn primary" id="pPause">${P.paused ? 'Seguir' : 'Pausa'}</button>`}<button class="btn ghost" id="pN" aria-label="Saltar">▶</button></div>`;
  mountAnims($('player')); lockDraw();
  $('pLock')?.addEventListener('click', lockScreen);
  $('pX').onclick = () => { if (confirm('¿Salir de la instrucción? No se guardará.')) closePlayer(); };
  $('pV').onclick = () => { D.profile.voice = !D.profile.voice; save(); if (!D.profile.voice) vozStop(); drawPlayer(); };
  $('pB').onclick = () => { P.i = Math.max(0, P.i - 1); enterStep(); };
  $('pN').onclick = () => { P.i++; enterStep(); };
  $('pDone')?.addEventListener('click', () => { if (lockLeft()) return toast(CAUGHT[P.i % CAUGHT.length]); beep(1200, 200); stepDone(); });
  $('pCount')?.addEventListener('click', countStep);
  $('pPause')?.addEventListener('click', () => { P.paused = !P.paused; drawPlayer(); });
}
/** El día se busca por fecha: la semana puede haberse actualizado mientras entrenabas. */
function markDone(day) { if (day) (D.week?.days.find(x => x.date === day.date) || day).done = true; }
function closePlayer() { clearInterval(P?.timer); Cinta.stop(); vozStop(); try { wake?.release(); } catch {} $('player').hidden = true; document.body.style.overflow = ''; P = null; }
function finishSession() {
  clearInterval(P.timer);
  const min = Math.max(1, Math.round((Date.now() - P.started) / 60000)), cinta = P.cinta; let km = 0;
  say(P.s.mode === 'flow' ? 'Terminado. Buen trabajo, soldado.' : 'Instrucción terminada. Buen trabajo, soldado.');
  Cinta.stop();
  const cnt = countSession(P); const vals = {}; REPS.forEach(k => { if (cnt.got[k] || cnt.byTime[k]) vals[k] = cnt.got[k] || 0; });
  const extra = cinta ? `<div class="markrow"><label for="ckm">Kilómetros que marca la cinta</label><input id="ckm" type="text" inputmode="decimal" maxlength="6" placeholder="0,0" autocomplete="off"></div><p class="soft small">He contado ${Cinta.det.n.toLocaleString('es-ES')} pasos. Los kilómetros tienen que cuadrar con ellos.</p>`
    : Object.keys(vals).length ? repsFields(vals) + `<p class="soft small">${Object.keys(cnt.byTime).length ? 'Era por tiempo: pon las repeticiones que hayas hecho, más o menos.' : 'Es lo que ha contado el Sargento. Corrígelo si hiciste más o menos.'}</p>` : '';
  const why = notWorked(P);
  if (why) return shortSession(why, cnt);
  $('player').innerHTML = `<div class="p-mid"><div class="p-phase">Instrucción terminada</div><div class="p-name">¡Buen trabajo!</div>
    <p class="p-desc">${min} ${min === 1 ? 'minuto' : 'minutos'}. ¿Cómo te ha ido? El Sargento ajusta la próxima según lo que digas.</p>
    ${extra ? `<div class="fin">${extra}</div>` : ''}
    <div class="actions" style="justify-content:center"><button class="btn ghost" data-fb="facil">Fácil</button><button class="btn primary" data-fb="justo">Justo</button><button class="btn ghost" data-fb="duro">Muy duro</button></div></div>`;
  $('player').querySelectorAll('[data-fb]').forEach(b => b.onclick = () => {
    const fb = b.dataset.fb; const s = P.s;
    if (cinta) {
      const v = Number($('ckm').value.trim().replace(',', '.'));
      if (!(v > 0)) return toast('Pon los kilómetros que marca la cinta.');
      if (v > Cinta.maxKm()) return toast(`No me cuadra. Con ${Cinta.det.n.toLocaleString('es-ES')} pasos y ese tiempo, como mucho ${Cinta.maxKm().toLocaleString('es-ES')} km.`, 5000);
      km = Math.round(v * 100) / 100;
    }
    const over = saveCounted(cnt, readReps($('player')));
    if (s.mode === 'flow') {
      if (s.kind === 'run') runLevel(fb);
      D.log.push(Object.assign({ d: todayIso(), kind: s.kind, min, fb }, km > 0 ? { km: clamp(km, 0, 100), src: 'cinta' } : {})); D.log = D.log.slice(-300);
      markDone(P.day); save(); closePlayer(); tab = 'hoy'; render(); toast('Anotado: ' + (cinta ? 'carrera en cinta' : KINDS[s.kind].t.toLowerCase()) + ' ✓'); return;
    }
    const pats = [...new Set(s.exs.map(x => x.p))];
    pats.forEach(p => {
      const max = ladderFor(p).length - 1;
      if (fb === 'facil') { if ((D.levels[p] ?? 0) < max) { D.levels[p] = (D.levels[p] ?? 0) + 1; D.bonus[p] = 0; } else D.bonus[p] = (D.bonus[p] || 0) + 2; }
      else if (fb === 'justo') { D.bonus[p] = (D.bonus[p] || 0) + 1; if (D.bonus[p] >= 4 && (D.levels[p] ?? 0) < max) { D.levels[p] = (D.levels[p] ?? 0) + 1; D.bonus[p] = 0; } }
      else { if ((D.bonus[p] || 0) > 0) D.bonus[p] = 0; else D.levels[p] = Math.max(0, (D.levels[p] ?? 0) - 1); }
    });
    D.log.push({ d: todayIso(), kind: 'train', v: s.variant, min, fb });
    D.log = D.log.slice(-300);
    markDone(P.day);
    save(); closePlayer(); tab = 'hoy'; render();
    toast(over ? `Anotado, pero en ${over} solo daba tiempo a lo que te he puesto.` : fb === 'facil' ? 'Anotado. La próxima subo el nivel.' : fb === 'duro' ? 'Anotado. La próxima bajo un punto.' : 'Anotado. Seguimos subiendo poco a poco.', 3500);
  });
}

/** ¿Se ha hecho de verdad? Menos de la mitad del trabajo no cuenta como sesión. */
function notWorked(p) {
  const est = s => s.t || (s.r ? s.r * 3 + 5 : 0); let all = 0, did = 0;
  p.s.steps.forEach((s, i) => { if (s.rest) return; all += est(s); if (p.doneSteps.has(i)) did += est(s); });
  if (did < all / 2) return `Te has saltado más de la mitad. Has hecho ${Math.round(did / all * 100)} de cada 100. Eso no es una sesión, es un paseo por la cantina.`;
  if (p.cinta) return cintaBad(p);
  return null;
}
function shortSession(why, cnt) {
  const n = REPS.reduce((a, k) => a + (cnt.got[k] || 0), 0);
  $('player').innerHTML = `<div class="p-mid"><div class="p-phase">No cuenta como sesión</div>${sarge(why)}
    <p class="p-desc">${n || cnt.got.plank ? 'Las repeticiones que sí has hecho se guardan igual.' : 'Mañana, o ahora mismo, vuelves a intentarlo.'}</p>
    <div class="actions" style="justify-content:center"><button class="btn primary" id="shOk">Entendido</button></div></div>`;
  $('shOk').onclick = () => { saveCounted(cnt, cnt.got); save(); closePlayer(); render(); };
}

// ------------------------------------------------------------------ gimnasio
function gymPlan(table) {
  const g = D.profile.goal; const strength = g === 'fuerza';
  const rows = table === 'C' ? D.gym.custom.map(x => ({ n: x.n, sets: x.sets, reps: x.reps })) : GYM[table].map(([n, p]) => ({ n, sets: strength ? 5 : 3, reps: p === 'core' ? (n === 'Plancha' ? '40 s' : 12) : strength ? 5 : g === 'grasa' || g === 'resistencia' ? 15 : 10 }));
  return rows.map(r => { const h = D.gym.loads[r.n] || []; const last = h[h.length - 1];
    const sug = last ? (last.ok ? +(last.kg + (last.kg >= 40 ? 2.5 : 1)).toFixed(1) : last.kg) : null;
    return Object.assign(r, { last, sug }); });
}
function viewGym() {
  const t = D.gym.table || 'A'; const rows = gymPlan(t);
  $('view').innerHTML = `<div class="card navy">${sarge('Si hoy vas al gimnasio, aquí tienes la tabla. Apunta el peso y si completaste todas las series: yo te digo cuánto poner la próxima vez.')}</div>
    <div class="card"><div class="chips" id="gT">${[['A', 'Tabla A'], ['B', 'Tabla B'], ['C', 'Mi tabla']].map(([k, v]) => `<button class="chip${k === t ? ' on' : ''}" data-v="${k}">${v}</button>`).join('')}</div>
    ${rows.length ? `<table class="loads"><tbody>${rows.map((r, i) => `<tr><td><b>${esc(r.n)}</b><br><small class="soft">${r.sets} × ${esc(r.reps)}${r.last ? ' · última: ' + r.last.kg + ' kg' : ''}</small></td>
      <td><label class="small soft" for="kg${i}">kg</label><input id="kg${i}" type="number" inputmode="decimal" step="0.5" min="0" placeholder="${r.sug ?? ''}" value="${r.sug ?? ''}"></td>
      <td><label class="small soft" for="ok${i}">Todo</label><br><input id="ok${i}" type="checkbox" checked></td></tr>`).join('')}</tbody></table>
      <button class="btn primary wide" id="gSave">Guardar sesión de gimnasio</button>` : '<p class="soft">Aún no has puesto ejercicios en tu tabla.</p>'}
    ${t === 'C' ? '<button class="btn ghost wide" id="gEdit">Editar mi tabla</button>' : ''}
    <p class="soft small">Si completas todas las series, la próxima vez te propongo subir peso. Si no, repites.</p></div>`;
  $('gT').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; D.gym.table = b.dataset.v; save(false); render(); };
  $('gEdit')?.addEventListener('click', editCustom);
  $('gSave')?.addEventListener('click', () => {
    rows.forEach((r, i) => { const kg = parseFloat($('kg' + i).value); if (!(kg >= 0)) return;
      (D.gym.loads[r.n] = D.gym.loads[r.n] || []).push({ d: todayIso(), kg, ok: $('ok' + i).checked }); D.gym.loads[r.n] = D.gym.loads[r.n].slice(-30); });
    D.log.push({ d: todayIso(), kind: 'gym', v: t, min: 60 }); D.log = D.log.slice(-300);
    const d = todayPlan(); if (d && d.kind === 'train') d.done = true;
    save(); render(); toast('Sesión de gimnasio guardada ✓');
  });
}
function editCustom() {
  const draw = () => {
    const b = openSheet(`<h2>Mi tabla</h2><p class="soft small">Mete la tabla que te ha dado tu monitor y el Sargento te lleva el seguimiento.</p>
      ${D.gym.custom.map((x, i) => `<div class="between"><span><b>${esc(x.n)}</b> · ${x.sets} × ${esc(x.reps)}</span><button class="btn ghost" data-del="${i}" aria-label="Quitar ${esc(x.n)}">Quitar</button></div>`).join('') || '<p class="soft">Vacía.</p>'}
      <div class="field"><label for="cN">Ejercicio</label><input id="cN" maxlength="60" placeholder="Press de banca"></div>
      <div class="grid2"><div class="field"><label for="cS">Series</label><input id="cS" type="number" inputmode="numeric" value="3" min="1" max="10"></div><div class="field"><label for="cR">Repeticiones</label><input id="cR" value="10" maxlength="10"></div></div>
      <button class="btn primary wide" id="cAdd">Añadir</button>`, () => render());
    b.querySelectorAll('[data-del]').forEach(x => x.onclick = () => { D.gym.custom.splice(+x.dataset.del, 1); save(); draw(); });
    b.querySelector('#cAdd').onclick = () => { const n = b.querySelector('#cN').value.trim(); if (!n) return;
      D.gym.custom.push({ n, sets: +b.querySelector('#cS').value || 3, reps: b.querySelector('#cR').value.trim() || '10' }); save(); draw(); };
  };
  draw();
}

// ------------------------------------------------------------------ progreso
function spark(pts) {
  if (pts.length < 2) return '';
  const xs = pts.map(p => p.kg); const lo = Math.min(...xs) - .5, hi = Math.max(...xs) + .5;
  const W = 600, H = 90; const path = pts.map((p, i) => `${i ? 'L' : 'M'}${(i / (pts.length - 1) * (W - 20) + 10).toFixed(1)},${(H - 10 - (p.kg - lo) / (hi - lo) * (H - 20)).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Evolución del peso"><path d="${path}" fill="none" stroke="#C8975A" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`;
}
function viewProgress() {
  const r = rank(); const mins = D.log.reduce((a, l) => a + (l.min || 0), 0);
  const w = D.weights.slice(-30); const lastW = w[w.length - 1]; const firstW = w[0];
  const rec = D.records;
  $('view').innerHTML = `
    <div class="card"><div class="between"><div><div class="eyebrow">Rango</div><h2>${esc(r.name)}</h2></div><span class="pill gold">${r.next ? 'Siguiente: ' + esc(r.next) : 'Máximo'}</span></div>
      <div class="stats"><div class="stat"><b>${r.n}</b><small>sesiones</small></div><div class="stat"><b>${Math.round(mins / 60)}</b><small>horas</small></div><div class="stat"><b>${streakWeeks()}</b><small>semanas seguidas</small></div></div></div>
    <div class="card"><div class="between"><div class="eyebrow">Peso</div>${lastW ? `<b>${lastW.kg} kg</b>` : ''}</div>
      ${spark(w)}${firstW && lastW && w.length > 1 ? `<p class="soft small">${(lastW.kg - firstW.kg > 0 ? '+' : '') + (lastW.kg - firstW.kg).toFixed(1)} kg desde el ${+firstW.d.slice(8)}/${+firstW.d.slice(5, 7)}</p>` : ''}
      <div class="row"><input id="wIn" type="number" inputmode="decimal" step="0.1" min="30" max="250" placeholder="Peso de hoy (kg)" aria-label="Peso de hoy en kilos" style="flex:1"><button class="btn primary" id="wAdd">Apuntar</button></div>
      <div class="field"><label>Recordarme que me pese</label><div class="chips" id="wEv">${WEIGH.map(([k, v]) => `<button class="chip${+k === (D.weighEvery ?? 14) ? ' on' : ''}" data-v="${k}" aria-pressed="${+k === (D.weighEvery ?? 14)}">${v}</button>`).join('')}</div></div></div>
    <div class="card"><div class="eyebrow">Récords</div>
      <div class="between"><span>Máximo de flexiones seguidas</span><b>${rec.push?.v ?? '—'}</b></div>
      <div class="between"><span>Plancha más larga</span><b>${rec.plank ? rec.plank.v + ' s' : '—'}</b></div>
      <button class="btn ghost" id="rAdd">Apuntar una prueba</button></div>
    <div class="card"><div class="eyebrow">Últimas sesiones</div>
      <ul class="exlist">${D.log.slice(-10).reverse().map(l => `<li><span>${esc(logLabel(l))}</span><span>${+l.d.slice(8)}/${+l.d.slice(5, 7)} · ${l.min} min</span></li>`).join('') || '<li><span class="soft">Todavía nada. Hoy es buen día.</span></li>'}</ul></div>`;
  $('wAdd').onclick = () => addWeight(parseFloat($('wIn').value.replace(',', '.')));
  $('wEv').onclick = e => { const c = e.target.closest('.chip'); if (c) { D.weighEvery = +c.dataset.v; D.weighSnooze = ''; save(); render(); } };
  $('rAdd').onclick = () => {
    const b = openSheet(`<h2>Prueba de récord</h2><div class="grid2"><div class="field"><label for="rP">Flexiones seguidas</label><input id="rP" type="number" inputmode="numeric" min="0"></div><div class="field"><label for="rL">Plancha (segundos)</label><input id="rL" type="number" inputmode="numeric" min="0"></div></div><button class="btn primary wide" id="rOk">Guardar</button>`);
    b.querySelector('#rOk').onclick = () => { const p = +b.querySelector('#rP').value, l = +b.querySelector('#rL').value; let nw = [];
      if (p > (rec.push?.v || 0)) { rec.push = { v: p, d: todayIso() }; nw.push('flexiones'); }
      if (l > (rec.plank?.v || 0)) { rec.plank = { v: l, d: todayIso() }; nw.push('plancha'); }
      save(); closeSheet(); render(); toast(nw.length ? '¡Nuevo récord de ' + nw.join(' y ') + '!' : 'Anotado. El récord sigue en pie.'); };
  };
}

// ------------------------------------------------------------------ cuenta
// «Mi cuenta» es común a toda la familia (rancho/familia/cuenta.js); aquí solo va lo particular de Instrucción
$('meBtn').onclick = () => TrincheraCuenta.open({
  app: 'instruccion', version: APP_VERSION + (DEMO ? ' · DEMO' : ''), name: userName, email: session?.user?.email, admin: isAdmin, trialDays,
  own: [
    { icon: '📋', label: 'Mi perfil', fn: () => onboarding(true) },
    { icon: '🙂', label: 'Mi avatar', fn: () => avatarSheet() },
    groupsReady && { icon: '🏅', label: 'Mi unidad', fn: () => grp ? groupSheet() : goTab('grupo') },
    { icon: '🎺', label: 'Diana', fn: () => { if (D?.profile) Diana.settings(); else toast('Primero rellena tu perfil'); } },
    { icon: D?.profile?.voice === false ? '🔇' : '🔊', label: 'Voz', sub: D?.profile?.voice === false ? 'apagada' : 'encendida',
      fn: () => { if (D.profile) { D.profile.voice = D.profile.voice === false; save(); } toast('Voz ' + (D.profile?.voice === false ? 'apagada' : 'encendida')); } },
  ],
  sheet: (t, html) => openSheet(`<h2>${esc(t)}</h2>${html}`), close: closeSheet, users: usersPanel, openApp: openFamily,
  password: async pw => { await fresh(); await authFetch('/auth/v1/user', { password: pw }, 'PUT', session.access_token); },
  confirm: (t, text, ok, fn) => {
    const b = openSheet(`<h2>${esc(t)}</h2><p style="margin:8px 0 16px">${esc(text)}</p><div class="actions"><button class="btn primary" id="cOk">${esc(ok)}</button><button class="btn ghost" id="cNo">Cancelar</button></div>`);
    b.querySelector('#cOk').onclick = () => { closeSheet(); fn(); }; b.querySelector('#cNo').onclick = closeSheet;
  },
  logout: () => logout(), toast,
});
/** Abre otra app de la familia; si aún no la tiene, se la activa con su misma cuenta. */
async function openFamily(id) {
  const w = window.open('about:blank', '_blank'), url = id === 'avanzada' ? AVANZADA_URL : RANCHO_URL;
  try { const st = await cloud.rpc('apps_status'); if (!st[id]) await cloud.rpc(id === 'avanzada' ? 'avanzada_self_join' : 'rancho_self_join'); } catch (err) { toast(err.message, 6000); }
  if (w) w.location = url; else location.href = url;
}
let trialDays = null;
// Panel común de usuarios de la familia (el mismo que en Avanzada y Rancho)
function usersPanel() {
  if (document.getElementById('usersFrame')) return;
  const f = document.createElement('iframe');
  f.id = 'usersFrame'; f.src = 'https://dumascougar.github.io/rancho/usuarios.html?app=instruccion&v=' + APP_VERSION; f.title = 'Usuarios';
  f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:95;background:#F6F4EE';
  document.body.appendChild(f); document.body.style.overflow = 'hidden';
}
addEventListener('message', e => {
  if (e.origin !== location.origin) return;
  session = store.get('session', session);   // el panel puede haber renovado la sesión
  if (e.data?.type === 'usuarios-close') { document.getElementById('usersFrame')?.remove(); document.body.style.overflow = ''; }
});
$('lVer').textContent = 'Versión ' + APP_VERSION + (DEMO ? ' · DEMO' : '');
function showLogin(msg) { closeSheet(); $('app').hidden = true; $('login').hidden = false; $('lMsg').textContent = msg || ''; askMode(false); window.TrincheraCuenta?.welcome?.('instruccion', () => askMode(true)); }
// Pedir acceso sin tener cuenta: llega al panel de Usuarios de la familia, como en Rancho
function askMode(on) {
  $('loginForm').hidden = on; $('askForm').hidden = !on; $('askDone').hidden = true; $('aMsg').textContent = '';
  if (on && !$('aEmail').value) $('aEmail').value = $('lEmail').value.trim();
}
$('askBtn').onclick = () => askMode(true); $('aBack').onclick = $('aDoneBack').onclick = () => askMode(false);
$('askForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('aBtn'); btn.disabled = true; btn.textContent = 'Enviando…'; $('aMsg').textContent = '';
  try {
    if (!DEMO) {
      const r = await fetch(SUPA + '/rest/v1/rpc/rancho_request_access', { method: 'POST', headers: { apikey: SUPA_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_name: $('aName').value, p_email: $('aEmail').value, p_message: ['Instrucción', $('aText').value.trim()].filter(Boolean).join(' · ') }) });
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || 'Error ' + r.status); }
    }
    $('aDoneMail').textContent = $('aEmail').value.trim();
    $('askForm').reset(); $('askForm').hidden = true; $('askDone').hidden = false;
  } catch (err) { $('aMsg').textContent = !navigator.onLine || err instanceof TypeError ? 'Sin conexión. Necesitas internet para enviar la solicitud.' : err.message; }
  btn.disabled = false; btn.textContent = 'Enviar solicitud';
});
function logout(msg) { const s = session; session = null; store.set('session', null); isAdmin = false; store.set('admin', false); D = null; groupsReset(); if (s && !DEMO) cloud.logout(s.access_token); showLogin(msg); }
async function checkAccess() {
  const st = await cloud.rpc('apps_status').catch(() => null);
  if (!st) return true; // sin conexión: se deja entrar con lo guardado
  trialDays = st.dias_prueba ?? null;
  if (st.prueba_terminada) throw new Error('Tu prueba de 30 días ha terminado. El administrador ya está avisado.');
  const me = await cloud.rpc('rancho_me').catch(() => null);
  isAdmin = !!me?.admin; store.set('admin', isAdmin);
  if (st.instruccion || me?.admin) { userName = me?.name || userName; return true; }
  if (st.instruccion_suspendida) throw new Error('Tu acceso a Instrucción está suspendido. Habla con el administrador.');
  if (!st.avanzada && !st.rancho) throw new Error('Tu cuenta no tiene acceso a Instrucción. Pídelo abajo.');
  await offerInstruccion(st.avanzada ? 'Avanzada' : 'Rancho');
  userName = me?.name || userName; return true;
}
// Quien ya usa otra app de la familia puede activarse Instrucción con un botón (misma cuenta)
function offerInstruccion(tiene) {
  return new Promise((ok, no) => {
    let yes = false;
    const b = openSheet(`<h2>¡Ya tienes ${tiene}!</h2><p style="margin:8px 0 16px">Con tu misma cuenta puedes usar también <b>Instrucción</b>: el Sargento te prepara cada día el entrenamiento, en casa o en el gimnasio.</p>
      <div class="actions"><button class="btn primary" id="oYes">Activar Instrucción</button><button class="btn ghost" id="oNo">Ahora no</button></div>`, () => { if (!yes) no(new Error('Cuando quieras activarla, vuelve a entrar.')); });
    b.querySelector('#oNo').onclick = closeSheet;
    b.querySelector('#oYes').onclick = async e => {
      e.target.disabled = true;
      try { await cloud.rpc('instr_self_join'); yes = true; closeSheet(); ok(true); }
      catch (err) { yes = true; closeSheet(); no(err); }
    };
  });
}
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault(); const btn = $('lBtn'); btn.disabled = true; btn.textContent = 'Entrando…'; $('lMsg').textContent = '';
  try { saveSession(await cloud.login($('lEmail').value.trim(), $('lPass').value)); await checkAccess(); $('lPass').value = ''; await start(); }
  catch (err) { const m = !navigator.onLine ? 'Sin conexión. La primera vez necesitas internet.' : /invalid/i.test(err.message) ? 'Correo o contraseña incorrectos.' : err.message; if (session) logout(m); else $('lMsg').textContent = m; }
  btn.disabled = false; btn.textContent = 'Entrar';
});
if (window.Diana) Diana.init({
  get: () => D?.alarm, set: a => { D.alarm = a; save(); }, name: () => userName,
  sheet: html => openSheet(html), close: () => closeSheet(), toast: m => toast(m), render: () => render(),
  today: () => { const d = D && todayPlan(); return !d ? 'instrucción' : d.kind === 'train' ? VARIANTS[d.variant]?.sub.toLowerCase() || 'instrucción' : (KINDS[d.kind] || KINDS.rest).t.toLowerCase(); },
  onStart: () => { tab = 'hoy'; render(); window.scrollTo(0, 0); },
});
// Apunta el último acceso (se ve en Usuarios): al abrir la app y al volver a ella, como mucho una vez cada 10 minutos
let seenAt = 0;
function touchSeen() { if (DEMO || !session || !D || !navigator.onLine || Date.now() - seenAt < 6e5) return; seenAt = Date.now(); cloud.rpc('touch').catch(() => { seenAt = 0; }); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') touchSeen(); });
async function start() {
  $('login').hidden = true; $('app').hidden = false;
  synced = false; D = Object.assign(blank(), store.get(dataKey(), {})); render();
  await pullCloud(); render(); touchSeen(); await pullInbox(); groupsStart();
  if (window.TrincheraNovedades && !DEMO) TrincheraNovedades.check({ current: 'instruccion', user: session.user.id,
    has: async () => { const st = await cloud.rpc('apps_status'); return { avanzada: !!st.avanzada, rancho: !!st.rancho, instruccion: true }; },
    open: async app => { const w = window.open('about:blank', '_blank');
      try { await cloud.rpc(app.id === 'avanzada' ? 'avanzada_self_join' : 'rancho_self_join'); } catch (err) { toast(err.message, 6000); }
      if (w) w.location = app.url; else location.href = app.url; } });
}
// Enlace de invitación a un grupo (?unirse=CÓDIGO): se guarda y se ofrece después de entrar
{ const q = new URLSearchParams(location.search), c = (q.get('unirse') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (q.has('unirse')) { if (c.length === 6) store.set('join', c); try { history.replaceState(history.state, '', location.pathname + (DEMO ? '?demo' : '')); } catch {} } }
groupsBoot();
(async () => {
  if ('serviceWorker' in navigator && !DEMO) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (!session) return showLogin();
  try { await checkAccess(); } catch (err) { if (navigator.onLine) return logout(err.message); }
  start();
})();
window.addEventListener('online', () => { if (store.get('pending', null) && D) pushCloud(); });
