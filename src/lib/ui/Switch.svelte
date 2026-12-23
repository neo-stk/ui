<!--
  An on/off setting, drawn as a switch; a choice in a list or a form's
  "I agree" is a Checkbox. Underneath it is a checkbox, without the switch
  role: same label, hint and keyboard (Space toggles). Props are Checkbox's.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Checkbox from './Checkbox.svelte';

	type Props = Omit<ComponentProps<typeof Checkbox>, 'inputClass'>;

	let { checked = $bindable(false), element = $bindable(null), ...rest }: Props = $props();
</script>

<Checkbox bind:checked bind:element inputClass="toggle-switch" {...rest} />
