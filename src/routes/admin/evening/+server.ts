import { json } from '@sveltejs/kit';
import { run } from '#lib/server/runtime.ts';
import * as santa from '#lib/server/santa.ts';
import type { RequestHandler } from './$types';

/** { action: 'start' } or { action: 'step', step: number } */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json()) as { action?: string; step?: number };
	if (body.action === 'start') return json(await run(santa.startEvening));
	return json(await run(santa.setEveningStep(Number(body.step ?? 0))));
};
