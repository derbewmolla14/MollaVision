import Course from '../models/Course.js';
import Lesson from '../models/Lesson.js';
import LessonVideo from '../models/LessonVideo.js';
import mongoose from 'mongoose';
import { canAccessLesson } from '../utils/access.js';
import { getYouTubeVideoId } from '../utils/youtube.js';

export const validateVideoPayload = (body, partial = false) => {
  const updates = {};
  for (const field of ['title', 'description', 'videoUrl', 'lessonId', 'category', 'displayOrder', 'published']) {
    if (body[field] !== undefined) updates[field] = body[field];
  }

  if (!partial || updates.videoUrl !== undefined) {
    const videoId = getYouTubeVideoId(updates.videoUrl);
    if (!videoId) return { error: 'Enter a valid YouTube video, Shorts, or youtu.be URL.' };
    updates.videoId = videoId;
    updates.videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
  }
  if ((!partial || updates.lessonId !== undefined) && !mongoose.isValidObjectId(updates.lessonId)) {
    return { error: 'Select a valid lesson for this video.' };
  }
  if (!partial || updates.title !== undefined) {
    updates.title = String(updates.title || '').trim();
    if (!updates.title || updates.title.length > 180) return { error: 'Video title must contain between 1 and 180 characters.' };
  }
  if (updates.description !== undefined) {
    updates.description = String(updates.description).trim();
    if (updates.description.length > 3000) return { error: 'Video description cannot exceed 3000 characters.' };
  }
  if (updates.displayOrder !== undefined || !partial) {
    updates.displayOrder = Number(updates.displayOrder ?? 1);
    if (!Number.isInteger(updates.displayOrder) || updates.displayOrder < 1) return { error: 'Video order must be a positive integer.' };
  }
  if (updates.published !== undefined && typeof updates.published !== 'boolean') {
    return { error: 'Published must be true or false.' };
  }
  return { updates };
};

const getLessonAndCourse = async (lessonId) => {
  const lesson = await Lesson.findById(lessonId);
  if (!lesson) return null;
  const course = await Course.findById(lesson.courseId);
  return course ? { lesson, course } : null;
};

export const listLessonVideos = async (req, res, next) => {
  try {
    const relation = await getLessonAndCourse(req.params.lessonId);
    if (!relation) return res.status(404).json({ message: 'Lesson not found' });
    const { lesson, course } = relation;
    const isAdmin = req.user?.role === 'admin';
    if (!isAdmin && (!course.isPublished || !lesson.isPublished || lesson.isPrivate === true)) {
      return res.status(404).json({ message: 'Lesson not found' });
    }
    if (!isAdmin && !(await canAccessLesson(req.user, lesson, course))) {
      return res.status(403).json({ message: 'Premium access required' });
    }

    const filter = { lessonId: lesson._id };
    if (!isAdmin) filter.published = true;
    const videos = await LessonVideo.find(filter).sort({ displayOrder: 1, createdAt: 1 });
    res.json({ videos });
  } catch (error) {
    next(error);
  }
};

export const listVideos = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.lessonId) filter.lessonId = req.query.lessonId;
    if (req.query.category) filter.category = String(req.query.category).trim();
    if (req.query.published === 'true' || req.query.published === 'false') {
      filter.published = req.query.published === 'true';
    }
    const videos = await LessonVideo.find(filter)
      .populate({ path: 'lessonId', select: 'title courseId order isPrivate', populate: { path: 'courseId', select: 'title category slug' } })
      .sort({ lessonId: 1, displayOrder: 1, createdAt: 1 });
    res.json({ videos });
  } catch (error) {
    next(error);
  }
};

export const createVideo = async (req, res, next) => {
  try {
    const { updates, error } = validateVideoPayload(req.body);
    if (error) return res.status(400).json({ message: error });
    const relation = await getLessonAndCourse(updates.lessonId);
    if (!relation) return res.status(404).json({ message: 'Lesson not found' });
    updates.category = String(updates.category || relation.course.category || 'programming').trim();
    const video = await LessonVideo.create(updates);
    res.status(201).json({ video });
  } catch (error) {
    next(error);
  }
};

export const updateVideo = async (req, res, next) => {
  try {
    const { updates, error } = validateVideoPayload(req.body, true);
    if (error) return res.status(400).json({ message: error });
    if (updates.lessonId !== undefined) {
      const relation = await getLessonAndCourse(updates.lessonId);
      if (!relation) return res.status(404).json({ message: 'Lesson not found' });
      if (updates.category === undefined) updates.category = relation.course.category || 'programming';
    }
    const video = await LessonVideo.findByIdAndUpdate(req.params.videoId, updates, { new: true, runValidators: true });
    if (!video) return res.status(404).json({ message: 'Video not found' });
    res.json({ video });
  } catch (error) {
    next(error);
  }
};

export const deleteVideo = async (req, res, next) => {
  try {
    const video = await LessonVideo.findByIdAndDelete(req.params.videoId);
    if (!video) return res.status(404).json({ message: 'Video not found' });
    res.json({ message: 'Video deleted' });
  } catch (error) {
    next(error);
  }
};
