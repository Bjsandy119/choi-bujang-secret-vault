const AUTH_COOKIE = '__Host-vault-auth';
const JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u;

export function authorizationForRequest(request) {
  const authorization = request?.headers?.authorization;
  if (typeof authorization === 'string' && authorization.length <= 8192) return authorization;
  const cookieHeader = request?.headers?.cookie;
  if (typeof cookieHeader !== 'string' || cookieHeader.length > 8192) return null;
  for (const item of cookieHeader.split(';')) {
    const separator = item.indexOf('=');
    if (separator < 0 || item.slice(0, separator).trim() !== AUTH_COOKIE) continue;
    const token = item.slice(separator + 1).trim();
    return JWT.test(token) ? 'Bearer ' + token : null;
  }
  return null;
}

export function setSessionCookie(response, token, expiresIn) {
  if (typeof token !== 'string' || !JWT.test(token)) throw new TypeError('invalid_session_token');
  const requested = Number(expiresIn);
  const maxAge = Number.isSafeInteger(requested) ? Math.max(60, Math.min(requested, 3600)) : 3600;
  response.setHeader('Set-Cookie', AUTH_COOKIE + '=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + maxAge);
}

export function clearSessionCookie(response) {
  response.setHeader('Set-Cookie', AUTH_COOKIE + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT');
}

