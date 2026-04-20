import rateLimit from "express-rate-limit";

const rateLimitError = {
	error: { code: "RATE_LIMITED", message: "Too many requests" },
};

export const globalLimiter = rateLimit({
	windowMs: 15 * 60 * 1000,
	max: 100,
	standardHeaders: "draft-7",
	legacyHeaders: false,
	message: rateLimitError,
});

export const strictLimiter = rateLimit({
	windowMs: 15 * 60 * 1000,
	max: 10,
	standardHeaders: "draft-7",
	legacyHeaders: false,
	message: rateLimitError,
});
