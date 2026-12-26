/**
 * What the navigation drawer and the phone's navigation sheet do while they
 * are open: a layer that Escape and other layers close (layers.ts), focus
 * on the first link or button, Tab inside, and the page behind doesn't
 * scroll. Dialog and Sheet have rules of their own.
 */

import { focusables, trapTab } from './focus.ts';
import { openLayer } from './layers.ts';

/** Open the panel; returns the function to call once it has closed */
export function openPanel(element: HTMLElement, close: () => void): () => void {
	const closed = openLayer({
		kind: 'sheet',
		element,
		dismiss: close,
		replace: close,
		blocking: () => false
	});
	const onKey = (e: KeyboardEvent) => trapTab(element, e);
	element.addEventListener('keydown', onKey);
	const frame = requestAnimationFrame(() => focusables(element)[0]?.focus({ preventScroll: true }));
	document.body.style.overflow = 'hidden';
	return () => {
		cancelAnimationFrame(frame);
		element.removeEventListener('keydown', onKey);
		document.body.style.overflow = '';
		closed();
	};
}
