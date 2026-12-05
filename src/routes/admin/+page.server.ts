import { fail } from '@sveltejs/kit';
import { Effect } from 'effect';
import { Temporal } from 'temporal-polyfill';
import { run } from '#lib/server/runtime.ts';
import * as santa from '#lib/server/santa.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) =>
	run(
		Effect.all({
			event: santa.getEvent,
			people: santa.listPeople(url.origin),
			exclusions: santa.listExclusions
		})
	);

const text = (data: FormData, key: string) => String(data.get(key) ?? '').trim();

export const actions: Actions = {
	event: async ({ request }) => {
		const data = await request.formData();
		const date = text(data, 'date');
		try {
			Temporal.PlainDateTime.from(date);
		} catch {
			return fail(400, { message: 'Neplatné datum.' });
		}
		await run(
			santa.updateEvent({
				title: text(data, 'title') || 'Secret Santa',
				budget: text(data, 'budget'),
				date,
				place: text(data, 'place')
			})
		);
		return { saved: 'event' };
	},
	addPeople: async ({ request }) => {
		const data = await request.formData();
		const names = text(data, 'names')
			.split(/[\n,;]/)
			.map((n) => n.trim())
			.filter(Boolean);
		await run(santa.addPeople(names));
	},
	removePerson: async ({ request }) => {
		const data = await request.formData();
		await run(santa.removePerson(text(data, 'id')));
	},
	addExclusion: async ({ request }) => {
		const data = await request.formData();
		const a = text(data, 'a');
		const b = text(data, 'b');
		if (!a || !b || a === b) return fail(400, { message: 'Vyber dva různé lidi.' });
		await run(santa.addExclusion(a, b));
	},
	removeExclusion: async ({ request }) => {
		const data = await request.formData();
		await run(santa.removeExclusion(text(data, 'id')));
	},
	draw: async () => {
		await run(santa.draw);
		return { drawn: true };
	},
	reset: async ({ request }) => {
		const data = await request.formData();
		if (text(data, 'confirm').toLowerCase() !== 'znovu')
			return fail(400, { message: 'Pro zrušení losování napiš „znovu“.' });
		await run(santa.resetDraw);
	}
};
