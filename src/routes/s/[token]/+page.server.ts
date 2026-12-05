import { run } from '#lib/server/runtime.ts';
import * as santa from '#lib/server/santa.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, request }) => {
	const reveal = await run(
		santa.openLink(params.token, santa.deviceFromUserAgent(request.headers.get('user-agent')))
	);
	// The giftee is only sent once the lever has been pulled for real.
	const { receiver, ...rest } = reveal;
	return { ...rest, receiver: reveal.pulledAt ? receiver : undefined };
};
