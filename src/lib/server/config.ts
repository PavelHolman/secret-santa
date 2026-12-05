import { Context, Effect } from 'effect';
import { ConfigError } from './errors';

export interface AppConfigShape {
	/** e.g. https://<instance>.surreal.cloud, or mem:// for local development. */
	readonly surrealUrl: string;
	readonly surrealNamespace: string;
	readonly surrealDatabase: string;
	/** Either a token or a username/password pair. */
	readonly surrealToken: string | undefined;
	readonly surrealUser: string | undefined;
	readonly surrealPass: string | undefined;
	/** Base64-encoded 32 random bytes; encrypts pairs and links, signs admin sessions. */
	readonly secretKey: string;
	readonly adminPassword: string;
}

export class AppConfig extends Context.Service<AppConfig, AppConfigShape>()('AppConfig') {}

export const configFromEnv = (
	env: Record<string, string | undefined>
): Effect.Effect<AppConfigShape, ConfigError> =>
	Effect.gen(function* () {
		const required = (name: string) =>
			env[name]
				? Effect.succeed(env[name])
				: Effect.fail(new ConfigError({ message: `${name} is not set` }));
		return {
			surrealUrl: yield* required('SURREAL_URL'),
			surrealNamespace: env.SURREAL_NAMESPACE ?? 'santa',
			surrealDatabase: env.SURREAL_DATABASE ?? 'santa',
			surrealToken: env.SURREAL_TOKEN || undefined,
			surrealUser: env.SURREAL_USER || undefined,
			surrealPass: env.SURREAL_PASS || undefined,
			secretKey: yield* required('SECRET_KEY'),
			adminPassword: yield* required('ADMIN_PASSWORD')
		};
	});
