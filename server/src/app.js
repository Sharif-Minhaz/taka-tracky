import express from "express";
import helmet from "helmet";
import cors from "cors";
import { httpLogger } from "./middleware/logger.js";
import { globalLimiter } from "./middleware/rateLimit.js";
import { requireAuth } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { buildAuthRouter } from "./modules/auth/auth.routes.js";
import { buildExpenseRouter } from "./modules/expense/expense.routes.js";
import { buildCategoryRouter } from "./modules/category/category.routes.js";

export function buildApp({ authMiddleware, allowedOrigins } = {}) {
	const app = express();

	app.disable("x-powered-by");
	app.set("trust proxy", 1);

	app.use(helmet());
	app.use(
		cors({
			origin: allowedOrigins ?? true,
			credentials: false,
			methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
		}),
	);
	app.use(express.json({ limit: "100kb" }));
	app.use(httpLogger);
	app.use(globalLimiter);

	app.get("/api/health", (_req, res) => {
		res.json({ data: { status: "ok", uptime: process.uptime() } });
	});

	const auth = authMiddleware ?? requireAuth();

	app.use("/api/auth", auth, buildAuthRouter());
	app.use("/api/expenses", auth, buildExpenseRouter());
	app.use("/api/categories", auth, buildCategoryRouter());

	app.use(notFoundHandler);
	app.use(errorHandler);

	return app;
}
