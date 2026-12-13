import { randomUUID } from 'node:crypto';
import { publicUser } from '../utils/auth.js';
import { uploadPublicObject } from '../services/objectStorageService.js';

const imageFormat = (buffer) => {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return { extension: 'png', contentType: 'image/png' };
  }
  if (buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) {
    return { extension: 'jpg', contentType: 'image/jpeg' };
  }
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return { extension: 'webp', contentType: 'image/webp' };
  }
  return null;
};

export const updateProfileImage = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Select a PNG, JPEG, or WebP profile image.' });
    const format = imageFormat(req.file.buffer);
    if (!format) return res.status(400).json({ message: 'The uploaded file is not a supported image.' });

    const key = `avatars/${req.user._id}/${randomUUID()}.${format.extension}`;
    req.user.profileImage = await uploadPublicObject({
      key,
      body: req.file.buffer,
      contentType: format.contentType,
    });
    await req.user.save();
    return res.json({ user: publicUser(req.user) });
  } catch (error) {
    return next(error);
  }
};
