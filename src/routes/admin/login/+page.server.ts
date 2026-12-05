import { fail, redirect } from '@sveltejs/kit';
import { checkPassword, endSession, startSession } from '#lib/server/admin.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.isAdmin) redirect(303, '/admin');
};

export const actions: Actions = {
	login: async ({ request, cookies }) => {
		const data = await request.formData();
		const password = String(data.get('password') ?? '');
		if (!(await checkPassword(password))) return fail(401, { wrong: true });
		await startSession(cookies);
		redirect(303, '/admin');
	},
	logout: async ({ cookies }) => {
		endSession(cookies);
		redirect(303, '/admin/login');
	}
};
