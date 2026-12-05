import { error } from '@sveltejs/kit';
import { Cause, Effect, Exit, Option } from 'effect';
import type { Surreal } from 'surrealdb';
import * as env from '$app/env/private';
import { configFromEnv, type AppConfigShape } from './config';
import { makeSecrets, Secrets, type SecretsShape } from './crypto';
import { connect, Db, dbFromClient } from './db';

interface Keys {
	readonly config: AppConfigShape;
	readonly secrets: SecretsShape;
}

// Config and keys live for the whole Worker isolate.
let keys: Promise<Keys> | undefined;

const loadKeys = (): Promise<Keys> =>
	(keys ??= Effect.runPromise(
		Effect.gen(function* () {
			const config = yield* configFromEnv({ ...env });
			const secrets = yield* makeSecrets(config.secretKey);
			return { config, secrets };
		})
	).catch((cause) => {
		console.error('Could not load config:', cause);
		keys = undefined;
		throw cause;
	}));

/**
 * The database session token expires (SurrealDB signs users in for a limited
 * time), so the client is renewed well before that and whenever SurrealDB
 * answers "unauthenticated".
 */
const CLIENT_MAX_AGE_MS = 10 * 60 * 1000;
let client: { promise: Promise<Surreal>; createdAt: number } | undefined;

const getClient = async (): Promise<Surreal> => {
	if (!client || Date.now() - client.createdAt > CLIENT_MAX_AGE_MS) {
		const { config } = await loadKeys();
		const promise = Effect.runPromise(connect(config)).catch((cause) => {
			console.error('Could not connect to SurrealDB:', cause);
			client = undefined;
			throw cause;
		});
		client = { promise, createdAt: Date.now() };
	}
	return client.promise;
};

const dropClient = () => {
	client = undefined;
};

const isAuthFailure = (failure: { _tag: string; cause?: unknown }) =>
	failure._tag === 'DbError' && /unauthenticated|expired|token/i.test(String(failure.cause));

export const getConfig = async () => (await loadKeys()).config;
export const getSecrets = async () => (await loadKeys()).secrets;

const messages: Record<string, [number, string]> = {
	NotFound: [404, 'Tenhle odkaz neznáme. Zkontroluj, že jsi ho zkopíroval celý.'],
	AlreadyDrawn: [409, 'Losování už proběhlo, účastníky ani výjimky teď nejde měnit.'],
	NotDrawn: [409, 'Ještě se nelosovalo.'],
	EveningLocked: [409, 'Večerní odhalení ještě nezačalo.'],
	DrawFailed: [422, 'S těmito výjimkami nejde sestavit jeden kruh. Uber některou výjimku.']
};

/** Runs a server effect for a request, turning domain errors into HTTP errors. */
export async function run<A, E extends { _tag: string }>(
	effect: Effect.Effect<A, E, Db | Secrets>
): Promise<A> {
	const { secrets } = await loadKeys();
	const attempt = async (): Promise<Exit.Exit<A, E>> =>
		Effect.runPromiseExit(
			effect.pipe(
				Effect.provideService(Db, dbFromClient(await getClient())),
				Effect.provideService(Secrets, secrets)
			)
		);

	const failureOf = (e: Exit.Exit<A, E>): Option.Option<E> =>
		Exit.isFailure(e) ? Cause.findErrorOption(e.cause) : Option.none();

	let exit = await attempt();
	let failure = failureOf(exit);
	if (Option.isSome(failure) && isAuthFailure(failure.value as { _tag: string; cause?: unknown })) {
		// Session expired: reconnect once and retry. Nothing was written, since
		// SurrealDB rejected the request before running it.
		dropClient();
		exit = await attempt();
		failure = failureOf(exit);
	}

	if (Exit.isSuccess(exit)) return exit.value;
	if (Option.isSome(failure)) {
		const known = messages[failure.value._tag];
		if (known) error(known[0], known[1]);
	}
	console.error(Cause.pretty(exit.cause));
	error(500, 'Něco se pokazilo. Zkus to prosím za chvíli znovu.');
}
