import { describe, it, expect } from 'vitest';
import { checkPassword, isSameOrigin, isValidSession, safeRedirect, sessionToken } from './auth';

describe('auth', () => {
	it('accepts only the exact password', () => {
		expect(checkPassword('open sesame', 'open sesame')).toBe(true);
		expect(checkPassword('open sesam', 'open sesame')).toBe(false);
		expect(checkPassword('', 'open sesame')).toBe(false);
	});

	it('never accepts anything when no password is configured', () => {
		expect(checkPassword('', '')).toBe(false);
		expect(isValidSession(sessionToken(''), '')).toBe(false);
	});

	it('validates the session cookie against the current password', () => {
		const token = sessionToken('pw-one');
		expect(isValidSession(token, 'pw-one')).toBe(true);
		expect(isValidSession(token, 'pw-two')).toBe(false);
		expect(isValidSession(undefined, 'pw-one')).toBe(false);
		expect(isValidSession('garbage', 'pw-one')).toBe(false);
	});

	it('only redirects to local paths after login', () => {
		expect(safeRedirect('/investments?x=1')).toBe('/investments?x=1');
		expect(safeRedirect(null)).toBe('/');
		expect(safeRedirect('https://evil.example')).toBe('/');
		expect(safeRedirect('//evil.example')).toBe('/');
		expect(safeRedirect('/\\evil.example')).toBe('/');
		expect(safeRedirect('/login')).toBe('/');
	});

	it('treats a write as same-origin only when Origin matches the Host connected to', () => {
		expect(isSameOrigin('http://localhost:3000', 'localhost:3000')).toBe(true);
		expect(isSameOrigin('http://192.168.1.167:3000', '192.168.1.167:3000')).toBe(true);
		expect(isSameOrigin('http://DESKTOP-PC:3000', 'desktop-pc:3000')).toBe(true);
		expect(isSameOrigin('https://evil.example', 'localhost:3000')).toBe(false);
		expect(isSameOrigin('http://localhost:3001', 'localhost:3000')).toBe(false);
		expect(isSameOrigin(null, 'localhost:3000')).toBe(false);
		expect(isSameOrigin('null', 'localhost:3000')).toBe(false);
	});
});
