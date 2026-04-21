import { z } from "zod";

export const categoryFormSchema = z.object({
	name: z.string().trim().min(1, "Category name is required").max(40),
});

export type CategoryFormValues = z.output<typeof categoryFormSchema>;

export type Category = {
	id: string;
	name: string;
	createdAt: string;
	updatedAt: string;
};

export type CategoryListResponse = {
	items: Category[];
};
