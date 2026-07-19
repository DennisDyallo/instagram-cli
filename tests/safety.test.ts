/* eslint-disable @typescript-eslint/no-unsafe-call */

import fs from 'node:fs/promises';
import test from 'ava';

test('OneTurnCommand disables post-login feed warmup', async t => {
	const source = await fs.readFile('source/utils/one-turn.tsx', 'utf8');

	t.true(source.includes('realtime: false'));
	t.true(source.includes('postLoginFlow: false'));
});

test('session login option controls postLoginFlow execution', async t => {
	const source = await fs.readFile('source/client.ts', 'utf8');

	t.true(source.includes('runPostLoginFlow?: boolean'));
	t.true(
		source.includes('runPostLoginFlow && !this.loginFlowStates.postLoginDone'),
	);
});
