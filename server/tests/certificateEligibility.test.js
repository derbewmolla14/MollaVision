import test from 'node:test';
import assert from 'node:assert/strict';
import CertificateRevocation from '../models/CertificateRevocation.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Lesson from '../models/Lesson.js';
import Practice from '../models/Practice.js';
import PracticeSubmission from '../models/PracticeSubmission.js';
import Progress from '../models/Progress.js';
import StudyTime from '../models/StudyTime.js';
import { getCertificateOverviews } from '../services/certificateEligibilityService.js';

const queryFor = (value) => ({
  select() { return this; },
  sort() { return this; },
  limit() { return this; },
  then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
});

test('individual and Full-Stack certificates require time, completion, access, and passing exams', async (context) => {
  const slugs = ['html', 'css', 'javascript', 'react', 'nodejs', 'mongodb', 'postgresql'];
  const courses = slugs.map((slug) => ({
    _id: `course-${slug}`,
    slug,
    title: slug,
    isPremium: slug === 'react',
    requiredTimeMinutes: slug === 'html' ? 2 : 1,
    moduleTimeRequirements: [{ module: 'Core', requiredMinutes: 1 }],
  }));
  const lessons = courses.map((course) => ({
    _id: `lesson-${course.slug}`,
    courseId: course._id,
    module: 'Core',
  }));
  const exams = courses.map((course) => ({
    _id: `exam-${course.slug}`,
    courseId: course._id,
    title: `${course.title} Final Exam`,
  }));
  const submissions = exams.map((exam) => ({
    practiceId: exam._id,
    userId: 'student-1',
    percentage: exam.courseId === 'course-html' ? 59 : 60,
    bestPercentage: exam.courseId === 'course-html' ? 59 : 60,
    attempts: 1,
  }));
  const studyRecords = lessons.map((lesson) => ({
    userId: 'student-1',
    courseId: lesson.courseId,
    lessonId: lesson._id,
    seconds: lesson.courseId === 'course-html' ? 119 : 60,
  }));
  const enrollments = [];
  const revocations = [];
  const progress = courses.map((course, index) => ({
    userId: 'student-1',
    courseId: course._id,
    completedLessons: [lessons[index]._id],
  }));

  const originals = {
    courseFind: Course.find,
    lessonFind: Lesson.find,
    progressFind: Progress.find,
    studyFind: StudyTime.find,
    practiceFind: Practice.find,
    enrollmentFind: Enrollment.find,
    revocationFind: CertificateRevocation.find,
    submissionFind: PracticeSubmission.find,
  };
  Course.find = () => queryFor(courses);
  Lesson.find = () => queryFor(lessons);
  Progress.find = () => queryFor(progress);
  StudyTime.find = () => queryFor(studyRecords);
  Practice.find = () => queryFor(exams);
  Enrollment.find = () => queryFor(enrollments);
  CertificateRevocation.find = () => queryFor(revocations);
  PracticeSubmission.find = () => queryFor(submissions);
  context.after(() => {
    Course.find = originals.courseFind;
    Lesson.find = originals.lessonFind;
    Progress.find = originals.progressFind;
    StudyTime.find = originals.studyFind;
    Practice.find = originals.practiceFind;
    Enrollment.find = originals.enrollmentFind;
    CertificateRevocation.find = originals.revocationFind;
    PracticeSubmission.find = originals.submissionFind;
  });

  let overview = (await getCertificateOverviews(['student-1'])).get('student-1');
  assert.equal(overview.courses.find((item) => item.slug === 'html').eligible, false);
  assert.match(overview.courses.find((item) => item.slug === 'html').reasons.join(' '), /at least 60%/);
  assert.equal(overview.courses.find((item) => item.slug === 'react').eligible, false);
  assert.match(overview.courses.find((item) => item.slug === 'react').reasons.join(' '), /upgrade/);
  assert.equal(overview.fullStack.eligible, false);

  submissions.find((item) => item.practiceId === 'exam-html').bestPercentage = 60;
  studyRecords.find((item) => item.courseId === 'course-html').seconds = 120;
  enrollments.push({ userId: 'student-1', courseId: 'course-react', accessType: 'premium' });
  overview = (await getCertificateOverviews(['student-1'])).get('student-1');

  assert.equal(overview.courses.find((item) => item.slug === 'html').eligible, true);
  assert.equal(overview.courses.find((item) => item.slug === 'react').eligible, true);
  assert.equal(overview.courses.find((item) => item.slug === 'postgresql').eligible, true);
  assert.equal(overview.fullStack.eligible, true);

  revocations.push({
    userId: 'student-1',
    certificateKey: 'course:course-html',
    revoked: true,
    reason: 'Admin review',
  });
  overview = (await getCertificateOverviews(['student-1'])).get('student-1');
  assert.equal(overview.courses.find((item) => item.slug === 'html').systemEligible, true);
  assert.equal(overview.courses.find((item) => item.slug === 'html').eligible, false);

  revocations.push({
    userId: 'student-1',
    certificateKey: 'full-stack',
    revoked: true,
    reason: 'Admin review',
  });
  overview = (await getCertificateOverviews(['student-1'])).get('student-1');
  assert.equal(overview.fullStack.systemEligible, true);
  assert.equal(overview.fullStack.eligible, false);
});
