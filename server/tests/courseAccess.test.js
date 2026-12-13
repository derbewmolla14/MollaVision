import test from 'node:test';
import assert from 'node:assert/strict';
import Enrollment from '../models/Enrollment.js';
import { canAccessCourse, canAccessLesson } from '../utils/access.js';

test('premium access is scoped to an approved course enrollment', async (context) => {
  const originalExists = Enrollment.exists;
  const enrollments = new Set(['student-1:html']);
  Enrollment.exists = async ({ userId, courseId }) => enrollments.has(`${userId}:${courseId}`);
  context.after(() => { Enrollment.exists = originalExists; });

  const premiumCourse = { _id: 'html', isPremium: true };
  const otherPremiumCourse = { _id: 'javascript', isPremium: true };
  const legacyPremiumUser = { _id: 'student-1', isPremium: true, role: 'student' };

  assert.equal(await canAccessCourse(legacyPremiumUser, premiumCourse), true);
  assert.equal(await canAccessCourse(legacyPremiumUser, otherPremiumCourse), false);
  assert.equal(await canAccessCourse(null, premiumCourse), false);
  assert.equal(await canAccessCourse(legacyPremiumUser, null), false);
  assert.equal(await canAccessCourse(null, { _id: 'css', isPremium: false }), true);
  assert.equal(await canAccessCourse({ role: 'admin' }, otherPremiumCourse), true);

  assert.equal(await canAccessLesson(
    legacyPremiumUser,
    { courseId: 'javascript', isPremium: false, isPreview: false },
    otherPremiumCourse
  ), false);
  assert.equal(await canAccessLesson(
    legacyPremiumUser,
    { courseId: 'html', isPremium: false, isPreview: false },
    premiumCourse
  ), true);
});
