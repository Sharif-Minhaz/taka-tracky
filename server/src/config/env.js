import { z } from "zod";

const EnvSchema = z.object({
	NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
	PORT: z.coerce.number().int().positive().default(4000),

	MONGO_URI: z.string().min(1, "MONGO_URI is required"),
	REDIS_URL: z.string().min(1, "REDIS_URL is required"),

	ALLOWED_ORIGINS: z
		.string()
		.default("http://localhost:5173")
		.transform((s) => s.split(",").map((o) => o.trim()).filter(Boolean)),

	COGNITO_REGION: z.string().min(1, "COGNITO_REGION is required"),
	COGNITO_USER_POOL_ID: z.string().min(1, "COGNITO_USER_POOL_ID is required"),
	COGNITO_CLIENT_ID: z.string().min(1, "COGNITO_CLIENT_ID is required"),

	AWS_REGION: z.string().min(1, "AWS_REGION is required"),
	AWS_ACCESS_KEY_ID: z.string().min(1, "AWS_ACCESS_KEY_ID is required"),
	AWS_SECRET_ACCESS_KEY: z.string().min(1, "AWS_SECRET_ACCESS_KEY is required"),
	S3_BUCKET: z.string().min(1, "S3_BUCKET is required"),
});

function loadEnv() {
	const parsed = EnvSchema.safeParse(process.env);
	if (!parsed.success) {
		const issues = parsed.error.issues
			.map((i) => `  - ${i.path.join(".")}: ${i.message}`)
			.join("\n");
		console.error(`Invalid environment configuration:\n${issues}`);
		process.exit(1);
	}
	return parsed.data;
}

export const env = loadEnv();
