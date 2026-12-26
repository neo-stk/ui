/**
 * The playground as a product: it hands the kit a sample menu, a signed-in
 * person and callbacks that only change the page, for NeoPBX's or
 * NeoDesk's brand. No server: strings are the kit's English ones.
 */
import { asset } from '$app/paths';
import { setStrings } from '#lib/i18n/i18n.svelte.ts';
import { setupKit, type KitUser } from '#lib/kit/host.ts';
import type { NavArea, NavEntry } from '#lib/shell/nav-model.ts';
import { setTheme } from '#lib/state/theme.svelte.ts';
import { toast } from '#lib/ui/toasts.svelte.ts';
import neodeskNav from './nav-neodesk.json';
import neopbxNav from './nav-neopbx.json';
import { kitStrings } from './strings.ts';

export type Brand = 'neopbx' | 'neodesk';
export const BRANDS: readonly { id: Brand; name: string }[] = [
	{ id: 'neopbx', name: 'NeoPBX' },
	{ id: 'neodesk', name: 'NeoDesk' }
];

/** Where the frame's pages live: /frame/<brand>/<the product's address> */
export const frameBase = (brand: Brand) => `/frame/${brand}`;

function under(base: string, href: string): string {
	return href === '/' ? base : base + href;
}

function moved(nav: NavArea[], base: string): NavArea[] {
	return nav.map((a) => ({
		...a,
		href: under(base, a.href),
		entries: a.entries.map((e) => ({
			...e,
			href: under(base, e.href),
			tabs: e.tabs.map((t) => ({ ...t, href: under(base, t.href) }))
		}))
	}));
}

const NAV: Record<Brand, NavArea[]> = {
	neopbx: moved(neopbxNav as NavArea[], frameBase('neopbx')),
	neodesk: moved(neodeskNav as NavArea[], frameBase('neodesk'))
};

class Playground {
	brand = $state<Brand>('neopbx');
	/** Entry counts beside the entries, by entry id */
	badges = $state<Record<string, number>>({ home: 3, requests: 2 });
	/** The NeoDesk frame with the product's own parts in its places (?parts=1) */
	parts = $state(false);
}

export const play = new Playground();

export const SAMPLE_USER: KitUser = {
	id: '7',
	username: 'erika',
	displayName: 'Erika Mustermann',
	roleLabel: 'Administrator',
	avatarVersion: null
};

const brandName = () => BRANDS.find((b) => b.id === play.brand)?.name ?? '';

export function setupPlayground(): void {
	setupKit({
		storagePrefix: 'playground_',
		appName: brandName,
		serverName: () => 'Fernhill IT',
		appVersion: () => '0.1.0',
		railLogo: (dark) =>
			asset(`img/brands/${play.brand}-mark-on-${dark ? 'dark' : 'light'}.svg` as 'img/flags/en.svg'),
		helpLinks: () => [
			{
				href: play.brand === 'neopbx' ? 'https://neopbx.org/docs' : 'https://neode.sk/docs',
				icon: 'menu_book',
				label: 'Documentation'
			},
			{ href: 'https://github.com/neodeskapp/ui', icon: 'code', label: 'Source code' }
		],
		nav: () => NAV[play.brand],
		areaOrder: ['admin', 'supervisor', 'phone', 'support', 'manage', 'settings'],
		exactPaths: ['/', frameBase('neopbx'), `${frameBase('neopbx')}/admin`, frameBase('neodesk')],
		fallbackHref: '/',
		entryBadge: (_a: NavArea, e: NavEntry) => play.badges[e.id] ?? 0,
		tabBadge: (_e, t) => (play.parts && t.id === 'devices-groups' ? 4 : 0),
		badgeLabel: (_item, n) => `${n} waiting`,
		accountItems: () =>
			play.parts
				? [
						{
							id: 'devices',
							icon: 'devices',
							label: 'Signed-in devices',
							onselect: () => toast.info('Signed-in devices')
						}
					]
				: [],
		user: () => SAMPLE_USER,
		// Every write is someone else's: the read-only hint shows
		canWrite: () => false,
		isOwner: () => false,
		accountHref: '/',
		avatarUrl: () => '',
		loadStrings: async () => kitStrings(),
		chooseLanguage: async () => {},
		chooseTheme: async (choice) => {
			setTheme(choice);
			return true;
		},
		signOut: async () => {
			toast.info('Signed out (playground)');
		},
		saveA11y: async () => {},
		readError: () => null
	});
	setStrings('en', 'ltr', kitStrings() as Parameters<typeof setStrings>[2], [
		{ code: 'en', name: 'English', native: 'English', flag: 'en', rtl: false }
	]);
}
