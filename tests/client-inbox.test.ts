/* eslint-disable @typescript-eslint/no-unsafe-call */

import test from 'ava';
import {MessageSyncMessageTypes} from 'instagram_mqtt';
import {InstagramClient} from '../source/client.js';
import {fetchInboxPages} from '../source/commands/inbox.js';
import type {Thread} from '../source/types/instagram.js';

test('getThreads preserves parsed inbox items in chronological order', async t => {
	const rawThread = {
		thread_id: 'thread_1',
		thread_title: 'Inbox fixture',
		users: [
			{
				pk: 1001,
				username: 'current_user',
				full_name: 'Current User',
				is_verified: false,
			},
			{
				pk: 1002,
				username: 'other_user',
				full_name: 'Other User',
				is_verified: false,
			},
		],
		items: [
			{
				item_id: 'newest',
				user_id: 1001,
				timestamp: '3000000',
				item_type: MessageSyncMessageTypes.Text,
				text: 'Newest message',
			},
			{
				item_id: 'hidden-action-log',
				user_id: 1002,
				timestamp: '2500000',
				item_type: MessageSyncMessageTypes.ActionLog,
				hide_in_thread: 1,
				action_log: {description: 'Hidden activity'},
			},
			{
				item_id: 'media',
				user_id: 1002,
				timestamp: '2000000',
				item_type: MessageSyncMessageTypes.Media,
				media: {
					id: 'media_1',
					media_type: 1,
					original_width: 640,
					original_height: 480,
				},
			},
			{
				item_id: 'oldest',
				user_id: 1002,
				timestamp: '1000000',
				item_type: MessageSyncMessageTypes.Text,
				text: 'Oldest message',
			},
			{
				user_id: 1002,
				timestamp: '500000',
				item_type: MessageSyncMessageTypes.Text,
				text: 'Missing ID',
			},
		],
		last_activity_at: '3000000',
		has_older: true,
		oldest_cursor: 'oldest_cursor_1',
		read_state: 1,
	};
	const inboxFeed = {
		items: async () => [rawThread],
		isMoreAvailable: () => false,
	};
	const client = new InstagramClient();
	Object.defineProperty(client, 'ig', {
		value: {
			feed: {directInbox: () => inboxFeed},
			state: {cookieUserId: '1001'},
		},
	});

	const result = await client.getThreads();
	const thread = result.threads[0]!;

	t.false(result.hasMore);
	t.deepEqual(
		thread.recentMessages.map(message => message.id),
		['oldest', 'media', 'newest'],
	);
	t.is(thread.recentMessages[0]!.username, 'other_user');
	t.true(thread.recentMessages.at(-1)!.isOutgoing);
	t.true(thread.hasOlderMessages);
	t.is(thread.oldestCursor, 'oldest_cursor_1');
	t.is(thread.lastMessage?.id, 'newest');
});

test('fetchInboxPages reports actual calls when pagination stops early', async t => {
	const thread = (id: string): Thread => ({
		id,
		title: id,
		users: [],
		recentMessages: [],
		hasOlderMessages: false,
		oldestCursor: undefined,
		lastActivity: new Date(0),
		unread: false,
	});
	const pages = [
		{threads: [thread('thread_1')], hasMore: true},
		{threads: [thread('thread_2')], hasMore: false},
	];
	const calls: boolean[] = [];
	const client: Pick<InstagramClient, 'getThreads'> = {
		async getThreads(loadMore = false) {
			calls.push(loadMore);
			return pages[calls.length - 1]!;
		},
	};

	const result = await fetchInboxPages(client, 5);

	t.is(result.pagesFetched, 2);
	t.false(result.hasMore);
	t.is(result.threads.length, 2);
	t.deepEqual(calls, [false, true]);
});
