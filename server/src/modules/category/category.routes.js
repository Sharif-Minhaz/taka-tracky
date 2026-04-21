import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { createCategorySchema, idParamSchema } from "./category.schema.js";
import { categoryController } from "./category.controller.js";

export function buildCategoryRouter() {
	const router = Router();

	router.get("/", asyncHandler(categoryController.list));

	router.post(
		"/",
		validate({ body: createCategorySchema }),
		asyncHandler(categoryController.create),
	);

	router.delete(
		"/:id",
		validate({ params: idParamSchema }),
		asyncHandler(categoryController.remove),
	);

	return router;
}
