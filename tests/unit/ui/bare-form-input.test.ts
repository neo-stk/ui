import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { expect, test } from 'vitest';

// The console style of .form-input is scoped to Input.svelte, so a bare
// <input class="form-input"> elsewhere renders as the browser's default
// field (#703). Such a page uses Input or SearchField, or styles the class
// in its own <style> (the remote login and session panel do).
const src = resolve(__dirname, '../../../src');

test('no bare form-input field without a style of its own', () => {
	const found: string[] = [];
	for (const name of readdirSync(src, { recursive: true, encoding: 'utf8' })) {
		const f = name.split(sep).join('/');
		if (!f.endsWith('.svelte') || f.startsWith('lib/ui/')) continue;
		const text = readFileSync(join(src, f), 'utf8');
		if (!/<(input|textarea)\b[^>]*\bclass=["'{][^>]*\bform-input\b/.test(text)) continue;
		const style = text.slice(text.lastIndexOf('<style'));
		if (!/(^|[\s,}])\.form-input\b[^{]*\{/m.test(style)) found.push(f);
	}
	expect(found).toEqual([]);
});
