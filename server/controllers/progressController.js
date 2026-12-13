import Course from '../models/Course.js';
import Lesson from '../models/Lesson.js';
import Progress from '../models/Progress.js';
import StudyTime from '../models/StudyTime.js';
import { canAccessLesson } from '../utils/access.js';

export const getProgress = async (req, res, next) => {
  try {
    const filter = { userId: req.user._id };
    if (req.query.courseId) filter.courseId = req.query.courseId;
    const progress = await Progress.find(filter).populate('courseId currentLesson completedLessons');
    res.json({ progress });
  } catch (error) {
    next(error);
  }
};

export const completeLesson = async (req, res, next) => {
  try {
    const lesson = await Lesson.findById(req.params.lessonId);
    if (!lesson) return res.status(404).json({ message: 'Lesson not found' });
    const course = await Course.findById(lesson.courseId);
    if (!course || !course.isPublished || !lesson.isPublished) return res.status(404).json({ message: 'Lesson not found' });
    if (!await canAccessLesson(req.user, lesson, course)) return res.status(403).json({ message: 'Premium access is required to complete this lesson.' });
    const progress = await Progress.findOneAndUpdate(
      { userId: req.user._id, courseId: lesson.courseId },
      { $addToSet: { completedLessons: lesson._id }, $set: { currentLesson: lesson._id, lastAccessedAt: new Date() } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    const publishedLessons = await Lesson.find({ courseId: course._id, isPublished: true }).select('_id');
    const publishedLessonIds = new Set(publishedLessons.map(({ _id }) => String(_id)));
    const completedCount = progress.completedLessons.filter((id) => publishedLessonIds.has(String(id))).length;
    progress.percentage = publishedLessons.length ? Math.round((completedCount / publishedLessons.length) * 100) : 0;
    await progress.save();
    res.json({ progress });
  } catch (error) {
    next(error);
  }
};

export const recordStudyTime = async (req, res, next) => {
  try {
    if (req.user.role !== 'student') return res.status(403).json({ message: 'Student access is required to record study time.' });
    const action = req.body.action || 'heartbeat';
    if (!['heartbeat', 'pause'].includes(action)) return res.status(400).json({ message: 'Use a heartbeat or pause action.' });

    const lesson = await Lesson.findById(req.params.lessonId);
    if (!lesson) return res.status(404).json({ message: 'Lesson not found.' });
    const course = await Course.findById(lesson.courseId);
    if (!course?.isPublished || !lesson.isPublished) return res.status(404).json({ message: 'Lesson not found.' });
    if (!await canAccessLesson(req.user, lesson, course)) return res.status(403).json({ message: 'Premium access is required to record study time.' });

    const record = await StudyTime.findOneAndUpdate(
      { userId: req.user._id, lessonId: lesson._id },
      { $setOnInsert: { userId: req.user._id, courseId: course._id, lessonId: lesson._id } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    const now = Date.now();
    const previousHeartbeat = record.lastHeartbeatAt?.getTime();
    const elapsedSeconds = previousHeartbeat ? Math.floor((now - previousHeartbeat) / 1000) : 0;
    const addedSeconds = elapsedSeconds > 0 && elapsedSeconds <= 90
      ? Math.min(elapsedSeconds, 60)
      : 0;

    record.seconds += addedSeconds;
    record.lastHeartbeatAt = action === 'pause' ? null : new Date(now);
    await record.save();
    res.json({ seconds: record.seconds, addedSeconds });
  } catch (error) {
    next(error);
  }
};