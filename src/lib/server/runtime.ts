import { error } from '@sveltejs/kit';
import { Cause, Effect, Exit, Option } from 'effect';
import type { Surreal } from 'surrealdb';
import * as env from '$app/env/private';
import { configFromEnv, type AppConfigShape } from './config';
import { makeSecrets, Secrets, type SecretsShape } from './crypto';
import { connect, Db, dbFromClient } from './db';

interface Services {
	readonly config: AppConfigShape;
	readonly secrets: SecretsShape;
	readonly client: Surreal;
}

// One connection and key set per Worker isolate, reused across requests.
let services: Promise<Services> | undefined;

const loadServices = (): Promise<Services> =>
	(services ??= Effect.runPromise(
		Effect.gen(function* () {
			const config = yield* configFromEnv({ ...env });
			const secrets = yield* makeSecrets(config.secretKey);
			const client = yield* connect(config);
			return { config, secrets, client };
		})
	).catch((cause) => {
		console.error('Could not start services:', cause);
		services = undefined;
		throw cause;
	}));

export const getConfig = async () => (await loadServices()).config;
export const getSecrets = async () => (await loadServices()).secrets;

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
	const { secrets, client } = await loadServices();
	const exit = await Effect.runPromiseExit(
		effect.pipe(
			Effect.provideService(Db, dbFromClient(client)),
			Effect.provideService(Secrets, secrets)
		)
	);
	if (Exit.isSuccess(exit)) return exit.value;
	const failure = Cause.findErrorOption(exit.cause);
	if (Option.isSome(failure)) {
		const known = messages[failure.value._tag];
		if (known) error(known[0], known[1]);
	}
	console.error(Cause.pretty(exit.cause));
	error(500, 'Něco se pokazilo. Zkus to prosím za chvíli znovu.');
}
