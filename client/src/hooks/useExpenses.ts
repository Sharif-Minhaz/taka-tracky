import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type {
	Expense,
	ExpenseListResponse,
	ListExpensesParams,
	ReceiptUploadTarget,
} from "../types/expense";

const listKey = (params: ListExpensesParams) => ["expenses", "list", params] as const;
const itemKey = (id: string) => ["expenses", "item", id] as const;

function buildQueryString(params: ListExpensesParams): string {
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value === undefined || value === null || value === "") continue;
		search.set(key, String(value));
	}
	const str = search.toString();
	return str ? `?${str}` : "";
}

export function useExpenseList(params: ListExpensesParams) {
	return useQuery({
		queryKey: listKey(params),
		queryFn: () => apiFetch<ExpenseListResponse>(`/expenses${buildQueryString(params)}`),
	});
}

export function useExpense(id: string | undefined) {
	return useQuery({
		queryKey: id ? itemKey(id) : ["expenses", "item", "none"],
		queryFn: () => apiFetch<Expense>(`/expenses/${id}`),
		enabled: !!id,
	});
}

type CreateExpenseInput = {
	title: string;
	amount: number;
	category: string;
	date?: string;
	notes?: string;
	receiptKey?: string | null;
};

export function useCreateExpense() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateExpenseInput) =>
			apiFetch<Expense>("/expenses", {
				method: "POST",
				body: JSON.stringify(input),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["expenses", "list"] });
		},
	});
}

type UpdateExpenseInput = { id: string; data: Partial<CreateExpenseInput> };

export function useUpdateExpense() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ id, data }: UpdateExpenseInput) =>
			apiFetch<Expense>(`/expenses/${id}`, {
				method: "PUT",
				body: JSON.stringify(data),
			}),
		onSuccess: (expense) => {
			queryClient.invalidateQueries({ queryKey: ["expenses", "list"] });
			queryClient.setQueryData(itemKey(expense.id), expense);
		},
	});
}

export function useDeleteExpense() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: string) =>
			apiFetch<{ id: string }>(`/expenses/${id}`, { method: "DELETE" }),
		onSuccess: (_data, id) => {
			queryClient.invalidateQueries({ queryKey: ["expenses", "list"] });
			queryClient.removeQueries({ queryKey: itemKey(id) });
		},
	});
}

type UploadReceiptInput = { file: File };

export function useUploadReceipt() {
	return useMutation({
		mutationFn: async ({ file }: UploadReceiptInput) => {
			const target = await apiFetch<ReceiptUploadTarget>("/expenses/receipt-url", {
				method: "POST",
				body: JSON.stringify({
					filename: file.name,
					contentType: file.type,
					size: file.size,
				}),
			});

			const uploadResponse = await fetch(target.uploadUrl, {
				method: "PUT",
				headers: { "Content-Type": file.type },
				body: file,
			});
			if (!uploadResponse.ok) {
				throw new Error(`S3 upload failed: ${uploadResponse.status}`);
			}
			return target.objectKey;
		},
	});
}
