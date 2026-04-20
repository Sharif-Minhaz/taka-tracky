import { Routes, Route, Navigate } from "react-router";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Login } from "./pages/Login";
import { AuthCallback } from "./pages/AuthCallback";
import { Dashboard } from "./pages/Dashboard";
import { ExpenseEdit } from "./pages/ExpenseEdit";
import { ExpenseDetails } from "./pages/ExpenseDetails";

export function App() {
	return (
		<Routes>
			<Route path="/login" element={<Login />} />
			<Route path="/auth/callback" element={<AuthCallback />} />

			<Route element={<ProtectedRoute />}>
				<Route path="/" element={<Dashboard />} />
				<Route path="/expenses/new" element={<ExpenseEdit mode="create" />} />
				<Route path="/expenses/:id" element={<ExpenseDetails />} />
				<Route path="/expenses/:id/edit" element={<ExpenseEdit mode="edit" />} />
			</Route>

			<Route path="*" element={<Navigate to="/" replace />} />
		</Routes>
	);
}
