export class ApiError extends Error {
	constructor(status, code, message, fields) {
		super(message);
		this.name = "ApiError";
		this.status = status;
		this.code = code;
		if (fields) this.fields = fields;
	}

	static badRequest(code, message, fields) {
		return new ApiError(400, code, message, fields);
	}

	static unauthorized(message = "Unauthenticated") {
		return new ApiError(401, "UNAUTHENTICATED", message);
	}

	static forbidden(message = "Forbidden") {
		return new ApiError(403, "FORBIDDEN", message);
	}

	static notFound(message = "Not found") {
		return new ApiError(404, "NOT_FOUND", message);
	}

	static conflict(message = "Conflict") {
		return new ApiError(409, "CONFLICT", message);
	}

	static tooManyRequests(message = "Too many requests") {
		return new ApiError(429, "RATE_LIMITED", message);
	}
}
