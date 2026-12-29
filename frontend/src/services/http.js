import axios from 'axios';

export const SIGNED_OUT_EVENT = 'campusledger:signed-out';

export const http = axios.create({
  baseURL: '/api',
  headers: { 'X-Requested-With': 'CampusLedger' }, // required by the API as CSRF protection
});

// Every failure becomes an Error with a readable message and a code.
http.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const body = error.response?.data?.error;
    const message = body?.message ?? (error.response ? 'The server could not complete the request.' : 'Cannot reach the server. Check your connection.');
    if (body?.code === 'UNAUTHORISED') window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
    return Promise.reject(Object.assign(new Error(message), { code: body?.code, details: body?.details }));
  },
);

/** Sends a camera frame, with optional extra form fields. */
export function postImage(url, blob, fields = {}) {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  form.append('image', blob, 'capture.jpg');
  return http.post(url, form);
}
