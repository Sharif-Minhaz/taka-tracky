import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type { Category, CategoryListResponse } from "../types/category";

const listKey = ["categories", "list"] as const;

export function useCategoryList() {
	return useQuery({
		queryKey: listKey,
		queryFn: () => apiFetch<CategoryListResponse>("/categories"),
	});
}

export function useCreateCategory() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (name: string) =>
			apiFetch<Category>("/categories", {
				method: "POST",
				body: JSON.stringify({ name }),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: listKey });
		},
	});
}
