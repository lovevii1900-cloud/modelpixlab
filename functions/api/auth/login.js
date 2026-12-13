// ModelPixLab auth: Google OAuth login
// GET /api/auth/login → redirect to Google consent screen

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Only same-site lowercase paths may be used as the post-login return target.
function safeNext(v) {
  if (!v || typeof v !== 'string' || v.length > 200) return null;
  if (!/^\/[a-z0-9\-/]*$/.test(v) || v.indexOf('//') !== -1) return null;
  return v;
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const clientId = env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return new Response(JSON.stringify({ error: 'oauth_not_configured' }), {
      status: 503, headers: { 'Content-Type': 'application/json' },
    });
  }
  // CSRF state token, verified in callback
  const state = b64url(crypto.getRandomValues(new Uint8Array(24)));
  const redirectUri = 'https://modelpixlab.com/api/auth/callback';
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'online',
    prompt: 'select_account',
  });
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + params.toString();
  const headers = new Headers();
  headers.set('Location', url);
  // state cookie: short-lived, HttpOnly
  headers.append('Set-Cookie', `mpl_oauth_state=${state}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`);
  // Optional return target (e.g. /nano-banana-3-generator/) so sign-in from a
  // model page lands back on that page instead of the homepage.
  const next = safeNext(new URL(request.url).searchParams.get('next'));
  if (next) headers.append('Set-Cookie', `mpl_auth_next=${next}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`);
  return new Response(null, { status: 302, headers });
}
