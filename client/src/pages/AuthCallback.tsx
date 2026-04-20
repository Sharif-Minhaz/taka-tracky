import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { exchangeCodeForTokens, isAuthenticated } from "../lib/auth";

export function AuthCallback() {
	const [params] = useSearchParams();
	const navigate = useNavigate();
	const [error, setError] = useState<string | null>(null);
	const ranRef = useRef(false);

	useEffect(() => {
		if (ranRef.current) return;
		ranRef.current = true;

		const code = params.get("code");
		const state = params.get("state");
		const oauthError = params.get("error");

		if (oauthError) {
			setError(params.get("error_description") ?? oauthError);
			return;
		}
		if (!code || !state) {
			if (isAuthenticated()) {
				navigate("/", { replace: true });
				return;
			}
			setError("Missing authorization code");
			return;
		}

		exchangeCodeForTokens(code, state)
			.then(() => navigate("/", { replace: true }))
			.catch((err) => {
				if (isAuthenticated()) {
					navigate("/", { replace: true });
					return;
				}
				setError(err instanceof Error ? err.message : "Authentication failed");
			});
	}, [params, navigate]);

	return (
		<main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
			<div className="bg-white rounded-xl shadow p-8 max-w-md w-full text-center space-y-4">
				{error ? (
					<>
						<h1 className="text-lg font-semibold text-red-600">Sign-in failed</h1>
						<p className="text-sm text-slate-600">{error}</p>
						<button
							type="button"
							onClick={() => navigate("/login", { replace: true })}
							className="mt-4 rounded-md bg-slate-900 text-white py-2 px-4"
						>
							Try again
						</button>
					</>
				) : (
					<>
						<h1 className="text-lg font-semibold text-slate-900">Completing sign-in…</h1>
						<p className="text-sm text-slate-500">Please wait.</p>
					</>
				)}
			</div>
		</main>
	);
}
