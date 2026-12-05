import { Circle } from './circle';

export type PersonId = string;

/** A pair of people who must not give to each other, in either direction. */
export type Exclusion = readonly [PersonId, PersonId];

/** Uniform random integer in [0, max). */
export type RandomInt = (max: number) => number;

export const cryptoRandomInt: RandomInt = (max) => {
	if (!Number.isInteger(max) || max <= 0) throw new RangeError('max must be a positive integer');
	// Rejection sampling avoids modulo bias.
	const limit = Math.floor(0x1_0000_0000 / max) * max;
	const buf = new Uint32Array(1);
	for (;;) {
		crypto.getRandomValues(buf);
		const value = buf[0]!;
		if (value < limit) return value % max;
	}
};

export type DrawFailure =
	| { readonly reason: 'too-few-people'; readonly minimum: number }
	| { readonly reason: 'duplicate-person'; readonly person: PersonId }
	| { readonly reason: 'unknown-person-in-exclusion'; readonly person: PersonId }
	| { readonly reason: 'impossible' };

export type DrawResult =
	| { readonly ok: true; readonly circle: Circle<PersonId> }
	| { readonly ok: false; readonly failure: DrawFailure };

export const MINIMUM_PEOPLE = 3;

const pairKey = (a: PersonId, b: PersonId) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);

export class ExclusionSet {
	readonly #keys: Set<string>;

	constructor(exclusions: Iterable<Exclusion>) {
		this.#keys = new Set([...exclusions].map(([a, b]) => pairKey(a, b)));
	}

	allows(a: PersonId, b: PersonId): boolean {
		return a !== b && !this.#keys.has(pairKey(a, b));
	}

	allowsCircle(circle: Circle<PersonId>): boolean {
		for (const [from, to] of circle.pairs()) if (!this.allows(from, to)) return false;
		return true;
	}
}

export function shuffle<T>(items: readonly T[], randomInt: RandomInt): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = randomInt(i + 1);
		[out[i], out[j]] = [out[j]!, out[i]!];
	}
	return out;
}

/**
 * Exhaustive search for a valid circle, trying candidates in random order.
 * Used only when random sampling keeps failing, to tell "unlucky" apart from
 * "impossible". At most 20 people, so the search is quick in practice.
 */
function searchCircle(
	people: readonly PersonId[],
	rules: ExclusionSet,
	randomInt: RandomInt
): Circle<PersonId> | undefined {
	const [first, ...rest] = shuffle(people, randomInt);
	const path: PersonId[] = [first!];
	const used = new Set<PersonId>(path);

	const extend = (): boolean => {
		if (path.length === people.length) return rules.allows(path.at(-1)!, first!);
		for (const candidate of shuffle(rest, randomInt)) {
			if (used.has(candidate) || !rules.allows(path.at(-1)!, candidate)) continue;
			path.push(candidate);
			used.add(candidate);
			if (extend()) return true;
			path.pop();
			used.delete(candidate);
		}
		return false;
	};

	return extend() ? new Circle(path) : undefined;
}

/**
 * Draws one gift circle: everyone gives to the next person in the circle.
 * A circle can't contain self-gifts or two-person swaps (for 3+ people).
 *
 * Tries uniformly random orders first, then falls back to a full search so an
 * impossible set of exclusions is reported instead of looping forever.
 */
export function drawCircle(
	people: readonly PersonId[],
	exclusions: Iterable<Exclusion>,
	randomInt: RandomInt = cryptoRandomInt,
	sampleAttempts = 5_000
): DrawResult {
	if (people.length < MINIMUM_PEOPLE)
		return { ok: false, failure: { reason: 'too-few-people', minimum: MINIMUM_PEOPLE } };

	const seen = new Set<PersonId>();
	for (const person of people) {
		if (seen.has(person)) return { ok: false, failure: { reason: 'duplicate-person', person } };
		seen.add(person);
	}

	const exclusionList = [...exclusions];
	for (const pair of exclusionList)
		for (const person of pair)
			if (!seen.has(person))
				return { ok: false, failure: { reason: 'unknown-person-in-exclusion', person } };

	const rules = new ExclusionSet(exclusionList);

	for (let attempt = 0; attempt < sampleAttempts; attempt++) {
		const circle = new Circle(shuffle(people, randomInt));
		if (rules.allowsCircle(circle)) return { ok: true, circle };
	}

	const circle = searchCircle(people, rules, randomInt);
	return circle ? { ok: true, circle } : { ok: false, failure: { reason: 'impossible' } };
}

/** giver -> receiver map, derived from the circle. */
export function assignments(circle: Circle<PersonId>): Map<PersonId, PersonId> {
	return new Map(circle.pairs());
}
