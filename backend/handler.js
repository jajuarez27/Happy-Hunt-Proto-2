const { createClient } = require('@supabase/supabase-js');
const opt = { auth: { persistSession: false, autoRefreshToken: false } };
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, opt);
const authClient = () => createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, opt);
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,authorization', 'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS' };
const out = (s, b) => ({ statusCode: s, headers: { 'content-type': 'application/json', ...CORS }, body: s === 204 ? '' : JSON.stringify(b) });
const CENTER = { lat: 39.7285, lng: -121.8375 }; // downtown Chico default

const shape = r => {
  const l = (r.locations || [])[0] || {};
  return { id: r.restaurant_id, name: r.name, type: r.restaurant_type, phone: r.phone, website: r.website,
    address: `${l.address}, ${l.city}, ${l.state} ${l.zip_code}`, lat: +l.latitude, lng: +l.longitude,
    happyHours: (l.happy_hours || []).filter(h => h.active).map(h => ({ id: h.happy_hour_id, day: h.day_of_week,
      start: h.start_time.slice(0, 5), end: h.end_time.slice(0, 5), source: h.source_url, verified: h.last_verified, deals: h.deals || [] })) };
};
const miles = (a, b, c, d) => { const R = 3959, t = x => x * Math.PI / 180, dl = t(c - a), dg = t(d - b);
  const x = Math.sin(dl / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

async function loadAll() {
  const { data, error } = await db.from('restaurants').select('*, locations(*, happy_hours(*, deals(*)))');
  if (error) throw error;
  return data.map(shape);
}
async function user(e) {
  const t = (e.headers.authorization || '').replace('Bearer ', '');
  if (!t) return null;
  const { data, error } = await authClient().auth.getUser(t);
  return error ? null : data.user;
}

exports.handler = async e => {
  try {
    const m = e.requestContext.http.method, p = e.rawPath.replace(/\/$/, '') || '/';
    const q = e.queryStringParameters || {}, b = e.body ? JSON.parse(e.body) : {};
    if (m === 'OPTIONS') return out(204, {});
    if (m === 'GET' && p === '/health') return out(200, { ok: true });

    if (m === 'GET' && p === '/restaurants') {            // Browse + search + filters (public)
      let list = await loadAll();
      const s = (q.q || '').toLowerCase();
      list = list.map(r => ({ ...r, distance: +miles(+(q.lat || CENTER.lat), +(q.lng || CENTER.lng), r.lat, r.lng).toFixed(1) }));
      if (s) list = list.filter(r => [r.name, r.type, r.address, ...r.happyHours.flatMap(h => h.deals.map(d => d.deal_name))].join(' ').toLowerCase().includes(s));
      if (q.type) list = list.filter(r => r.happyHours.some(h => h.deals.some(d => d.deal_type === q.type)));
      if (q.maxMiles) list = list.filter(r => r.distance <= +q.maxMiles);
      if (q.day || q.time) list = list.filter(r => r.happyHours.some(h => (!q.day || h.day === q.day) && (!q.time || (h.start <= q.time && q.time < h.end))));
      return out(200, list.sort((a, c) => a.distance - c.distance));
    }
    let mt;
    if (m === 'GET' && (mt = p.match(/^\/restaurants\/([\w-]+)$/))) {   // Restaurant details (public)
      const r = (await loadAll()).find(x => x.id === mt[1]);
      return r ? out(200, r) : out(404, { error: 'Restaurant not found' });
    }
    if (m === 'POST' && p === '/auth/register') {
      const { name, email, password } = b;
      if (!name || !email || !password || password.length < 6) return out(400, { error: 'Name, email and a 6+ character password are required' });
      const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) return out(400, { error: error.message });
      const ins = await db.from('users').insert({ user_id: data.user.id, name, email, password_hash: 'managed-by-supabase-auth' });
      if (ins.error) return out(400, { error: ins.error.message });
    }
    if (m === 'POST' && (p === '/auth/login' || p === '/auth/register')) {
      const { data, error } = await authClient().auth.signInWithPassword({ email: b.email, password: b.password });
      if (error) return out(401, { error: 'Invalid email or password' });
      const { data: u } = await db.from('users').select('name').eq('user_id', data.user.id).single();
      return out(200, { token: data.session.access_token, name: u ? u.name : b.email });
    }
    if (m === 'POST' && p === '/reports') {               // Report Incorrect Deal (guest or signed in)
      if (!b.message) return out(400, { error: 'Message required' });
      const u = await user(e);
      const { error } = await db.from('reports').insert({ restaurant_id: b.restaurantId || null, user_id: u ? u.id : null, message: b.message });
      return error ? out(400, { error: error.message }) : out(201, { ok: true });
    }
    // ---- everything below requires a signed-in user ----
    const u = await user(e);
    if (!u) return out(401, { error: 'Sign in required' });
    if (m === 'GET' && p === '/saved') {
      const { data, error } = await db.from('saved_places').select('restaurant_id').eq('user_id', u.id);
      if (error) throw error;
      const ids = data.map(x => x.restaurant_id);
      return out(200, (await loadAll()).filter(r => ids.includes(r.id)));
    }
    if (m === 'POST' && p === '/saved') {
      const { error } = await db.from('saved_places').upsert({ user_id: u.id, restaurant_id: b.restaurantId }, { onConflict: 'user_id,restaurant_id' });
      return error ? out(400, { error: error.message }) : out(201, { ok: true });
    }
    if (m === 'DELETE' && (mt = p.match(/^\/saved\/([\w-]+)$/))) {
      const { error } = await db.from('saved_places').delete().eq('user_id', u.id).eq('restaurant_id', mt[1]);
      return error ? out(400, { error: error.message }) : out(200, { ok: true });
    }
    return out(404, { error: 'Not found' });
  } catch (err) { console.error(err); return out(500, { error: 'Server error' }); }
};
