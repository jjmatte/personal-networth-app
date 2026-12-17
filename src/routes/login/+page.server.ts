import { fail, redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { Actions, PageServerLoad } from './$types';
import {
	SESSION_COOKIE,
	SESSION_MAX_AGE,
	checkPassword,
	isValidSession,
	safeRedirect,
	sessionToken
} from '$lib/server/auth';

export const load: PageServerLoad = async ({ cookies, url, locals }) => {
	const password = env.APP_PASSWORD ?? '';
	if (!locals.authEnabled || isValidSession(cookies.get(SESSION_COOKIE), password)) {
		redirect(303, safeRedirect(url.searchParams.get('next')));
	}
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const password = env.APP_PASSWORD ?? '';
		const form = await request.formData();
		const input = String(form.get('password') ?? '');
		if (!checkPassword(input, password)) {
			// A short pause makes guessing slow without bothering a real user.
			await new Promise((r) => setTimeout(r, 750));
			return fail(400, { error: 'Wrong password' });
		}
		cookies.set(SESSION_COOKIE, sessionToken(password), {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			// Served over plain http on the LAN; a Secure cookie would never be sent back.
			// (url.protocol can't be trusted here: without ORIGIN, adapter-node assumes https.)
			secure: false,
			maxAge: SESSION_MAX_AGE
		});
		redirect(303, safeRedirect(url.searchParams.get('next')));
	}
};
