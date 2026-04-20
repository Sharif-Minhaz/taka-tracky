import { describe, it, expect, vi } from "vitest";
import jwt from "jsonwebtoken";
import { requireAuth } from "../src/middleware/auth.js";
import { ApiError } from "../src/utils/ApiError.js";

function run(middleware, req) {
	return new Promise((resolve) => {
		middleware(req, {}, (err) => resolve(err));
	});
}

describe("requireAuth", () => {
	it("rejects when Authorization header missing", async () => {
		const mw = requireAuth(async () => ({ sub: "x" }));
		const err = await run(mw, { headers: {} });
		expect(err).toBeInstanceOf(ApiError);
		expect(err.status).toBe(401);
	});

	it("rejects when header is not Bearer", async () => {
		const mw = requireAuth(async () => ({ sub: "x" }));
		const err = await run(mw, { headers: { authorization: "Basic abc" } });
		expect(err).toBeInstanceOf(ApiError);
		expect(err.status).toBe(401);
	});

	it("rejects empty bearer token", async () => {
		const mw = requireAuth(async () => ({ sub: "x" }));
		const err = await run(mw, { headers: { authorization: "Bearer " } });
		expect(err).toBeInstanceOf(ApiError);
		expect(err.status).toBe(401);
	});

	it("propagates JWT expired errors", async () => {
		const mw = requireAuth(async () => {
			throw new jwt.TokenExpiredError("jwt expired", new Date());
		});
		const err = await run(mw, { headers: { authorization: "Bearer whatever" } });
		expect(err).toBeInstanceOf(jwt.TokenExpiredError);
	});

	it("propagates JWT signature errors", async () => {
		const mw = requireAuth(async () => {
			throw new jwt.JsonWebTokenError("invalid signature");
		});
		const err = await run(mw, { headers: { authorization: "Bearer whatever" } });
		expect(err).toBeInstanceOf(jwt.JsonWebTokenError);
	});

	it("attaches user to request on valid token", async () => {
		const verify = vi.fn(async () => ({
			sub: "user-123",
			email: "alice@example.com",
			"cognito:username": "alice",
			token_use: "id",
		}));
		const mw = requireAuth(verify);
		const req = { headers: { authorization: "Bearer abc.def.ghi" } };
		const err = await run(mw, req);
		expect(err).toBeUndefined();
		expect(req.user).toEqual({
			sub: "user-123",
			email: "alice@example.com",
			username: "alice",
		});
		expect(verify).toHaveBeenCalledWith("abc.def.ghi");
	});
});
