import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Lesson from '../models/Lesson.js';
import User from '../models/User.js';
import Practice from '../models/Practice.js';
import PracticeSubmission from '../models/PracticeSubmission.js';
import Chapter from '../models/Chapter.js';
import Progress from '../models/Progress.js';

const isBootstrapAdmin = (user) => (
  Boolean(process.env.ADMIN_EMAIL)
  && user?.email?.toLowerCase() === process.env.ADMIN_EMAIL.trim().toLowerCase()
);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const canManageTarget = (req, target) => (
  (target.role !== 'admin' && target.email.toLowerCase() !== process.env.ADMIN_EMAIL?.trim().toLowerCase())
  || isBootstrapAdmin(req.user)
);

const getUserFields = () => 'name email role status profileImage enrolledCourses createdAt updatedAt';

export const getStatistics = async (req, res, next) => {
  try {
    const [totalUsers, totalStudents, totalAdmins, totalCourses, totalChapters, freeCourses, premiumCourses, totalLessons, totalEnrollments, totalPractices, totalSubmissions, activeUsers, inactiveUsers, recentRegistrations, recentUpdatedAccounts, recentSubmissions, recentCourses] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'admin' }),
      Course.countDocuments(),
      Chapter.countDocuments(),
      Course.countDocuments({ isPremium: false }),
      Course.countDocuments({ isPremium: true }),
      Lesson.countDocuments(),
      Enrollment.countDocuments(),
      Practice.countDocuments(),
      PracticeSubmission.countDocuments(),
      User.countDocuments({ status: 'active' }),
      User.countDocuments({ status: { $ne: 'active' } }),
      User.find().select('name email role status createdAt').sort({ createdAt: -1 }).limit(5),
      User.find().select('name email role status updatedAt').sort({ updatedAt: -1 }).limit(5),
      PracticeSubmission.find().populate('userId', 'name email').populate('practiceId', 'title').sort({ submittedAt: -1 }).limit(5),
      Course.find().select('title isPublished createdAt').sort({ createdAt: -1 }).limit(5),
    ]);
    res.json({ statistics: { totalUsers, totalAccounts: totalUsers, totalStudents, totalAdmins, totalCourses, totalChapters, freeCourses, premiumCourses, totalLessons, totalEnrollments, totalPractices, totalSubmissions, activeUsers, inactiveUsers, recentRegistrations, recentUpdatedAccounts, recentSubmissions, recentCourses } });
  } catch (error) {
    next(error);
  }
};

export const listUsers = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      const search = escapeRegex(String(req.query.search).trim().slice(0, 100));
      filter.$or = [{ name: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
    }
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
    const [users, total] = await Promise.all([
      User.find(filter).select(getUserFields()).populate('enrolledCourses', 'title slug').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      User.countDocuments(filter),
    ]);
    res.json({ users, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
};

export const getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId).select(getUserFields()).populate('enrolledCourses', 'title slug');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (error) { next(error); }
};

export const updateUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!canManageTarget(req, user)) return res.status(403).json({ message: 'Only the primary administrator can edit administrator accounts' });

    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name || name.length > 100) return res.status(400).json({ message: 'Name must contain between 1 and 100 characters' });
      user.name = name;
    }
    if (req.body.email !== undefined) {
      const email = String(req.body.email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Please provide a valid email address' });
      user.email = email;
    }
    await user.save();
    res.json({ user: await User.findById(user._id).select(getUserFields()).populate('enrolledCourses', 'title slug') });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists' });
    next(error);
  }
};

export const updateUserRole = async (req, res, next) => {
  try {
    if (req.params.userId === req.user._id.toString()) return res.status(400).json({ message: 'You cannot change your own admin role' });
    if (!['student', 'admin'].includes(req.body.role)) return res.status(400).json({ message: 'Invalid role' });
    const existing = await User.findById(req.params.userId);
    if (!existing) return res.status(404).json({ message: 'User not found' });
    if (!canManageTarget(req, existing) || (req.body.role === 'admin' && !isBootstrapAdmin(req.user))) {
      return res.status(403).json({ message: 'Only the primary administrator can manage administrator roles' });
    }
    const user = await User.findByIdAndUpdate(req.params.userId, { role: req.body.role }, { new: true }).select('name email role status createdAt updatedAt');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (error) { next(error); }
};

export const updateUserStatus = async (req, res, next) => {
  try {
    if (req.params.userId === req.user._id.toString()) return res.status(400).json({ message: 'You cannot suspend your own account' });
    if (!['active', 'suspended'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid status' });
    const existing = await User.findById(req.params.userId);
    if (!existing) return res.status(404).json({ message: 'User not found' });
    if (!canManageTarget(req, existing)) return res.status(403).json({ message: 'Only the primary administrator can manage administrator accounts' });
    const user = await User.findByIdAndUpdate(req.params.userId, { status: req.body.status }, { new: true }).select('name email role status createdAt updatedAt');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (error) { next(error); }
};

export const deleteUser = async (req, res, next) => {
  try {
    if (req.params.userId === req.user._id.toString()) return res.status(400).json({ message: 'You cannot delete your own account' });
    const user = await User.findById(req.params.userId).select('name email role');
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!canManageTarget(req, user)) return res.status(403).json({ message: 'Only the primary administrator can delete administrator accounts' });
    await Promise.all([
      Enrollment.deleteMany({ userId: user._id }),
      Progress.deleteMany({ userId: user._id }),
      PracticeSubmission.deleteMany({ userId: user._id }),
    ]);
    await user.deleteOne();
    res.json({ message: 'User deleted', user });
  } catch (error) { next(error); }
};

export const listSubmissions = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.practiceId) filter.practiceId = req.query.practiceId;
    if (req.query.userId) filter.userId = req.query.userId;
    const submissions = await PracticeSubmission.find(filter).populate('userId', 'name email').populate('practiceId', 'title chapter').sort({ submittedAt: -1 }).limit(200);
    res.json({ submissions });
  } catch (error) { next(error); }
};

export const getSubmission = async (req, res, next) => {
  try {
    const submission = await PracticeSubmission.findById(req.params.submissionId).populate('userId', 'name email').populate('practiceId');
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    res.json({ submission });
  } catch (error) { next(error); }
};

export const gradeSubmission = async (req, res, next) => {
  try {
    const score = Number(req.body.score);
    const totalMarks = Number(req.body.totalMarks);
    if (!Number.isFinite(score) || !Number.isFinite(totalMarks) || score < 0 || totalMarks < 0 || score > totalMarks) return res.status(400).json({ message: 'Score must be between zero and total marks' });
    const submission = await PracticeSubmission.findByIdAndUpdate(req.params.submissionId, { score, percentage: totalMarks ? Math.round((score / totalMarks) * 100) : 0, totalMarks, feedback: String(req.body.feedback || '').trim(), status: 'graded', gradedAt: new Date(), gradedBy: req.user._id }, { new: true, runValidators: true });
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    res.json({ submission });
  } catch (error) { next(error); }
};