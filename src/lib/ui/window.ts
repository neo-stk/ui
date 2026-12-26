/**
 * What an open Dialog or Sheet does: a layer (layers.ts), focus on the
 * first field, Tab inside, a click on the dimmed page closes it, and the
 * focused field stays in view over a phone's keyboard.
 */

import { focusInitial, trapTab } from './focus.ts';
import { keepFocusInView } from './keep-in-view.ts';
import { openLayer, type LayerOptions } from './layers.ts';

interface WindowOptions extends LayerOptions {
	/** The dimmed page around the window */
	backdrop: HTMLElement;
}

/** Open the window; returns the function to call once it has closed */
export function openWindow({ backdrop, ...layer }: WindowOptions): () => void {
	const { element, dismiss } = layer;
	const closed = openLayer(layer);
	// A click that starts and ends on the dimmed page closes; a text
	// selection dragged out of the window does not
	let downOnPage = false;
	const down = (e: PointerEvent) => (downOnPage = e.target === backdrop);
	const click = (e: MouseEvent) => {
		if (downOnPage && e.target === backdrop) dismiss();
		downOnPage = false;
	};
	const key = (e: KeyboardEvent) => trapTab(element, e);
	backdrop.addEventListener('pointerdown', down);
	backdrop.addEventListener('click', click);
	element.addEventListener('keydown', key);
	focusInitial(element);
	const unkeep = keepFocusInView(element);
	return () => {
		unkeep();
		backdrop.removeEventListener('pointerdown', down);
		backdrop.removeEventListener('click', click);
		element.removeEventListener('keydown', key);
		closed();
	};
}
