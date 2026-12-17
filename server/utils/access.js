import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';

export const canAccessCourse = async (user, course) => {
  if (!course) return false;
  if (user?.role === 'admin' || !course.isPremium) return true;
  if (!user) return false;

  return Boolean(await Enrollment.exists({
    userId: user._id,
    courseId: course._id,
    accessType: 'premium',
  }));
};

export const canAccessLesson = async (user, lesson, course = null) => {
  if (!lesson) return false;
  if (user?.role === 'admin') return true;
  if (lesson.isPrivate === true) return false;
  if (lesson.isPreview) return true;

  const lessonCourse = course || await Course.findById(lesson.courseId).select('isPremium');
  if (!lessonCourse) return false;
  if (!lessonCourse?.isPremium) return true;
  if (!user) return false;

  return Boolean(await Enrollment.exists({
    userId: user._id,
    courseId: lesson.courseId,
    accessType: 'premium',
  }));
};