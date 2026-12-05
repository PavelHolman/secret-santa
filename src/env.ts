import { defineEnvVars } from '@sveltejs/kit/env';

// Validated when the server starts (see configFromEnv), so builds don't need secrets.
const optional = (value: string | undefined) => value || undefined;

export const variables = defineEnvVars({
	SURREAL_URL: {
		schema: optional,
		description: 'SurrealDB Earth endpoint (https://…), or mem:// locally'
	},
	SURREAL_NAMESPACE: { schema: (v) => v || 'main', description: 'SurrealDB namespace' },
	SURREAL_DATABASE: { schema: (v) => v || 'main', description: 'SurrealDB database' },
	SURREAL_TOKEN: { schema: optional, description: 'SurrealDB access token (instead of user/pass)' },
	SURREAL_USER: { schema: optional, description: 'SurrealDB database user' },
	SURREAL_PASS: { schema: optional, description: 'SurrealDB database password' },
	SECRET_KEY: {
		schema: optional,
		description: '32 random bytes, base64 — encrypts pairs, signs admin sessions'
	},
	ADMIN_PASSWORD: { schema: optional, description: 'Password for the admin page' }
});
