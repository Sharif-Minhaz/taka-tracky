import { expenseService } from "./expense.service.js";

export const expenseController = {
	async list(req, res) {
		const result = await expenseService.list(req.user.sub, req.validatedQuery);
		res.json({ data: result });
	},

	async get(req, res) {
		const expense = await expenseService.get(req.user.sub, req.params.id);
		res.json({ data: expense });
	},

	async create(req, res) {
		const expense = await expenseService.create(req.user.sub, req.body);
		res.status(201).json({ data: expense });
	},

	async update(req, res) {
		const expense = await expenseService.update(req.user.sub, req.params.id, req.body);
		res.json({ data: expense });
	},

	async remove(req, res) {
		const result = await expenseService.remove(req.user.sub, req.params.id);
		res.json({ data: result });
	},

	async createReceiptUrl(req, res) {
		const result = await expenseService.createReceiptUploadUrl(req.user.sub, req.body);
		res.json({ data: result });
	},
};
