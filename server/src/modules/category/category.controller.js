import { categoryService } from "./category.service.js";

export const categoryController = {
	async list(req, res) {
		const items = await categoryService.list(req.user.sub);
		res.json({ data: { items } });
	},

	async create(req, res) {
		const category = await categoryService.create(req.user.sub, req.body);
		res.status(201).json({ data: category });
	},

	async remove(req, res) {
		const result = await categoryService.remove(req.user.sub, req.params.id);
		res.json({ data: result });
	},
};
