import { useMemo, useState, type FormEvent } from "react";
import { Check, Plus, X } from "lucide-react";
import { expenseFormSchema, type ExpenseFormValues } from "../types/expense";
import { ApiError } from "../lib/api";
import { useCategoryList, useCreateCategory } from "../hooks/useCategories";
import { ReceiptUpload } from "./ReceiptUpload";

type ExpenseFormProps = {
	initialValues?: Partial<ExpenseFormValues>;
	submitLabel: string;
	onSubmit: (values: ExpenseFormValues) => Promise<void> | void;
	onCancel?: () => void;
	submitting?: boolean;
};

type FieldErrors = Partial<Record<keyof ExpenseFormValues, string>>;

function toDateInputValue(value: string | undefined): string {
	if (!value) return new Date().toISOString().slice(0, 10);
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
	return date.toISOString().slice(0, 10);
}

export function ExpenseForm({
	initialValues,
	submitLabel,
	onSubmit,
	onCancel,
	submitting,
}: ExpenseFormProps) {
	const [title, setTitle] = useState(initialValues?.title ?? "");
	const [amount, setAmount] = useState<string>(
		initialValues?.amount !== undefined ? String(initialValues.amount) : "",
	);
	const [category, setCategory] = useState(initialValues?.category ?? "");
	const [date, setDate] = useState(toDateInputValue(initialValues?.date));
	const [notes, setNotes] = useState(initialValues?.notes ?? "");
	const [receiptKey, setReceiptKey] = useState<string | null>(initialValues?.receiptKey ?? null);
	const [errors, setErrors] = useState<FieldErrors>({});
	const [addingCategory, setAddingCategory] = useState(false);
	const [newCategory, setNewCategory] = useState("");
	const [newCategoryError, setNewCategoryError] = useState<string | null>(null);

	const categoriesQuery = useCategoryList();
	const createCategory = useCreateCategory();

	const categoryOptions = useMemo(() => {
		const names = categoriesQuery.data?.items.map((item) => item.name) ?? [];
		if (category && !names.includes(category)) names.push(category);
		return names;
	}, [categoriesQuery.data, category]);

	async function handleAddCategory() {
		const trimmed = newCategory.trim();
		if (!trimmed) {
			setNewCategoryError("Category name is required");
			return;
		}
		if (trimmed.length > 40) {
			setNewCategoryError("Max 40 characters");
			return;
		}
		setNewCategoryError(null);
		try {
			const created = await createCategory.mutateAsync(trimmed);
			setCategory(created.name);
			setNewCategory("");
			setAddingCategory(false);
		} catch (err) {
			if (err instanceof ApiError) {
				setNewCategoryError(err.message);
			} else {
				setNewCategoryError("Failed to create category");
			}
		}
	}

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setErrors({});

		const parsed = expenseFormSchema.safeParse({
			title,
			amount,
			category,
			date: date || undefined,
			notes,
			receiptKey,
		});

		if (!parsed.success) {
			const next: FieldErrors = {};
			for (const issue of parsed.error.issues) {
				const key = issue.path[0] as keyof ExpenseFormValues;
				if (!next[key]) next[key] = issue.message;
			}
			setErrors(next);
			return;
		}

		await onSubmit(parsed.data);
	}

	return (
		<form onSubmit={handleSubmit} className="space-y-5" noValidate>
			<Field label="Title" error={errors.title}>
				<input
					type="text"
					value={title}
					onChange={(event) => setTitle(event.target.value)}
					className="w-full rounded-md border border-slate-300 px-3 py-2"
					required
				/>
			</Field>

			<div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
				<Field label="Amount" error={errors.amount}>
					<input
						type="number"
						step="0.01"
						min="0"
						value={amount}
						onChange={(event) => setAmount(event.target.value)}
						className="w-full rounded-md border border-slate-300 px-3 py-2"
						required
					/>
				</Field>

				<Field label="Category" error={errors.category}>
					{addingCategory ? (
						<div className="space-y-1">
							<div className="flex gap-2">
								<input
									type="text"
									value={newCategory}
									onChange={(event) => setNewCategory(event.target.value)}
									onKeyDown={(event) => {
										if (event.key === "Enter") {
											event.preventDefault();
											handleAddCategory();
										}
										if (event.key === "Escape") {
											event.preventDefault();
											setAddingCategory(false);
											setNewCategory("");
											setNewCategoryError(null);
										}
									}}
									placeholder="New category name"
									autoFocus
									className="w-full rounded-md border border-slate-300 px-3 py-2"
								/>
								<button
									type="button"
									onClick={handleAddCategory}
									disabled={createCategory.isPending}
									aria-label="Save category"
									className="inline-flex items-center justify-center rounded-md bg-slate-900 px-3 text-white hover:bg-slate-800 disabled:opacity-50"
								>
									<Check size={16} />
								</button>
								<button
									type="button"
									onClick={() => {
										setAddingCategory(false);
										setNewCategory("");
										setNewCategoryError(null);
									}}
									aria-label="Cancel"
									className="inline-flex items-center justify-center rounded-md border border-slate-300 px-3 text-slate-700 hover:bg-slate-50"
								>
									<X size={16} />
								</button>
							</div>
							{newCategoryError ? (
								<span className="text-xs text-red-600" role="alert">
									{newCategoryError}
								</span>
							) : null}
						</div>
					) : (
						<div className="flex gap-2">
							<select
								value={category}
								onChange={(event) => setCategory(event.target.value)}
								className="w-full rounded-md border border-slate-300 px-3 py-2 bg-white"
								required
							>
								<option value="" disabled>
									{categoriesQuery.isLoading ? "Loading…" : "Select a category"}
								</option>
								{categoryOptions.map((name) => (
									<option key={name} value={name}>
										{name}
									</option>
								))}
							</select>
							<button
								type="button"
								onClick={() => setAddingCategory(true)}
								aria-label="Add category"
								title="Add category"
								className="inline-flex items-center justify-center rounded-md border border-slate-300 px-3 text-slate-700 hover:bg-slate-50"
							>
								<Plus size={16} />
							</button>
						</div>
					)}
				</Field>
			</div>

			<Field label="Date" error={errors.date}>
				<input
					type="date"
					value={date}
					onChange={(event) => setDate(event.target.value)}
					className="w-full rounded-md border border-slate-300 px-3 py-2"
				/>
			</Field>

			<Field label="Notes" error={errors.notes}>
				<textarea
					value={notes}
					onChange={(event) => setNotes(event.target.value)}
					rows={3}
					className="w-full rounded-md border border-slate-300 px-3 py-2"
				/>
			</Field>

			<ReceiptUpload
				currentKey={receiptKey}
				onUploaded={setReceiptKey}
				onCleared={() => setReceiptKey(null)}
			/>

			<div className="flex items-center gap-3 pt-2">
				<button
					type="submit"
					disabled={submitting}
					className="rounded-md bg-slate-900 px-4 py-2 text-white hover:bg-slate-800 disabled:opacity-50"
				>
					{submitting ? "Saving…" : submitLabel}
				</button>
				{onCancel ? (
					<button
						type="button"
						onClick={onCancel}
						className="rounded-md border border-slate-300 px-4 py-2 text-slate-700 hover:bg-slate-50"
					>
						Cancel
					</button>
				) : null}
			</div>
		</form>
	);
}

type FieldProps = {
	label: string;
	error?: string;
	children: React.ReactNode;
};

function Field({ label, error, children }: FieldProps) {
	return (
		<label className="block space-y-1">
			<span className="text-sm font-medium text-slate-700">{label}</span>
			{children}
			{error ? (
				<span className="text-xs text-red-600" role="alert">
					{error}
				</span>
			) : null}
		</label>
	);
}
