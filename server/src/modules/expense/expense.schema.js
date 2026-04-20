import { z } from "zod";

const objectIdPattern = /^[a-f0-9]{24}$/i;

export const createExpenseSchema = z.object({
	title: z.string().trim().min(1).max(120),
	amount: z.number().nonnegative(),
	category: z.string().trim().min(1).max(40),
	date: z.coerce.date().optional(),
	notes: z.string().max(1000).optional().default(""),
	receiptKey: z.string().min(1).max(512).optional().nullable(),
});

export const updateExpenseSchema = createExpenseSchema.partial();

export const listQuerySchema = z.object({
	q: z.string().trim().max(200).optional(),
	from: z.coerce.date().optional(),
	to: z.coerce.date().optional(),
	category: z.string().trim().max(40).optional(),
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce.number().int().positive().max(100).default(20),
	sort: z
		.enum(["-date", "date", "-amount", "amount", "-createdAt", "createdAt"])
		.default("-date"),
});

export const idParamSchema = z.object({
	id: z.string().regex(objectIdPattern, "Invalid id"),
});

export const receiptUrlSchema = z.object({
	filename: z.string().trim().min(1).max(200),
	contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
	size: z.number().int().positive().max(5 * 1024 * 1024),
});
