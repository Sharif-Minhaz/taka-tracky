import { clearTokens, getValidIdToken } from "./auth";

const API_URL = import.meta.env.VITE_API_URL as string;

export class ApiError extends Error {
	status: number;
	code: string;
	fields?: Array<{ path: string; message: string }>;

	constructor(
		status: number,
		code: string,
		message: string,
		fields?: Array<{ path: string; message: string }>,
	) {
		super(message);
		this.status = status;
		this.code = code;
		this.fields = fields;
	}
}

type ApiFetchOptions = RequestInit & {
	skipAuth?: boolean;
};

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
	const { skipAuth, headers, ...rest } = options;
	const finalHeaders = new Headers(headers);

	if (!skipAuth) {
		const idToken = await getValidIdToken();
		if (!idToken) {
			clearTokens();
			window.location.assign("/login");
			throw new ApiError(401, "UNAUTHENTICATED", "No valid session");
		}
		finalHeaders.set("Authorization", `Bearer ${idToken}`);
	}

	if (rest.body && !finalHeaders.has("Content-Type")) {
		finalHeaders.set("Content-Type", "application/json");
	}

	const response = await fetch(`${API_URL}${path}`, { ...rest, headers: finalHeaders });

	if (response.status === 401) {
		clearTokens();
		window.location.assign("/login");
		throw new ApiError(401, "UNAUTHENTICATED", "Session expired");
	}

	const text = await response.text();
	const payload = text ? (JSON.parse(text) as { data?: T; error?: { code: string; message: string; fields?: Array<{ path: string; message: string }> } }) : {};

	if (!response.ok) {
		const err = payload.error ?? { code: "UNKNOWN", message: response.statusText };
		throw new ApiError(response.status, err.code, err.message, err.fields);
	}

	return payload.data as T;
}
