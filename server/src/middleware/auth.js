import jwt from "jsonwebtoken";
import { jwksClient, cognito } from "../config/aws.js";
import { ApiError } from "../utils/ApiError.js";

function getSigningKey(kid) {
	return new Promise((resolve, reject) => {
		jwksClient.getSigningKey(kid, (err, key) => {
			if (err) reject(err);
			else resolve(key.getPublicKey());
		});
	});
}

async function verifyToken(token) {
	const decodedHeader = jwt.decode(token, { complete: true });
	if (!decodedHeader?.header?.kid) {
		throw ApiError.unauthorized("Malformed token header");
	}

	const publicKey = await getSigningKey(decodedHeader.header.kid);

	const payload = jwt.verify(token, publicKey, {
		algorithms: ["RS256"],
		issuer: cognito.issuer,
		audience: cognito.clientId,
	});

	if (payload.token_use !== "id") {
		throw ApiError.unauthorized("Expected ID token");
	}

	return payload;
}

export function requireAuth(verify = verifyToken) {
	return async function authMiddleware(req, _res, next) {
		try {
			const header = req.headers.authorization ?? req.headers.Authorization;
			if (!header || !header.startsWith("Bearer ")) {
				throw ApiError.unauthorized("Missing Authorization header");
			}
			const token = header.slice("Bearer ".length).trim();
			if (!token) throw ApiError.unauthorized("Empty bearer token");

			const payload = await verify(token);
			req.user = {
				sub: payload.sub,
				email: payload.email,
				username: payload["cognito:username"],
			};
			next();
		} catch (err) {
			next(err);
		}
	};
}
