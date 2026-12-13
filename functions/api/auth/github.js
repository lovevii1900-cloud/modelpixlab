// ModelPixLab auth: GitHub OAuth login
// GET /api/auth/github → redirect to GitHub authorization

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
  const clientId = env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return new Response('GitHub login not configured', { status: 500 });
  }

  // CSRF state token in HttpOnly cookie
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: 'https://modelpixlab.com/api/auth/github-callback',
    scope: 'read:user user:email',
    state,
  });

  const headers = new Headers();
  headers.set('Location', 'https://github.com/login/oauth/authorize?' + params.toString());
  headers.append('Set-Cookie', `mpl_oauth_state=${state}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`);
  // Optional return target (e.g. /nano-banana-3-generator/) so sign-in from a
  // model page lands back on that page instead of the homepage.
  const next = safeNext(new URL(request.url).searchParams.get('next'));
  if (next) headers.append('Set-Cookie', `mpl_auth_next=${next}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`);
  return new Response(null, { status: 302, headers });
}
