<!--
  One value picked from a list the server searches: for lists too long for a Select. Inside a
  Field:

    <Combobox {...f} bind:value {selected} load={(q, offset, signal) => page(q, offset, signal)} />

  Opening it loads the first page, typing searches, and scrolling to the end or an arrow key past
  it loads the next page. `selected` is the picked option, so a saved value shows its name without
  a list. Only an option can be picked: leaving the field with other text puts the picked name back.

  `load` answers one page: `items`, the `total` that fits the query, and `read` when it left some
  of the page's records out (the next page starts after them).

  Down and Up open the list and move, Page Down and Page Up by ten, Enter picks, Escape closes the
  list and keeps the value (a second one goes to the sheet around it), Alt+Down opens and Alt+Up
  closes. Focus stays in the field (the ARIA combobox pattern with a listbox).
-->
<script module lang="ts">
	export interface ComboboxOption {
		value: string;
		label: string;
		/** Tells options with the same label apart */
		sub?: string;
		/** A heading above the first option of each group; the options come sorted by it */
		group?: string;
		disabled?: boolean;
	}
	export interface ComboboxPage {
		items: ComboboxOption[];
		total: number;
		/** How many of the total this page went through, when not all of them are in items */
		read?: number;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { formatNumber } from '#lib/i18n/format.ts';
	import { tf } from '#lib/i18n/i18n.svelte.ts';
	import Button from './Button.svelte';
	import type { FieldWidth } from './Field.svelte';
	import Icon from './Icon.svelte';
	import Input from './Input.svelte';
	import { openPopup } from './popups.svelte.ts';

	interface Props extends Omit<
		HTMLInputAttributes,
		'class' | 'type' | 'value' | 'size' | 'width' | 'onchange' | 'list' | 'role'
	> {
		value?: string;
		/** The picked option, for the name of a value no loaded page has */
		selected?: ComboboxOption | null;
		load: (query: string, offset: number, signal: AbortSignal) => Promise<ComboboxPage>;
		onchange?: (option: ComboboxOption) => void;
		describedby?: string | undefined;
		invalid?: boolean;
		width?: FieldWidth | undefined;
		small?: boolean;
		class?: string;
		element?: HTMLInputElement | null;
	}

	let {
		value = $bindable(''),
		selected = null,
		load,
		onchange,
		describedby,
		invalid = false,
		width,
		small = false,
		disabled = false,
		class: cls = '',
		element = $bindable(null),
		...rest
	}: Props = $props();

	/** Typing waits this long for the next letter, and a quick answer shows no loading line */
	const TYPING = 250;
	const SLOW = 300;
	/** Rows left below the visible ones when the next page is asked for */
	const AHEAD = 5;
	const GAP = 4;
	const EDGE = 8;

	const uid = $props.id();
	const listId = `${uid}-list`;
	const optionId = (i: number) => `${uid}-option-${i}`;

	let wrap = $state<HTMLElement | null>(null);
	let box = $state<HTMLElement | null>(null);
	let list = $state<HTMLElement | null>(null);
	let open = $state(false);
	/** What the field shows while the list is open */
	let text = $state('');
	let typed = $state(false);
	let options = $state.raw<ComboboxOption[]>([]);
	let total = $state(0);
	let read = $state(0);
	let active = $state(-1);
	let loading = $state(false);
	let slow = $state(false);
	let failed = $state(false);
	/** The words for a screen reader, once per answer */
	let said = $state('');
	let picked = $state.raw<ComboboxOption | null>(null);
	/** Enter came before the answer to what was typed: its first option is picked then */
	let entered = false;

	const current = $derived(
		[selected, picked].find((o) => o?.value === value) ?? options.find((o) => o.value === value) ?? null
	);
	const shown = $derived(open && typed ? text : (current?.label ?? ''));
	const more = $derived(options.length > 0 && !failed && read < total);

	let asked: AbortController | null = null;
	let typing: ReturnType<typeof setTimeout> | undefined;
	let waiting: ReturnType<typeof setTimeout> | undefined;

	async function ask(offset: number) {
		asked?.abort();
		const mine = (asked = new AbortController());
		clearTimeout(waiting);
		loading = true;
		failed = false;
		slow = false;
		waiting = setTimeout(() => (slow = true), SLOW);
		try {
			const page = await load(typed ? text.trim() : '', offset, mine.signal);
			if (asked !== mine) return;
			options = offset ? [...options, ...page.items] : page.items;
			total = page.total;
			read = offset + (page.read ?? page.items.length);
			// An empty page is the last, also when the total says otherwise
			if (!(page.read ?? page.items.length)) total = read;
			if (!offset) {
				active = options.findIndex((o) => (typed ? !o.disabled : o.value === value));
				list?.scrollTo?.({ top: 0 });
			}
			said = options.length
				? tf('combobox.found', '{count} found', { count: formatNumber(total) })
				: tf('combobox.none', 'Nothing found');
			if (entered) pick(options[active]);
		} catch {
			if (asked !== mine) return;
			failed = true;
			said = tf('combobox.failed', 'The list could not be loaded.');
		} finally {
			if (asked === mine) {
				clearTimeout(waiting);
				loading = slow = entered = false;
				asked = null;
			}
		}
	}

	function show() {
		if (open || disabled) return;
		text = '';
		typed = false;
		options = [];
		total = read = 0;
		active = -1;
		open = true;
		void ask(0);
	}

	function close() {
		if (!open) return;
		open = false;
		typed = false;
		said = '';
		clearTimeout(typing);
		typing = undefined;
		clearTimeout(waiting);
		asked?.abort();
		asked = null;
		loading = slow = failed = entered = false;
	}

	function pick(o: ComboboxOption | undefined) {
		if (!o || o.disabled) return;
		picked = o;
		value = o.value;
		close();
		onchange?.(o);
	}

	function oninput(e: Event) {
		const now = (e.currentTarget as HTMLInputElement).value;
		show();
		text = now;
		typed = true;
		clearTimeout(typing);
		typing = setTimeout(search, TYPING);
	}
	function search() {
		clearTimeout(typing);
		typing = undefined;
		void ask(0);
	}

	/** Moves over the options, past disabled ones, and loads on at the end */
	function move(by: number) {
		const n = options.length;
		if (!n) return;
		let i = active < 0 ? (by > 0 ? 0 : n - 1) : Math.max(0, Math.min(n - 1, active + by));
		const step = Math.sign(by);
		while (options[i]?.disabled) i += step;
		if (options[i]) active = i;
		if (more && !loading && i >= n - AHEAD) void ask(read);
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.isComposing || disabled) return;
		if (!open) {
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				e.preventDefault();
				show();
			}
			return;
		}
		switch (e.key) {
			case 'ArrowDown':
				move(1);
				break;
			case 'ArrowUp':
				if (e.altKey) close();
				else move(-1);
				break;
			case 'PageDown':
				move(10);
				break;
			case 'PageUp':
				move(-10);
				break;
			case 'Enter':
				if (typing) {
					search();
					entered = true;
				} else if (loading && !read) entered = true;
				else pick(options[active]);
				break;
			case 'Escape':
				e.stopPropagation();
				close();
				break;
			case 'Tab':
				close();
				return;
			default:
				return;
		}
		e.preventDefault();
	}

	function place(el: HTMLElement) {
		if (!wrap) return;
		el.style.maxHeight = '';
		const a = wrap.getBoundingClientRect();
		// What a phone's keyboard leaves of the window
		const vv = window.visualViewport;
		const from = vv?.offsetTop ?? 0;
		const to = from + (vv?.height ?? window.innerHeight);
		const vw = document.documentElement.clientWidth || window.innerWidth;
		el.style.minWidth = `${Math.min(Math.max(a.width, 240), vw - EDGE * 2)}px`;
		const w = el.offsetWidth;
		const h = el.offsetHeight;
		const below = to - a.bottom - GAP - EDGE;
		const above = a.top - from - GAP - EDGE;
		const up = h > below && above > below;
		const high = Math.max(Math.min(h, up ? above : below), 0);
		el.style.maxHeight = `${high}px`;
		const rtl = getComputedStyle(wrap).direction === 'rtl';
		const left = Math.max(EDGE, Math.min(rtl ? a.right - w : a.left, vw - w - EDGE));
		const top = up ? a.top - GAP - high : a.bottom + GAP;
		el.style.left = `${left}px`;
		el.style.top = `${top}px`;
		// A transformed ancestor makes the fixed origin its own box: correct for it
		const r = el.getBoundingClientRect();
		if (r.left !== left) el.style.left = `${left * 2 - r.left}px`;
		if (r.top !== top) el.style.top = `${top * 2 - r.top}px`;
	}

	$effect(() => {
		const el = box;
		if (!open || !el) return;
		return untrack(() => {
			const release = openPopup(close);
			const again = (e?: Event) => {
				if (e?.type === 'scroll' && e.target instanceof Node && el.contains(e.target)) return;
				place(el);
			};
			const outside = (e: Event) => {
				const target = e.target as Node | null;
				if (target && (el.contains(target) || wrap?.contains(target))) return;
				close();
			};
			window.addEventListener('resize', again);
			window.addEventListener('scroll', again, true);
			window.visualViewport?.addEventListener('resize', again);
			document.addEventListener('pointerdown', outside, true);
			return () => {
				window.removeEventListener('resize', again);
				window.removeEventListener('scroll', again, true);
				window.visualViewport?.removeEventListener('resize', again);
				document.removeEventListener('pointerdown', outside, true);
				release();
			};
		});
	});
	// Another length of the list, another place
	$effect(() => {
		void options;
		void slow;
		void failed;
		const el = box;
		if (el) untrack(() => place(el));
	});
	$effect(() => {
		if (active >= 0 && list)
			list.querySelector(`#${CSS.escape(optionId(active))}`)?.scrollIntoView?.({ block: 'nearest' });
	});
	$effect(() => () => {
		asked?.abort();
		clearTimeout(typing);
		clearTimeout(waiting);
	});

	function onscroll() {
		if (!list || !more || loading) return;
		if (list.scrollTop + list.clientHeight > list.scrollHeight - AHEAD * 32) void ask(read);
	}
</script>

<div class={['combobox', width && `is-${width}`, cls]} bind:this={wrap}>
	<Input
		{...rest}
		bind:element
		{describedby}
		{invalid}
		{small}
		{disabled}
		value={shown}
		role="combobox"
		autocomplete="off"
		autocapitalize="none"
		spellcheck="false"
		aria-autocomplete="list"
		aria-expanded={open}
		aria-controls={open ? listId : undefined}
		aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
		{oninput}
		{onkeydown}
		onclick={() => {
			if (open) return;
			show();
			element?.select();
		}}
		onblur={close}
	/>
	<Icon name="expand_more" />
	{#if open}
		<!-- Pressing the list, its scroll bar too, leaves the focus in the field -->
		<div class="combobox-list" bind:this={box} role="presentation" onmousedown={(e) => e.preventDefault()}>
			<div
				class="combobox-options"
				bind:this={list}
				id={listId}
				role="listbox"
				tabindex="-1"
				aria-label={rest['aria-label'] ?? tf('combobox.options', 'Choices')}
				aria-busy={loading}
				{onscroll}
			>
				{#each options as o, i (o.value)}
					{#if o.group && o.group !== options[i - 1]?.group}
						<div class="combobox-group" role="presentation">{o.group}</div>
					{/if}
					<!-- The keys work in the field, which names the option as the active one -->
					<!-- svelte-ignore a11y_click_events_have_key_events -->
					<div
						class={['combobox-option', i === active && 'is-active']}
						id={optionId(i)}
						role="option"
						tabindex="-1"
						aria-selected={o.value === value}
						aria-disabled={o.disabled || undefined}
						aria-setsize={total + options.length - read}
						aria-posinset={i + 1}
						onclick={() => pick(o)}
					>
						<span class="combobox-label">{o.label}</span>
						{#if o.sub}<span class="combobox-sub">{o.sub}</span>{/if}
					</div>
				{/each}
			</div>
			{#if failed}
				<div class="combobox-line">
					<span>{tf('combobox.failed', 'The list could not be loaded.')}</span>
					<Button size="sm" tabindex={-1} onclick={() => void ask(options.length ? read : 0)}
						>{tf('actions.retry', 'Retry')}</Button
					>
				</div>
			{:else if slow}
				<div class="combobox-line">{tf('common.loading', 'Loading...')}</div>
			{:else if !options.length && !loading}
				<div class="combobox-line">{tf('combobox.none', 'Nothing found')}</div>
			{:else if more}
				<div class="combobox-line">
					{tf('combobox.shown', '{shown} of {total}', {
						shown: formatNumber(read),
						total: formatNumber(total)
					})}
				</div>
			{/if}
		</div>
	{/if}
	<span class="sr-only" aria-live="polite">{said}</span>
</div>

<style>
	.combobox {
		position: relative;
		width: 100%;
		min-width: 0;
	}
	.combobox.is-short {
		max-width: 12ch;
	}
	.combobox.is-medium {
		max-width: 28ch;
	}
	.combobox.is-host {
		max-width: 40ch;
	}
	/* As the other fields: in a dialog or a sheet, and on a phone, as wide as the row */
	:global(:is(.modal, .sheet)) .combobox:is(.is-medium, .is-host) {
		max-width: none;
	}
	.combobox > :global(.form-input) {
		padding-inline-end: calc(var(--control-pad-x-sm) + 20px);
	}
	.combobox > :global(.material-icons) {
		position: absolute;
		direction: inherit;
		inset-block: 0;
		inset-inline-end: calc(var(--control-pad-x-sm) - 4px);
		height: 18px;
		margin-block: auto;
		color: var(--text-muted);
		font-size: 18px;
		pointer-events: none;
	}
	/* top and left are viewport coordinates that place() sets */
	.combobox-list {
		position: fixed;
		top: 0;
		left: 0;
		z-index: var(--layer-menu);
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		max-width: calc(100vw - 16px);
		border: 1px solid var(--float-line);
		border-radius: var(--float-radius);
		background: var(--bg-float);
		color: var(--text);
		text-align: start;
	}
	.combobox-options {
		flex: 1 1 auto;
		min-height: 0;
		max-height: 320px;
		padding: var(--space-1) 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.combobox-options:empty {
		display: none;
	}
	.combobox-group {
		padding: var(--space-2) var(--space-3) var(--space-1);
		color: var(--text-muted);
		font-size: var(--text-sm);
	}
	.combobox-option {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 var(--space-2);
		box-sizing: border-box;
		min-height: var(--control-h);
		padding: var(--space-1) var(--space-3);
		overflow-wrap: anywhere;
		cursor: pointer;
	}
	.combobox-option:hover,
	.combobox-option.is-active {
		background: var(--hover);
	}
	.combobox-option.is-active {
		outline: 2px solid var(--focus);
		outline-offset: -2px;
	}
	.combobox-option[aria-selected='true'] {
		font-weight: var(--strong);
	}
	.combobox-option[aria-disabled='true'] {
		color: var(--text-muted);
		cursor: not-allowed;
	}
	.combobox-sub {
		color: var(--text-muted);
		font-size: var(--text-sm);
		font-weight: 400;
	}
	.combobox-line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		color: var(--text-muted);
		font-size: var(--text-sm);
	}
	.combobox-options:not(:empty) + .combobox-line {
		border-top: 1px solid var(--float-line);
	}
	@media (pointer: coarse) {
		.combobox-option {
			min-height: 44px;
		}
	}
	@media (max-width: 640px) {
		.combobox:is(.is-medium, .is-host) {
			max-width: none;
		}
	}
</style>
