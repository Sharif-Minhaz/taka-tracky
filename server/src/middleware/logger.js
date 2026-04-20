import pino from "pino";
import pinoHttp from "pino-http";

const isDev = process.env.NODE_ENV !== "production";

export const logger = pino({
	level: process.env.LOG_LEVEL ?? (isDev ? "debug" : "info"),
	transport: isDev
		? {
				target: "pino-pretty",
				options: { colorize: true, translateTime: "SYS:HH:MM:ss" },
			}
		: undefined,
});

export const httpLogger = pinoHttp({
	logger,
	customLogLevel(_req, res, err) {
		if (err || res.statusCode >= 500) return "error";
		if (res.statusCode >= 400) return "warn";
		return "info";
	},
	customProps(req) {
		return { userId: req.user?.sub };
	},
	serializers: {
		req(req) {
			return { method: req.method, url: req.url };
		},
		res(res) {
			return { statusCode: res.statusCode };
		},
	},
});
