import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';

const getAccessSecret = () => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }
  return process.env.JWT_SECRET;
};

const getRefreshSecret = () => process.env.JWT_REFRESH_SECRET || getAccessSecret();

export const createAccessToken = (userId, role = 'student') => (
  jwt.sign({ userId, role, tokenType: 'access' }, getAccessSecret(), { expiresIn: '15m' })
);

export const createRefreshToken = (userId) => (
  jwt.sign({ userId, tokenType: 'refresh', jti: crypto.randomBytes(16).toString('hex') }, getRefreshSecret(), { expiresIn: '7d' })
);

export const verifyRefreshToken = (token) => jwt.verify(token, getRefreshSecret());

export const hashRefreshToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export const secretsMatch = (provided, expected) => {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return providedBuffer.length === expectedBuffer.length
    && crypto.timingSafeEqual(providedBuffer, expectedBuffer);
};

export const refreshTokenMatches = (token, tokenHash) => {
  if (!token || !tokenHash) return false;
  const actualHash = Buffer.from(hashRefreshToken(token), 'hex');
  const storedHash = Buffer.from(tokenHash, 'hex');
  return actualHash.length === storedHash.length && crypto.timingSafeEqual(actualHash, storedHash);
};

export const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isPremium: user.isPremium,
  profileImage: user.profileImage,
  enrolledCourses: user.enrolledCourses,
  status: user.status,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});