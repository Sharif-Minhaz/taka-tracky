import Redis from "ioredis";
import { env } from "./env.js";
import { logger } from "../middleware/logger.js";

let client = null;

export function getRedis() {
	if (client) return client;
	client = new Redis(env.REDIS_URL, {
		lazyConnect: false,
		maxRetriesPerRequest: 3,
		enableOfflineQueue: false,
	});
	client.on("error", (err) => logger.error({ err }, "redis error"));
	client.on("connect", () => logger.info("redis connected"));
	return client;
}

export async function closeRedis() {
	if (!client) return;
	await client.quit();
	client = null;
}
