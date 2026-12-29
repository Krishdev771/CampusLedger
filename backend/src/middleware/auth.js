import { findUserByToken, SESSION_COOKIE } from '../services/auth.service.js';
import { forbidden, unauthorised } from '../utils/errors.js';

/** Loads the signed-in user from the session cookie. Reads the database every
 *  time, so deactivating an account takes effect immediately. */
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE];
  const user = token ? await findUserByToken(token) : null;
  if (!user) throw unauthorised();
  req.user = user;
  req.sessionToken = token;
  next();
}

export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw forbidden();
  next();
};

/** CSRF defence, alongside the SameSite cookie: other sites cannot send this
 *  custom header without a CORS preflight, which this API never approves. */
export function requireAppHeader(req, res, next) {
  const readOnly = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (!readOnly && req.get('X-Requested-With') !== 'CampusLedger') {
    throw forbidden('The request did not come from the CampusLedger application.');
  }
  next();
}
