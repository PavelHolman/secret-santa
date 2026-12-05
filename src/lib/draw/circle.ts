/**
 * A circular list: index arithmetic wraps around, so the element after the
 * last one is the first. The gift order is stored as one of these, which is
 * why no code anywhere handles "last gives to first" as a special case.
 */
export class Circle<T> {
	readonly #items: readonly T[];

	constructor(items: Iterable<T>) {
		this.#items = [...items];
		if (this.#items.length === 0) throw new RangeError('A circle needs at least one item');
	}

	get size(): number {
		return this.#items.length;
	}

	/** Element at any integer index, wrapped modulo the size (negative indices work too). */
	at(index: number): T {
		const n = this.#items.length;
		return this.#items[((index % n) + n) % n]!;
	}

	/** The element that follows position `index`. */
	next(index: number): T {
		return this.at(index + 1);
	}

	/** Every adjacent pair, including the wrap from the last element to the first. */
	*pairs(): Generator<readonly [from: T, to: T]> {
		for (let i = 0; i < this.size; i++) yield [this.at(i), this.next(i)] as const;
	}

	toArray(): T[] {
		return [...this.#items];
	}
}
