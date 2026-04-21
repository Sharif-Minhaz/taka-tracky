import { Category } from "./category.model.js";
import { cache } from "../../services/cache.service.js";
import { ApiError } from "../../utils/ApiError.js";

const LIST_TTL_SECONDS = 300;

function listCacheKey(userId) {
	return `categories:list:${userId}`;
}

function toDto(doc) {
	const obj = doc.toJSON ? doc.toJSON() : doc;
	return {
		id: obj.id ?? obj._id?.toString(),
		name: obj.name,
		createdAt: obj.createdAt,
		updatedAt: obj.updatedAt,
	};
}

export const categoryService = {
	async list(userId) {
		const cached = await cache.getJSON(listCacheKey(userId));
		if (cached) return cached;

		const docs = await Category.find({ userId }).sort({ name: 1 }).lean();
		const items = docs.map((doc) => ({
			id: doc._id.toString(),
			name: doc.name,
			createdAt: doc.createdAt,
			updatedAt: doc.updatedAt,
		}));

		await cache.setJSON(listCacheKey(userId), items, LIST_TTL_SECONDS);
		return items;
	},

	async create(userId, data) {
		const name = data.name.trim();
		const existing = await Category.findOne({ userId, name }).collation({
			locale: "en",
			strength: 2,
		});
		if (existing) throw ApiError.conflict("Category already exists");

		try {
			const doc = await Category.create({ userId, name });
			await cache.invalidateJSON(listCacheKey(userId));
			return toDto(doc);
		} catch (err) {
			if (err?.code === 11000) throw ApiError.conflict("Category already exists");
			throw err;
		}
	},

	async remove(userId, id) {
		const doc = await Category.findOneAndDelete({ _id: id, userId });
		if (!doc) throw ApiError.notFound("Category not found");
		await cache.invalidateJSON(listCacheKey(userId));
		return { id };
	},
};
