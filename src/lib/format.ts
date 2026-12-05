import { Temporal } from 'temporal-polyfill';

const TZ = 'Europe/Prague';

/** "sobota 20. prosince v 18:00" from a PlainDateTime string. */
export function formatEventDate(value: string): string {
	try {
		const dt = Temporal.PlainDateTime.from(value);
		const date = dt.toLocaleString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'long' });
		const time = dt.toLocaleString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
		return `${date} v ${time}`;
	} catch {
		return value;
	}
}

/** "5. 12. v 16:20" from an Instant string, in Prague time. */
export function formatInstant(value: string | undefined): string {
	if (!value) return '';
	const zdt = Temporal.Instant.from(value).toZonedDateTimeISO(TZ);
	const time = zdt.toPlainTime().toLocaleString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
	return `${zdt.day}. ${zdt.month}. v ${time}`;
}

/** Days until the event, or undefined if it's past or unparsable. */
export function daysUntil(value: string): number | undefined {
	try {
		const target = Temporal.PlainDateTime.from(value).toPlainDate();
		const today = Temporal.Now.plainDateISO(TZ);
		const days = today.until(target, { largestUnit: 'days' }).days;
		return days >= 0 ? days : undefined;
	} catch {
		return undefined;
	}
}

export function pluralDays(n: number): string {
	if (n === 0) return 'dnes';
	if (n === 1) return 'zítra';
	return `za ${n} ${n < 5 ? 'dny' : 'dní'}`;
}
