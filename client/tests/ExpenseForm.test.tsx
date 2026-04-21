import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ExpenseForm } from "../src/components/ExpenseForm";

const hooks = vi.hoisted(() => ({
	listMock: vi.fn(),
	createMock: vi.fn(),
	mutateAsync: vi.fn(),
}));

vi.mock("../src/hooks/useCategories", () => ({
	useCategoryList: () => hooks.listMock(),
	useCreateCategory: () => hooks.createMock(),
}));

function renderForm(props: Parameters<typeof ExpenseForm>[0]) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<ExpenseForm {...props} />
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	hooks.listMock.mockReturnValue({
		data: {
			items: [
				{ id: "1", name: "Food", createdAt: "", updatedAt: "" },
				{ id: "2", name: "Transport", createdAt: "", updatedAt: "" },
			],
		},
		isLoading: false,
	});
	hooks.mutateAsync.mockReset();
	hooks.mutateAsync.mockImplementation(async (name: string) => ({
		id: "new",
		name,
		createdAt: "",
		updatedAt: "",
	}));
	hooks.createMock.mockReturnValue({
		mutateAsync: hooks.mutateAsync,
		isPending: false,
	});
});

describe("ExpenseForm", () => {
	it("surfaces validation errors for blank required fields", async () => {
		const onSubmit = vi.fn();
		renderForm({ submitLabel: "Create", onSubmit });

		await userEvent.click(screen.getByRole("button", { name: /create/i }));

		expect(onSubmit).not.toHaveBeenCalled();
		const alerts = await screen.findAllByRole("alert");
		const messages = alerts.map((node) => node.textContent);
		expect(messages).toEqual(
			expect.arrayContaining([
				expect.stringMatching(/title is required/i),
				expect.stringMatching(/category is required/i),
			]),
		);
	});

	it("submits parsed values when the form is valid", async () => {
		const onSubmit = vi.fn().mockResolvedValue(undefined);
		renderForm({ submitLabel: "Save", onSubmit });

		await userEvent.type(screen.getByLabelText(/title/i), "Coffee");
		await userEvent.type(screen.getByLabelText(/amount/i), "4.5");
		await userEvent.selectOptions(screen.getByLabelText("Category"), "Food");
		await userEvent.type(screen.getByLabelText(/notes/i), "latte");

		await userEvent.click(screen.getByRole("button", { name: /save/i }));

		expect(onSubmit).toHaveBeenCalledTimes(1);
		const call = onSubmit.mock.calls[0][0];
		expect(call.title).toBe("Coffee");
		expect(call.amount).toBe(4.5);
		expect(call.category).toBe("Food");
		expect(call.notes).toBe("latte");
	});

	it("pre-fills fields from initial values", () => {
		renderForm({
			submitLabel: "Save",
			onSubmit: vi.fn(),
			initialValues: {
				title: "Book",
				amount: 15,
				category: "Leisure",
				notes: "novel",
			},
		});

		expect(screen.getByLabelText(/title/i)).toHaveValue("Book");
		expect(screen.getByLabelText(/amount/i)).toHaveValue(15);
		expect(screen.getByLabelText("Category")).toHaveValue("Leisure");
		expect(screen.getByLabelText(/notes/i)).toHaveValue("novel");
	});

	it("renders category options from the categories query", () => {
		renderForm({ submitLabel: "Save", onSubmit: vi.fn() });

		const select = screen.getByLabelText("Category") as HTMLSelectElement;
		const optionNames = Array.from(select.options).map((o) => o.textContent);
		expect(optionNames).toEqual(expect.arrayContaining(["Food", "Transport"]));
	});

	it("shows 'Loading…' placeholder while categories load", () => {
		hooks.listMock.mockReturnValue({ data: undefined, isLoading: true });
		renderForm({ submitLabel: "Save", onSubmit: vi.fn() });

		expect(screen.getByRole("option", { name: /loading/i })).toBeInTheDocument();
	});

	it("opens inline add mode, creates a category, and selects it", async () => {
		const onSubmit = vi.fn().mockResolvedValue(undefined);
		renderForm({ submitLabel: "Save", onSubmit });

		await userEvent.click(screen.getByRole("button", { name: /add category/i }));

		const input = screen.getByPlaceholderText(/new category name/i);
		await userEvent.type(input, "Health");
		await userEvent.click(screen.getByRole("button", { name: /save category/i }));

		expect(hooks.mutateAsync).toHaveBeenCalledWith("Health");

		const select = await screen.findByLabelText("Category");
		expect(select).toHaveValue("Health");
	});

	it("saves new category on Enter key", async () => {
		renderForm({ submitLabel: "Save", onSubmit: vi.fn() });

		await userEvent.click(screen.getByRole("button", { name: /add category/i }));
		const input = screen.getByPlaceholderText(/new category name/i);
		await userEvent.type(input, "Health{Enter}");

		expect(hooks.mutateAsync).toHaveBeenCalledWith("Health");
	});

	it("shows error when saving an empty category name", async () => {
		renderForm({ submitLabel: "Save", onSubmit: vi.fn() });

		await userEvent.click(screen.getByRole("button", { name: /add category/i }));
		await userEvent.click(screen.getByRole("button", { name: /save category/i }));

		expect(hooks.mutateAsync).not.toHaveBeenCalled();
		expect(await screen.findByRole("alert")).toHaveTextContent(/required/i);
	});

	it("surfaces API error when category creation fails", async () => {
		const { ApiError } = await import("../src/lib/api");
		hooks.mutateAsync.mockRejectedValueOnce(
			new ApiError(409, "CONFLICT", "Category already exists"),
		);

		renderForm({ submitLabel: "Save", onSubmit: vi.fn() });

		await userEvent.click(screen.getByRole("button", { name: /add category/i }));
		await userEvent.type(screen.getByPlaceholderText(/new category name/i), "Food");
		await userEvent.click(screen.getByRole("button", { name: /save category/i }));

		expect(await screen.findByRole("alert")).toHaveTextContent(/already exists/i);
	});

	it("cancels add mode via the X button", async () => {
		renderForm({ submitLabel: "Save", onSubmit: vi.fn() });

		await userEvent.click(screen.getByRole("button", { name: /add category/i }));
		await userEvent.type(screen.getByPlaceholderText(/new category name/i), "Oops");
		await userEvent.click(screen.getByRole("button", { name: /^cancel$/i }));

		expect(screen.queryByPlaceholderText(/new category name/i)).not.toBeInTheDocument();
		expect(screen.getByLabelText("Category").tagName).toBe("SELECT");
	});

	it("cancels add mode on Escape", async () => {
		renderForm({ submitLabel: "Save", onSubmit: vi.fn() });

		await userEvent.click(screen.getByRole("button", { name: /add category/i }));
		const input = screen.getByPlaceholderText(/new category name/i);
		await userEvent.type(input, "Oops{Escape}");

		expect(screen.queryByPlaceholderText(/new category name/i)).not.toBeInTheDocument();
	});
});
