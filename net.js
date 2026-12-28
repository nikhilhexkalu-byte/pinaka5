'use strict';
/* Rooms for 2 to 6 phones. The game uses one set of calls; behind them is either the game's own server (server.js)
   or the live room of a Claude page. Everybody only ever publishes their own current state, so a lost message does no harm. */
const Net = (() => {
  const store = (k, make) => { try { const v = sessionStorage.getItem(k); if (v) return v; const n = make(); sessionStorage.setItem(k, n); return n; } catch { return make(); } };
  const rand = (n, set) => { const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(v => set[v % set.length]).join(''); };
  const LET = 'abcdefghjkmnpqrstuvwxyz23456789', me = store('rang-strike-id', () => rand(8, LET)), MAX = 6;
  const clean = s => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, 12);
  let kind = null, up = false, code = null, list = [], mine = {}, back = null; const people = new Map(), heard = { list: [], state: [] }; // people: id -> { p, at }
  const tell = k => heard[k].forEach(f => f()), fail = why => Object.assign(Error(why), { why });
  const put = (id, p, whole) => { if (id === me || !p || typeof p !== 'object') return; const o = people.get(id); people.set(id, { p: whole || !o ? p : { ...o.p, ...p }, at: performance.now() }); };
  const setUp = v => { if (up !== v) { up = v; tell('state'); } };

  /* ---------- our own server ---------- */
  function server() {
    let ws, tries = 0, wait = null; const send = o => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };
    const open = () => {
      ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws?k=' + me);
      ws.onopen = () => { tries = 0; kind = 'server'; if (code) send({ t: 'join', code, back: 1, p: mine }); setUp(true); };
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === 'list') { list = m.rooms || []; tell('list'); }
        else if (m.t === 'in') { // first time in, or back after a break: then give the others a while to come back too
          if (wait) people.clear(); else people.forEach((o, id) => { if (!m.u[id]) o.gone ||= performance.now(); }); for (const id in m.u) put(id, m.u[id], true); code = m.code; wait?.ok(code); wait = null; }
        else if (m.t === 'up') for (const id in m.u) m.u[id] ? put(id, m.u[id]) : people.delete(id);
        else if (m.t === 'no') { if (wait) { wait.no(fail(m.why)); wait = null; } else if (code) { code = null; tell('state'); } } };
      ws.onclose = () => { setUp(false); if (wait) { wait.no(fail('net')); wait = null; } setTimeout(open, Math.min(4000, 250 * 2 ** tries++)); };
    };
    const enter = o => new Promise((ok, no) => { if (!up) return no(fail('net')); wait = { ok, no }; send(o); setTimeout(() => { if (wait?.no === no) { wait = null; no(fail('net')); } }, 8000); });
    setInterval(() => people.forEach((o, id) => { if (o.gone && performance.now() - o.gone > 9000) people.delete(id); }), 1000);
    open();
    return { make: () => enter({ t: 'make', p: mine }), join: c => enter({ t: 'join', code: c, p: mine }), set: p => send({ t: 'set', p }), leave: () => send({ t: 'leave' }) };
  }

  /* ---------- live room of a Claude page ---------- */
  async function claude() {
    const ns = await window.claude.use('room'); if (!ns) return null; let room = null, off = null;
    const rooms = () => { const by = {}; for (const q of ns.peers()) { const r = q.presence?.rs; if (!r || typeof r.c !== 'string' || !/^[a-z0-9]{4}$/.test(r.c)) continue; const o = by[r.c] ||= { code: r.c, name: '', n: 0, live: false, j: 1e99 }; o.n++; o.live ||= !!r.l; if (r.j < o.j) { o.j = r.j; o.name = clean(r.n); } } list = Object.values(by); tell('list'); };
    ns.onPeers(rooms, () => setUp(false)); ns.onConnection(v => setUp(!!v), () => setUp(false));
    const enter = async c => {
      try { room = await ns.join('rs-' + c); } catch (e) { throw fail(e?.code === 'limit_reached' ? 'full' : 'net'); }
      people.clear(); code = c;
      const sync = () => { const live = new Set(); for (const q of room.peers()) { const id = q.presence?.id; if (q.sameTab || typeof id !== 'string' || id === me) continue; if (q.presence.bye) { people.delete(id); continue; } live.add(id); const o = people.get(id); if (!o || o.src !== q.presence) people.set(id, { p: q.presence, src: q.presence, at: performance.now() }); } for (const id of [...people.keys()]) if (!live.has(id) && performance.now() - people.get(id).at > 8000) people.delete(id); };
      off = [room.onPeers(sync, () => { setUp(false); }), (id => () => clearInterval(id))(setInterval(sync, 2000))]; room.presence({ ...mine, id: me }).catch(() => {}); lobby(); return c;
    };
    const lobby = () => ns.presence({ rs: code ? { c: code, n: mine.n || '', j: mine.j || 0, l: mine.st?.[1] === 1 ? 1 : 0 } : null }).catch(() => {}); let was = '';
    kind = 'claude'; rooms(); setUp(ns.connected());
    return { make: () => enter(rand(4, LET)), join: async c => { const r = list.find(q => q.code === c); if (r && r.n >= MAX) throw fail('full'); return enter(c); },
      set: p => { room?.presence(p).catch(() => {}); const s = [code, mine.n, mine.st?.[1]].join(); if (s !== was) { was = s; lobby(); } }, leave: () => { off?.forEach(f => f()); off = null; const r = room; r?.presence({ bye: 1 }).catch(() => {}); setTimeout(() => r?.leave().catch(() => {}), 200); room = null; code = null; was = ''; lobby(); } };
  }

  return {
    me, MAX, clean, get kind() { return kind; }, get up() { return up; }, get code() { return code; }, get rooms() { return list.filter(r => r.code !== code); }, people,
    on(k, f) { heard[k].push(f); },
    async start() { if (back) return; back = {}; try { back = (window.claude?.use ? await claude() : /^https?:$/.test(location.protocol) ? server() : null) || {}; } catch (e) { console.warn('net', e); back = {}; } if (!back.make) kind = 'none'; tell('state'); },
    async make(p) { if (!back?.make) throw fail('net'); mine = { ...p, id: me }; return code = await back.make(); },
    async join(c, p) { if (!back?.join) throw fail('net'); mine = { ...p, id: me }; return code = await back.join(c); },
    set(p) { Object.assign(mine, p); if (code) back.set?.(p); },
    leave() { if (code) back.leave?.(); code = null; people.clear(); }
  };
})();
