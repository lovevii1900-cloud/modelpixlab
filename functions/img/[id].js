// Serves a shared generation's image bytes from R2: GET /img/<id>
// Only shared generations resolve; anything else is 404, so private
// generations can never leak through this route.
// Fallback: if the R2 copy is missing (old record, or the persist step failed),
// redirect to the upstream URL when one exists.

export async function onRequestGet(context) {
  const { env, params } = context;
  const id = (params.id || '').toString().toLowerCase();
  if (!/^[0-9a-f]{24}$/.test(id)) return notFound();
  if (!env.DB) return notFound();

  let row = null;
  try {
    row = await env.DB.prepare(
      'SELECT image_r2_key, image_url FROM generations WHERE id = ? AND shared = 1'
    ).bind(id).first();
  } catch {
    // Most likely: the `shared` column hasn't been added yet (dashboard step).
    return notFound();
  }
  if (!row) return notFound();

  if (env.IMAGES && row.image_r2_key) {
    try {
      const obj = await env.IMAGES.get(row.image_r2_key);
      if (obj) {
        const type = (obj.httpMetadata && obj.httpMetadata.contentType) || 'image/png';
        return new Response(obj.body, {
          status: 200,
          headers: {
            'Content-Type': type,
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
        });
      }
    } catch { /* fall through to the upstream-URL fallback */ }
  }

  if (row.image_url && /^https?:\/\//i.test(row.image_url)) {
    return Response.redirect(row.image_url, 302);
  }
  return notFound();
}

function notFound() {
  return new Response('Not found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
  });
}
