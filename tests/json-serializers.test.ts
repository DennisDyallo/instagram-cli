/* eslint-disable @typescript-eslint/no-unsafe-call */

import test from 'ava';
import type {Message, Thread} from '../source/types/instagram.js';
import {
	serializeInboxThread,
	serializeMessage,
} from '../source/utils/json-serializers.js';

const textMessage: Message = {
	id: 'text_1',
	itemType: 'text',
	text: 'Hello',
	userId: '1002',
	username: 'other_user',
	timestamp: new Date('2026-07-21T10:00:00.000Z'),
	isOutgoing: false,
	threadId: 'thread_1',
	reactions: [{emoji: 'like', senderId: '1001'}],
};

const mediaMessage: Message = {
	id: 'media_1',
	itemType: 'media',
	media: {
		id: 'asset_1',
		media_type: 2,
		original_width: 1920,
		original_height: 1080,
		video_versions: [
			{url: 'https://example.invalid/video.mp4', width: 1920, height: 1080},
		],
	},
	userId: '1001',
	username: 'You',
	timestamp: new Date('2026-07-21T10:01:00.000Z'),
	isOutgoing: true,
	threadId: 'thread_1',
};

test('serializeMessage matches the read JSON contract', t => {
	const serialized = JSON.stringify([
		serializeMessage(textMessage),
		serializeMessage(mediaMessage),
	]);
	const expected = JSON.stringify([
		{
			id: 'text_1',
			itemType: 'text',
			text: 'Hello',
			userId: '1002',
			username: 'other_user',
			timestamp: '2026-07-21T10:00:00.000Z',
			isOutgoing: false,
		},
		{
			id: 'media_1',
			itemType: 'media',
			media: {id: 'asset_1', mediaType: 2},
			userId: '1001',
			username: 'You',
			timestamp: '2026-07-21T10:01:00.000Z',
			isOutgoing: true,
		},
	]);

	t.is(serialized, expected);
});

test('serializeInboxThread includes every recent message without raw fields', t => {
	const thread: Thread = {
		id: 'thread_1',
		title: 'Fixture thread',
		users: [],
		recentMessages: [textMessage, mediaMessage],
		hasOlderMessages: true,
		oldestCursor: 'oldest_cursor_1',
		lastMessage: mediaMessage,
		lastActivity: mediaMessage.timestamp,
		unread: true,
	};
	const serialized = JSON.stringify(serializeInboxThread(thread));
	const expected = JSON.stringify({
		id: 'thread_1',
		title: 'Fixture thread',
		users: [],
		lastMessage: {
			id: 'media_1',
			itemType: 'media',
			timestamp: '2026-07-21T10:01:00.000Z',
		},
		recentMessages: [
			{
				id: 'text_1',
				itemType: 'text',
				text: 'Hello',
				userId: '1002',
				username: 'other_user',
				timestamp: '2026-07-21T10:00:00.000Z',
				isOutgoing: false,
			},
			{
				id: 'media_1',
				itemType: 'media',
				media: {id: 'asset_1', mediaType: 2},
				userId: '1001',
				username: 'You',
				timestamp: '2026-07-21T10:01:00.000Z',
				isOutgoing: true,
			},
		],
		hasOlderMessages: true,
		oldestCursor: 'oldest_cursor_1',
		lastActivity: '2026-07-21T10:01:00.000Z',
		unread: true,
	});

	t.is(serialized, expected);
});
