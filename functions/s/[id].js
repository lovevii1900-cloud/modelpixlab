// Public share page: GET /s/<id>
// Renders a shared generation as a full HTML page with OG/Twitter meta so the
// link unfurls on X and in chat apps. Only generations the owner marked shared
// (shared = 1) are visible; everything else is 404. No login required.
// The page is noindex: thin user content must not enter the search index.
// (Curated picks live on /gallery/ instead — see the share-page plan.)

export async function onRequestGet(context) {
  const { env, params } = context;
  const id = (params.id || '').toString().toLowerCase();
  if (!/^[0-9a-f]{24}$/.test(id)) return notFound();
  if (!env.DB) return notFound();

  let row = null;
  try {
    row = await env.DB.prepare(
      'SELECT prompt, created_at FROM generations WHERE id = ? AND shared = 1'
    ).bind(id).first();
  } catch {
    // Most likely: the `shared` column hasn't been added yet (dashboard step),
    // so nothing is public yet. Fail closed.
    return notFound();
  }
  if (!row) return notFound();

  const prompt = (row.prompt || '').toString();
  const esc = escapeHtml(prompt);
  const titleText = prompt.length > 60 ? prompt.slice(0, 60) + '…' : prompt;
  const pageUrl = 'https://modelpixlab.com/s/' + id + '/';
  const imgUrl = 'https://modelpixlab.com/img/' + id;
  const ctaUrl = '/?prompt=' + encodeURIComponent(prompt) + '&from_share=' + id;
  const date = row.created_at
    ? new Date(row.created_at * 1000).toISOString().slice(0, 10)
    : '';

  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">'
    + '<title>' + escapeHtml(titleText || 'AI image') + ' · ModelPixLab</title>'
    + '<meta name="description" content="Made with ModelPixLab · Free AI Image Generator">'
    + '<meta name="robots" content="noindex, nofollow">'
    + '<meta property="og:type" content="website">'
    + '<meta property="og:url" content="' + pageUrl + '">'
    + '<meta property="og:title" content="' + escapeHtml(titleText || 'AI image') + '">'
    + '<meta property="og:description" content="Made with ModelPixLab · Free AI Image Generator">'
    + '<meta property="og:image" content="' + imgUrl + '">'
    + '<meta name="twitter:card" content="summary_large_image">'
    + '<meta name="twitter:title" content="' + escapeHtml(titleText || 'AI image') + '">'
    + '<meta name="twitter:description" content="Made with ModelPixLab · Free AI Image Generator">'
    + '<meta name="twitter:image" content="' + imgUrl + '">'
    + '<style>body{margin:0;background:#0d0d0d;color:#f2f2f2;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}'
    + '.wrap{max-width:760px;margin:0 auto;padding:28px 18px 48px;text-align:center}'
    + 'img.main{max-width:100%;border-radius:14px;display:block;margin:0 auto}'
    + '.prompt{margin:22px auto 6px;max-width:640px;text-align:left;background:#171717;border:1px solid #2a2a2a;border-radius:12px;padding:14px 16px;font-size:15px;line-height:1.6;white-space:pre-wrap;word-break:break-word}'
    + '.meta{color:#9a9a9a;font-size:13px;margin:8px 0 20px}'
    + '.cta{display:inline-block;background:#65a800;color:#0d0d0d;font-weight:700;font-size:16px;text-decoration:none;padding:13px 26px;border-radius:999px;margin:4px 6px}'
    + '.ghost{display:inline-block;color:#f2f2f2;border:1px solid #555;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:15px;margin:4px 6px}'
    + '.foot{margin-top:34px;color:#8a8a8a;font-size:13px}.foot a{color:#7ac74f}'
    + 'button.copy{background:none;border:0;color:#7ac74f;cursor:pointer;font:inherit;font-size:13px;padding:0}</style></head>'
    + '<body><div class="wrap">'
    + '<img class="main" src="' + imgUrl + '" alt="' + esc + '">'
    + '<p class="prompt">' + esc + '</p>'
    + '<p class="meta"><button class="copy" type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText(this.getAttribute(&quot;data-p&quot;));this.textContent=&quot;Copied ✓&quot;" data-p="' + esc + '">Copy prompt</button>'
    + (date ? ' · ' + date : '') + '</p>'
    + '<p><a class="cta" href="' + ctaUrl + '">Use this prompt ↗</a>'
    + '<a class="ghost" href="' + imgUrl + '" download>Download ↓</a></p>'
    + '<p class="foot">Made with <a href="https://modelpixlab.com/">ModelPixLab</a> · Free AI Image Generator · New accounts get 3 free images<br>'
    + '<a href="mailto:support@modelpixlab.com?subject=' + encodeURIComponent('Report shared image ' + id) + '">Report this image</a></p>'
    + '</div></body></html>';

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function notFound() {
  return new Response('Not found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
  });
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
