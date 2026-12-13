import Course from '../models/Course.js';
import Practice from '../models/Practice.js';
import PracticeSubmission from '../models/PracticeSubmission.js';
import { canAccessCourse } from '../utils/access.js';

const publicPractice = (practice, includeAnswers = false) => {
  const value = practice.toObject ? practice.toObject() : practice;
  return {
    ...value,
    questions: includeAnswers ? value.questions : value.questions.map(({ correctAnswer, ...question }) => question),
  };
};

const validatePractice = (body) => {
  if (!body.title?.trim() || !body.description?.trim() || !body.chapter?.trim() || !body.courseId) return 'Title, description, course, and chapter are required';
  if (!Array.isArray(body.questions) || body.questions.length === 0) return 'At least one question is required';
  if (body.questions.some((question) => !question.prompt?.trim() || !question.correctAnswer?.trim())) return 'Every question needs a prompt and correct answer';
  if (body.isFinalExam) {
    const examTypes = new Set(['multiple-choice', 'true-false']);
    if (body.questions.some((question) => !examTypes.has(question.type))) {
      return 'Final exams may only use automatically graded multiple-choice or true/false questions.';
    }
    if (body.questions.some((question) => (
      question.type === 'multiple-choice'
      && (!Array.isArray(question.options) || question.options.length < 2
        || !question.options.some((option) => option.text?.trim().toLowerCase() === question.correctAnswer.trim().toLowerCase()))
    ))) {
      return 'Each multiple-choice final exam question needs at least two options and a correct answer matching one option.';
    }
    if (body.questions.some((question) => (
      question.type === 'true-false' && !['true', 'false'].includes(question.correctAnswer.trim().toLowerCase())
    ))) {
      return 'True/false final exam answers must be either true or false.';
    }
  }
  return null;
};

export const listPractices = async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { isPublished: true };
    if (req.query.courseId) filter.courseId = req.query.courseId;
    if (req.query.chapter) filter.chapter = req.query.chapter;
    const practices = await Practice.find(filter).populate('courseId', 'title slug isPremium isPublished').sort({ createdAt: -1 });
    const availablePractices = req.user.role === 'admin' ? practices : await Promise.all(
      practices.map(async (practice) => (
        practice.courseId?.isPublished && await canAccessCourse(req.user, practice.courseId) ? practice : null
      ))
    );
    res.json({ practices: availablePractices.filter(Boolean).map((practice) => publicPractice(practice, req.user.role === 'admin')) });
  } catch (error) {
    next(error);
  }
};

export const getPractice = async (req, res, next) => {
  try {
    const practice = await Practice.findById(req.params.practiceId).populate('courseId', 'title slug isPremium isPublished');
    if (!practice || (!practice.isPublished && req.user.role !== 'admin')) return res.status(404).json({ message: 'Practice not found' });
    if (req.user.role !== 'admin' && (
      !practice.courseId?.isPublished || !await canAccessCourse(req.user, practice.courseId)
    )) return res.status(403).json({ message: 'Course access is required to view this practice.' });
    const submission = await PracticeSubmission.findOne({ practiceId: practice._id, userId: req.user._id }).select('-answers');
    const submissionData = submission?.toObject ? submission.toObject() : submission;
    if (practice.isFinalExam && submissionData) {
      submissionData.bestPercentage = Math.max(
        Number(submissionData.bestPercentage || 0),
        Number(submissionData.percentage || 0)
      );
      submissionData.attempts = Math.max(1, Number(submissionData.attempts || 0));
    }
    res.json({ practice: publicPractice(practice, req.user.role === 'admin'), submission: submissionData });
  } catch (error) {
    next(error);
  }
};

export const createPractice = async (req, res, next) => {
  try {
    const validationError = validatePractice(req.body);
    if (validationError) return res.status(400).json({ message: validationError });
    if (!await Course.exists({ _id: req.body.courseId })) return res.status(404).json({ message: 'Course not found' });
    const practice = await Practice.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json({ practice: publicPractice(practice, true) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'This course already has a final exam.' });
    next(error);
  }
};

export const updatePractice = async (req, res, next) => {
  try {
    const validationError = validatePractice(req.body);
    if (validationError) return res.status(400).json({ message: validationError });
    const practice = await Practice.findByIdAndUpdate(req.params.practiceId, req.body, { new: true, runValidators: true });
    if (!practice) return res.status(404).json({ message: 'Practice not found' });
    res.json({ practice: publicPractice(practice, true) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'This course already has a final exam.' });
    next(error);
  }
};

export const deletePractice = async (req, res, next) => {
  try {
    const practice = await Practice.findByIdAndDelete(req.params.practiceId);
    if (!practice) return res.status(404).json({ message: 'Practice not found' });
    await PracticeSubmission.deleteMany({ practiceId: practice._id });
    res.json({ message: 'Practice deleted' });
  } catch (error) {
    next(error);
  }
};

export const submitPractice = async (req, res, next) => {
  try {
    const practice = await Practice.findOne({ _id: req.params.practiceId, isPublished: true });
    if (!practice) return res.status(404).json({ message: 'Practice not found' });
    if (!Array.isArray(req.body.answers)) return res.status(400).json({ message: 'Answers must be an array' });
    if (practice.isFinalExam && practice.questions.some((question) => (
      !['multiple-choice', 'true-false'].includes(question.type)
    ))) {
      return res.status(409).json({ message: 'This final exam is not configured for automatic grading.' });
    }
    const course = await Course.findById(practice.courseId);
    if (!course || (!course.isPublished && req.user.role !== 'admin') || !await canAccessCourse(req.user, course)) {
      return res.status(403).json({ message: 'Course access is required before taking this exam.' });
    }

    const answers = practice.questions.map((question) => {
      const submitted = req.body.answers.find((item) => item.questionId === question._id.toString());
      return { questionId: question._id, answer: String(submitted?.answer || '').trim() };
    });
    const autoGradableTypes = new Set(['multiple-choice', 'true-false', 'fill-blank']);
    const score = practice.questions.reduce((total, question, index) => (
      total + (autoGradableTypes.has(question.type) && answers[index].answer.toLowerCase() === question.correctAnswer.trim().toLowerCase() ? question.marks : 0)
    ), 0);
    const totalMarks = practice.questions.reduce((total, question) => total + question.marks, 0);
    const percentage = totalMarks ? (score / totalMarks) * 100 : 0;
    const hasManualQuestions = practice.questions.some((question) => !autoGradableTypes.has(question.type));
    const submission = await PracticeSubmission.findOneAndUpdate(
      { practiceId: practice._id, userId: req.user._id },
      {
        $set: {
          answers,
          score,
          totalMarks,
          percentage,
          submittedAt: new Date(),
          status: hasManualQuestions ? 'submitted' : 'graded',
        },
        $inc: { attempts: 1 },
        $max: {
          bestScore: score,
          bestTotalMarks: totalMarks,
          bestPercentage: percentage,
        },
        $setOnInsert: { practiceId: practice._id, userId: req.user._id },
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.json({ message: 'Practice submitted successfully', submission: { score: submission.score, totalMarks: submission.totalMarks, percentage: submission.percentage, bestScore: submission.bestScore, bestTotalMarks: submission.bestTotalMarks, bestPercentage: submission.bestPercentage, attempts: submission.attempts, status: submission.status, submittedAt: submission.submittedAt } });
  } catch (error) {
    next(error);
  }
};

export const listMySubmissions = async (req, res, next) => {
  try {
    const submissions = await PracticeSubmission.find({ userId: req.user._id }).populate('practiceId', 'title chapter').sort({ submittedAt: -1 });
    res.json({ submissions });
  } catch (error) {
    next(error);
  }
};