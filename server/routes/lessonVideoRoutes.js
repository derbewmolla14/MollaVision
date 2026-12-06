import express from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { adminMiddleware } from '../middleware/adminMiddleware.js';
import { optionalAuthMiddleware } from '../middleware/optionalAuthMiddleware.js';
import { createVideo, deleteVideo, listLessonVideos, listVideos, updateVideo } from '../controllers/lessonVideoController.js';

const router = express.Router();

router.get('/lesson/:lessonId', optionalAuthMiddleware, listLessonVideos);
router.get('/', authMiddleware, adminMiddleware, listVideos);
router.post('/', authMiddleware, adminMiddleware, createVideo);
router.put('/:videoId', authMiddleware, adminMiddleware, updateVideo);
router.delete('/:videoId', authMiddleware, adminMiddleware, deleteVideo);

export default router;
