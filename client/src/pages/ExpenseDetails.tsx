import { Link, useNavigate, useParams } from "react-router";
import { useDeleteExpense, useExpense } from "../hooks/useExpenses";
import { ArrowLeft } from "lucide-react";

const currencyFormat = new Intl.NumberFormat(undefined, {
	style: "currency",
	currency: "USD",
});

const dateFormat = new Intl.DateTimeFormat(undefined, {
	year: "numeric",
	month: "long",
	day: "2-digit",
});

export function ExpenseDetails() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const { data, isLoading, isError, error } = useExpense(id);
	const deleteExpense = useDeleteExpense();

	async function handleDelete() {
		if (!id) return;
		if (!window.confirm("Delete this expense permanently?")) return;
		await deleteExpense.mutateAsync(id);
		navigate("/", { replace: true });
	}

	return (
		<main className="min-h-screen bg-slate-50">
			<div className="max-w-2xl mx-auto px-6 py-6 space-y-5">
				<Link to="/" className="text-sm text-slate-500 hover:text-slate-700">
					<ArrowLeft className="inline-block mr-1" /> Back to dashboard
				</Link>

				{isLoading ? (
					<p className="text-sm text-slate-500">Loading…</p>
				) : isError || !data ? (
					<p className="text-sm text-red-600">
						{error instanceof Error ? error.message : "Failed to load expense"}
					</p>
				) : (
					<article className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
						<header className="flex items-start justify-between gap-4">
							<div>
								<h1 className="text-2xl font-semibold text-slate-900">
									{data.title}
								</h1>
								<p className="text-sm text-slate-500 mt-1">
									{data.category} · {dateFormat.format(new Date(data.date))}
								</p>
							</div>
							<span className="text-2xl font-semibold text-slate-900">
								{currencyFormat.format(data.amount)}
							</span>
						</header>

						{data.notes ? (
							<section>
								<h2 className="text-sm font-medium text-slate-700">Notes</h2>
								<p className="mt-1 text-sm text-slate-600 whitespace-pre-wrap">
									{data.notes}
								</p>
							</section>
						) : null}

						{data.receiptUrl ? (
							<section>
								<h2 className="text-sm font-medium text-slate-700">Receipt</h2>
								<a
									href={data.receiptUrl}
									target="_blank"
									rel="noreferrer"
									className="mt-2 block rounded-md border border-slate-200 overflow-hidden"
								>
									<img
										src={data.receiptUrl}
										alt="Receipt"
										className="w-full max-h-96 object-contain bg-slate-100"
									/>
								</a>
							</section>
						) : null}

						<div className="flex gap-3 pt-2 border-t border-slate-100">
							<Link
								to={`/expenses/${data.id}/edit`}
								className="rounded-md bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800"
							>
								Edit
							</Link>
							<button
								type="button"
								onClick={handleDelete}
								disabled={deleteExpense.isPending}
								className="rounded-md border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
							>
								{deleteExpense.isPending ? "Deleting…" : "Delete"}
							</button>
						</div>
					</article>
				)}
			</div>
		</main>
	);
}
