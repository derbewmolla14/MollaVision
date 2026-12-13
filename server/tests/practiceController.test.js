import test from 'node:test';
import assert from 'node:assert/strict';
import Course from '../models/Course.js';
import Practice from '../models/Practice.js';
import PracticeSubmission from '../models/PracticeSubmission.js';
import { submitPractice } from '../controllers/practiceController.js';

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

test('final exam submissions are auto-graded and retain the best score across retries', async (context) => {
  const originalMethods = {
    courseFindById: Course.findById,
    practiceFindOne: Practice.findOne,
    submissionFindOneAndUpdate: PracticeSubmission.findOneAndUpdate,
  };
  const practice = {
    _id: 'exam-1',
    courseId: 'course-1',
    isFinalExam: true,
    questions: [
      { _id: 'question-1', type: 'multiple-choice', correctAnswer: 'a', marks: 59 },
      { _id: 'question-2', type: 'true-false', correctAnswer: 'true', marks: 1 },
      { _id: 'question-3', type: 'multiple-choice', correctAnswer: 'c', marks: 40 },
    ],
  };
  const submission = {
    attempts: 0,
    bestScore: 0,
    bestTotalMarks: 0,
    bestPercentage: 0,
  };
  Course.findById = async () => ({ _id: 'course-1', isPremium: false, isPublished: true });
  Practice.findOne = async () => practice;
  PracticeSubmission.findOneAndUpdate = async (_filter, update) => {
    Object.assign(submission, update.$set);
    submission.attempts += update.$inc.attempts;
    submission.bestScore = Math.max(submission.bestScore, update.$max.bestScore);
    submission.bestTotalMarks = Math.max(submission.bestTotalMarks, update.$max.bestTotalMarks);
    submission.bestPercentage = Math.max(submission.bestPercentage, update.$max.bestPercentage);
    return submission;
  };
  context.after(() => {
    Course.findById = originalMethods.courseFindById;
    Practice.findOne = originalMethods.practiceFindOne;
    PracticeSubmission.findOneAndUpdate = originalMethods.submissionFindOneAndUpdate;
  });

  const submit = async (answers) => {
    const response = responseStub();
    await submitPractice({
      params: { practiceId: 'exam-1' },
      user: { _id: 'student-1', role: 'student' },
      body: { answers },
    }, response, (error) => { throw error; });
    return response;
  };

  const passedAttempt = await submit([
    { questionId: 'question-1', answer: 'a' },
    { questionId: 'question-2', answer: 'true' },
    { questionId: 'question-3', answer: 'wrong' },
  ]);
  assert.equal(passedAttempt.body.submission.percentage, 60);
  assert.equal(passedAttempt.body.submission.bestPercentage, 60);

  const failedRetry = await submit([
    { questionId: 'question-1', answer: 'a' },
    { questionId: 'question-2', answer: 'false' },
    { questionId: 'question-3', answer: 'wrong' },
  ]);
  assert.equal(failedRetry.body.submission.percentage, 59);
  assert.equal(failedRetry.body.submission.bestPercentage, 60);
  assert.equal(failedRetry.body.submission.attempts, 2);
});
