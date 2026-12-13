import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const authMiddleware = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;
    const bearerToken = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null;
    const token = req.cookies.token || bearerToken;
    if (!token) return res.status(401).json({ message: 'Authentication required' });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.tokenType && payload.tokenType !== 'access') {
      return res.status(401).json({ message: 'Invalid authentication token' });
    }
    const user = await User.findById(payload.userId);
    if (!user) return res.status(401).json({ message: 'Authentication required' });
    if (user.status !== 'active') return res.status(403).json({ message: 'Your account is inactive.' });

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired authentication' });
  }
};