import CertificateRevocation from '../models/CertificateRevocation.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Lesson from '../models/Lesson.js';
import Practice from '../models/Practice.js';
import PracticeSubmission from '../models/PracticeSubmission.js';
import Progress from '../models/Progress.js';
import StudyTime from '../models/StudyTime.js';
import User from '../models/User.js';

const FULL_STACK_KEY = 'full-stack';
const FULL_STACK_REQUIREMENTS = [
  { label: 'HTML', aliases: ['html'] },
  { label: 'CSS', aliases: ['css'] },
  { label: 'JavaScript', aliases: ['javascript', 'js'] },
  { label: 'React', aliases: ['react'] },
  { label: 'Node.js', aliases: ['nodejs', 'node'] },
];
const DATABASE_REQUIREMENT = { label: 'MongoDB or PostgreSQL', aliases: ['mongodb', 'postgresql', 'postgres'] };

const idOf = (value) => String(value?._id || value || '');
const normalizeCourseName = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const moduleKey = (value) => String(value || 'General').trim().toLowerCase();

const certificateWithRevocation = (certificate, revocation) => {
  const revoked = Boolean(revocation?.revoked);
  return {
    ...certificate,
    revoked,
    eligible: certificate.systemEligible && !revoked,
    reasons: revoked
      ? [...certificate.reasons, revocation.reason || 'An administrator revoked this certificate.']
      : certificate.reasons,
    adminReason: revocation?.reason || '',
    updatedBy: revocation?.updatedBy || null,
  };
};

const reasonsForCourse = ({
  course,
  lessons,
  progress,
  studyRecords,
  exam,
  submission,
  hasAccess,
}) => {
  const reasons = [];
  const lessonIds = new Set(lessons.map((lesson) => idOf(lesson._id)));
  const completed = new Set((progress?.completedLessons || []).map(idOf));
  const completedCount = [...lessonIds].filter((lessonId) => completed.has(lessonId)).length;
  const studyByLesson = new Map();
  for (const record of studyRecords) {
    const lessonId = idOf(record.lessonId);
    if (!lessonIds.has(lessonId)) continue;
    studyByLesson.set(lessonId, (studyByLesson.get(lessonId) || 0) + Number(record.seconds || 0));
  }
  const studiedSeconds = [...studyByLesson.values()].reduce((total, seconds) => total + seconds, 0);
  const requiredMinutes = Number(course.requiredTimeMinutes || 0);

  if (!hasAccess) reasons.push('Access to this private course is required; complete its upgrade first.');
  if (!lessons.length) reasons.push('No published lessons are available to complete.');
  else if (completedCount < lessons.length) {
    reasons.push(`${lessons.length - completedCount} of ${lessons.length} required lessons remain incomplete.`);
  }
  if (requiredMinutes > 0 && studiedSeconds < requiredMinutes * 60) {
    reasons.push(`Study at least ${requiredMinutes} minutes; ${Math.floor(studiedSeconds / 60)} minutes are recorded.`);
  }

  const moduleTime = [];
  for (const requirement of course.moduleTimeRequirements || []) {
    const module = String(requirement.module || '').trim();
    const minutes = Number(requirement.requiredMinutes || 0);
    if (!module || minutes <= 0) continue;
    const moduleLessons = lessons.filter((lesson) => moduleKey(lesson.module) === moduleKey(module));
    const seconds = moduleLessons.reduce(
      (total, lesson) => total + (studyByLesson.get(idOf(lesson._id)) || 0),
      0
    );
    const passed = moduleLessons.length > 0 && seconds >= minutes * 60;
    moduleTime.push({ module, requiredMinutes: minutes, studiedMinutes: Math.floor(seconds / 60), passed });
    if (!moduleLessons.length) reasons.push(`Module "${module}" has no published lessons.`);
    else if (!passed) reasons.push(`Study at least ${minutes} minutes in module "${module}"; ${Math.floor(seconds / 60)} minutes are recorded.`);
  }

  const bestPercentage = Math.max(
    Number(submission?.bestPercentage || 0),
    Number(submission?.percentage || 0)
  );
  if (!exam) reasons.push('A published final exam has not been configured for this course.');
  else if (bestPercentage < 60) {
    reasons.push(`Pass the final exam with at least 60%; the best recorded score is ${bestPercentage}%.`);
  }

  return {
    courseId: idOf(course._id),
    certificateKey: `course:${idOf(course._id)}`,
    slug: course.slug,
    title: course.title,
    isPrivate: Boolean(course.isPremium),
    hasAccess,
    eligible: reasons.length === 0,
    systemEligible: reasons.length === 0,
    systemReasons: reasons,
    reasons,
    progress: { completed: completedCount, required: lessons.length },
    requiredTimeMinutes: requiredMinutes,
    studiedMinutes: Math.floor(studiedSeconds / 60),
    moduleTime,
    exam: exam ? {
      title: exam.title,
      practiceId: idOf(exam._id),
      bestPercentage,
      attempts: submission ? Math.max(1, Number(submission.attempts || 0)) : 0,
      passed: bestPercentage >= 60,
    } : null,
  };
};

const buildFullStackCertificate = (courseCertificates, revocation) => {
  const requirements = [...FULL_STACK_REQUIREMENTS, DATABASE_REQUIREMENT];
  const selected = requirements.map((requirement) => {
    const matches = courseCertificates.filter((course) => (
      requirement.aliases.includes(normalizeCourseName(course.slug))
      || requirement.aliases.includes(normalizeCourseName(course.title))
    ));
    if (requirement === DATABASE_REQUIREMENT) {
      return {
        label: requirement.label,
        matched: matches,
        passed: matches.some((course) => course.systemEligible),
      };
    }
    return {
      label: requirement.label,
      matched: matches.slice(0, 1),
      passed: Boolean(matches[0]?.systemEligible),
    };
  });
  const reasons = [];
  for (const requirement of selected) {
    if (!requirement.matched.length) {
      reasons.push(`Required course "${requirement.label}" is not published in the catalog.`);
    } else if (!requirement.passed) {
      const details = requirement.matched
        .flatMap((course) => (course.systemReasons || course.reasons).map((reason) => `${course.title}: ${reason}`));
      reasons.push(...details);
    }
  }
  const systemEligible = reasons.length === 0;
  return certificateWithRevocation({
    certificateKey: FULL_STACK_KEY,
    slug: FULL_STACK_KEY,
    title: 'Full-Stack Development',
    systemEligible,
    eligible: systemEligible,
    reasons,
    requiredCourses: selected.map(({ label, matched, passed }) => ({
      label,
      courseIds: matched.map((course) => course.courseId),
      passed,
    })),
  }, revocation);
};

export const getCertificateOverviews = async (userIds) => {
  const ids = userIds.map(idOf);
  if (!ids.length) return new Map();

  const courses = await Course.find({ isPublished: true }).sort({ title: 1 });
  if (!courses.length) return new Map(ids.map((id) => [id, { courses: [], fullStack: buildFullStackCertificate([], null) }]));

  const courseIds = courses.map((course) => course._id);
  const [lessons, progress, studyRecords, exams, enrollments, revocations] = await Promise.all([
    Lesson.find({ courseId: { $in: courseIds }, isPublished: true }).select('_id courseId module'),
    Progress.find({ userId: { $in: userIds }, courseId: { $in: courseIds } }).select('userId courseId completedLessons'),
    StudyTime.find({ userId: { $in: userIds }, courseId: { $in: courseIds } }).select('userId courseId lessonId seconds'),
    Practice.find({ courseId: { $in: courseIds }, isFinalExam: true, isPublished: true }).select('_id courseId title'),
    Enrollment.find({ userId: { $in: userIds }, courseId: { $in: courseIds }, accessType: 'premium' }).select('userId courseId'),
    CertificateRevocation.find({ userId: { $in: userIds } }).select('userId certificateKey revoked reason updatedBy'),
  ]);
  const examIds = exams.map((exam) => exam._id);
  const submissions = examIds.length
    ? await PracticeSubmission.find({ userId: { $in: userIds }, practiceId: { $in: examIds } })
      .select('userId practiceId percentage bestPercentage attempts')
    : [];
  const byUser = new Map(ids.map((id) => [id, { courses: [], fullStack: null }]));
  const revocationMap = new Map();
  for (const revocation of revocations) {
    revocationMap.set(`${idOf(revocation.userId)}:${revocation.certificateKey}`, revocation);
  }

  for (const userId of ids) {
    const overview = byUser.get(userId);
    const userCourses = [];
    for (const course of courses) {
      const courseId = idOf(course._id);
      const userProgress = progress.find((item) => idOf(item.userId) === userId && idOf(item.courseId) === courseId);
      const courseLessons = lessons.filter((lesson) => idOf(lesson.courseId) === courseId);
      const courseStudyRecords = studyRecords.filter((record) => (
        idOf(record.userId) === userId && idOf(record.courseId) === courseId
      ));
      const exam = exams.find((item) => idOf(item.courseId) === courseId);
      const submission = exam && submissions.find((item) => (
        idOf(item.userId) === userId && idOf(item.practiceId) === idOf(exam._id)
      ));
      const hasAccess = !course.isPremium || enrollments.some((item) => (
        idOf(item.userId) === userId && idOf(item.courseId) === courseId
      ));
      const certificate = reasonsForCourse({
        course,
        lessons: courseLessons,
        progress: userProgress,
        studyRecords: courseStudyRecords,
        exam,
        submission,
        hasAccess,
      });
      userCourses.push(certificateWithRevocation(
        certificate,
        revocationMap.get(`${userId}:course:${courseId}`)
      ));
    }
    overview.courses = userCourses;
    overview.fullStack = buildFullStackCertificate(
      userCourses,
      revocationMap.get(`${userId}:${FULL_STACK_KEY}`)
    );
  }
  return byUser;
};

export const getCertificateUsersForAdmin = async (courseSlug) => {
  const users = await User.find({ role: 'student' })
    .select('name email role')
    .sort({ createdAt: -1 })
    .limit(200);
  const overviewMap = await getCertificateOverviews(users.map((user) => user._id));
  return users.map((user) => {
    const overview = overviewMap.get(idOf(user._id));
    const certificate = courseSlug === FULL_STACK_KEY
      ? overview?.fullStack
      : overview?.courses.find((item) => item.slug === courseSlug || item.courseId === courseSlug);
    return {
      user: { id: idOf(user._id), name: user.name, email: user.email },
      certificate: certificate || null,
    };
  });
};

export const FULL_STACK_CERTIFICATE_KEY = FULL_STACK_KEY;
