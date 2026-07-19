import {Buffer} from 'node:buffer';
import type {IgApiClient} from 'instagram-private-api';
import {chromium} from 'playwright-core';

export type BrowserCookie = {
	name: string;
	value: string;
	domain: string;
	path: string;
	expires: number;
	httpOnly: boolean;
	secure: boolean;
	sameSite: 'Strict' | 'Lax' | 'None';
};

type BrowserLoginOptions = {
	userDataDir: string;
	timeoutMs?: number;
	onStatus?: (message: string) => void;
};

const REQUIRED_COOKIE_NAMES = [
	'sessionid',
	'ds_user_id',
	'csrftoken',
	'mid',
	'ig_did',
] as const;
const OPTIONAL_COOKIE_NAMES = ['rur'] as const;
const INSTAGRAM_URL = 'https://www.instagram.com/accounts/login/';
const PRIVATE_API_URL = 'https://i.instagram.com/';

function selectInstagramCookies(cookies: BrowserCookie[]): BrowserCookie[] {
	const allowedNames = new Set<string>([
		...REQUIRED_COOKIE_NAMES,
		...OPTIONAL_COOKIE_NAMES,
	]);
	return cookies.filter(
		cookie =>
			cookie.domain.endsWith('instagram.com') && allowedNames.has(cookie.name),
	);
}

function requireInstagramCookies(cookies: BrowserCookie[]): BrowserCookie[] {
	const selected = selectInstagramCookies(cookies);
	const foundNames = new Set(selected.map(cookie => cookie.name));
	const missingNames = REQUIRED_COOKIE_NAMES.filter(
		name => !foundNames.has(name),
	);

	if (missingNames.length > 0) {
		throw new Error(`Missing Instagram cookies: ${missingNames.join(', ')}`);
	}

	return selected;
}

function toCookieString(cookie: BrowserCookie): string {
	const parts = [
		`${cookie.name}=${cookie.value}`,
		'Domain=.instagram.com',
		`Path=${cookie.path || '/'}`,
	];

	if (cookie.expires > 0) {
		parts.push(`Expires=${new Date(cookie.expires * 1000).toUTCString()}`);
	}

	if (cookie.secure) parts.push('Secure');
	if (cookie.httpOnly) parts.push('HttpOnly');
	if (cookie.sameSite !== 'None') parts.push(`SameSite=${cookie.sameSite}`);

	return parts.join('; ');
}

export function createMobileAuthorization(cookies: BrowserCookie[]): string {
	const selected = requireInstagramCookies(cookies);
	const values = new Map(selected.map(cookie => [cookie.name, cookie.value]));
	const payload = {
		ds_user_id: values.get('ds_user_id'),
		sessionid: values.get('sessionid'),
		should_use_header_over_cookies: true,
	};

	return `Bearer IGT:2:${Buffer.from(JSON.stringify(payload)).toString('base64')}`;
}

export function applyInstagramBrowserCookies(
	client: IgApiClient,
	cookies: BrowserCookie[],
): void {
	const selected = requireInstagramCookies(cookies);

	for (const cookie of selected) {
		client.state.cookieJar.setCookie(toCookieString(cookie), PRIVATE_API_URL);
	}

	client.state.authorization = createMobileAuthorization(selected);
}

export async function captureInstagramBrowserCookies(
	options: BrowserLoginOptions,
): Promise<BrowserCookie[]> {
	const context = await chromium.launchPersistentContext(options.userDataDir, {
		headless: false,
	});

	try {
		let cookies = selectInstagramCookies(
			(await context.cookies()) as BrowserCookie[],
		);
		const hasSession = cookies.some(cookie => cookie.name === 'sessionid');

		if (!hasSession) {
			const page =
				context
					.pages()
					.find(page => !page.url().startsWith('chrome-extension://')) ??
				(await context.newPage());
			await page.goto(INSTAGRAM_URL, {waitUntil: 'domcontentloaded'});
		}

		options.onStatus?.(
			'Complete Instagram login manually in the browser window.',
		);

		const deadline = Date.now() + (options.timeoutMs ?? 15 * 60 * 1000);
		while (Date.now() < deadline) {
			// Polling is intentional: the user controls the browser login ceremony.
			// eslint-disable-next-line no-await-in-loop
			const currentCookies = await context.cookies();
			cookies = selectInstagramCookies(currentCookies as BrowserCookie[]);
			try {
				return requireInstagramCookies(cookies);
			} catch {
				// eslint-disable-next-line no-await-in-loop
				await new Promise(resolve => {
					setTimeout(resolve, 1000);
				});
			}
		}

		throw new Error(
			'Browser login timed out before Instagram issued a session.',
		);
	} finally {
		await context.close().catch(() => undefined);
	}
}
