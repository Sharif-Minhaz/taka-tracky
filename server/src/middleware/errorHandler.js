import { ZodError } from "zod";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { ApiError } from "../utils/ApiError.js";
import { logger } from "./logger.js";

export function notFoundHandler(req, res, _next) {
	res.status(404).json({
		error: { code: "NOT_FOUND", message: `Route ${req.method} ${req.originalUrl} not found` },
	});
}

export function errorHandler(err, req, res, _next) {
	if (err instanceof ApiError) {
		return res.status(err.status).json({
			error: { code: err.code, message: err.message, ...(err.fields ? { fields: err.fields } : {}) },
		});
	}

	if (err instanceof ZodError) {
		return res.status(400).json({
			error: {
				code: "VALIDATION",
				message: "Request validation failed",
				fields: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
			},
		});
	}

	if (err instanceof mongoose.Error.CastError) {
		return res.status(400).json({
			error: { code: "INVALID_ID", message: `Invalid ${err.path}` },
		});
	}

	if (err instanceof mongoose.Error.ValidationError) {
		return res.status(400).json({
			error: {
				code: "VALIDATION",
				message: "Document validation failed",
				fields: Object.values(err.errors).map((e) => ({ path: e.path, message: e.message })),
			},
		});
	}

	if (err instanceof jwt.TokenExpiredError) {
		return res.status(401).json({ error: { code: "TOKEN_EXPIRED", message: "Token expired" } });
	}

	if (err instanceof jwt.JsonWebTokenError) {
		return res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Invalid token" } });
	}

	logger.error({ err, path: req.originalUrl }, "unhandled error");
	return res.status(500).json({
		error: { code: "INTERNAL", message: "Internal server error" },
	});
}
