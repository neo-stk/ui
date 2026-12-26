<!-- Links to the sections of a long settings page (SettingsBody, SettingsFilter) -->
<script lang="ts">
	import { tf } from '#lib/i18n/i18n.svelte.ts';

	let { sections }: { sections: readonly { id: string; label: string }[] } = $props();
</script>

<nav class="section-links" aria-label={tf('settings_ui.sections', 'Sections on this page')}>
	<!-- Links within this page -->
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	{#each sections as s (s.id)}<a href={`#${s.id}`}>{s.label}</a>{/each}
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</nav>

<style>
	.section-links {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-4);
	}
	.section-links a {
		display: inline-flex;
		align-items: center;
		min-height: 32px;
		text-decoration: none;
	}
	.section-links a:hover {
		text-decoration: underline;
	}
	@media (pointer: coarse) {
		.section-links a {
			min-height: 44px;
		}
	}
</style>
