import { useState, type FormEvent } from "react";
import { useCategoryList } from "../hooks/useCategories";

export type SearchFilters = {
	q: string;
	from: string;
	to: string;
	category: string;
};

type SearchBarProps = {
	initial: SearchFilters;
	onApply: (filters: SearchFilters) => void;
};

export function SearchBar({ initial, onApply }: SearchBarProps) {
	const [q, setQ] = useState(initial.q);
	const [from, setFrom] = useState(initial.from);
	const [to, setTo] = useState(initial.to);
	const [category, setCategory] = useState(initial.category);
	const categoriesQuery = useCategoryList();
	const categoryNames = categoriesQuery.data?.items.map((item) => item.name) ?? [];
	if (category && !categoryNames.includes(category)) categoryNames.push(category);

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		onApply({ q, from, to, category });
	}

	function handleReset() {
		setQ("");
		setFrom("");
		setTo("");
		setCategory("");
		onApply({ q: "", from: "", to: "", category: "" });
	}

	return (
		<form
			onSubmit={handleSubmit}
			className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end bg-white border border-slate-200 rounded-lg p-4"
		>
			<label className="block space-y-1 lg:col-span-2">
				<span className="text-xs font-medium text-slate-600">Search</span>
				<input
					type="text"
					value={q}
					onChange={(event) => setQ(event.target.value)}
					placeholder="title, notes, category"
					className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
				/>
			</label>
			<label className="block space-y-1">
				<span className="text-xs font-medium text-slate-600">Category</span>
				<select
					value={category}
					onChange={(event) => setCategory(event.target.value)}
					className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm bg-white"
				>
					<option value="">
						{categoriesQuery.isLoading ? "Loading…" : "All categories"}
					</option>
					{categoryNames.map((name) => (
						<option key={name} value={name}>
							{name}
						</option>
					))}
				</select>
			</label>
			<label className="block space-y-1">
				<span className="text-xs font-medium text-slate-600">From</span>
				<input
					type="date"
					value={from}
					onChange={(event) => setFrom(event.target.value)}
					className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
				/>
			</label>
			<label className="block space-y-1">
				<span className="text-xs font-medium text-slate-600">To</span>
				<input
					type="date"
					value={to}
					onChange={(event) => setTo(event.target.value)}
					className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
				/>
			</label>

			<div className="flex gap-2 sm:col-span-2 lg:col-span-5">
				<button
					type="submit"
					className="rounded-md bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800"
				>
					Apply filters
				</button>
				<button
					type="button"
					onClick={handleReset}
					className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
				>
					Reset
				</button>
			</div>
		</form>
	);
}
