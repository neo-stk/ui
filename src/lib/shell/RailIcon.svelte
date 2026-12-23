<!--
  An icon of the frame (rail, top bars, sheets): a Material Symbols glyph
  like every other icon, at the frame's size. `name` is a glyph name, so a
  product's areas can name their own ("support_agent", "tune"), or one of
  the frame's own names below.
-->
<script module lang="ts">
	/** The frame's names for its parts and the areas, and their glyphs */
	const RAIL_ICONS = {
		phone: 'call',
		supervisor: 'monitor',
		admin: 'tune',
		help: 'help',
		search: 'search',
		menu: 'menu',
		chevDown: 'expand_more',
		close: 'close',
		lock: 'lock',
		more: 'more_horiz'
	} as const;

	export type RailIconName = keyof typeof RAIL_ICONS;
</script>

<script lang="ts">
	let { name, size = 20 }: { name: RailIconName | string; size?: number } = $props();

	const icon = $derived((RAIL_ICONS as Record<string, string>)[name] ?? name);
</script>

<span class="rail-icon material-icons" style="--sz: {size}px" aria-hidden="true">{icon}</span>

<style>
	.rail-icon {
		flex: none;
		font-size: var(--sz, 20px);
	}
</style>
