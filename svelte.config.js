import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter(),
		// The app is reached by several addresses (localhost, the LAN IP, the PC's name),
		// but SvelteKit's built-in check only trusts the single ORIGIN. The same-origin
		// check for form posts lives in src/hooks.server.ts instead, comparing the
		// browser's Origin with the Host it actually connected to.
		csrf: { trustedOrigins: ['*'] }
	}
};

export default config;
