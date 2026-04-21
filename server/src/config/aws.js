import { S3Client } from "@aws-sdk/client-s3";
import { JwksClient } from "jwks-rsa";
import { env } from "./env.js";

export const s3Client = new S3Client({
	region: env.AWS_REGION,
	credentials: {
		accessKeyId: env.AWS_ACCESS_KEY_ID,
		secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
	},
	requestChecksumCalculation: "WHEN_REQUIRED",
	responseChecksumValidation: "WHEN_REQUIRED",
});

export const S3_BUCKET = env.S3_BUCKET;

const jwksUri = `https://cognito-idp.${env.COGNITO_REGION}.amazonaws.com/${env.COGNITO_USER_POOL_ID}/.well-known/jwks.json`;

export const jwksClient = new JwksClient({
	jwksUri,
	cache: true,
	cacheMaxEntries: 5,
	cacheMaxAge: 10 * 60 * 1000,
	rateLimit: true,
	jwksRequestsPerMinute: 10,
});

export const cognito = {
	region: env.COGNITO_REGION,
	userPoolId: env.COGNITO_USER_POOL_ID,
	clientId: env.COGNITO_CLIENT_ID,
	issuer: `https://cognito-idp.${env.COGNITO_REGION}.amazonaws.com/${env.COGNITO_USER_POOL_ID}`,
};
