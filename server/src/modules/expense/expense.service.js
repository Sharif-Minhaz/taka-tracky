import { createHash } from "node:crypto";
import { Expense } from "./expense.model.js";
import { cache } from "../../services/cache.service.js";
import { s3Service } from "../../services/s3.service.js";
import { ApiError } from "../../utils/ApiError.js";

function hashQuery(query) {
	const normalized = JSON.stringify(query, Object.keys(query).sort());
	return createHash("sha1").update(normalized).digest("hex").slice(0, 16);
}

function buildFilter(userId, query) {
	const filter = { userId };
	if (query.from || query.to) {
		filter.date = {};
		if (query.from) filter.date.$gte = query.from;
		if (query.to) filter.date.$lte = query.to;
	}
	if (query.category) {
		const escaped = query.category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
		filter.category = new RegExp(`^${escaped}$`, "i");
	}
	if (query.q) filter.$text = { $search: query.q };
	return filter;
}

async function decorateWithReceiptUrl(doc) {
	const obj = doc.toJSON ? doc.toJSON() : doc;
	if (obj.receiptKey) {
		obj.receiptUrl = await s3Service.createPresignedGetUrl(obj.receiptKey);
	} else {
		obj.receiptUrl = null;
	}
	return obj;
}

export const expenseService = {
	async list(userId, query) {
		const queryHash = hashQuery(query);
		const cached = await cache.getList(userId, queryHash);
		if (cached) return cached;

		const filter = buildFilter(userId, query);
		const skip = (query.page - 1) * query.limit;

		const [items, total] = await Promise.all([
			Expense.find(filter).sort(query.sort).skip(skip).limit(query.limit).lean(),
			Expense.countDocuments(filter),
		]);

		const decorated = await Promise.all(
			items.map(async (item) => ({
				...item,
				id: item._id.toString(),
				_id: undefined,
				receiptUrl: item.receiptKey
					? await s3Service.createPresignedGetUrl(item.receiptKey)
					: null,
			})),
		);

		const result = {
			items: decorated,
			page: query.page,
			limit: query.limit,
			total,
			totalPages: Math.max(1, Math.ceil(total / query.limit)),
		};

		await cache.rememberList(userId, queryHash, result);
		return result;
	},

	async get(userId, id) {
		const cached = await cache.getItem(userId, id);
		if (cached) return cached;

		const doc = await Expense.findOne({ _id: id, userId });
		if (!doc) throw ApiError.notFound("Expense not found");
		const decorated = await decorateWithReceiptUrl(doc);
		await cache.rememberItem(userId, id, decorated);
		return decorated;
	},

	async create(userId, data) {
		const doc = await Expense.create({ ...data, userId });
		await cache.invalidateUserLists(userId);
		return decorateWithReceiptUrl(doc);
	},

	async update(userId, id, data) {
		const existing = await Expense.findOne({ _id: id, userId });
		if (!existing) throw ApiError.notFound("Expense not found");

		const previousReceiptKey = existing.receiptKey;
		Object.assign(existing, data);
		await existing.save();

		if (
			previousReceiptKey &&
			data.receiptKey !== undefined &&
			data.receiptKey !== previousReceiptKey
		) {
			await s3Service.deleteObject(previousReceiptKey).catch(() => {});
		}

		await cache.invalidateUser(userId, id);
		return decorateWithReceiptUrl(existing);
	},

	async remove(userId, id) {
		const doc = await Expense.findOneAndDelete({ _id: id, userId });
		if (!doc) throw ApiError.notFound("Expense not found");
		if (doc.receiptKey) {
			await s3Service.deleteObject(doc.receiptKey).catch(() => {});
		}
		await cache.invalidateUser(userId, id);
		return { id };
	},

	async createReceiptUploadUrl(userId, input) {
		return s3Service.createPresignedPutUrl({ userId, ...input });
	},
};
