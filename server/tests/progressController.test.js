import test from 'node:test';
import assert from 'node:assert/strict';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Lesson from '../models/Lesson.js';
import Progress from '../models/Progress.js';
import StudyTime from '../models/StudyTime.js';
import { completeLesson, recordStudyTime } from '../controllers/progressController.js';

const responseStub = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test('active study time is server-counted and idle gaps are not accumulated', async (context) => {
  const originalMethods = {
    courseFindById: Course.findById,
    lessonFindById: Lesson.findById,
    studyTimeFindOneAndUpdate: StudyTime.findOneAndUpdate,
  };
  const record = {
    seconds: 60,
    lastHeartbeatAt: new Date(Date.now() - 30_000),
    async save() {},
  };
  Course.findById = async () => ({ _id: 'course-1', isPublished: true, isPremium: false });
  Lesson.findById = async () => ({ _id: 'lesson-1', courseId: 'course-1', isPublished: true, isPreview: false });
  StudyTime.findOneAndUpdate = async () => record;
  context.after(() => {
    Course.findById = originalMethods.courseFindById;
    Lesson.findById = originalMethods.lessonFindById;
    StudyTime.findOneAndUpdate = originalMethods.studyTimeFindOneAndUpdate;
  });

  const response = responseStub();
  await recordStudyTime({
    user: { _id: 'student-1', role: 'student' },
    params: { lessonId: 'lesson-1' },
    body: { action: 'heartbeat' },
  }, response, (error) => { throw error; });
  assert.ok(response.body.addedSeconds >= 20 && response.body.addedSeconds <= 60);
  assert.ok(response.body.seconds > 60);

  record.lastHeartbeatAt = new Date(Date.now() - 120_000);
  const idleResponse = responseStub();
  await recordStudyTime({
    user: { _id: 'student-1', role: 'student' },
    params: { lessonId: 'lesson-1' },
    body: { action: 'heartbeat' },
  }, idleResponse, (error) => { throw error; });
  assert.equal(idleResponse.body.addedSeconds, 0);
});

test('lesson completion refuses private-course access without enrollment', async (context) => {
  const originalMethods = {
    courseFindById: Course.findById,
    lessonFindById: Lesson.findById,
    enrollmentExists: Enrollment.exists,
    progressFindOneAndUpdate: Progress.findOneAndUpdate,
  };
  Course.findById = async () => ({ _id: 'private-course', isPublished: true, isPremium: true });
  Lesson.findById = async () => ({ _id: 'private-lesson', courseId: 'private-course', isPublished: true, isPreview: false });
  Enrollment.exists = async () => false;
  Progress.findOneAndUpdate = async () => { throw new Error('Must not create progress for locked content'); };
  context.after(() => {
    Course.findById = originalMethods.courseFindById;
    Lesson.findById = originalMethods.lessonFindById;
    Enrollment.exists = originalMethods.enrollmentExists;
    Progress.findOneAndUpdate = originalMethods.progressFindOneAndUpdate;
  });

  const response = responseStub();
  await completeLesson({
    user: { _id: 'student-1', role: 'student' },
    params: { lessonId: 'private-lesson' },
  }, response, (error) => { throw error; });
  assert.equal(response.statusCode, 403);
});
