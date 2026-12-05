import { Context, Effect, Layer } from 'effect';
import { AppConfig } from './config';
import { CryptoError } from './errors';

const enc = new TextEncoder();
const dec = new TextDecoder();

export const toBase64Url = (bytes: Uint8Array): string =>
	btoa(String.fromCharCode(...bytes))
		.replaceAll('+', '-')
		.replaceAll('/', '_')
		.replace(/=+$/, '');

export const fromBase64Url = (text: string): Uint8Array<ArrayBuffer> => {
	const b64 = text.replaceAll('-', '+').replaceAll('_', '/');
	const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
	return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

export const randomBytes = (n: number): Uint8Array<ArrayBuffer> =>
	crypto.getRandomValues(new Uint8Array(n));

/** Unguessable link token: 32 random bytes. */
export const newToken = (): string => toBase64Url(randomBytes(32));

/** Short random id for records. */
export const newId = (): string => toBase64Url(randomBytes(9));

export const sha256 = async (text: string): Promise<string> =>
	toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text))));

/** Constant-time string comparison. */
export const safeEqual = (a: string, b: string): boolean => {
	const x = enc.encode(a);
	const y = enc.encode(b);
	let diff = x.length ^ y.length;
	for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
	return diff === 0;
};

export interface SecretsShape {
	/** AES-GCM encrypt; output is base64url(iv || ciphertext). */
	readonly seal: (plain: string) => Effect.Effect<string, CryptoError>;
	readonly open: (sealed: string) => Effect.Effect<string, CryptoError>;
	/** HMAC-SHA256 for signing admin session cookies. */
	readonly sign: (data: string) => Effect.Effect<string, CryptoError>;
}

export class Secrets extends Context.Service<Secrets, SecretsShape>()('Secrets') {}

export const makeSecrets = (secretKey: string): Effect.Effect<SecretsShape, CryptoError> =>
	Effect.tryPromise({
		try: async () => {
			const raw = fromBase64Url(secretKey);
			if (raw.length !== 32) throw new Error('SECRET_KEY must be 32 bytes, base64-encoded');
			// Derive separate keys for encryption and signing from the one secret.
			const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
			const derive = (info: string, alg: AesKeyGenParams | HmacImportParams, usages: KeyUsage[]) =>
				crypto.subtle.deriveKey(
					{ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: enc.encode(info) },
					base,
					alg,
					false,
					usages
				);
			const aes = await derive('santa-aes', { name: 'AES-GCM', length: 256 }, [
				'encrypt',
				'decrypt'
			]);
			const hmac = await derive('santa-hmac', { name: 'HMAC', hash: 'SHA-256', length: 256 }, [
				'sign'
			]);
			return { aes, hmac };
		},
		catch: (cause) => new CryptoError({ cause })
	}).pipe(
		Effect.map(({ aes, hmac }) => ({
			seal: (plain) =>
				Effect.tryPromise({
					try: async () => {
						const iv = randomBytes(12);
						const ct = new Uint8Array(
							await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, enc.encode(plain))
						);
						const out = new Uint8Array(iv.length + ct.length);
						out.set(iv);
						out.set(ct, iv.length);
						return toBase64Url(out);
					},
					catch: (cause) => new CryptoError({ cause })
				}),
			open: (sealed) =>
				Effect.tryPromise({
					try: async () => {
						const bytes = fromBase64Url(sealed);
						const plain = await crypto.subtle.decrypt(
							{ name: 'AES-GCM', iv: bytes.slice(0, 12) },
							aes,
							bytes.slice(12)
						);
						return dec.decode(plain);
					},
					catch: (cause) => new CryptoError({ cause })
				}),
			sign: (data) =>
				Effect.tryPromise({
					try: async () =>
						toBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC', hmac, enc.encode(data)))),
					catch: (cause) => new CryptoError({ cause })
				})
		}))
	);

export const SecretsLive = Layer.effect(
	Secrets,
	Effect.gen(function* () {
		const config = yield* AppConfig;
		return yield* makeSecrets(config.secretKey);
	})
);
