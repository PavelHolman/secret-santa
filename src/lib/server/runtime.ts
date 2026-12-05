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

// One client per isolate. The SDK renews its session token (see connect).
let client: Promise<Surreal> | undefined;

const getClient = async (): Promise<Surreal> => {
	if (!client) {
		const { config } = await loadKeys();
		client = Effect.runPromise(connect(config)).catch((cause) => {
			console.error('Could not connect to SurrealDB:', cause);
			client = undefined;
			throw cause;
		});
	}
	return client;
};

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
	const exit = await Effect.runPromiseExit(
		effect.pipe(
			Effect.provideService(Db, dbFromClient(await getClient())),
			Effect.provideService(Secrets, secrets)
		)
	);
	const failure = Exit.isFailure(exit) ? Cause.findErrorOption(exit.cause) : Option.none();

	if (Exit.isSuccess(exit)) return exit.value;
	if (Option.isSome(failure)) {
		const known = messages[failure.value._tag];
		if (known) error(known[0], known[1]);
	}
	console.error(Cause.pretty(exit.cause));
	error(500, 'Něco se pokazilo. Zkus to prosím za chvíli znovu.');
}
