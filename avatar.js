// Instrucción · avatares: un recluta dibujado para cada usuario. Son 8 cifras: piel, peinado, color de pelo, gorro, extra, gesto, uniforme y fondo.
// Sin elegir nada, cada uno recibe siempre el mismo a partir de su cuenta.
(() => {
  'use strict';
  const SKIN = [['#F7D7BD', '#E9BD9C'], ['#EFC09A', '#DBA378'], ['#D9A077', '#C1865C'], ['#B67B50', '#9C6540'], ['#8D5A38', '#754828'], ['#5F3B26', '#4B2D1C']];
  const HAIR = ['#2A211C', '#5A3A24', '#8E5B2E', '#D9AE5F', '#B4502B', '#A9A7A3'];
  const SUIT = [['#4F5D3A', '#3D492C'], ['#13213F', '#0A142B'], ['#8A6430', '#6E4E23'], ['#7B3B2E', '#602C21'], ['#2F6B66', '#23524E'], ['#6B6F7A', '#53565F']];
  const BG = ['#F4E1C3', '#DCE6D2', '#D5E1EE', '#F3D3C6', '#E4DAEE', '#E9E4D6'];
  const PARTS = [['Piel', 6], ['Peinado', 7], ['Pelo', 6], ['Gorro', 5], ['Extra', 6], ['Gesto', 4], ['Uniforme', 6], ['Fondo', 6]];
  const valid = c => typeof c === 'string' && /^\d{8}$/.test(c);
  function auto(id) {
    let h = 2166136261; for (const ch of String(id || 'x')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const next = n => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return h % n; };
    // de entrada, sin barba ni bigote: eso lo elige cada uno
    const c = PARTS.map(([, n], i) => i === 4 ? [0, 0, 3, 5][next(4)] : i === 1 ? next(6) : next(n));
    if (c[0] >= 3) c[2] = next(2);
    return c.join('');
  }
  const random = () => PARTS.map(([, n]) => Math.floor(Math.random() * n)).join('');
  const cycle = (c, i) => c.slice(0, i) + ((+c[i] + 1) % PARTS[i][1]) + c.slice(i + 1);
  function svg(code) {
    const [sk, hs, hc, hat, ex, mo, su, bg] = [...code].map((v, i) => +v % PARTS[i][1]);
    const [s, s2] = SKIN[sk], h = HAIR[hc], [u, u2] = SUIT[su], ink = '#1B1A22';
    const back = hs === 3 ? `<path d="M25,46 C25,20 75,20 75,46 L77,76 Q68,82 62,76 H38 Q32,82 23,76 Z" fill="${h}"/>`
      : hs === 5 ? `<path d="M66,34 C88,32 90,58 80,76 C78,64 76,54 66,48 Z" fill="${h}"/>` : hs === 4 && !hat ? `<circle cx="50" cy="15" r="10" fill="${h}"/>` : '';
    const cap = `<path d="M29,46 C27,18 73,18 71,46 C69,36 62,33 50,33 S31,36 29,46 Z" fill="${h}"/>`;
    const front = [`<path d="M30,43 C29,20 71,20 70,43 C66,33 60,31 50,31 S34,33 30,43 Z" fill="${h}" opacity=".55"/>`,
      `<path d="M28,47 C24,16 60,10 72,26 C74,32 73,40 72,47 C70,40 68,36 62,34 C52,40 40,38 34,34 C31,38 30,42 28,47 Z" fill="${h}"/>`,
      `<g fill="${h}"><circle cx="33" cy="33" r="8"/><circle cx="41" cy="25" r="9"/><circle cx="53" cy="23" r="9.5"/><circle cx="64" cy="28" r="8.5"/><circle cx="69" cy="37" r="6"/><circle cx="30" cy="41" r="5"/></g>`,
      `<path d="M28,52 C24,16 76,16 72,52 C70,40 64,33 54,30 C48,38 36,40 31,42 Z" fill="${h}"/>`, cap, cap, ''][hs];
    const eyes = ex === 4 ? `<path d="M31,45 H69 V49 C69,58 54,58 52,49 H48 C46,58 31,58 31,49 Z" fill="${ink}"/><path d="M36,48 L41,53 M56,48 L61,53" stroke="#fff" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>`
      : (sk >= 4 ? '<ellipse cx="41" cy="49" rx="4.4" ry="3.4" fill="#fff"/><ellipse cx="59" cy="49" rx="4.4" ry="3.4" fill="#fff"/>' : '') + `<circle cx="41" cy="49" r="2.7" fill="${ink}"/><circle cx="59" cy="49" r="2.7" fill="${ink}"/>`;
    const brow = `<path d="${['M36,43 L45,44.5 M64,43 L55,44.5', 'M36,43 Q41,40.5 45,43 M55,43 Q59,40.5 64,43', 'M36,41 L45,45 M64,41 L55,45', 'M36,44 L45,44 M55,41.5 Q60,38 64,41'][mo]}" stroke="${hs === 6 || hc === 5 ? '#6b5f57' : h}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
    const mouth = [`<path d="M44,63 H56" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>`,
      `<path d="M42,61 Q50,69 58,61" stroke="${ink}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`,
      `<path d="M42,60 H58 Q58,70 50,70 T42,60 Z" fill="#5b1f1f"/><path d="M43.5,60 H56.5 V62.6 H43.5 Z" fill="#fff"/>`,
      `<path d="M43,64 Q51,66 57,60" stroke="${ink}" stroke-width="2.3" stroke-linecap="round" fill="none"/>`][mo];
    const extra = ex === 1 ? `<path d="M30,50 C30,80 70,80 70,50 C68,57 63,57 58,57 Q50,54 42,57 C37,57 32,57 30,50 Z" fill="${h}"/>`
      : ex === 2 ? `<path d="M50,57 C44,54 39,57 37,61 C43,62 47,61 50,59.5 C53,61 57,62 63,61 C61,57 56,54 50,57 Z" fill="${h}"/>`
      : ex === 5 ? `<path d="M34,55 L42,57 M34,59 L41,60.5 M66,55 L58,57 M66,59 L59,60.5" stroke="#3D492C" stroke-width="2.6" stroke-linecap="round"/>` : '';
    const glasses = ex === 3 ? `<g fill="#fff" fill-opacity=".35" stroke="${ink}" stroke-width="2"><circle cx="41" cy="49" r="7"/><circle cx="59" cy="49" r="7"/></g><path d="M48,48 Q50,46.5 52,48" stroke="${ink}" stroke-width="2" fill="none"/>` : '';
    const mouthLip = ex === 1 && mo !== 2 ? `<path d="M42,60 Q50,57.5 58,60 Q58,67 50,67 T42,60 Z" fill="${s}"/>` : '';
    const hats = ['',
      `<path d="M27,38 C22,16 52,8 70,16 C86,20 86,32 73,36 Q50,30 27,38 Z" fill="${u}"/><path d="M27,40 Q50,30 73,38 V34 Q50,26 27,35 Z" fill="${u2}"/><path d="M33,22 l5,-4 5,4 M33,27 l5,-4 5,4" stroke="#C8975A" stroke-width="2.4" fill="none"/>`,
      `<path d="M28,37 C27,12 73,12 72,37 Z" fill="${u}"/><path d="M26,37 Q50,29 74,37 Q82,40 80,43 Q50,34 20,43 Q18,40 26,37 Z" fill="${u2}"/><path d="M45,25 l5,-4.5 5,4.5 M45,30 l5,-4.5 5,4.5" stroke="#C8975A" stroke-width="2.4" fill="none"/>`,
      `<path d="M22,42 C20,8 80,8 78,42 Q50,33 22,42 Z" fill="${u}"/><path d="M20,43 Q50,31 80,43 V39 Q50,27 20,39 Z" fill="${u2}"/><path d="M27,43 Q29,62 40,71 M73,43 Q71,62 60,71" stroke="${u2}" stroke-width="2.2" fill="none"/>`,
      `<path d="M29,40 Q50,31 71,40 V33.5 Q50,24.5 29,33.5 Z" fill="#C8975A"/><path d="M71,35 l9,-3 -2,6 4,4 -11,-1 Z" fill="#A87A42"/>`][hat];
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${BG[bg]}"/>${back}
<path d="M10,102 C10,82 30,76 50,76 S90,82 90,102 Z" fill="${u}"/><path d="M42,62 H58 V78 Q50,86 42,78 Z" fill="${s2}"/><path d="M40,76 L50,88 60,76 65,79 53,97 H47 L35,79 Z" fill="${u2}"/>
<path d="M69,87 l5,-4 5,4 M69,92 l5,-4 5,4" stroke="#C8975A" stroke-width="2.2" fill="none"/>
<circle cx="29.5" cy="50" r="5" fill="${s2}"/><circle cx="70.5" cy="50" r="5" fill="${s2}"/><path d="M30,42 C30,16 70,16 70,42 V52 C70,66 60,74 50,74 S30,66 30,52 Z" fill="${s}"/>
${front}${extra}${mouthLip}<path d="M50,50 L48.5,56 H51.5" stroke="${s2}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${eyes}${brow}${mouth}${glasses}${hats}</svg>`;
  }
  /** Dibuja el elegido o, si no hay, el que le toca a esa cuenta. */
  window.Avatar = { PARTS, valid, auto, random, cycle, svg, of: (code, id) => svg(valid(code) ? code : auto(id)) };
})();
