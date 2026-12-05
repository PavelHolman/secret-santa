import { Effect } from 'effect';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeSecrets, Secrets, toBase64Url } from './crypto';
import { connect, Db, dbFromClient } from './db';
import * as santa from './santa';

const config = {
	surrealUrl: 'mem://',
	surrealNamespace: 'test',
	surrealDatabase: 'test',
	surrealToken: undefined,
	surrealUser: undefined,
	surrealPass: undefined,
	secretKey: toBase64Url(crypto.getRandomValues(new Uint8Array(32))),
	adminPassword: 'x'
};

let run: <A, E>(effect: Effect.Effect<A, E, Db | Secrets>) => Promise<A>;

beforeAll(async () => {
	const client = await Effect.runPromise(connect(config));
	const secrets = await Effect.runPromise(makeSecrets(config.secretKey));
	const db = dbFromClient(client);
	run = (effect) =>
		Effect.runPromise(
			effect.pipe(Effect.provideService(Db, db), Effect.provideService(Secrets, secrets))
		);
});

const names = ['Anna', 'Petr', 'Tomáš', 'Eva', 'Jana', 'Pavel'];

describe('santa flow', () => {
	it('draws, reveals only your own giftee, tracks pulls and runs the evening', async () => {
		await run(santa.addPeople([...names, 'anna', ' ']));
		let people = await run(santa.listPeople('https://x.test'));
		expect(people.map((p) => p.name)).toEqual(names);

		const id = (name: string) => people.find((p) => p.name === name)!.id;
		await run(santa.addExclusion(id('Anna'), id('Petr')));
		await run(santa.addExclusion(id('Eva'), id('Pavel')));
		expect(await run(santa.listExclusions)).toHaveLength(2);

		await run(santa.draw);
		await expect(run(santa.draw)).rejects.toMatchObject({ _tag: 'AlreadyDrawn' });
		await expect(run(santa.addPeople(['Late']))).rejects.toMatchObject({ _tag: 'AlreadyDrawn' });

		people = await run(santa.listPeople('https://x.test'));
		const tokenOf = (name: string) => people.find((p) => p.name === name)!.link!.split('/s/')[1]!;

		const receivers = new Map<string, string>();
		for (const name of names) {
			const reveal = await run(santa.openLink(tokenOf(name), 'mobile'));
			expect(reveal.name).toBe(name);
			expect(reveal.receiver).not.toBe(name);
			expect(reveal.others).not.toContain(name);
			receivers.set(name, reveal.receiver);
		}
		expect(new Set(receivers.values()).size).toBe(names.length);
		expect(receivers.get('Anna')).not.toBe('Petr');
		expect(receivers.get('Petr')).not.toBe('Anna');

		const first = await run(santa.pull(tokenOf('Anna'), 'mobile'));
		expect(first.pulledAt).toBeDefined();
		const again = await run(santa.pull(tokenOf('Anna'), 'desktop'));
		expect(again.pulledAt).toBe(first.pulledAt);
		expect(again.replays).toBe(1);
		expect(again.receiver).toBe(first.receiver);

		await expect(run(santa.openLink('nope', 'mobile'))).rejects.toMatchObject({ _tag: 'NotFound' });

		// The database never holds readable pairs.
		const [rows] = await run(
			Effect.gen(function* () {
				const db = yield* Db;
				return yield* db.query<[Record<string, unknown>[]]>('SELECT * FROM person');
			})
		);
		for (const row of rows) {
			expect(names).not.toContain(row.receiver_sealed);
			expect(row).not.toHaveProperty('token');
			expect(row).not.toHaveProperty('receiver');
		}

		let evening = await run(santa.eveningState);
		expect(evening.started).toBe(false);
		expect(evening.revealed).toEqual([]);
		await expect(run(santa.setEveningStep(1))).rejects.toMatchObject({ _tag: 'EveningLocked' });
		evening = await run(santa.startEvening);
		expect(evening.nextGiver).toBeDefined();
		evening = await run(santa.setEveningStep(names.length + 5));
		expect(evening.revealed).toHaveLength(names.length);
		for (const { giver, receiver } of evening.revealed) expect(receivers.get(giver)).toBe(receiver);

		await run(santa.resetDraw);
		people = await run(santa.listPeople('https://x.test'));
		expect(people.every((p) => !p.link && !p.pulledAt)).toBe(true);
	});
});
