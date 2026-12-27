// Modo demo: sin servidor, todo en este navegador (?demo). Los compañeros de grupo son inventados.
window.InstruccionDemo = function () {
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem('instruccion.demo.' + k)) ?? d; } catch { return d; } };
  const set = (k, v) => localStorage.setItem('instruccion.demo.' + k, JSON.stringify(v));
  const MATES = [
    { id: 'm1', avatar: '15210110', name: 'Marta (demo)', me: false, streak: 6, best: 11, week: { squat: 180, push: 45, walk: 12.4, plank: 240 }, month: { squat: 640, push: 160, walk: 48.2, plank: 900, bike: 22 }, all: { squat: 1900, push: 480, walk: 131, plank: 2600, bike: 64 } },
    { id: 'm2', avatar: '21003102', name: 'Luis (demo)', me: false, streak: 2, best: 5, week: { squat: 60, push: 110, bike: 34.5, pull: 12 }, month: { squat: 300, push: 420, bike: 121, pull: 40, run: 9 }, all: { squat: 800, push: 1310, bike: 402, pull: 96, run: 30 } },
  ];
  const DUELS = [{ id: 'd1', from: 'm1', to: 'demo', metric: 'squat', target: 12, until: Date.now() / 1000 + 41 * 3600, state: 'open' }];
  const VS = [{ id: 'v1', from: 'm2', to: 'demo', metric: 'push', until: Date.now() / 1000 + 30 * 3600, state: 'open', fromDone: true, toDone: false }];
  const BOXES = [{ id: 'm1', day: addDays(todayIso(), -1), rounds: 8, score: 742, proof: false, photo: false, ok: false }];
  const code = () => Math.random().toString(16).slice(2, 8).toUpperCase();
  const find = id => get('groups', []).find(g => g.id === id);
  const edit = (id, f) => { const L = get('groups', []); f(L.find(g => g.id === id)); set('groups', L); };
  const FN = {
    apps_status: () => ({ avanzada: true, rancho: true, instruccion: true }),
    rancho_me: () => ({ ok: true, admin: true, name: 'Raúl' }),
    instr_my_groups: () => get('groups', []),
    instr_create_group: a => { const g = { id: 'g' + Date.now(), name: a.p_name.trim() || 'Mi unidad', code: code() }; set('groups', [...get('groups', []), g]); return g.id; },
    instr_join: a => { const L = get('groups', []); const c = a.p_code.toUpperCase(); let g = L.find(x => x.code === c); if (!g) { g = { id: 'g' + Date.now(), name: 'Unidad de prueba', code: c }; set('groups', [...L, g]); } return g.id; },
    instr_leave: a => set('groups', get('groups', []).filter(g => g.id !== a.g)),
    instr_rename: a => edit(a.g, g => { g.name = a.p_name; }),
    instr_new_code: a => { const c = code(); edit(a.g, g => { g.code = c; }); return c; },
    instr_set_avatar: () => null,
    instr_sync: a => { const d = get('days', {}); Object.entries(a.p_days).forEach(([k, v]) => { if (!v) { if (a.p_over) delete d[k]; } else if (a.p_over || !d[k]) d[k] = v; }); set('days', d); },
    instr_box_save: a => { const L = get('boxes', BOXES), o = L.find(x => x.id === 'demo' && x.day === a.p_day), same = o && o.rounds === a.p_rounds && o.score === a.p_score; const img = a.p_photo || (same ? o.img : null); set('boxes', [{ id: 'demo', day: a.p_day, rounds: a.p_rounds, score: a.p_score, img, proof: !!img, photo: !!img, ok: !!(same && o.ok) }, ...L.filter(x => x !== o)]); },
    instr_box_del: a => set('boxes', get('boxes', BOXES).filter(x => x.id !== 'demo' || x.day !== a.p_day)),
    instr_box_ok: a => { const L = get('boxes', BOXES); L.find(x => x.id === a.p_user && x.day === a.p_day).ok = true; set('boxes', L); },
    instr_box_photo: a => get('boxes', BOXES).find(x => x.id === a.p_user && x.day === a.p_day)?.img,
    instr_doubt: a => { set('duels', [{ id: 'd' + Date.now(), from: 'demo', to: a.p_to, metric: a.p_metric, target: 10, until: Date.now() / 1000 + 172800, state: 'open' }, ...get('duels', DUELS)]); return 'd'; },
    instr_prove: a => { const L = get('duels', DUELS); L.find(x => x.id === a.p_id).state = 'ok'; set('duels', L); },
    instr_versus_new: a => { set('versus', [{ id: 'v' + Date.now(), from: 'demo', to: a.p_to, metric: a.p_metric, until: Date.now() / 1000 + 172800, state: 'open', fromDone: false, toDone: false }, ...get('versus', VS)]); return 'v'; },
    instr_versus_send: a => { const L = get('versus', VS), v = L.find(x => x.id === a.p_id); if (v.to === 'demo') Object.assign(v, { toDone: true, toN: a.n, fromN: 22, state: 'end' }); else Object.assign(v, { fromDone: true }); set('versus', L); },
    instr_versus_decline: a => { const L = get('versus', VS); L.find(x => x.id === a.p_id).state = 'no'; set('versus', L); },
    instr_board: a => {
      const d = get('days', {}); const sum = from => { const o = {}; Object.entries(d).forEach(([k, v]) => { if (k >= from) Object.entries(v).forEach(([m, n]) => { o[m] = Math.round(((o[m] || 0) + n) * 100) / 100; }); }); return o; };
      let n = 0, x = d[a.p_today] ? a.p_today : addDays(a.p_today, -1); while (d[x]) { n++; x = addDays(x, -1); }
      const mon = mondayOf(a.p_today), wk = {}; Object.entries(d).forEach(([k, v]) => { const w = wk[mondayOf(k)] = wk[mondayOf(k)] || { days: 0 }; w.days++; Object.entries(v).forEach(([m, n]) => { w[m] = (w[m] || 0) + n; }); });
      const mateWk = [m => ({ [mon]: { ...m.week, days: 2, v_squat: 175, v_push: 40 }, [addDays(mon, -7)]: { days: 5, squat: 220, push: 60, walk: 18 }, [addDays(mon, -14)]: { days: 3, squat: 90, walk: 9 }, [addDays(mon, -21)]: { days: 4, squat: 150, walk: 11 } }), m => ({ [mon]: { ...m.week, days: 1, v_push: 20 }, [addDays(mon, -7)]: { days: 3, push: 150, bike: 41 }, [addDays(mon, -14)]: { days: 5, push: 180, bike: 60, run: 6 }, [addDays(mon, -21)]: { days: 2, bike: 25 } })];
      const pal = L => get('groups', []).findIndex(x => x.id === a.g) % 2 ? L.slice(1) : L;
      const duels = get('duels', DUELS); if (duels.some(x => x.to === 'demo' && x.state === 'ok')) (wk[mon] = wk[mon] || { days: 0 }).duel = 15;
      const boxes = get('boxes', BOXES), good = (id, from) => boxes.filter(x => x.id === id && (x.proof || x.ok) && x.day >= from), withBox = m => {
        ['week', 'month', 'all'].forEach((p, i) => { const L = good(m.id, [mon, a.p_today.slice(0, 8) + '01', ''][i]); if (L.length) m[p] = { ...m[p], box: L.reduce((s, x) => s + x.rounds, 0), boxs: Math.max(...L.map(x => x.score || 0)) }; });
        good(m.id, '').forEach(x => { const w = m.weeks[mondayOf(x.day)] = m.weeks[mondayOf(x.day)] || { days: 0 }; w.box = (w.box || 0) + x.rounds; }); return m; };
      return { group: find(a.g), boxes: boxes.map(({ img, ...x }) => x), duels, versus: get('versus', VS), mayVersus: !get('versus', VS).some(x => x.from === 'demo'), mayDoubt: !duels.some(x => x.from === 'demo'), members: [withBox({ id: 'demo', name: 'Raúl', me: true, streak: n, best: n, week: sum(mondayOf(a.p_today)), month: sum(a.p_today.slice(0, 8) + '01'), all: sum(''), weeks: wk }), ...pal(MATES.map((m, i) => ({ ...withBox({ ...m, weeks: mateWk[i](m) }), doubt: [{ push: 5, walk: 4 }, { push: 15, pull: 4, walk: 2, bike: 18 }][MATES.indexOf(m)] })))] };
    },
  };
  return {
    async login(email) { return { access_token: 'demo', refresh_token: 'demo', expires_in: 360000, user: { id: 'demo', email: email || 'demo@trinchera' } }; },
    async rpc(fn, a) { return FN[fn] ? JSON.parse(JSON.stringify(FN[fn](a || {}) ?? null)) : null; },
    async load() { try { return { data: JSON.parse(localStorage.getItem('instruccion.demoCloud') || 'null'), name: 'Raúl' }; } catch { return { data: null, name: 'Raúl' }; } },
    async save(d) { localStorage.setItem('instruccion.demoCloud', JSON.stringify(d)); },
    logout() {},
  };
};
