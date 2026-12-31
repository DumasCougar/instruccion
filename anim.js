// Instrucción · figuras de los ejercicios: una persona en 3D ya dibujada fotograma a fotograma (fig/*.webp).
// Cada hoja lleva los fotogramas en filas de 6. «-s» es la pequeña, para las listas.
// Tabla: nombre → [archivo, fotogramas, segundos por repetición, 1 = ciclo continuo / 0 = ida y vuelta, pausa en los extremos]
// Cuerpo: malla de MakeHuman (CC0). Las hojas se generan con tools/figuras del repositorio de demos.
(function () {
  const X = /*T*/{
    "Círculos de brazos": ["circulos-de-brazos", 24, 2.0, 1],
    "Rotación de cadera": ["rotacion-de-cadera", 22, 2.6, 1],
    "Sentadilla suave": ["sentadilla-suave", 14, 2.8, 0],
    "Marcha con brazos": ["marcha-con-brazos", 20, 1.2, 1],
    "Marcha en el sitio": ["marcha-en-el-sitio", 20, 1.05, 1],
    "Sentadilla a la silla": ["sentadilla-a-la-silla", 14, 2.6, 0],
    "Sentadilla": ["sentadilla", 16, 2.2, 0],
    "Sentadilla con pausa": ["sentadilla-con-pausa", 16, 3.6, 0, 0.4],
    "Zancada alterna": ["zancada-alterna", 26, 3.6, 0],
    "Sentadilla búlgara": ["sentadilla-bulgara", 14, 2.4, 0],
    "Sentadilla con salto": ["sentadilla-con-salto", 16, 1.4, 0],
    "Flexión en la pared": ["flexion-en-la-pared", 14, 2.2, 0],
    "Flexión inclinada": ["flexion-inclinada", 14, 2.2, 0],
    "Flexión de rodillas": ["flexion-de-rodillas", 14, 2.2, 0],
    "Flexión": ["flexion", 16, 2.2, 0],
    "Flexión declinada": ["flexion-declinada", 14, 2.2, 0],
    "Flexión diamante": ["flexion-diamante", 14, 2.2, 0],
    "Puente de glúteo": ["puente-de-gluteo", 14, 2.2, 0],
    "Puente de glúteo con pausa": ["puente-de-gluteo-con-pausa", 14, 3.6, 0, 0.45],
    "Puente a una pierna": ["puente-a-una-pierna", 14, 2.2, 0],
    "Peso muerto con mochila": ["peso-muerto-con-mochila", 14, 2.6, 0],
    "Peso muerto a una pierna": ["peso-muerto-a-una-pierna", 14, 2.8, 0],
    "Superman": ["superman", 14, 2.2, 0],
    "Remo con mochila": ["remo-con-mochila", 14, 2, 0],
    "Remo con banda": ["remo-con-banda", 14, 2, 0],
    "Remo invertido bajo la mesa": ["remo-invertido-bajo-la-mesa", 14, 2.2, 0],
    "Dominada negativa": ["dominada-negativa", 16, 4, 0],
    "Dominada": ["dominada", 16, 2.6, 0],
    "Plancha de rodillas": ["plancha-de-rodillas", 6, 3.4, 0],
    "Plancha": ["plancha", 6, 3.4, 0],
    "Plancha con toque de hombro": ["plancha-con-toque-de-hombro", 20, 2.4, 0],
    "Hollow": ["hollow", 8, 2.8, 0],
    "Plancha lateral con elevación": ["plancha-lateral-con-elevacion", 14, 2.4, 0],
    "Jumping jack sin salto": ["jumping-jack-sin-salto", 24, 2.4, 0],
    "Jumping jacks": ["jumping-jacks", 14, 1.1, 0],
    "Escaladores": ["escaladores", 16, 1.0, 1],
    "Burpee": ["burpee", 28, 3.2, 0],
    "Corre": ["corre", 18, 0.76, 1],
    "Anda": ["anda", 20, 1.15, 1],
    "Estiramiento de cuádriceps": ["estiramiento-de-cuadriceps", 8, 3.4, 0],
    "Cuádriceps": ["cuadriceps", 8, 3.4, 0],
    "Estiramiento de isquios": ["estiramiento-de-isquios", 9, 3.4, 0],
    "Isquiotibiales": ["isquiotibiales", 9, 3.4, 0],
    "Estiramiento de pecho y hombros": ["estiramiento-de-pecho-y-hombros", 9, 3.4, 0],
    "Pecho": ["pecho", 9, 3.4, 0],
    "Cuello": ["cuello", 14, 5, 0],
    "Hombros": ["hombros", 8, 3.4, 0],
    "Espalda": ["espalda", 10, 3.4, 0],
    "Gemelos": ["gemelos", 8, 3.4, 0],
    "Cadera": ["cadera", 9, 3.6, 0],
    "Glúteo": ["gluteo", 9, 3.4, 0],
    "Postura del niño": ["postura-del-nino", 7, 5, 0],
    "Respiración sentado": ["respiracion-sentado", 8, 6, 0],
    "Gato y vaca": ["gato-y-vaca", 14, 4.4, 0],
    "Perro boca abajo": ["perro-boca-abajo", 8, 4.4, 0],
    "Montaña": ["montana", 8, 5, 0],
    "Guerrero I (derecha)": ["guerrero-i-derecha", 8, 4.4, 0],
    "Guerrero II (derecha)": ["guerrero-ii-derecha", 8, 4.4, 0],
    "Árbol (derecha)": ["arbol-derecha", 7, 4.6, 0],
    "Cobra": ["cobra", 12, 4, 0],
    "Paloma (derecha)": ["paloma-derecha", 14, 4.8, 0],
    "Torsión tumbado": ["torsion-tumbado", 14, 5, 0],
    "Relajación final": ["relajacion-final", 6, 6, 0],
    "Silla en la pared": ["silla-en-la-pared", 6, 3.4, 0],
    "Sentadilla sumo": ["sentadilla-sumo", 16, 2.2, 0],
    "Zancada atrás": ["zancada-atras", 26, 3.6, 0],
    "Zancada lateral": ["zancada-lateral", 26, 3.8, 0],
    "Zancada con rodilla arriba": ["zancada-con-rodilla-arriba", 18, 2.4, 0],
    "Zancada con salto": ["zancada-con-salto", 24, 2.0, 0],
    "Flexión con manos abiertas": ["flexion-con-manos-abiertas", 16, 2.2, 0],
    "Flexión de rodillas cerrada": ["flexion-de-rodillas-cerrada", 14, 2.2, 0],
    "Flexión en pica": ["flexion-en-pica", 14, 2.2, 0],
    "Flexión con toque de hombro": ["flexion-con-toque-de-hombro", 34, 5, 0],
    "Patada de glúteo": ["patada-de-gluteo", 16, 2.2, 0],
    "Puente marchando": ["puente-marchando", 24, 3.4, 0],
    "Puente con pies en alto": ["puente-con-pies-en-alto", 14, 2.2, 0],
    "Balanceo con mochila": ["balanceo-con-mochila", 16, 1.9, 0],
    "Nadador": ["nadador", 14, 1.6, 0],
    "Apertura con banda": ["apertura-con-banda", 16, 2.2, 0],
    "Ángel boca abajo": ["angel-boca-abajo", 24, 3.4, 1],
    "Aguante en la barra": ["aguante-en-la-barra", 6, 3.4, 0],
    "Dominada supina": ["dominada-supina", 16, 2.6, 0],
    "Bicho muerto": ["bicho-muerto", 24, 4, 0],
    "Pájaro-perro": ["pajaro-perro", 26, 4.4, 0],
    "Bicicleta de abdominales": ["bicicleta-de-abdominales", 22, 2.0, 1],
    "Elevación de piernas": ["elevacion-de-piernas", 16, 3, 0],
    "Navaja": ["navaja", 18, 2.6, 0],
    "Escaladores inclinados": ["escaladores-inclinados", 16, 1.3, 1],
    "Escaladores cruzados": ["escaladores-cruzados", 18, 1.3, 1],
    "Paso del oso": ["paso-del-oso", 22, 1.5, 1],
    "Boxeo al aire": ["boxeo-al-aire", 22, 1.3, 1],
    "Skipping": ["skipping", 18, 0.72, 1],
    "Patinador": ["patinador", 24, 2.2, 0],
    "Saltos en plancha": ["saltos-en-plancha", 10, 1.1, 0],
    "Rana": ["rana", 18, 1.9, 0]
  }/*F*/;
  const BASE = (document.currentScript && document.currentScript.src || location.href).replace(/[^/]*$/, '') + 'fig/', COLS = 6;
  const alias = { 'Andar a paso vivo': 'Anda', 'Andar suave': 'Anda', 'Trote suave': 'Corre', 'Ritmo vivo': 'Corre', 'Zancada suave': 'Zancada alterna', 'Puente': 'Puente de glúteo con pausa', 'Flexión en la pared con pausa': 'Flexión en la pared', 'Flexión inclinada con pausa': 'Flexión inclinada', 'Puente a una pierna con pausa': 'Puente a una pierna', 'Remo con mochila con pausa': 'Remo con mochila' };
  const find = n => X[n] || X[alias[n]] || X[String(n).replace('(izquierda)', '(derecha)')] || null;
  const imgs = {};
  /** Descarga una hoja una sola vez; si falla, se puede volver a pedir. */
  const load = f => imgs[f] = imgs[f] || new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete imgs[f]; ko(); }; i.src = BASE + f + '.webp'; });
  function make(name, opts = {}) {
    const ex = find(name), cv = document.createElement('canvas');
    cv.className = 'ex-anim'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Cómo se hace: ' + name);
    if (!ex) return { el: cv, stop() {} };
    const [file, n, dur, cyc, hold = .12] = ex, W = opts.small ? 160 : 400, H = W * .75, g = cv.getContext('2d');
    cv.width = W; cv.height = H;
    if (/\(izquierda\)/.test(name) !== !!opts.flip) cv.style.transform = 'scaleX(-1)';   // el otro lado, en espejo
    let sheet = null, sw = 0, on = true, seen = false, last = -1;
    const use = (im, big) => { if (big || !sheet) { sheet = im; sw = im.naturalWidth / COLS; last = -1; } };
    load(file + '-s').then(im => use(im, opts.small)).catch(() => {});
    if (!opts.small) load(file).then(im => use(im, true)).catch(() => {});
    const t0 = performance.now(), per = dur * 1000;
    function loop(now) {
      if (!on) return;
      if (cv.isConnected) seen = true; else if (seen) { on = false; return; }   // se ha quitado de la pantalla
      requestAnimationFrame(loop);
      if (!sheet) return;
      const u = ((now - t0) % per) / per; let i;
      if (cyc) i = Math.floor(u * n) % n;
      else {
        let k = u < .5 ? u * 2 : 2 - u * 2; k = Math.min(1, Math.max(0, (k - hold / 2) / (1 - hold)));
        i = Math.round((.5 - Math.cos(Math.PI * k) / 2) * (n - 1));
      }
      if (i === last) return; last = i;
      const h = sw * .75; g.clearRect(0, 0, W, H); g.drawImage(sheet, i % COLS * sw, Math.floor(i / COLS) * h, sw, h, 0, 0, W, H);
    }
    requestAnimationFrame(loop);
    return { el: cv, stop() { on = false; } };
  }
  /** Trae de antemano las figuras de una sesión, para que no falten si te quedas sin cobertura. */
  const preload = names => [...new Set(names.map(find).filter(Boolean).map(x => x[0]))].reduce((p, f) => p.then(() => load(f)).catch(() => {}), Promise.resolve());
  window.ExAnim = { make, preload, has: n => !!find(n), names: () => Object.keys(X).concat(Object.keys(alias)) };
})();
