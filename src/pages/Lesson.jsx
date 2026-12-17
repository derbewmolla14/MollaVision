import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { FiMenu, FiX } from 'react-icons/fi';
import CourseSidebar from '../components/learning/CourseSidebar';
import LessonContent from '../components/learning/LessonContent';
import LessonNavigation from '../components/learning/LessonNavigation';
import Exercise from '../components/learning/Exercise';
import Button from '../components/common/Button';
import useProgress from '../hooks/useProgress';
import { getLessonById, getLessonsByOrder } from '../data/lessons';
import { getCourseById } from '../data/courses';
import { getExerciseById } from '../data/exercises';
import { courseAPI, lessonAPI, progressAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const Lesson = () => {
  const { courseId, lessonId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { markAsComplete, isComplete } = useProgress(courseId);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lesson, setLesson] = useState(null);
  const [course, setCourse] = useState(null);
  const [exercise, setExercise] = useState(null);
  const [lessonCompleted, setLessonCompleted] = useState(false);
  const [courseLessons, setCourseLessons] = useState([]);
  const [videos, setVideos] = useState([]);
  const [error, setError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);
  const [savingCompletion, setSavingCompletion] = useState(false);

  useEffect(() => {
    let active = true;
    setAccessDenied(false);
    const loadLesson = async () => {
      try {
        const [{ data: courseData }, { data: lessonResponse }, { data: lessonList }] = await Promise.all([courseAPI.get(courseId), lessonAPI.get(lessonId), lessonAPI.list(courseId)]);
        if (!active) return;
        setCourse({ ...courseData.course, id: courseData.course.slug });
        setLesson({ ...lessonResponse.lesson, id: lessonResponse.lesson._id });
        setCourseLessons(lessonList.lessons);
        lessonAPI.videos(lessonId)
          .then(({ data }) => active && setVideos(data.videos))
          .catch((videoError) => console.error('Unable to load lesson videos:', videoError));
      } catch (requestError) {
        if ([403, 404].includes(requestError.response?.status)) {
          if (active) setAccessDenied(true);
          return;
        }
        const lessonData = getLessonById(courseId, lessonId);
        const courseData = getCourseById(courseId);
        if (!lessonData || !courseData) {
          navigate('/courses');
          return;
        }
        if (active) {
          setLesson(lessonData);
          setCourse(courseData);
          setError('Showing the saved lesson while the API is unavailable.');
        }
      }
    };
    loadLesson().catch(() => setError('Unable to load this lesson.'));
    setLessonCompleted(isComplete(courseId, lessonId));
    setSidebarOpen(false);
    window.scrollTo(0, 0);
    return () => { active = false; };
  }, [courseId, lessonId, navigate, isComplete]);

  useEffect(() => {
    if (!lesson?._id || user?.role !== 'student') return undefined;
    let active = true;
    let requestChain = Promise.resolve();
    const sendHeartbeat = (action = 'heartbeat') => {
      requestChain = requestChain.then(() => progressAPI.heartbeat(lesson._id, action)).catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || 'Unable to record active study time. Certificate time requirements may not update.');
        }
      });
      return requestChain;
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') sendHeartbeat('pause');
      else sendHeartbeat('heartbeat');
    };
    sendHeartbeat();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') sendHeartbeat();
    }, 30000);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (document.visibilityState === 'visible') sendHeartbeat('pause');
    };
  }, [lesson?._id, user?.role]);

  const handleMarkComplete = async () => {
    setSavingCompletion(true);
    setError('');
    try {
      if (lesson?._id) await progressAPI.completeLesson(lesson._id);
      markAsComplete(courseId, lessonId);
      setLessonCompleted(true);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to record lesson completion.');
    } finally {
      setSavingCompletion(false);
    }
  };

  const handleExerciseComplete = () => {
    handleMarkComplete();
  };

  if (accessDenied) {
    return (
      <div className="container-custom min-h-[60vh] py-16">
        <h1 className="text-3xl font-bold text-slate-900">This lesson is unavailable</h1>
        <p className="mt-3 text-slate-600">This lesson may be private or require additional course access.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to={`/settings?course=${encodeURIComponent(courseId)}`} className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">Upgrade this course</Link>
          <Link to="/courses" replace className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50">Back to all courses</Link>
        </div>
      </div>
    );
  }

  if (!lesson || !course) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">📚</div>
          <p className="text-gray-600">Loading lesson...</p>
        </div>
      </div>
    );
  }

  const videoId = lesson.videoId || lesson.videoUrl?.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/)?.[1];
  const lessonVideos = [
    ...(videoId ? [{ _id: 'lesson-video', title: lesson.title, description: lesson.description, videoId, videoUrl: lesson.videoUrl }] : []),
    ...videos,
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Mobile Header */}
      <div className="md:hidden sticky top-16 z-40 bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <h2 className="font-semibold text-gray-900 truncate">{lesson.title}</h2>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          {sidebarOpen ? <FiX size={24} /> : <FiMenu size={24} />}
        </button>
      </div>

      {/* Main Layout */}
      <div className="flex h-full">
        {/* Sidebar */}
        <div
          className={`${
            sidebarOpen ? 'fixed' : 'hidden'
          } md:relative md:block w-full md:w-64 bg-white border-r border-gray-200 z-30 md:z-0 overflow-y-auto max-h-[calc(100vh-80px)] md:max-h-none`}
        >
          <CourseSidebar
            courseId={courseId}
            currentLessonId={lessonId}
            courseName={course.title}
          />
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-4 md:px-8 py-8">
            {/* Lesson Header */}
            <div className="mb-8">
              <span className="text-sm font-semibold text-blue-600 uppercase tracking-wider">
                {lesson.module}
              </span>
              <h1 className="text-4xl font-bold text-gray-900 mt-2 mb-4">
                {lesson.title}
              </h1>

              {/* Completion Status */}
              {lessonCompleted && (
                <div className="inline-block px-3 py-1 bg-green-100 text-green-800 text-sm font-semibold rounded-full">
                  ✓ Completed
                </div>
              )}
            </div>

            {/* Lesson Content */}
            {error && <p className="mb-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">{error}</p>}
            <section className="mb-12 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-5 py-4"><h2 className="text-lg font-bold text-slate-900">Lesson materials</h2><p className="mt-1 text-sm text-slate-500">Videos and lesson documents are grouped together.</p></div>
              {lessonVideos.map((video) => (
              <article key={video._id} className="mb-8 overflow-hidden rounded-xl bg-slate-900 shadow-lg">
                <div className="aspect-video">
                  <iframe
                    title={video.title}
                    src={`https://www.youtube-nocookie.com/embed/${video.videoId}`}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-white">
                  <div><h2 className="font-semibold">{video.title}</h2>{video.description && <p className="mt-1 text-sm text-slate-300">{video.description}</p>}</div>
                  {video.videoUrl && <a href={video.videoUrl} target="_blank" rel="noopener noreferrer" className="text-sm hover:text-blue-200">Open on YouTube</a>}
                </div>
              </article>
            ))}
              <div className="px-5 py-5">
                {lesson.content?.length ? <LessonContent content={lesson.content} /> : <p className="text-gray-600">{lesson.description || 'No additional document content.'}</p>}
              </div>
            </section>

            {/* Exercise */}
            {exercise && (
              <div className="mb-12">
                <Exercise
                  exercise={exercise}
                  onComplete={handleExerciseComplete}
                />
              </div>
            )}

            {/* Mark as Complete Button */}
            {!lessonCompleted && (
              <div className="mb-12">
                <Button
                  variant="primary"
                  className="text-lg px-8 py-3"
                  onClick={handleMarkComplete}
                  disabled={savingCompletion}
                >
                  {savingCompletion ? 'Saving completion...' : 'Mark as Complete ✓'}
                </Button>
              </div>
            )}

            {/* Lesson Navigation */}
            <LessonNavigation courseId={courseId} currentOrder={lesson.order} lessons={courseLessons} />
          </div>
        </div>
      </div>

      {/* Overlay for mobile sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-20 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
};

export default Lesson;
