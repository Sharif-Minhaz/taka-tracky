import mongoose from "mongoose";

const ExpenseSchema = new mongoose.Schema(
	{
		userId: { type: String, required: true, index: true },
		title: { type: String, required: true, trim: true, maxlength: 120 },
		amount: { type: Number, required: true, min: 0 },
		category: { type: String, required: true, trim: true, maxlength: 40 },
		date: { type: Date, required: true, default: Date.now },
		notes: { type: String, maxlength: 1000, default: "" },
		receiptKey: { type: String, default: null },
	},
	{ timestamps: true },
);

ExpenseSchema.index({ userId: 1, date: -1 });
ExpenseSchema.index({ title: "text", notes: "text", category: "text" });

ExpenseSchema.set("toJSON", {
	virtuals: false,
	versionKey: false,
	transform(_doc, ret) {
		ret.id = ret._id.toString();
		delete ret._id;
		return ret;
	},
});

export const Expense = mongoose.model("Expense", ExpenseSchema);
