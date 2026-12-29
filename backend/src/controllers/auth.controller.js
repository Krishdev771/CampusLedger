import { env } from '../config/env.js';
import * as auth from '../services/auth.service.js';

const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: env.cookieSecure, path: '/' };

export async function login(req, res) {
  const { token, user } = await auth.login(req.valid.body.email, req.valid.body.password);
  res.cookie(auth.SESSION_COOKIE, token, { ...cookieOptions, maxAge: env.sessionHours * 3600 * 1000 });
  res.json({ user });
}

export async function logout(req, res) {
  await auth.logout(req.sessionToken);
  res.clearCookie(auth.SESSION_COOKIE, cookieOptions).status(204).end();
}

export const me = (req, res) => res.json({ user: req.user });

export async function changePassword(req, res) {
  await auth.changePassword(req.user.id, req.sessionToken, req.valid.body.currentPassword, req.valid.body.newPassword);
  res.status(204).end();
}
