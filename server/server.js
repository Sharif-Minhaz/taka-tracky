import { env } from "./src/config/env.js";
import { connectDB, disconnectDB } from "./src/config/db.js";
import { getRedis, closeRedis } from "./src/config/redis.js";
import { logger } from "./src/middleware/logger.js";
import { buildApp } from "./src/app.js";

async function main() {
	await connectDB();
	getRedis();

	const app = buildApp({ allowedOrigins: env.ALLOWED_ORIGINS });

	const server = app.listen(env.PORT, () => {
		logger.info({ port: env.PORT, env: env.NODE_ENV }, "server listening");
	});

	const shutdown = async (signal) => {
		logger.info({ signal }, "shutting down");
		server.close();
		await Promise.allSettled([disconnectDB(), closeRedis()]);
		process.exit(0);
	};

	process.on("SIGINT", () => shutdown("SIGINT"));
	process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
	logger.error({ err }, "fatal startup error");
	process.exit(1);
});
