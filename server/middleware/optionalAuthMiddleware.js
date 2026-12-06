import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const optionalAuthMiddleware = async (req, res, next) => {
  try {
    const token = req.cookies.token || req.headers.authorization?.replace('Bearer ', '');
    if (token) {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (!payload.tokenType || payload.tokenType === 'access') {
        req.user = await User.findById(payload.userId);
        if (req.user?.status !== 'active') req.user = null;
      }
    }
  } catch {
    req.user = null;
  }

  next();
};