import { run } from '#lib/server/runtime.ts';
import * as santa from '#lib/server/santa.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({
	state: await run(santa.eveningState),
	event: await run(santa.getEvent)
});
