import { Context, Effect } from 'effect';
import { createRemoteEngines, Surreal } from 'surrealdb';
import type { AppConfigShape } from './config';
import { DbError } from './errors';
import { SCHEMA } from './schema';

export interface DbShape {
	/** Runs SurrealQL and returns every statement's result. */
	readonly query: <R extends unknown[] = unknown[]>(
		sql: string,
		vars?: Record<string, unknown>
	) => Effect.Effect<R, DbError>;
}

export class Db extends Context.Service<Db, DbShape>()('Db') {}

export const dbFromClient = (client: Surreal): DbShape => ({
	query: <R extends unknown[]>(sql: string, vars?: Record<string, unknown>) =>
		Effect.tryPromise({
			try: () => client.query<R>(sql, vars).collect() as Promise<R>,
			catch: (cause) => new DbError({ cause })
		})
});

// Applied once per isolate; DEFINE ... IF NOT EXISTS makes it idempotent.
let schemaApplied = false;

/**
 * Connects to SurrealDB. Remote URLs (https/wss, e.g. SurrealDB Earth) use the
 * SDK's remote engines. `mem://` is for local development only and loads the
 * embedded engine at runtime, so it never ends up in the Workers bundle.
 */
export const connect = (config: AppConfigShape): Effect.Effect<Surreal, DbError> =>
	Effect.tryPromise({
		try: async () => {
			const embedded = config.surrealUrl.startsWith('mem://');
			const engines = embedded
				? (await import(/* @vite-ignore */ ['@surrealdb', 'node'].join('/'))).createNodeEngines()
				: createRemoteEngines();
			const client = new Surreal({ engines });
			const credentials = config.surrealToken
				? config.surrealToken
				: config.surrealUser && config.surrealPass
					? {
							namespace: config.surrealNamespace,
							database: config.surrealDatabase,
							username: config.surrealUser,
							password: config.surrealPass
						}
					: undefined;
			// A Worker isolate sleeps between requests, so the SDK's background
			// renewal timer can't be relied on. Resolving per request lets the SDK
			// reuse the session token until shortly before it expires, sign in
			// again after that, and retry once if SurrealDB still rejects it.
			const authentication =
				credentials && !embedded
					? { resolve: () => credentials, when: 'request' as const, cache: 'until-expiry' as const }
					: credentials;
			await client.connect(config.surrealUrl, {
				namespace: config.surrealNamespace,
				database: config.surrealDatabase,
				...(authentication ? { authentication } : {})
			});
			if (embedded)
				await client.use({ namespace: config.surrealNamespace, database: config.surrealDatabase });
			if (!schemaApplied) {
				await client.query(SCHEMA).collect();
				schemaApplied = true;
			}
			return client;
		},
		catch: (cause) => new DbError({ cause })
	});
