const COGNITO_DOMAIN = import.meta.env.VITE_COGNITO_DOMAIN as string;
const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID as string;
const REDIRECT_URI = import.meta.env.VITE_REDIRECT_URI as string;
const LOGOUT_REDIRECT_URI =
	(import.meta.env.VITE_LOGOUT_REDIRECT_URI as string | undefined) ??
	`${window.location.origin}/login`;
const SCOPES =
	(import.meta.env.VITE_COGNITO_SCOPES as string | undefined) ??
	"openid email profile";

const STORAGE_KEY = "taka-tracky:tokens";
const PKCE_VERIFIER_KEY = "taka-tracky:pkce-verifier";
const PKCE_STATE_KEY = "taka-tracky:pkce-state";

export type TokenBundle = {
	idToken: string;
	accessToken: string;
	refreshToken?: string;
	expiresAt: number;
};

function base64UrlEncode(bytes: Uint8Array): string {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomString(byteLength = 32): string {
	const bytes = new Uint8Array(byteLength);
	crypto.getRandomValues(bytes);
	return base64UrlEncode(bytes);
}

async function sha256Challenge(verifier: string): Promise<string> {
	const buffer = new TextEncoder().encode(verifier);
	const digest = await crypto.subtle.digest("SHA-256", buffer);
	return base64UrlEncode(new Uint8Array(digest));
}

function requireConfig(): void {
	if (!COGNITO_DOMAIN || !CLIENT_ID || !REDIRECT_URI) {
		throw new Error(
			"Cognito is not configured. Set VITE_COGNITO_DOMAIN, VITE_COGNITO_CLIENT_ID, VITE_REDIRECT_URI.",
		);
	}
}

export async function buildLoginUrl(): Promise<string> {
	requireConfig();
	const verifier = randomString(32);
	const challenge = await sha256Challenge(verifier);
	const state = randomString(16);

	sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
	sessionStorage.setItem(PKCE_STATE_KEY, state);

	const params = new URLSearchParams({
		client_id: CLIENT_ID,
		response_type: "code",
		scope: SCOPES,
		redirect_uri: REDIRECT_URI,
		state,
		code_challenge: challenge,
		code_challenge_method: "S256",
	});

	return `${COGNITO_DOMAIN}/login?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string, state: string): Promise<TokenBundle> {
	requireConfig();
	const savedState = sessionStorage.getItem(PKCE_STATE_KEY);
	const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);
	if (!savedState || savedState !== state) {
		throw new Error("Invalid OAuth state");
	}
	if (!verifier) {
		throw new Error("Missing PKCE verifier");
	}

	const body = new URLSearchParams({
		grant_type: "authorization_code",
		client_id: CLIENT_ID,
		code,
		redirect_uri: REDIRECT_URI,
		code_verifier: verifier,
	});

	const response = await fetch(`${COGNITO_DOMAIN}/oauth2/token`, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body,
	});

	if (!response.ok) {
		const text = await response.text();
		throw new Error(`Token exchange failed: ${response.status} ${text}`);
	}

	const payload = (await response.json()) as {
		id_token: string;
		access_token: string;
		refresh_token?: string;
		expires_in: number;
	};

	const tokens: TokenBundle = {
		idToken: payload.id_token,
		accessToken: payload.access_token,
		refreshToken: payload.refresh_token,
		expiresAt: Date.now() + payload.expires_in * 1000,
	};

	saveTokens(tokens);
	sessionStorage.removeItem(PKCE_VERIFIER_KEY);
	sessionStorage.removeItem(PKCE_STATE_KEY);
	return tokens;
}

export async function refreshTokens(): Promise<TokenBundle | null> {
	const existing = loadTokens();
	if (!existing?.refreshToken) return null;

	const body = new URLSearchParams({
		grant_type: "refresh_token",
		client_id: CLIENT_ID,
		refresh_token: existing.refreshToken,
	});

	const response = await fetch(`${COGNITO_DOMAIN}/oauth2/token`, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body,
	});

	if (!response.ok) {
		clearTokens();
		return null;
	}

	const payload = (await response.json()) as {
		id_token: string;
		access_token: string;
		expires_in: number;
	};

	const refreshed: TokenBundle = {
		idToken: payload.id_token,
		accessToken: payload.access_token,
		refreshToken: existing.refreshToken,
		expiresAt: Date.now() + payload.expires_in * 1000,
	};
	saveTokens(refreshed);
	return refreshed;
}

export function loadTokens(): TokenBundle | null {
	const raw = localStorage.getItem(STORAGE_KEY);
	if (!raw) return null;
	try {
		return JSON.parse(raw) as TokenBundle;
	} catch {
		return null;
	}
}

function saveTokens(tokens: TokenBundle): void {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
}

export function clearTokens(): void {
	localStorage.removeItem(STORAGE_KEY);
	sessionStorage.removeItem(PKCE_VERIFIER_KEY);
	sessionStorage.removeItem(PKCE_STATE_KEY);
}

export function isAuthenticated(): boolean {
	const tokens = loadTokens();
	return !!tokens && tokens.expiresAt - 5_000 > Date.now();
}

export async function getValidIdToken(): Promise<string | null> {
	const tokens = loadTokens();
	if (!tokens) return null;
	if (tokens.expiresAt - 5_000 > Date.now()) return tokens.idToken;
	const refreshed = await refreshTokens();
	return refreshed?.idToken ?? null;
}

type IdTokenPayload = {
	sub: string;
	email?: string;
	"cognito:username"?: string;
};

// Sample idToken (3 base64url parts joined by "."):
//   eyJhbGciOiJSUzI1NiIsImtpZCI6ImFiYzEyMyJ9.eyJzdWIiOiJ1c2VyLTEyMyIsImVtYWlsIjoidXNlckBleGFtcGxlLmNvbSIsImNvZ25pdG86dXNlcm5hbWUiOiJ1c2VyMTIzIiwiZXhwIjoxNzQ1ODAwMDAwfQ.signature
// Decoded payload (parts[1]):
//   { "sub": "user-123", "email": "user@example.com", "cognito:username": "user123", "exp": 1745800000 }
export function decodeIdToken(idToken: string): IdTokenPayload | null {
	const parts = idToken.split(".");
	if (parts.length < 2) return null;
	try {
		// in:  "eyJhbGciOi-JIUzI1NiJ9_abc"
		// out: "eyJhbGciOi+JIUzI1NiJ9/abc" (- → +, _ → /)
		const padded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
		// in:  "eyJzdWIiOiJ1c2VyLTEyMyJ9"  (len 24, % 4 = 0, no padding added)
		// in:  "eyJzdWIiOiJ1MTIzIn0"      (len 19, % 4 = 3, append "=" → len 20)
		// out: '{"sub":"user-123"}'       (atob decodes base64 to raw JSON string)
		const json = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
		return JSON.parse(json) as IdTokenPayload;
	} catch {
		return null;
	}
}

export function logoutRedirect(): string {
	requireConfig();
	clearTokens();
	const params = new URLSearchParams({
		client_id: CLIENT_ID,
		logout_uri: LOGOUT_REDIRECT_URI,
	});
	return `${COGNITO_DOMAIN}/logout?${params.toString()}`;
}
