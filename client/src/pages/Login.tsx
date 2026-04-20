import { useState } from "react";
import { Navigate } from "react-router";
import { useAuth } from "../hooks/useAuth";

export function Login() {
	const { authenticated, loginRedirect } = useAuth();
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	if (authenticated) {
		return <Navigate to="/" replace />;
	}

	async function handleLogin() {
		setPending(true);
		setError(null);
		try {
			await loginRedirect();
		} catch (err) {
			setPending(false);
			setError(err instanceof Error ? err.message : "Login failed");
		}
	}

	return (
		<main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
			<div className="w-full max-w-md bg-white rounded-xl shadow p-8 space-y-6">
				<div className="space-y-2 text-center">
					<h1 className="text-2xl font-semibold text-slate-900">Taka Tracky</h1>
					<p className="text-sm text-slate-500">Sign in to manage your expenses.</p>
				</div>

				<button
					type="button"
					onClick={handleLogin}
					disabled={pending}
					className="w-full rounded-md bg-slate-900 text-white py-2.5 font-medium hover:bg-slate-800 disabled:opacity-50"
				>
					{pending ? "Redirecting…" : "Sign in with Cognito"}
				</button>

				{error ? (
					<p className="text-sm text-red-600" role="alert">
						{error}
					</p>
				) : null}

				<p className="text-xs text-slate-400 text-center">
					Email/password and Google are available on the hosted login page.
				</p>
			</div>
		</main>
	);
}
