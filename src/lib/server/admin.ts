import { Effect } from 'effect';
import type { Cookies } from '@sveltejs/kit';
import { Temporal } from 'temporal-polyfill';
import { safeEqual } from './crypto';
import { getConfig, getSecrets } from './runtime';

const COOKIE = 'santa_admin';
const SESSION_DAYS = 30;

export async function checkPassword(password: string): Promise<boolean> {
	const config = await getConfig();
	return safeEqual(password, config.adminPassword);
}

export async function startSession(cookies: Cookies): Promise<void> {
	const secrets = await getSecrets();
	const expires = Temporal.Now.instant().add({ hours: 24 * SESSION_DAYS });
	const payload = String(expires.epochMilliseconds);
	const signature = await Effect.runPromise(secrets.sign(payload));
	cookies.set(COOKIE, `${payload}.${signature}`, {
		path: '/',
		httpOnly: true,
		secure: true,
		sameSite: 'strict',
		maxAge: SESSION_DAYS * 24 * 3600
	});
}

export function endSession(cookies: Cookies): void {
	cookies.delete(COOKIE, { path: '/' });
}

export async function isAdmin(cookies: Cookies): Promise<boolean> {
	const value = cookies.get(COOKIE);
	if (!value) return false;
	const [payload, signature] = value.split('.');
	if (!payload || !signature) return false;
	if (Number(payload) < Temporal.Now.instant().epochMilliseconds) return false;
	const secrets = await getSecrets();
	const expected = await Effect.runPromise(secrets.sign(payload));
	return safeEqual(signature, expected);
}
