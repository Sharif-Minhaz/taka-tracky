import { Link, useNavigate, useParams } from "react-router";
import { useCreateExpense, useExpense, useUpdateExpense } from "../hooks/useExpenses";
import { ExpenseForm } from "../components/ExpenseForm";
import type { ExpenseFormValues } from "../types/expense";
import { ArrowLeft } from "lucide-react";

type ExpenseEditProps = {
	mode: "create" | "edit";
};

export function ExpenseEdit({ mode }: ExpenseEditProps) {
	const navigate = useNavigate();
	const { id } = useParams<{ id: string }>();
	const existing = useExpense(mode === "edit" ? id : undefined);
	const createExpense = useCreateExpense();
	const updateExpense = useUpdateExpense();

	async function handleSubmit(values: ExpenseFormValues) {
		const payload = {
			title: values.title,
			amount: values.amount,
			category: values.category,
			date: values.date ? new Date(values.date).toISOString() : new Date().toISOString(),
			notes: values.notes ?? "",
			receiptKey: values.receiptKey ?? null,
		};

		if (mode === "edit" && id) {
			await updateExpense.mutateAsync({ id, data: payload });
			navigate(`/expenses/${id}`, { replace: true });
			return;
		}
		const created = await createExpense.mutateAsync(payload);
		navigate(`/expenses/${created.id}`, { replace: true });
	}

	const submitting = createExpense.isPending || updateExpense.isPending;

	return (
		<main className="min-h-screen bg-slate-50">
			<div className="max-w-2xl mx-auto px-6 py-6 space-y-5">
				<Link to="/" className="text-sm text-slate-500 hover:text-slate-700">
					<ArrowLeft className="inline-block mr-1" /> Back to dashboard
				</Link>

				<div className="bg-white border border-slate-200 rounded-lg p-6">
					<h1 className="text-xl font-semibold text-slate-900 mb-5">
						{mode === "edit" ? "Edit expense" : "New expense"}
					</h1>

					{mode === "edit" && existing.isLoading ? (
						<p className="text-sm text-slate-500">Loading…</p>
					) : mode === "edit" && !existing.data ? (
						<p className="text-sm text-red-600">Expense not found.</p>
					) : (
						<ExpenseForm
							initialValues={
								existing.data
									? {
											title: existing.data.title,
											amount: existing.data.amount,
											category: existing.data.category,
											date: existing.data.date,
											notes: existing.data.notes,
											receiptKey: existing.data.receiptKey,
										}
									: undefined
							}
							submitLabel={mode === "edit" ? "Save changes" : "Create expense"}
							submitting={submitting}
							onSubmit={handleSubmit}
							onCancel={() => navigate(-1)}
						/>
					)}
				</div>
			</div>
		</main>
	);
}
