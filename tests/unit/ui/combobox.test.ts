/** A value picked from a list the server searches and answers page by page */
import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import Combobox, { type ComboboxPage } from '../../../src/lib/ui/Combobox.svelte';

const PAGE = 50;
const people = Array.from({ length: 120 }, (_, i) => ({ value: String(i), label: `Person ${i}` }));
/** Answers as the server does, once the test lets it */
const load = vi.fn((q: string, offset: number): Promise<ComboboxPage> => {
	const fit = people.filter((p) => p.label.toLowerCase().includes(q.toLowerCase()));
	return Promise.resolve({ items: fit.slice(offset, offset + PAGE), total: fit.length });
});
const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const field = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Person' });
const type = async (text: string) => {
	await fireEvent.input(field(), { target: { value: text } });
	await settle(250);
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
	vi.useRealTimers();
	load.mockClear();
});
const show = (props = {}) => render(Combobox, { load, 'aria-label': 'Person', ...props });

test('opens on the first page and loads on with the keys and by scrolling', async () => {
	show();
	expect(load).not.toHaveBeenCalled();
	await fireEvent.keyDown(field(), { key: 'ArrowDown' });
	await settle();
	expect(screen.getAllByRole('option')).toHaveLength(50);
	expect(screen.getByText('50 of 120')).toBeVisible();
	expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-setsize', '120');
	for (let i = 0; i < 6; i++) await fireEvent.keyDown(field(), { key: 'PageDown' });
	await settle();
	expect(screen.getAllByRole('option')).toHaveLength(100);
	// jsdom has no layout: every scroll is at the end
	await fireEvent.scroll(screen.getByRole('listbox'));
	await settle();
	expect(screen.getAllByRole('option')).toHaveLength(120);
	await fireEvent.scroll(screen.getByRole('listbox'));
	expect(load).toHaveBeenCalledTimes(3);
	expect(field().getAttribute('aria-activedescendant')).toMatch(/-option-49$/);
});

test('typing asks once, and an answer that comes late is dropped', async () => {
	let late: (p: ComboboxPage) => void = () => undefined;
	show();
	await fireEvent.click(field());
	await settle();
	load.mockImplementationOnce(() => new Promise((resolve) => (late = resolve)));
	await fireEvent.input(field(), { target: { value: 'person 1' } });
	await settle(100);
	await type('person 11');
	expect(load).toHaveBeenCalledTimes(2);
	await type('person 119');
	expect(screen.getAllByRole('option').map((o) => o.textContent?.trim())).toEqual(['Person 119']);
	late({ items: people.slice(0, 3), total: 3 });
	await settle();
	expect(screen.getAllByRole('option')).toHaveLength(1);
});

test('Enter picks the marked option, also before its answer is there, and sends no form', async () => {
	const onchange = vi.fn();
	show({ onchange });
	await fireEvent.input(field(), { target: { value: 'person 77' } });
	expect(await fireEvent.keyDown(field(), { key: 'Enter' })).toBe(false);
	await settle();
	expect(onchange).toHaveBeenCalledExactlyOnceWith(people[77]);
	expect(field()).toHaveValue('Person 77');
	expect(field()).toHaveAttribute('aria-expanded', 'false');
	// Closed again, Enter belongs to the form
	expect(await fireEvent.keyDown(field(), { key: 'Enter' })).toBe(true);
});

test('Escape and leaving the field keep the value and put its name back', async () => {
	const outside = vi.fn();
	document.body.addEventListener('keydown', outside);
	const onchange = vi.fn();
	show({ value: '900', selected: { value: '900', label: 'Lea Brandt' }, onchange });
	expect(field()).toHaveValue('Lea Brandt');
	await type('xyz');
	expect(screen.getByText('Nothing found', { selector: '.combobox-line' })).toBeVisible();
	await fireEvent.keyDown(field(), { key: 'Escape' });
	expect(field()).toHaveValue('Lea Brandt');
	expect(outside).not.toHaveBeenCalled();
	await type('person');
	await fireEvent.blur(field());
	expect(field()).toHaveValue('Lea Brandt');
	await fireEvent.keyDown(field(), { key: 'Escape' });
	expect(outside).toHaveBeenCalledOnce();
	expect(onchange).not.toHaveBeenCalled();
	document.body.removeEventListener('keydown', outside);
});

test('a failed page says so and Retry goes on where it stopped', async () => {
	show();
	await fireEvent.click(field());
	await settle();
	load.mockRejectedValueOnce(new Error('offline'));
	await fireEvent.scroll(screen.getByRole('listbox'));
	await settle();
	await fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
	await settle();
	expect(load).toHaveBeenLastCalledWith('', 50, expect.anything());
	expect(screen.getAllByRole('option')).toHaveLength(100);
});

test('a page that left records out goes on after them, and disabled options are passed over', async () => {
	load.mockResolvedValueOnce({
		items: [{ value: '', label: 'Nowhere' }, { value: 'x', label: 'Away', disabled: true }, people[1]!],
		total: 120,
		read: 50
	});
	show();
	await fireEvent.click(field());
	await settle();
	expect(field().getAttribute('aria-activedescendant')).toMatch(/-option-0$/);
	await fireEvent.keyDown(field(), { key: 'ArrowDown' });
	expect(field().getAttribute('aria-activedescendant')).toMatch(/-option-2$/);
	await settle();
	expect(load).toHaveBeenLastCalledWith('', 50, expect.anything());
});
