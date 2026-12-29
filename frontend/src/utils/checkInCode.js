// The QR code holds a link, so a phone's own camera app can open it too. The
// code sits after "#", which browsers never send to a server or into its logs.
export const checkInLink = (token) => `${window.location.origin}/student/check-in#code=${token}`;

/** Finds the code in scanned text, or returns null for an unrelated QR code. */
export const readCheckInCode = (text) => /\/student\/check-in#code=([\w-]{20,200})$/.exec(text)?.[1] ?? null;
