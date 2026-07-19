/* eslint-disable @typescript-eslint/no-unsafe-call */

import {Buffer} from 'node:buffer';
import test from 'ava';
import {IgApiClient} from 'instagram-private-api';
import {
	applyInstagramBrowserCookies,
	createMobileAuthorization,
	type BrowserCookie,
} from '../source/auth/browser-login.js';

const cookies: BrowserCookie[] = [
	{
		name: 'sessionid',
		value: '123%3Atest-session',
		domain: '.instagram.com',
		path: '/',
		expires: -1,
		httpOnly: true,
		secure: true,
		sameSite: 'None',
	},
	{
		name: 'ds_user_id',
		value: '123',
		domain: '.instagram.com',
		path: '/',
		expires: -1,
		httpOnly: false,
		secure: true,
		sameSite: 'None',
	},
	...['csrftoken', 'mid', 'ig_did'].map<BrowserCookie>(name => ({
		name,
		value: `${name}-value`,
		domain: '.instagram.com',
		path: '/',
		expires: -1,
		httpOnly: false,
		secure: true,
		sameSite: 'Lax',
	})),
];

test('createMobileAuthorization wraps the browser session', t => {
	const authorization = createMobileAuthorization(cookies);
	const payload = JSON.parse(
		Buffer.from(
			authorization.slice('Bearer IGT:2:'.length),
			'base64',
		).toString(),
	) as Record<string, unknown>;

	t.deepEqual(payload, {
		ds_user_id: '123',
		sessionid: '123%3Atest-session',
		should_use_header_over_cookies: true,
	});
});

test('applyInstagramBrowserCookies populates private API state', t => {
	const client = new IgApiClient();
	applyInstagramBrowserCookies(client, cookies);

	t.is(client.state.extractCookieValue('sessionid'), '123%3Atest-session');
	t.is(client.state.extractCookieValue('ds_user_id'), '123');
	t.true(client.state.authorization?.startsWith('Bearer IGT:2:'));
});

test('browser session requires all identity cookies', t => {
	const incomplete = cookies.filter(cookie => cookie.name !== 'ds_user_id');

	const error = t.throws(() => createMobileAuthorization(incomplete));
	t.regex(error.message, /Missing Instagram cookies: ds_user_id/);
});
