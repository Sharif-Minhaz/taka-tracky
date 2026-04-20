import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useExpenseList } from "../hooks/useExpenses";
import { useAuth } from "../hooks/useAuth";
import { ExpenseCard } from "../components/ExpenseCard";
import { Pagination } from "../components/Pagination";
import { SearchBar, type SearchFilters } from "../components/SearchBar";
import type { ListExpensesParams } from "../types/expense";

const DEFAULT_FILTERS: SearchFilters = { q: "", from: "", to: "", category: "" };

export function Dashboard() {
	const { user, logout } = useAuth();
	const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
	const [page, setPage] = useState(1);

	const queryParams = useMemo<ListExpensesParams>(
		() => ({
			q: filters.q || undefined,
			from: filters.from || undefined,
			to: filters.to || undefined,
			category: filters.category || undefined,
			page,
			limit: 20,
			sort: "-date",
		}),
		[filters, page],
	);

	const { data, isLoading, isError, error } = useExpenseList(queryParams);

	function applyFilters(next: SearchFilters) {
		setFilters(next);
		setPage(1);
	}

	return (
		<main className="min-h-screen bg-slate-50">
			<header className="bg-white border-b border-slate-200">
				<div className="max-w-5xl mx-auto flex items-center justify-between px-6 py-4">
					<div>
						<h1 className="text-xl font-semibold text-slate-900">Taka Tracky</h1>
						<p className="text-xs text-slate-500">
							{user?.email ?? user?.username ?? "Signed in"}
						</p>
					</div>
					<div className="flex gap-2">
						<Link
							to="/expenses/new"
							className="rounded-md bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800"
						>
							New expense
						</Link>
						<button
							type="button"
							onClick={logout}
							className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
						>
							Sign out
						</button>
					</div>
				</div>
			</header>

			<section className="max-w-5xl mx-auto px-6 py-6 space-y-5">
				<SearchBar initial={filters} onApply={applyFilters} />

				{isLoading ? (
					<p className="text-sm text-slate-500">Loading expenses…</p>
				) : isError ? (
					<p className="text-sm text-red-600">
						{error instanceof Error ? error.message : "Failed to load expenses"}
					</p>
				) : !data || data.items.length === 0 ? (
					<EmptyState />
				) : (
					<>
						<p className="text-xs text-slate-500">
							{data.total} {data.total === 1 ? "expense" : "expenses"}
						</p>
						<div className="grid grid-cols-1 gap-3">
							{data.items.map((expense) => (
								<ExpenseCard key={expense.id} expense={expense} />
							))}
						</div>
						<Pagination
							page={data.page}
							totalPages={data.totalPages}
							onPageChange={setPage}
						/>
					</>
				)}
			</section>
		</main>
	);
}

function EmptyState() {
	return (
		<div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
			<h2 className="text-base font-medium text-slate-800">No expenses yet</h2>
			<p className="mt-1 text-sm text-slate-500">Add your first expense to get started.</p>
			<Link
				to="/expenses/new"
				className="mt-4 inline-block rounded-md bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800"
			>
				Create expense
			</Link>
		</div>
	);
}
