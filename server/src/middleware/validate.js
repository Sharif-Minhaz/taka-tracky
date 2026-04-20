export function validate(schemas) {
	return function validator(req, _res, next) {
		try {
			if (schemas.body) req.body = schemas.body.parse(req.body);
			if (schemas.query) {
				const parsed = schemas.query.parse(req.query);
				req.validatedQuery = parsed;
			}
			if (schemas.params) req.params = schemas.params.parse(req.params);
			next();
		} catch (err) {
			next(err);
		}
	};
}
