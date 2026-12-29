import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchFace } from '../src/services/face/faceMatcher.js';
import { expandOccurrences } from '../src/services/schedule.service.js';
import { percent } from '../src/utils/percent.js';
import { pool } from '../src/config/database.js';

test.after(() => pool.end());

const candidates = [
  { studentId: 1, templates: [[0, 0], [0.1, 0]] },
  { studentId: 2, templates: [[1, 0]] },
];
const threshold = 0.42;

test('matches the closest student within the threshold', () => {
  assert.equal(matchFace([0.05, 0], candidates, { threshold }).studentId, 1);
});
test('rejects a face that is not close to anyone', () => {
  assert.deepEqual(matchFace([5, 5], candidates, { threshold }).outcome, 'no_match');
});
test('rejects everything when nobody is enrolled', () => {
  assert.deepEqual(matchFace([0, 0], [], { threshold }), { outcome: 'no_match', studentId: null, distance: null });
});
test('reports two equally close students as ambiguous', () => {
  const twins = [{ studentId: 1, templates: [[0, 0]] }, { studentId: 2, templates: [[0.02, 0]] }];
  assert.equal(matchFace([0.01, 0], twins, { threshold }).outcome, 'ambiguous');
});
test('refuses a face presented for another student', () => {
  assert.equal(matchFace([0, 0], candidates, { threshold, claimedStudentId: 2 }).outcome, 'no_match');
  assert.equal(matchFace([0, 0], candidates, { threshold, claimedStudentId: 1 }).outcome, 'matched');
});
test('calculates percentages', () => {
  assert.equal(percent(2, 3), 66.7);
  assert.equal(percent(0, 4), 0);
  assert.equal(percent(0, 0), null);
});
test('expands weekly slots, skipping finished classes and other semesters', () => {
  const slot = { dayOfWeek: 1, startTime: '09:00:00', endTime: '10:00:00', semesterStart: '2026-12-01', semesterEnd: '2027-01-08' };
  const dates = (now) => expandOccurrences([slot], { today: '2026-12-29', now, days: 15 }).map((item) => item.date);
  assert.deepEqual(dates('08:00:00'), ['2026-12-29', '2027-01-05']); // the 12th is after the semester
  assert.deepEqual(dates('11:00:00'), ['2027-01-05']);
});
