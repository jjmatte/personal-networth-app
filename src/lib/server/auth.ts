import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

// A single shared password (APP_PASSWORD) guards the whole app. This is a "keep
// people on the Wi-Fi from wandering in" lock, not multi-user auth.
//
// The session cookie holds an HMAC of a fixed label keyed by the password, so
// there's no session store, and changing the password signs everyone out.

export const SESSION_COOKIE = 'networth_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

const sha256 = (s: string) => createHash('sha256').update(s).digest();

/** Constant-time string comparison (hashes first so lengths always match). */
function safeEqual(a: string, b: string): boolean {
	return timingSafeEqual(sha256(a), sha256(b));
}

export function sessionToken(password: string): string {
	return createHmac('sha256', password).update('networth-session-v1').digest('hex');
}

export function checkPassword(input: string, password: string): boolean {
	return password.length > 0 && safeEqual(input, password);
}

export function isValidSession(cookie: string | undefined, password: string): boolean {
	return !!cookie && password.length > 0 && safeEqual(cookie, sessionToken(password));
}

/** Only follow same-site relative paths after login, never an off-site URL. */
export function safeRedirect(next: string | null | undefined): string {
	if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
	if (next === '/login' || next.startsWith('/login?')) return '/';
	return next;
}

/**
 * True when a write came from a page on this same server: the browser's Origin
 * header names the same host:port it connected to. Browsers always send Origin on
 * cross-site POSTs and a page can't forge it, so a mismatch (or none) is refused.
 */
export function isSameOrigin(origin: string | null, host: string | null): boolean {
	if (!origin || !host) return false;
	try {
		return new URL(origin).host.toLowerCase() === host.toLowerCase();
	} catch {
		return false;
	}
}
