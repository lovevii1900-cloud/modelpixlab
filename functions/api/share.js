// POST /api/share { id, action: 'share' | 'unshare' }
// Owner-only toggle for the public share page (/s/<id>/). Requires the same
// mpl_session cookie as /api/generate. Fails closed when the `shared` column
// hasn't been added yet (dashboard step): 501 share_not_configured.
// Abuse guard: at most 200 public shares per account (no new tables needed).

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return json({ error: 'db_not_configured' }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const id = (body.id || '').toString().toLowerCase();
  const action = body.action === 'unshare' ? 'unshare' : 'share';
  if (!/^[0-9a-f]{24}$/.test(id)) return json({ error: 'bad_id' }, 400);

  const cookie = request.headers.get('Cookie') || '';
  const sm = cookie.match(/mpl_session=([A-Za-z0-9\-_]+)/);
  if (!sm) return json({ error: 'auth_required' }, 401);

  const db = env.DB;
  const nowSec = Math.floor(Date.now() / 1000);
  let userId;
  try {
    const sess = await db.prepare('SELECT user_id, expires_at FROM sessions WHERE token = ?').bind(sm[1]).first();
    if (!sess || sess.expires_at < nowSec) return json({ error: 'auth_required' }, 401);
    userId = sess.user_id;
  } catch {
    return json({ error: 'db_error' }, 500);
  }

  try {
    if (action === 'share') {
      const c = await db.prepare('SELECT COUNT(*) AS n FROM generations WHERE user_id = ? AND shared = 1').bind(userId).first();
      if (c && c.n >= 200) return json({ error: 'share_limit' }, 429);
    }
    const r = await db.prepare('UPDATE generations SET shared = ? WHERE id = ? AND user_id = ?')
      .bind(action === 'share' ? 1 : 0, id, userId).run();
    if (!r.meta || r.meta.changes === 0) return json({ error: 'not_found' }, 404);
    return json({ ok: true, shared: action === 'share', url: 'https://modelpixlab.com/s/' + id + '/' });
  } catch {
    // Most likely: the `shared` column doesn't exist yet (dashboard step).
    return json({ error: 'share_not_configured' }, 501);
  }
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
