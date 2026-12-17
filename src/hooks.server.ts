import { redirect, type Handle } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { SESSION_COOKIE, isSameOrigin, isValidSession } from '$lib/server/auth';

let warned = false;

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const handle: Handle = async ({ event, resolve }) => {
	// Cross-site request protection (replaces SvelteKit's single-ORIGIN check; see svelte.config.js).
	if (
		!SAFE_METHODS.has(event.request.method) &&
		!isSameOrigin(event.request.headers.get('origin'), event.request.headers.get('host'))
	) {
		return new Response('Cross-site requests are not allowed', { status: 403 });
	}

	const password = env.APP_PASSWORD ?? '';
	event.locals.authEnabled = password.length > 0;

	if (!event.locals.authEnabled) {
		if (!warned) {
			console.warn('APP_PASSWORD is not set: the app is open to anyone who can reach it.');
			warned = true;
		}
		return resolve(event);
	}

	const path = event.url.pathname;
	if (path === '/login' || isValidSession(event.cookies.get(SESSION_COOKIE), password)) {
		return resolve(event);
	}

	// Visits (including SvelteKit's client-side data loads) go to the login screen;
	// form posts and other writes are refused outright.
	if (event.request.method === 'GET' || event.request.method === 'HEAD') {
		const next = path.replace(/\/__data\.json$/, '') || '/';
		redirect(303, `/login?next=${encodeURIComponent(next + event.url.search)}`);
	}
	return new Response('Sign in required', { status: 401 });
};
