import STRINGS from '#lib/kit/strings.json';

/** The kit's English strings (kit/strings.json) as the tree setStrings takes */
export function kitStrings(): Record<string, unknown> {
	const tree: Record<string, unknown> = {};
	for (const [key, text] of Object.entries(STRINGS as Record<string, string>)) {
		const parts = key.split('.');
		let node = tree;
		for (const part of parts.slice(0, -1)) node = (node[part] ??= {}) as Record<string, unknown>;
		node[parts.at(-1) ?? key] = text;
	}
	return tree;
}
