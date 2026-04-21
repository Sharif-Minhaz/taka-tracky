import mongoose from "mongoose";

const CategorySchema = new mongoose.Schema(
	{
		userId: { type: String, required: true, index: true },
		name: { type: String, required: true, trim: true, maxlength: 40 },
	},
	{ timestamps: true },
);

CategorySchema.index({ userId: 1, name: 1 }, { unique: true });

CategorySchema.set("toJSON", {
	virtuals: false,
	versionKey: false,
	transform(_doc, ret) {
		ret.id = ret._id.toString();
		delete ret._id;
		return ret;
	},
});

export const Category = mongoose.model("Category", CategorySchema);
