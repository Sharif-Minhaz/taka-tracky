import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { strictLimiter } from "../../middleware/rateLimit.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
	createExpenseSchema,
	updateExpenseSchema,
	listQuerySchema,
	idParamSchema,
	receiptUrlSchema,
} from "./expense.schema.js";
import { expenseController } from "./expense.controller.js";

export function buildExpenseRouter() {
	const router = Router();

	router.post(
		"/receipt-url",
		strictLimiter,
		validate({ body: receiptUrlSchema }),
		asyncHandler(expenseController.createReceiptUrl),
	);

	router.get(
		"/",
		validate({ query: listQuerySchema }),
		asyncHandler(expenseController.list),
	);

	router.post(
		"/",
		validate({ body: createExpenseSchema }),
		asyncHandler(expenseController.create),
	);

	router.get(
		"/:id",
		validate({ params: idParamSchema }),
		asyncHandler(expenseController.get),
	);

	router.put(
		"/:id",
		validate({ params: idParamSchema, body: updateExpenseSchema }),
		asyncHandler(expenseController.update),
	);

	router.delete(
		"/:id",
		validate({ params: idParamSchema }),
		asyncHandler(expenseController.remove),
	);

	return router;
}
