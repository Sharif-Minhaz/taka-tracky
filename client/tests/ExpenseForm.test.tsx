import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ExpenseForm } from "../src/components/ExpenseForm";

function renderForm(props: Parameters<typeof ExpenseForm>[0]) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<ExpenseForm {...props} />
		</QueryClientProvider>,
	);
}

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
		await userEvent.type(screen.getByLabelText(/category/i), "Food");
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
		expect(screen.getByLabelText(/category/i)).toHaveValue("Leisure");
		expect(screen.getByLabelText(/notes/i)).toHaveValue("novel");
	});
});
