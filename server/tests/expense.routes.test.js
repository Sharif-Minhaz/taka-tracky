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
			invalidateUserLists: noop,
			invalidateUser: noop,
		},
	};
});

vi.mock("../src/services/s3.service.js", () => ({
	s3Service: {
		validateUpload: vi.fn(),
		createPresignedPutUrl: vi.fn(async ({ userId, filename }) => ({
			uploadUrl: `https://s3.test/upload?u=${userId}`,
			objectKey: `receipts/${userId}/fake-${filename}`,
			expiresIn: 60,
		})),
		createPresignedGetUrl: vi.fn(async (key) =>
			key ? `https://s3.test/get?k=${encodeURIComponent(key)}` : null,
		),
		deleteObject: vi.fn(async () => undefined),
	},
}));

const { buildApp } = await import("../src/app.js");
const { Expense } = await import("../src/modules/expense/expense.model.js");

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
	await Expense.init();
	app = buildApp({ authMiddleware: authAs(USER_A) });
});

afterAll(async () => {
	await mongoose.disconnect();
	await mongod?.stop();
});

beforeEach(async () => {
	await Expense.deleteMany({});
});

describe("GET /api/health", () => {
	it("returns ok without auth", async () => {
		const res = await request(app).get("/api/health");
		expect(res.status).toBe(200);
		expect(res.body.data.status).toBe("ok");
	});
});

describe("POST /api/expenses", () => {
	it("creates an expense for the authenticated user", async () => {
		const res = await request(app)
			.post("/api/expenses")
			.send({ title: "Coffee", amount: 4.5, category: "Food" });
		expect(res.status).toBe(201);
		expect(res.body.data.title).toBe("Coffee");
		expect(res.body.data.userId).toBe(USER_A);
		expect(res.body.data.id).toBeTypeOf("string");
	});

	it("rejects invalid payload", async () => {
		const res = await request(app)
			.post("/api/expenses")
			.send({ title: "", amount: -1, category: "" });
		expect(res.status).toBe(400);
		expect(res.body.error.code).toBe("VALIDATION");
	});
});

describe("GET /api/expenses", () => {
	beforeEach(async () => {
		await Expense.insertMany([
			{ userId: USER_A, title: "Gas", amount: 40, category: "Transport", date: new Date("2026-01-10") },
			{ userId: USER_A, title: "Lunch", amount: 12, category: "Food", date: new Date("2026-02-14"), notes: "sandwich" },
			{ userId: USER_A, title: "Coffee", amount: 4, category: "Food", date: new Date("2026-03-01") },
			{ userId: USER_B, title: "Other user only", amount: 999, category: "Other", date: new Date("2026-03-02") },
		]);
	});

	it("lists only the caller's expenses", async () => {
		const res = await request(app).get("/api/expenses");
		expect(res.status).toBe(200);
		expect(res.body.data.items).toHaveLength(3);
		for (const item of res.body.data.items) {
			expect(item.userId).toBe(USER_A);
		}
	});

	it("paginates", async () => {
		const res = await request(app).get("/api/expenses?page=1&limit=2");
		expect(res.status).toBe(200);
		expect(res.body.data.items).toHaveLength(2);
		expect(res.body.data.total).toBe(3);
		expect(res.body.data.totalPages).toBe(2);
	});

	it("filters by date range", async () => {
		const res = await request(app).get("/api/expenses?from=2026-02-01&to=2026-02-28");
		expect(res.status).toBe(200);
		expect(res.body.data.items).toHaveLength(1);
		expect(res.body.data.items[0].title).toBe("Lunch");
	});

	it("filters by category", async () => {
		const res = await request(app).get("/api/expenses?category=Food");
		expect(res.status).toBe(200);
		expect(res.body.data.items).toHaveLength(2);
	});

	it("filters by category case-insensitively", async () => {
		const res = await request(app).get("/api/expenses?category=food");
		expect(res.status).toBe(200);
		expect(res.body.data.items).toHaveLength(2);
		for (const item of res.body.data.items) {
			expect(item.category).toBe("Food");
		}
	});

	it("performs text search via q", async () => {
		const res = await request(app).get("/api/expenses?q=sandwich");
		expect(res.status).toBe(200);
		expect(res.body.data.items).toHaveLength(1);
		expect(res.body.data.items[0].title).toBe("Lunch");
	});
});

describe("GET /api/expenses/:id", () => {
	it("returns own expense", async () => {
		const doc = await Expense.create({
			userId: USER_A,
			title: "Book",
			amount: 15,
			category: "Leisure",
		});
		const res = await request(app).get(`/api/expenses/${doc._id}`);
		expect(res.status).toBe(200);
		expect(res.body.data.title).toBe("Book");
	});

	it("returns 404 for another user's expense", async () => {
		const doc = await Expense.create({
			userId: USER_B,
			title: "Not yours",
			amount: 1,
			category: "X",
		});
		const res = await request(app).get(`/api/expenses/${doc._id}`);
		expect(res.status).toBe(404);
	});

	it("returns 400 for invalid id", async () => {
		const res = await request(app).get("/api/expenses/not-an-id");
		expect(res.status).toBe(400);
	});
});

describe("PUT /api/expenses/:id", () => {
	it("updates own expense", async () => {
		const doc = await Expense.create({
			userId: USER_A,
			title: "Old",
			amount: 1,
			category: "X",
		});
		const res = await request(app).put(`/api/expenses/${doc._id}`).send({ title: "New", amount: 2 });
		expect(res.status).toBe(200);
		expect(res.body.data.title).toBe("New");
		expect(res.body.data.amount).toBe(2);
	});

	it("does not allow updating another user's expense", async () => {
		const doc = await Expense.create({
			userId: USER_B,
			title: "Other",
			amount: 1,
			category: "X",
		});
		const res = await request(app).put(`/api/expenses/${doc._id}`).send({ title: "Stolen" });
		expect(res.status).toBe(404);
	});
});

describe("DELETE /api/expenses/:id", () => {
	it("deletes own expense", async () => {
		const doc = await Expense.create({
			userId: USER_A,
			title: "Bye",
			amount: 1,
			category: "X",
		});
		const res = await request(app).delete(`/api/expenses/${doc._id}`);
		expect(res.status).toBe(200);
		const gone = await Expense.findById(doc._id);
		expect(gone).toBeNull();
	});

	it("does not allow deleting another user's expense", async () => {
		const doc = await Expense.create({
			userId: USER_B,
			title: "Nope",
			amount: 1,
			category: "X",
		});
		const res = await request(app).delete(`/api/expenses/${doc._id}`);
		expect(res.status).toBe(404);
		const stillThere = await Expense.findById(doc._id);
		expect(stillThere).not.toBeNull();
	});
});

describe("POST /api/expenses/receipt-url", () => {
	it("returns presigned upload url", async () => {
		const res = await request(app)
			.post("/api/expenses/receipt-url")
			.send({ filename: "receipt.png", contentType: "image/png", size: 1024 });
		expect(res.status).toBe(200);
		expect(res.body.data.uploadUrl).toMatch(/^https:\/\/s3\.test\//);
		expect(res.body.data.objectKey).toContain(USER_A);
	});

	it("rejects unsupported content type", async () => {
		const res = await request(app)
			.post("/api/expenses/receipt-url")
			.send({ filename: "evil.exe", contentType: "application/exe", size: 1024 });
		expect(res.status).toBe(400);
	});
});

describe("GET /api/auth/me", () => {
	it("returns the authenticated user", async () => {
		const res = await request(app).get("/api/auth/me");
		expect(res.status).toBe(200);
		expect(res.body.data.sub).toBe(USER_A);
	});
});
