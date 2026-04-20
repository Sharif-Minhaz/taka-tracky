import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
	buildLoginUrl,
	clearTokens,
	decodeIdToken,
	isAuthenticated,
	loadTokens,
	logoutRedirect,
} from "../lib/auth";

type AuthUser = {
	sub: string;
	email?: string;
	username?: string;
};

type AuthState = {
	user: AuthUser | null;
	authenticated: boolean;
	loading: boolean;
};

function readUser(): AuthUser | null {
	const tokens = loadTokens();
	if (!tokens) return null;
	const payload = decodeIdToken(tokens.idToken);
	if (!payload) return null;
	return {
		sub: payload.sub,
		email: payload.email,
		username: payload["cognito:username"],
	};
}

export function useAuth() {
	const navigate = useNavigate();
	const [state, setState] = useState<AuthState>(() => ({
		user: readUser(),
		authenticated: isAuthenticated(),
		loading: false,
	}));

	useEffect(() => {
		function sync() {
			setState({
				user: readUser(),
				authenticated: isAuthenticated(),
				loading: false,
			});
		}
		window.addEventListener("storage", sync);
		return () => window.removeEventListener("storage", sync);
	}, []);

	const loginRedirect = useCallback(async () => {
		const url = await buildLoginUrl();
		window.location.assign(url);
	}, []);

	const logout = useCallback(() => {
		const url = logoutRedirect();
		clearTokens();
		window.location.assign(url);
	}, []);

	const goLogin = useCallback(() => {
		navigate("/login", { replace: true });
	}, [navigate]);

	return { ...state, loginRedirect, logout, goLogin };
}
