import { Router } from "express";

export function buildAuthRouter() {
	const router = Router();

	router.get("/me", (req, res) => {
		res.json({
			data: {
				sub: req.user.sub,
				email: req.user.email,
				username: req.user.username,
			},
		});
	});

	return router;
}
