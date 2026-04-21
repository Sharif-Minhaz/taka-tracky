import { z } from "zod";

const objectIdPattern = /^[a-f0-9]{24}$/i;

export const createCategorySchema = z.object({
	name: z.string().trim().min(1).max(40),
});

export const idParamSchema = z.object({
	id: z.string().regex(objectIdPattern, "Invalid id"),
});
