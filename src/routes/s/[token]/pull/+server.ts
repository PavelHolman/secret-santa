import { json } from '@sveltejs/kit';
import { run } from '#lib/server/runtime.ts';
import * as santa from '#lib/server/santa.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ params, request }) => {
	const reveal = await run(
		santa.pull(params.token, santa.deviceFromUserAgent(request.headers.get('user-agent')))
	);
	return json({ receiver: reveal.receiver, pulledAt: reveal.pulledAt, replays: reveal.replays });
};
