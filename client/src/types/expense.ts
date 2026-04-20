import { z } from "zod";

export const expenseFormSchema = z.object({
	title: z.string().trim().min(1, "Title is required").max(120),
	amount: z.coerce.number().nonnegative("Amount must be zero or positive"),
	category: z.string().trim().min(1, "Category is required").max(40),
	date: z.string().optional().refine(
		(value) => !value || !Number.isNaN(new Date(value).getTime()),
		"Invalid date",
	),
	notes: z.string().max(1000).optional().default(""),
	receiptKey: z.string().optional().nullable(),
});

export type ExpenseFormInput = z.input<typeof expenseFormSchema>;
export type ExpenseFormValues = z.output<typeof expenseFormSchema>;

export type Expense = {
	id: string;
	userId: string;
	title: string;
	amount: number;
	category: string;
	date: string;
	notes: string;
	receiptKey: string | null;
	receiptUrl: string | null;
	createdAt: string;
	updatedAt: string;
};

export type ExpenseListResponse = {
	items: Expense[];
	page: number;
	limit: number;
	total: number;
	totalPages: number;
};

export type ListExpensesParams = {
	q?: string;
	from?: string;
	to?: string;
	category?: string;
	page?: number;
	limit?: number;
	sort?: string;
};

export type ReceiptUploadTarget = {
	uploadUrl: string;
	objectKey: string;
	expiresIn: number;
};
