// Pure decision logic: no database, no models, easy to unit test.

// The best match must beat the runner-up by this much. Otherwise two students
// look too alike to the model, and a person has to decide.
export const AMBIGUITY_MARGIN = 0.05;

export function euclideanDistance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

/** A student's distance is that of their closest enrolled sample. */
export const distanceToStudent = (descriptor, templates) =>
  Math.min(...templates.map((template) => euclideanDistance(descriptor, template)));

/**
 * Compares a face with every enrolled classmate.
 * @param {number[]} descriptor
 * @param {{studentId: number, templates: number[][]}[]} candidates
 * @param {{threshold: number, claimedStudentId?: number|null}} options
 * @returns {{outcome: 'matched'|'no_match'|'ambiguous', studentId: number|null, distance: number|null}}
 */
export function matchFace(descriptor, candidates, { threshold, claimedStudentId = null }) {
  const ranked = candidates
    .map(({ studentId, templates }) => ({ studentId, distance: distanceToStudent(descriptor, templates) }))
    .sort((a, b) => a.distance - b.distance);
  const [best, second] = ranked;

  if (!best || best.distance > threshold) {
    return { outcome: 'no_match', studentId: null, distance: best?.distance ?? null };
  }
  if (second && second.distance - best.distance < AMBIGUITY_MARGIN) {
    return { outcome: 'ambiguous', studentId: null, distance: best.distance };
  }
  // The face belongs to someone other than the student it was presented for.
  if (claimedStudentId && best.studentId !== claimedStudentId) {
    return { outcome: 'no_match', studentId: null, distance: best.distance };
  }
  return { outcome: 'matched', studentId: best.studentId, distance: best.distance };
}
