/** Attendance percentage to one decimal, or null when no class was held. */
export const percent = (present, total) => (total ? Math.round((present / total) * 1000) / 10 : null);
