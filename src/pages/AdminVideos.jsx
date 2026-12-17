import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi';
import AdminSidebar from '../components/admin/AdminSidebar';
import Button from '../components/common/Button';
import { courseAPI, lessonAdminAPI, videoAPI } from '../services/api';

const blankVideo = { title: '', description: '', videoUrl: '', lessonId: '', category: '', displayOrder: 1, published: false };
const errorMessage = (error) => error.response?.data?.message || 'Unable to complete this video action.';

const AdminVideos = () => {
  const [lessons, setLessons] = useState([]);
  const [videos, setVideos] = useState([]);
  const [form, setForm] = useState(blankVideo);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadVideos = async () => {
    const { data } = await videoAPI.list();
    setVideos(data.videos);
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data } = await courseAPI.list();
        const courseLessons = await Promise.all(data.courses.map(async (course) => {
          const { data: lessonData } = await lessonAdminAPI.list(course.slug);
          return lessonData.lessons.map((lesson) => ({
            ...lesson,
            courseTitle: course.title,
            courseCategory: course.category,
          }));
        }));
        const { data: videoData } = await videoAPI.list();
        if (active) {
          setLessons(courseLessons.flat());
          setVideos(videoData.videos);
        }
      } catch (requestError) {
        if (active) setError(errorMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const resetForm = () => {
    setForm({ ...blankVideo, displayOrder: videos.length + 1 });
    setEditingId(null);
  };

  const saveVideo = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      if (editingId) await videoAPI.update(editingId, form);
      else await videoAPI.create(form);
      await loadVideos();
      setMessage(editingId ? 'Video updated.' : 'Video added.');
      resetForm();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const editVideo = (video) => {
    setEditingId(video._id);
    setForm({
      title: video.title,
      description: video.description || '',
      videoUrl: video.videoUrl,
      lessonId: video.lessonId?._id || video.lessonId,
      category: video.category || '',
      displayOrder: video.displayOrder,
      published: video.published,
    });
    setError('');
    setMessage('');
  };

  const deleteVideo = async (video) => {
    if (!window.confirm(`Delete "${video.title}"?`)) return;
    try {
      await videoAPI.remove(video._id);
      await loadVideos();
      if (editingId === video._id) resetForm();
      setMessage('Video deleted.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-10">
        <Link to="/admin" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-600"><FiArrowLeft /> Admin dashboard</Link>
        <div className="flex flex-col gap-8 lg:flex-row">
          <AdminSidebar />
          <main className="min-w-0 flex-1">
            <div className="mb-6">
              <h1 className="text-3xl font-bold text-slate-900">YouTube videos</h1>
              <p className="mt-1 text-slate-600">Attach secure YouTube video embeds to lessons and control their order and visibility.</p>
            </div>
            {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            {message && <p className="mb-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{message}</p>}
            <div className="grid gap-6 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
              <form onSubmit={saveVideo} className="h-fit space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
                <h2 className="text-xl font-bold text-slate-900">{editingId ? 'Edit video' : 'Add a video'}</h2>
                <label className="block text-sm font-medium text-slate-700">Lesson
                  <select value={form.lessonId} onChange={(event) => {
                    const lesson = lessons.find((item) => item._id === event.target.value);
                    setForm({ ...form, lessonId: event.target.value, category: lesson?.courseCategory || form.category });
                  }} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
                    <option value="">Select a lesson</option>
                    {lessons.map((lesson) => <option key={lesson._id} value={lesson._id}>{lesson.courseTitle} — {lesson.title}{lesson.isPrivate ? ' [PRIVATE — hidden from learners]' : ''}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700">Category
                  <input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} maxLength={80} placeholder="Defaults to the selected course category" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="block text-sm font-medium text-slate-700">Video title
                  <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} maxLength={180} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="block text-sm font-medium text-slate-700">YouTube URL
                  <input type="url" value={form.videoUrl} onChange={(event) => setForm({ ...form, videoUrl: event.target.value })} placeholder="https://youtube.com/watch?v=..." required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="block text-sm font-medium text-slate-700">Description
                  <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength={3000} rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="block text-sm font-medium text-slate-700">Display order
                  <input type="number" min="1" step="1" value={form.displayOrder} onChange={(event) => setForm({ ...form, displayOrder: Number(event.target.value) })} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.published} onChange={(event) => setForm({ ...form, published: event.target.checked })} /> Published</label>
                <div className="flex gap-2">
                  <Button type="submit" disabled={saving || loading || lessons.length === 0}>{saving ? 'Saving...' : editingId ? 'Save video' : <><FiPlus /> Add video</>}</Button>
                  {editingId && <Button type="button" variant="secondary" onClick={resetForm}>Cancel</Button>}
                </div>
              </form>

              <section className="space-y-3">
                <h2 className="text-xl font-bold text-slate-900">Managed videos</h2>
                {loading ? <p className="rounded-xl bg-white p-5 text-slate-500">Loading videos...</p>
                  : videos.length === 0 ? <p className="rounded-xl bg-white p-5 text-slate-500">No videos have been added.</p>
                    : videos.map((video) => {
                      const lesson = video.lessonId;
                      return (
                        <article key={video._id} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h3 className="font-semibold text-slate-900">{video.title}</h3>
                              <p className="text-sm text-slate-500">{lesson?.courseId?.title || 'Course'} · {lesson?.title || 'Lesson'} · {video.category} · Order {video.displayOrder}</p>
                              {video.description && <p className="mt-2 text-sm text-slate-600">{video.description}</p>}
                            </div>
                            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${video.published ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-600'}`}>{video.published ? 'Published' : 'Unpublished'}</span>
                          </div>
                          <div className="mt-3 flex gap-2">
                            <button onClick={() => editVideo(video)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"><FiEdit2 /> Edit</button>
                            <button onClick={() => deleteVideo(video)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"><FiTrash2 /> Delete</button>
                          </div>
                        </article>
                      );
                    })}
              </section>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

export default AdminVideos;
