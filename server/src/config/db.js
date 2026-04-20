import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "../middleware/logger.js";

mongoose.set("strictQuery", true);

export async function connectDB(uri = env.MONGO_URI) {
	const connection = await mongoose.connect(uri, {
		serverSelectionTimeoutMS: 10_000,
	});
	logger.info({ host: connection.connection.host }, "mongodb connected");
	return connection;
}

export async function disconnectDB() {
	await mongoose.disconnect();
}
