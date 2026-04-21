import { getRedis } from "../config/redis.js";
import { logger } from "../middleware/logger.js";

const LIST_TTL_SECONDS = 60;
const ITEM_TTL_SECONDS = 300;

function listKey(userId, queryHash) {
	return `expenses:list:${userId}:${queryHash}`;
}

function itemKey(userId, id) {
	return `expenses:item:${userId}:${id}`;
}

function userListSetKey(userId) {
	return `expenses:list-keys:${userId}`;
}

async function safe(promise, fallback) {
	try {
		return await promise;
	} catch (err) {
		logger.warn({ err }, "cache operation failed");
		return fallback;
	}
}

export const cache = {
	listKey,
	itemKey,

	async getJSON(key) {
		const raw = await safe(getRedis().get(key), null);
		if (!raw) return null;
		try {
			const parsed = JSON.parse(raw);
			console.log(`cache hit ${key}`);
			return parsed;
		} catch {
			return null;
		}
	},

	async setJSON(key, value, ttlSeconds) {
		await safe(getRedis().set(key, JSON.stringify(value), "EX", ttlSeconds), null);
	},

	async rememberList(userId, queryHash, value) {
		const key = listKey(userId, queryHash);
		const client = getRedis();
		await safe(
			Promise.all([
				client.set(key, JSON.stringify(value), "EX", LIST_TTL_SECONDS),
				client.sadd(userListSetKey(userId), key),
				client.expire(userListSetKey(userId), LIST_TTL_SECONDS * 2),
			]),
			null,
		);
	},

	async getList(userId, queryHash) {
		return this.getJSON(listKey(userId, queryHash));
	},

	async rememberItem(userId, id, value) {
		await this.setJSON(itemKey(userId, id), value, ITEM_TTL_SECONDS);
	},

	async getItem(userId, id) {
		return this.getJSON(itemKey(userId, id));
	},

	async invalidateItem(userId, id) {
		await safe(getRedis().del(itemKey(userId, id)), null);
	},

	async invalidateJSON(key) {
		await safe(getRedis().del(key), null);
	},

	async invalidateUserLists(userId) {
		const client = getRedis();
		const setKey = userListSetKey(userId);
		const keys = await safe(client.smembers(setKey), []);
		if (keys.length === 0) {
			await safe(client.del(setKey), null);
			return;
		}
		await safe(client.del(...keys, setKey), null);
	},

	async invalidateUser(userId, id) {
		await Promise.all([
			this.invalidateItem(userId, id),
			this.invalidateUserLists(userId),
		]);
	},
};
