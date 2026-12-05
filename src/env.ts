import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => value || undefined;

export const variables = defineEnvVars({
	SURREAL_URL: { description: 'SurrealDB Earth endpoint (https://…), or mem:// locally' },
	SURREAL_NAMESPACE: { schema: (v) => v || 'santa', description: 'SurrealDB namespace' },
	SURREAL_DATABASE: { schema: (v) => v || 'santa', description: 'SurrealDB database' },
	SURREAL_TOKEN: { schema: optional, description: 'SurrealDB access token (instead of user/pass)' },
	SURREAL_USER: { schema: optional, description: 'SurrealDB database user' },
	SURREAL_PASS: { schema: optional, description: 'SurrealDB database password' },
	SECRET_KEY: { description: '32 random bytes, base64 — encrypts pairs, signs admin sessions' },
	ADMIN_PASSWORD: { description: 'Password for the admin page' }
});
