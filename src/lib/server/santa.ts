import { Effect } from 'effect';
import { RecordId } from 'surrealdb';
import { Temporal } from 'temporal-polyfill';
import { Circle } from '../draw/circle';
import { drawCircle, type Exclusion as ExclusionPair } from '../draw/draw';
import { newId, newToken, Secrets, sha256 } from './crypto';
import { Db } from './db';
import { AlreadyDrawn, CryptoError, DrawFailed, EveningLocked, NotDrawn, NotFound } from './errors';

export type Device = 'mobile' | 'tablet' | 'desktop';
export type VisitKind = 'open' | 'pull' | 'replay' | 'view';

export interface EventInfo {
	readonly title: string;
	readonly budget: string;
	/** ISO PlainDateTime, e.g. 2026-12-20T18:00 (Europe/Prague local time). */
	readonly date: string;
	readonly place: string;
	readonly drawnAt: string | undefined;
	readonly eveningStartedAt: string | undefined;
	readonly eveningStep: number;
}

export interface PersonStatus {
	readonly id: string;
	readonly name: string;
	readonly link: string | undefined;
	readonly firstOpenedAt: string | undefined;
	readonly pulledAt: string | undefined;
	readonly replays: number;
	readonly lastSeenAt: string | undefined;
}

export interface ExclusionInfo {
	readonly id: string;
	readonly a: string;
	readonly b: string;
}

export interface Reveal {
	readonly name: string;
	readonly receiver: string;
	/** Everyone else, used to fill the slot machine reels. */
	readonly others: readonly string[];
	readonly event: EventInfo;
	readonly pulledAt: string | undefined;
	readonly replays: number;
}

export interface EveningState {
	readonly started: boolean;
	readonly step: number;
	readonly total: number;
	/** Pairs revealed so far, in circle order. */
	readonly revealed: readonly { giver: string; receiver: string }[];
	/** Who gives next, if anyone is left. */
	readonly nextGiver: string | undefined;
	readonly names: readonly string[];
}

const EVENT = new RecordId('event', 'main');
const personRef = (id: string) => new RecordId('person', id);
const now = () => Temporal.Now.instant().toString();

export const deviceFromUserAgent = (ua: string | null): Device =>
	!ua
		? 'desktop'
		: /iPad|Tablet/i.test(ua)
			? 'tablet'
			: /Mobi|Android|iPhone/i.test(ua)
				? 'mobile'
				: 'desktop';

interface EventRow {
	title: string;
	budget: string;
	date: string;
	place: string;
	drawn_at?: string;
	circle_sealed?: string;
	evening_started_at?: string;
	evening_step: number;
}

interface PersonRow {
	id: RecordId<'person', string>;
	name: string;
	position: number;
	token_sealed?: string;
	receiver_sealed?: string;
	first_opened_at?: string;
	pulled_at?: string;
	replays: number;
	last_seen_at?: string;
}

interface ExclusionRow {
	id: RecordId<'exclusion', string>;
	a: RecordId<'person', string>;
	b: RecordId<'person', string>;
}

const toEventInfo = (row: EventRow): EventInfo => ({
	title: row.title,
	budget: row.budget,
	date: row.date,
	place: row.place,
	drawnAt: row.drawn_at,
	eveningStartedAt: row.evening_started_at,
	eveningStep: row.evening_step
});

const DEFAULT_EVENT = {
	title: 'Secret Santa',
	budget: '500 Kč',
	date: `${Temporal.Now.plainDateISO().year}-12-20T18:00`,
	place: ''
};

const eventRow = Effect.gen(function* () {
	const db = yield* Db;
	const [row] = yield* db.query<[EventRow | undefined]>('SELECT * FROM ONLY $event', {
		event: EVENT
	});
	if (row) return row;
	const [created] = yield* db.query<[EventRow]>('CREATE ONLY $event CONTENT $data', {
		event: EVENT,
		data: DEFAULT_EVENT
	});
	return created;
});

export const getEvent = eventRow.pipe(Effect.map(toEventInfo));

export const updateEvent = (fields: Pick<EventInfo, 'title' | 'budget' | 'date' | 'place'>) =>
	Effect.gen(function* () {
		yield* eventRow;
		const db = yield* Db;
		yield* db.query('UPDATE $event MERGE $fields', { event: EVENT, fields });
	});

const assertNotDrawn = Effect.gen(function* () {
	const row = yield* eventRow;
	if (row.drawn_at) return yield* Effect.fail(new AlreadyDrawn());
});

const peopleRows = Effect.gen(function* () {
	const db = yield* Db;
	const [rows] = yield* db.query<[PersonRow[]]>('SELECT * FROM person ORDER BY position');
	return rows;
});

const exclusionRows = Effect.gen(function* () {
	const db = yield* Db;
	const [rows] = yield* db.query<[ExclusionRow[]]>('SELECT * FROM exclusion');
	return rows;
});

export const listPeople = (origin: string) =>
	Effect.gen(function* () {
		const secrets = yield* Secrets;
		const rows = yield* peopleRows;
		return yield* Effect.forEach(rows, (row) =>
			Effect.gen(function* () {
				const token = row.token_sealed ? yield* secrets.open(row.token_sealed) : undefined;
				return {
					id: String(row.id.id),
					name: row.name,
					link: token ? `${origin}/s/${token}` : undefined,
					firstOpenedAt: row.first_opened_at,
					pulledAt: row.pulled_at,
					replays: row.replays,
					lastSeenAt: row.last_seen_at
				} satisfies PersonStatus;
			})
		);
	});

export const listExclusions = exclusionRows.pipe(
	Effect.map((rows) =>
		rows.map((r): ExclusionInfo => ({ id: String(r.id.id), a: String(r.a.id), b: String(r.b.id) }))
	)
);

export const addPeople = (names: readonly string[]) =>
	Effect.gen(function* () {
		yield* assertNotDrawn;
		const db = yield* Db;
		const rows = yield* peopleRows;
		const existing = new Set(rows.map((p) => p.name.toLocaleLowerCase('cs')));
		let position = rows.reduce((max, p) => Math.max(max, p.position), -1);
		for (const raw of names) {
			const name = raw.trim();
			if (!name || existing.has(name.toLocaleLowerCase('cs'))) continue;
			existing.add(name.toLocaleLowerCase('cs'));
			position += 1;
			yield* db.query('CREATE $id CONTENT { name: $name, created_at: $at, position: $position }', {
				id: personRef(newId()),
				position,
				name,
				at: now()
			});
		}
	});

export const removePerson = (id: string) =>
	Effect.gen(function* () {
		yield* assertNotDrawn;
		const db = yield* Db;
		yield* db.query('DELETE exclusion WHERE a = $p OR b = $p; DELETE $p;', { p: personRef(id) });
	});

export const addExclusion = (a: string, b: string) =>
	Effect.gen(function* () {
		yield* assertNotDrawn;
		if (a === b) return;
		const db = yield* Db;
		const rows = yield* exclusionRows;
		const exists = rows.some(
			(r) =>
				(String(r.a.id) === a && String(r.b.id) === b) ||
				(String(r.a.id) === b && String(r.b.id) === a)
		);
		if (!exists)
			yield* db.query('CREATE exclusion CONTENT { a: $a, b: $b }', {
				a: personRef(a),
				b: personRef(b)
			});
	});

export const removeExclusion = (id: string) =>
	Effect.gen(function* () {
		yield* assertNotDrawn;
		const db = yield* Db;
		yield* db.query('DELETE $id', { id: new RecordId('exclusion', id) });
	});

/** Draws the circle once and creates everyone's link. */
export const draw = Effect.gen(function* () {
	yield* assertNotDrawn;
	const db = yield* Db;
	const secrets = yield* Secrets;
	const people = yield* peopleRows;
	const exclusions = yield* exclusionRows;

	const ids = people.map((p) => String(p.id.id));
	const pairs: ExclusionPair[] = exclusions.map((e) => [String(e.a.id), String(e.b.id)]);
	const result = drawCircle(ids, pairs);
	if (!result.ok) return yield* Effect.fail(new DrawFailed({ failure: result.failure }));

	const nameOf = new Map(people.map((p) => [String(p.id.id), p.name]));
	for (const [giver, receiver] of result.circle.pairs()) {
		const token = newToken();
		yield* db.query(
			'UPDATE $p MERGE { token_hash: $hash, token_sealed: $sealed_token, receiver_sealed: $receiver }',
			{
				p: personRef(giver),
				hash: yield* Effect.promise(() => sha256(token)),
				sealed_token: yield* secrets.seal(token),
				receiver: yield* secrets.seal(nameOf.get(receiver)!)
			}
		);
	}
	yield* db.query('UPDATE $event MERGE { drawn_at: $at, circle_sealed: $circle }', {
		event: EVENT,
		at: now(),
		circle: yield* secrets.seal(JSON.stringify(result.circle.toArray()))
	});
});

/** Undoes the draw: all links stop working and tracking is cleared. */
export const resetDraw = Effect.gen(function* () {
	const db = yield* Db;
	yield* db.query(
		`UPDATE person SET token_hash = NONE, token_sealed = NONE, receiver_sealed = NONE,
			first_opened_at = NONE, pulled_at = NONE, replays = 0, last_seen_at = NONE;
		DELETE visit;
		UPDATE $event SET drawn_at = NONE, circle_sealed = NONE, evening_started_at = NONE, evening_step = 0;`,
		{ event: EVENT }
	);
});

const personByToken = (token: string) =>
	Effect.gen(function* () {
		const db = yield* Db;
		const hash = yield* Effect.promise(() => sha256(token));
		const [rows] = yield* db.query<[PersonRow[]]>('SELECT * FROM person WHERE token_hash = $hash', {
			hash
		});
		const row = rows[0];
		if (!row?.receiver_sealed) return yield* Effect.fail(new NotFound({ what: 'link' }));
		return row;
	});

const recordVisit = (row: PersonRow, kind: VisitKind, device: Device) =>
	Effect.gen(function* () {
		const db = yield* Db;
		const at = now();
		yield* db.query(
			`CREATE visit CONTENT { person: $p, kind: $kind, device: $device, at: $at };
			UPDATE $p SET last_seen_at = $at, first_opened_at = first_opened_at ?? $at;`,
			{ p: row.id, kind, device, at }
		);
	});

const toReveal = (row: PersonRow) =>
	Effect.gen(function* () {
		const secrets = yield* Secrets;
		const people = yield* peopleRows;
		const event = yield* getEvent;
		return {
			name: row.name,
			receiver: yield* secrets.open(row.receiver_sealed!),
			others: people.filter((p) => p.name !== row.name).map((p) => p.name),
			event,
			pulledAt: row.pulled_at,
			replays: row.replays
		} satisfies Reveal;
	});

/** A friend opens their link. Records the visit; the giftee is only sent once they pull. */
export const openLink = (token: string, device: Device) =>
	Effect.gen(function* () {
		const row = yield* personByToken(token);
		yield* recordVisit(row, row.first_opened_at ? 'view' : 'open', device);
		return yield* toReveal(row);
	});

/** First pull is recorded as the real one; later pulls count as replays. */
export const pull = (token: string, device: Device) =>
	Effect.gen(function* () {
		const db = yield* Db;
		const row = yield* personByToken(token);
		if (row.pulled_at) {
			yield* db.query('UPDATE $p SET replays += 1', { p: row.id });
			yield* recordVisit(row, 'replay', device);
		} else {
			yield* db.query('UPDATE $p SET pulled_at = $at', { p: row.id, at: now() });
			yield* recordVisit(row, 'pull', device);
		}
		return yield* toReveal(yield* personByToken(token));
	});

const circleNames = Effect.gen(function* () {
	const row = yield* eventRow;
	if (!row.circle_sealed) return yield* Effect.fail(new NotDrawn());
	const secrets = yield* Secrets;
	const ids: string[] = JSON.parse(yield* secrets.open(row.circle_sealed));
	const people = yield* peopleRows;
	const nameOf = new Map(people.map((p) => [String(p.id.id), p.name]));
	return { row, circle: new Circle(ids.map((id) => nameOf.get(id) ?? '?')) };
});

export const eveningState: Effect.Effect<
	EveningState,
	import('./errors').DbError | CryptoError | NotDrawn,
	Db | Secrets
> = Effect.gen(function* () {
	const { row, circle } = yield* circleNames;
	const started = Boolean(row.evening_started_at);
	const step = Math.min(Math.max(row.evening_step, 0), circle.size);
	const revealed = started
		? Array.from({ length: step }, (_, i) => ({ giver: circle.at(i), receiver: circle.next(i) }))
		: [];
	return {
		started,
		step,
		total: circle.size,
		revealed,
		nextGiver: started && step < circle.size ? circle.at(step) : undefined,
		names: circle.toArray()
	};
});

export const startEvening = Effect.gen(function* () {
	yield* circleNames;
	const db = yield* Db;
	yield* db.query('UPDATE $event SET evening_started_at = evening_started_at ?? $at', {
		event: EVENT,
		at: now()
	});
	return yield* eveningState;
});

export const setEveningStep = (step: number) =>
	Effect.gen(function* () {
		const { row, circle } = yield* circleNames;
		if (!row.evening_started_at) return yield* Effect.fail(new EveningLocked());
		const db = yield* Db;
		yield* db.query('UPDATE $event SET evening_step = $step', {
			event: EVENT,
			step: Math.min(Math.max(Math.trunc(step), 0), circle.size)
		});
		return yield* eveningState;
	});
