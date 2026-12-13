import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import UpgradeRequest from '../models/UpgradeRequest.js';
import User from '../models/User.js';
import { hashReferenceCode, referenceCodesMatch } from '../utils/upgradeCode.js';

const findCourse = (courseId) => (
  /^[a-f\d]{24}$/i.test(courseId)
    ? Course.findById(courseId)
    : Course.findOne({ slug: courseId })
);

const isValidReferenceCode = (value) => (
  typeof value === 'string'
    && value.length <= 256
    && hashReferenceCode(value).length > 0
);

const safeRequest = (request) => ({
  _id: request._id,
  userId: request.userId,
  courseId: request.courseId,
  status: request.status,
  verifiedBy: request.verifiedBy,
  verifiedAt: request.verifiedAt,
  createdAt: request.createdAt,
  updatedAt: request.updatedAt,
});

const grantCourseAccess = async (request) => {
  await Promise.all([
    Enrollment.findOneAndUpdate(
      { userId: request.userId, courseId: request.courseId },
      {
        $set: { paymentStatus: 'paid', accessType: 'premium' },
        $setOnInsert: { userId: request.userId, courseId: request.courseId },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ),
    User.updateOne(
      { _id: request.userId },
      { $addToSet: { enrolledCourses: request.courseId } }
    ),
  ]);
};

export const listMyUpgradeRequests = async (req, res, next) => {
  try {
    const requests = await UpgradeRequest.find({ userId: req.user._id })
      .populate('courseId', 'title slug isPremium')
      .sort({ updatedAt: -1 });
    res.json({ requests: requests.map(safeRequest) });
  } catch (error) {
    next(error);
  }
};

export const submitUpgradeRequest = async (req, res, next) => {
  try {
    const { courseId, submittedCode } = req.body;
    if (!courseId || !isValidReferenceCode(submittedCode)) {
      return res.status(400).json({ message: 'Select a course and enter a valid FX or receipt reference code.' });
    }

    const course = await findCourse(String(courseId));
    if (!course || !course.isPublished) return res.status(404).json({ message: 'Course not found.' });
    if (!course.isPremium) return res.status(400).json({ message: 'This course does not require an upgrade.' });

    const existing = await UpgradeRequest.findOne({
      userId: req.user._id,
      courseId: course._id,
    }).select('+officialCodeHash');
    if (existing?.status === 'approved') {
      return res.json({ request: safeRequest(existing), message: 'This course is already unlocked.' });
    }

    const submittedCodeHash = hashReferenceCode(submittedCode);
    const matched = referenceCodesMatch(submittedCodeHash, existing?.officialCodeHash);
    const status = existing?.officialCodeHash ? (matched ? 'approved' : 'mismatch') : 'pending';
    const request = await UpgradeRequest.findOneAndUpdate(
      { userId: req.user._id, courseId: course._id },
      {
        $set: {
          submittedCodeHash,
          status,
          verifiedBy: matched ? existing.officialCodeEnteredBy : null,
          verifiedAt: matched ? new Date() : null,
        },
        $setOnInsert: { userId: req.user._id, courseId: course._id },
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    ).populate('courseId', 'title slug isPremium');

    if (status === 'approved') await grantCourseAccess(request);
    res.status(existing ? 200 : 201).json({ request: safeRequest(request) });
  } catch (error) {
    next(error);
  }
};

export const listUpgradeRequests = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.courseId) {
      const course = await findCourse(String(req.query.courseId));
      if (!course) return res.json({ requests: [] });
      filter.courseId = course._id;
    }
    if (req.query.userId) {
      if (!/^[a-f\d]{24}$/i.test(String(req.query.userId))) {
        return res.status(400).json({ message: 'Select a valid user.' });
      }
      filter.userId = req.query.userId;
    }
    let requestQuery = UpgradeRequest.find(filter)
      .populate('userId', 'name email')
      .populate('courseId', 'title slug')
      .sort({ updatedAt: -1 });
    if (!filter.courseId) requestQuery = requestQuery.limit(500);
    const requests = await requestQuery;
    res.json({ requests: requests.map(safeRequest) });
  } catch (error) {
    next(error);
  }
};

export const verifyUpgradeRequest = async (req, res, next) => {
  try {
    const { officialCode } = req.body;
    if (!isValidReferenceCode(officialCode)) {
      return res.status(400).json({ message: 'Enter the official FX or receipt reference code.' });
    }

    const request = await UpgradeRequest.findById(req.params.requestId)
      .select('+submittedCodeHash +officialCodeHash');
    if (!request) return res.status(404).json({ message: 'Upgrade request not found.' });
    const course = await Course.findById(request.courseId).select('isPremium');
    if (!course?.isPremium) return res.status(400).json({ message: 'This course is public and does not require upgrade verification.' });

    const matched = referenceCodesMatch(request.submittedCodeHash, hashReferenceCode(officialCode));
    request.officialCodeHash = hashReferenceCode(officialCode);
    request.status = matched ? 'approved' : 'mismatch';
    request.officialCodeEnteredBy = req.user._id;
    request.verifiedBy = matched ? req.user._id : null;
    request.verifiedAt = matched ? new Date() : null;
    await request.save();

    if (matched) await grantCourseAccess(request);
    await request.populate([
      { path: 'userId', select: 'name email' },
      { path: 'courseId', select: 'title slug' },
    ]);
    res.json({ request: safeRequest(request) });
  } catch (error) {
    next(error);
  }
};
