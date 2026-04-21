import { randomUUID } from "node:crypto";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3Client, S3_BUCKET } from "../config/aws.js";
import { ApiError } from "../utils/ApiError.js";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const PUT_URL_TTL = 60;
const GET_URL_TTL = 300;

function sanitizeFilename(name) {
	const base = path.basename(name ?? "");
	const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80);
	return cleaned || "upload";
}

export const s3Service = {
	validateUpload({ contentType, size }) {
		if (!ALLOWED_TYPES.has(contentType)) {
			throw ApiError.badRequest(
				"UNSUPPORTED_TYPE",
				`Content type ${contentType} not allowed`,
			);
		}
		if (typeof size !== "number" || size <= 0 || size > MAX_BYTES) {
			throw ApiError.badRequest(
				"FILE_TOO_LARGE",
				`File size must be between 1 and ${MAX_BYTES} bytes`,
			);
		}
	},

	async createPresignedPutUrl({ userId, filename, contentType, size }) {
		this.validateUpload({ contentType, size });
		const objectKey = `receipts/${userId}/${randomUUID()}-${sanitizeFilename(filename)}`;
		const command = new PutObjectCommand({
			Bucket: S3_BUCKET,
			Key: objectKey,
			ContentType: contentType,
			ContentLength: size,
		});
		const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: PUT_URL_TTL });
		return { uploadUrl, objectKey, expiresIn: PUT_URL_TTL };
	},

	async createPresignedGetUrl(key) {
		if (!key) return null;
		const command = new GetObjectCommand({ Bucket: S3_BUCKET, Key: key });
		return getSignedUrl(s3Client, command, { expiresIn: GET_URL_TTL });
	},

	async deleteObject(key) {
		if (!key) return;
		await s3Client.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: key }));
	},
};
