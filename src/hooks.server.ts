import type { Handle } from '@sveltejs/kit/hooks';
import { isAdmin } from '#lib/server/admin.ts';

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	event.locals.isAdmin = path.startsWith('/admin') ? await isAdmin(event.cookies) : false;

	if (path.startsWith('/admin') && path !== '/admin/login' && !event.locals.isAdmin)
		return new Response(null, { status: 303, headers: { location: '/admin/login' } });

	const response = await resolve(event);
	response.headers.set('X-Robots-Tag', 'noindex, nofollow');
	response.headers.set('Referrer-Policy', 'no-referrer');
	if (path.startsWith('/s/') || path.startsWith('/admin'))
		response.headers.set('Cache-Control', 'no-store');
	return response;
};
