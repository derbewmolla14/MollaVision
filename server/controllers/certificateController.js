import mongoose from 'mongoose';
import CertificateRevocation from '../models/CertificateRevocation.js';
import Course from '../models/Course.js';
import User from '../models/User.js';
import {
  FULL_STACK_CERTIFICATE_KEY,
  getCertificateOverviews,
  getCertificateUsersForAdmin,
} from '../services/certificateEligibilityService.js';

export const getMyCertificateEligibility = async (req, res, next) => {
  try {
    const overview = (await getCertificateOverviews([req.user._id])).get(String(req.user._id));
    res.json(overview || { courses: [], fullStack: null });
  } catch (error) {
    next(error);
  }
};

export const getCertificateEligibilityForAdmin = async (req, res, next) => {
  try {
    const certificateKey = String(req.query.certificateKey || FULL_STACK_CERTIFICATE_KEY);
    if (certificateKey !== FULL_STACK_CERTIFICATE_KEY) {
      const course = await Course.findOne({ slug: certificateKey, isPublished: true }).select('_id');
      if (!course) return res.status(404).json({ message: 'Published course certificate was not found.' });
    }
    const users = await getCertificateUsersForAdmin(certificateKey);
    res.json({ users, certificateKey });
  } catch (error) {
    next(error);
  }
};

export const updateCertificateRevocation = async (req, res, next) => {
  try {
    const { userId, certificateKey, revoked, reason = '' } = req.body;
    if (!mongoose.isValidObjectId(userId) || typeof revoked !== 'boolean') {
      return res.status(400).json({ message: 'Select a user and provide a valid revoke state.' });
    }
    if (typeof reason !== 'string' || reason.length > 500) {
      return res.status(400).json({ message: 'The administrator note must be 500 characters or fewer.' });
    }
    if (certificateKey !== FULL_STACK_CERTIFICATE_KEY) {
      const match = /^course:([a-f\d]{24})$/i.exec(String(certificateKey || ''));
      if (!match || !await Course.exists({ _id: match[1] })) {
        return res.status(400).json({ message: 'Select a valid course or Full-Stack certificate.' });
      }
    }
    if (!await User.exists({ _id: userId, role: 'student' })) {
      return res.status(404).json({ message: 'Student account was not found.' });
    }

    const revocation = await CertificateRevocation.findOneAndUpdate(
      { userId, certificateKey },
      {
        $set: {
          revoked,
          reason: reason.trim(),
          updatedBy: req.user._id,
        },
        $setOnInsert: { userId, certificateKey },
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.json({
      revocation: {
        userId: String(revocation.userId),
        certificateKey: revocation.certificateKey,
        revoked: revocation.revoked,
        reason: revocation.reason,
        updatedAt: revocation.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};
