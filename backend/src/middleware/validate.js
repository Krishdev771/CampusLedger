import { badRequest } from '../utils/errors.js';

/** Validates request parts with Zod. Controllers read only `req.valid`. */
export const validate = (schemas) => (req, res, next) => {
  req.valid = {};
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
      const first = details[0];
      throw badRequest(first.field ? `${first.field}: ${first.message}` : first.message, 'VALIDATION_ERROR', details);
    }
    req.valid[part] = result.data;
  }
  next();
};
