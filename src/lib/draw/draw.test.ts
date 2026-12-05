import { describe, expect, it } from 'vitest';
import { Circle } from './circle';
import { assignments, drawCircle, ExclusionSet, shuffle, type Exclusion } from './draw';

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe('Circle', () => {
	it('wraps indices in both directions', () => {
		const c = new Circle(['a', 'b', 'c']);
		expect(c.at(3)).toBe('a');
		expect(c.at(-1)).toBe('c');
		expect(c.next(2)).toBe('a');
	});

	it('yields the last-to-first pair without special handling', () => {
		expect([...new Circle(['a', 'b', 'c']).pairs()]).toEqual([
			['a', 'b'],
			['b', 'c'],
			['c', 'a']
		]);
	});
});

describe('drawCircle', () => {
	it('gives everyone exactly one giftee and one giver, never themselves', () => {
		for (let run = 0; run < 200; run++) {
			const group = people(3 + (run % 18));
			const result = drawCircle(group, []);
			expect(result.ok).toBe(true);
			if (!result.ok) continue;
			const map = assignments(result.circle);
			expect([...map.keys()].sort()).toEqual([...group].sort());
			expect([...map.values()].sort()).toEqual([...group].sort());
			for (const [giver, receiver] of map) expect(giver).not.toBe(receiver);
		}
	});

	it('forms one single circle (no swaps or sub-loops)', () => {
		const group = people(12);
		const result = drawCircle(group, []);
		if (!result.ok) throw new Error('draw failed');
		const map = assignments(result.circle);
		const visited = new Set<string>();
		let current = group[0]!;
		while (!visited.has(current)) {
			visited.add(current);
			current = map.get(current)!;
		}
		expect(visited.size).toBe(group.length);
		expect(current).toBe(group[0]);
	});

	it('respects exclusions in both directions', () => {
		const group = people(10);
		const exclusions: Exclusion[] = [
			['p0', 'p1'],
			['p2', 'p3'],
			['p4', 'p5'],
			['p6', 'p7']
		];
		const rules = new ExclusionSet(exclusions);
		for (let run = 0; run < 300; run++) {
			const result = drawCircle(group, exclusions);
			if (!result.ok) throw new Error('draw failed');
			for (const [a, b] of result.circle.pairs()) expect(rules.allows(a, b)).toBe(true);
		}
	});

	it('finds the only valid circle via the search fallback', () => {
		// 4 people where only a-b-c-d-a (or reverse) is allowed.
		const exclusions: Exclusion[] = [
			['a', 'c'],
			['b', 'd']
		];
		const result = drawCircle(['a', 'b', 'c', 'd'], exclusions, undefined, 0);
		expect(result.ok).toBe(true);
	});

	it('reports impossible exclusions instead of looping', () => {
		// "a" is excluded with everyone but one person, but needs both a giver and a receiver.
		const exclusions: Exclusion[] = [
			['a', 'c'],
			['a', 'd']
		];
		expect(drawCircle(['a', 'b', 'c', 'd'], exclusions)).toEqual({
			ok: false,
			failure: { reason: 'impossible' }
		});
	});

	it('rejects bad input', () => {
		expect(drawCircle(['a', 'b'], [])).toMatchObject({
			ok: false,
			failure: { reason: 'too-few-people' }
		});
		expect(drawCircle(['a', 'b', 'a'], [])).toMatchObject({
			ok: false,
			failure: { reason: 'duplicate-person', person: 'a' }
		});
		expect(drawCircle(['a', 'b', 'c'], [['a', 'z']])).toMatchObject({
			ok: false,
			failure: { reason: 'unknown-person-in-exclusion', person: 'z' }
		});
	});
});

describe('shuffle', () => {
	it('is roughly uniform', () => {
		const counts = new Map<string, number>();
		for (let i = 0; i < 6000; i++) {
			const key = shuffle(['a', 'b', 'c'], (max) => Math.floor(Math.random() * max)).join('');
			counts.set(key, (counts.get(key) ?? 0) + 1);
		}
		expect(counts.size).toBe(6);
		for (const count of counts.values()) expect(count).toBeGreaterThan(800);
	});
});
