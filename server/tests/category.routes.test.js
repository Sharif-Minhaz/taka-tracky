import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

vi.mock("../src/services/cache.service.js", () => {
	const noop = async () => null;
	return {
		cache: {
			listKey: (u, h) => `list:${u}:${h}`,
			itemKey: (u, i) => `item:${u}:${i}`,
			getJSON: noop,
			setJSON: noop,
			rememberList: noop,
			getList: noop,
			rememberItem: noop,
			getItem: noop,
			invalidateItem: noop,
			invalidateJSON: noop,
			invalidateUserLists: noop,
			invalidateUser: noop,
		},
	};
});

const { buildApp } = await import("../src/app.js");
const { Category } = await import("../src/modules/category/category.model.js");

let mongod;
let app;

const USER_A = "user-aaa-111";
const USER_B = "user-bbb-222";

function authAs(userId, email = "u@example.com") {
	return function (req, _res, next) {
		req.user = { sub: userId, email, username: userId };
		next();
	};
}

beforeAll(async () => {
	mongod = await MongoMemoryServer.create();
	await mongoose.connect(mongod.getUri());
	await Category.init();
	app = buildApp({ authMiddleware: authAs(USER_A) });
});

afterAll(async () => {
	await mongoose.disconnect();
	await mongod?.stop();
});

beforeEach(async () => {
	await Category.deleteMany({});
});

describe("GET /api/categories", () => {
	it("lists only the caller's categories, sorted by name", async () => {
		await Category.insertMany([
			{ userId: USER_A, name: "Transport" },
			{ userId: USER_A, name: "Food" },
			{ userId: USER_B, name: "Other user only" },
		]);

		const res = await request(app).get("/api/categories");
		expect(res.status).toBe(200);
		expect(res.body.data.items).toHaveLength(2);
		expect(res.body.data.items.map((c) => c.name)).toEqual(["Food", "Transport"]);
	});

	it("returns empty list when user has none", async () => {
		const res = await request(app).get("/api/categories");
		expect(res.status).toBe(200);
		expect(res.body.data.items).toEqual([]);
	});
});

describe("POST /api/categories", () => {
	it("creates a category for the caller", async () => {
		const res = await request(app).post("/api/categories").send({ name: "Food" });
		expect(res.status).toBe(201);
		expect(res.body.data.name).toBe("Food");
		expect(res.body.data.id).toBeTypeOf("string");

		const doc = await Category.findById(res.body.data.id);
		expect(doc?.userId).toBe(USER_A);
	});

	it("trims whitespace around name", async () => {
		const res = await request(app).post("/api/categories").send({ name: "  Groceries  " });
		expect(res.status).toBe(201);
		expect(res.body.data.name).toBe("Groceries");
	});

	it("rejects empty name", async () => {
		const res = await request(app).post("/api/categories").send({ name: "" });
		expect(res.status).toBe(400);
		expect(res.body.error.code).toBe("VALIDATION");
	});

	it("rejects name over 40 chars", async () => {
		const res = await request(app)
			.post("/api/categories")
			.send({ name: "x".repeat(41) });
		expect(res.status).toBe(400);
	});

	it("returns 409 on duplicate name for same user", async () => {
		await Category.create({ userId: USER_A, name: "Food" });
		const res = await request(app).post("/api/categories").send({ name: "Food" });
		expect(res.status).toBe(409);
		expect(res.body.error.code).toBe("CONFLICT");
	});

	it("allows another user to have the same name", async () => {
		await Category.create({ userId: USER_B, name: "Food" });
		const res = await request(app).post("/api/categories").send({ name: "Food" });
		expect(res.status).toBe(201);
	});
});

describe("DELETE /api/categories/:id", () => {
	it("deletes own category", async () => {
		const doc = await Category.create({ userId: USER_A, name: "Bye" });
		const res = await request(app).delete(`/api/categories/${doc._id}`);
		expect(res.status).toBe(200);
		const gone = await Category.findById(doc._id);
		expect(gone).toBeNull();
	});

	it("returns 404 for another user's category", async () => {
		const doc = await Category.create({ userId: USER_B, name: "Nope" });
		const res = await request(app).delete(`/api/categories/${doc._id}`);
		expect(res.status).toBe(404);
		const still = await Category.findById(doc._id);
		expect(still).not.toBeNull();
	});

	it("returns 400 for invalid id", async () => {
		const res = await request(app).delete("/api/categories/not-an-id");
		expect(res.status).toBe(400);
	});
});
