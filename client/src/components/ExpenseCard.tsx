import { Link } from "react-router";
import type { Expense } from "../types/expense";

type ExpenseCardProps = {
	expense: Expense;
};

const currencyFormat = new Intl.NumberFormat(undefined, {
	style: "currency",
	currency: "USD",
});

const dateFormat = new Intl.DateTimeFormat(undefined, {
	year: "numeric",
	month: "short",
	day: "2-digit",
});

export function ExpenseCard({ expense }: ExpenseCardProps) {
	return (
		<Link
			to={`/expenses/${expense.id}`}
			className="block rounded-lg border border-slate-200 bg-white p-4 hover:border-slate-300 hover:shadow-sm transition"
		>
			<div className="flex items-start justify-between gap-4">
				<div className="min-w-0">
					<h3 className="font-medium text-slate-900 truncate">{expense.title}</h3>
					<p className="text-sm text-slate-500 mt-0.5">
						{expense.category} · {dateFormat.format(new Date(expense.date))}
					</p>
					{expense.notes ? (
						<p className="text-sm text-slate-600 mt-2 line-clamp-2">{expense.notes}</p>
					) : null}
				</div>
				<div className="text-right shrink-0">
					<span className="text-lg font-semibold text-slate-900">
						{currencyFormat.format(expense.amount)}
					</span>
					{expense.receiptUrl ? (
						<p className="mt-1 text-xs text-emerald-600">Receipt</p>
					) : null}
				</div>
			</div>
		</Link>
	);
}
