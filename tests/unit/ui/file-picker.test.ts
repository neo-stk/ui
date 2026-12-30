/** The file field speaks the console's language, not the browser's */
import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, expect, test } from 'vitest';
import { setStrings } from '../../../src/lib/i18n/i18n.svelte.ts';
import FilePicker from '../../../src/lib/ui/FilePicker.svelte';

afterEach(() => setStrings('en', 'ltr', {}));

const choose = (label: string, ...files: File[]) =>
	fireEvent.change(screen.getByLabelText(label), { target: { files } });

test('says what to do and what was chosen in the language of the console', async () => {
	setStrings('de', 'ltr', {
		file_picker: { choose: 'Datei auswählen', none: 'Keine Datei ausgewählt' }
	});
	const { container } = render(FilePicker, { 'aria-label': 'Logo' });
	expect(container).toHaveTextContent('Datei auswählen Keine Datei ausgewählt');
	await choose('Logo', new File(['x'], 'logo.png'));
	expect(container).toHaveTextContent('Datei auswählen logo.png');
});

test('several files are counted', async () => {
	const { container } = render(FilePicker, { 'aria-label': 'Pages', multiple: true });
	expect(container).toHaveTextContent('Choose files No file chosen');
	await choose('Pages', new File(['1'], '1.pdf'), new File(['2'], '2.pdf'));
	expect(container).toHaveTextContent('Files: 2');
});
