import type {Message, Thread} from '../types/instagram.js';

export function serializeMessage(message: Message) {
	return {
		id: message.id,
		itemType: message.itemType,
		text: 'text' in message ? message.text : undefined,
		media:
			message.itemType === 'media' && 'media' in message
				? {id: message.media.id, mediaType: message.media.media_type}
				: undefined,
		userId: message.userId,
		username: message.username,
		timestamp: message.timestamp,
		isOutgoing: message.isOutgoing,
	};
}

export function serializeInboxThread(thread: Thread) {
	return {
		id: thread.id,
		title: thread.title,
		users: thread.users.map(user => user.username),
		lastMessage: thread.lastMessage
			? {
					id: thread.lastMessage.id,
					itemType: thread.lastMessage.itemType,
					text:
						'text' in thread.lastMessage ? thread.lastMessage.text : undefined,
					timestamp: thread.lastMessage.timestamp,
				}
			: undefined,
		recentMessages: thread.recentMessages.map(message =>
			serializeMessage(message),
		),
		hasOlderMessages: thread.hasOlderMessages,
		oldestCursor: thread.oldestCursor,
		lastActivity: thread.lastActivity,
		unread: thread.unread,
	};
}
