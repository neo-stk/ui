<!--
  A file field with a plain button and the name of the chosen file, in the words of the console: the
  browser's own come in the browser's language. The native control lies over both without being seen,
  so a click, a dropped file, the keyboard and screen readers use it.
  Inside a Field: <FilePicker {...f} accept="image/png" bind:files />.
-->
<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { formatNumber } from '#lib/i18n/format.ts';
	import { tf } from '#lib/i18n/i18n.svelte.ts';

	interface Props extends Omit<HTMLInputAttributes, 'class' | 'type' | 'value'> {
		files?: FileList | null;
		describedby?: string | undefined;
		invalid?: boolean;
		class?: string;
		element?: HTMLInputElement | null;
	}

	let {
		files = $bindable(null),
		describedby,
		invalid = false,
		multiple = false,
		class: cls = '',
		element = $bindable(null),
		...rest
	}: Props = $props();

	const chosen = $derived.by(() => {
		if (!files?.length) return tf('file_picker.none', 'No file chosen');
		if (files.length === 1) return files[0]?.name ?? '';
		return tf('file_picker.several', 'Files: {count}', { count: formatNumber(files.length) });
	});
</script>

<span class={['file-picker', cls]}>
	<input
		bind:this={element}
		bind:files
		type="file"
		{multiple}
		title={chosen}
		aria-describedby={describedby}
		aria-invalid={invalid || undefined}
		{...rest}
	/>
	<span class="file-picker-button" aria-hidden="true"
		>{multiple
			? tf('file_picker.choose_several', 'Choose files')
			: tf('file_picker.choose', 'Choose file')}</span
	>
	<span class="file-picker-name" aria-hidden="true"><bdi>{chosen}</bdi></span>
</span>

<style>
	.file-picker {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: var(--space-3);
		max-width: 100%;
		color: var(--text-muted);
	}
	.file-picker > input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.file-picker > input::file-selector-button {
		cursor: pointer;
	}
	.file-picker-button {
		display: inline-flex;
		flex: none;
		align-items: center;
		min-height: var(--control-h);
		padding: 0 var(--control-pad-x);
		border: 1px solid transparent;
		border-radius: var(--btn-radius);
		background: var(--btn-bg);
		color: var(--btn-ink);
		font-weight: var(--control-weight);
		white-space: nowrap;
	}
	.file-picker-name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	input:hover ~ .file-picker-button {
		background: var(--btn-hover-bg);
	}
	input:focus-visible ~ .file-picker-button {
		outline: var(--focus-ring);
		outline-offset: var(--focus-offset);
	}
	input[aria-invalid='true'] ~ .file-picker-button {
		border-color: var(--danger);
	}
	input:disabled,
	input:disabled::file-selector-button {
		cursor: not-allowed;
	}
	input:disabled ~ .file-picker-button {
		color: var(--text-muted);
		opacity: 0.5;
	}
	/* Windows contrast themes: the button gets the system's frame */
	@media (forced-colors: active) {
		.file-picker-button {
			border-color: ButtonText;
		}
	}
</style>
