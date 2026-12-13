import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi';
import Button from '../components/common/Button';
import { courseAPI, practiceAPI } from '../services/api';
import AdminSidebar from '../components/admin/AdminSidebar';

const blankQuestion = () => ({
  prompt: '',
  type: 'multiple-choice',
  options: '',
  correctAnswer: '',
  marks: 1,
});
const emptyForm = () => ({
  title: '',
  description: '',
  courseId: '',
  chapter: '',
  difficulty: 'Beginner',
  marks: 1,
  isPublished: false,
  isFinalExam: false,
  questions: [blankQuestion()],
});
const supportedExamTypes = ['multiple-choice', 'true-false'];

const AdminPractices = () => {
  const [practices, setPractices] = useState([]);
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [practiceResponse, courseResponse] = await Promise.all([practiceAPI.list(), courseAPI.list()]);
      setPractices(practiceResponse.data.practices);
      setCourses(courseResponse.data.courses);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load practice management data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const updateField = (event) => {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const updateQuestion = (index, key, value) => {
    setForm((current) => ({
      ...current,
      questions: current.questions.map((question, questionIndex) => (
        questionIndex === index ? { ...question, [key]: value } : question
      )),
    }));
  };

  const editPractice = (practice) => {
    setEditingId(practice._id);
    setForm({
      title: practice.title,
      description: practice.description,
      courseId: practice.courseId?._id || practice.courseId,
      chapter: practice.chapter,
      difficulty: practice.difficulty,
      marks: practice.marks,
      isPublished: practice.isPublished,
      isFinalExam: Boolean(practice.isFinalExam),
      questions: practice.questions.map((question) => ({
        prompt: question.prompt,
        type: question.type,
        options: question.options?.map((option) => option.text).join('\n') || '',
        correctAnswer: question.correctAnswer || '',
        marks: question.marks || 1,
      })),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const savePractice = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    const questions = form.questions.map((question) => ({
      prompt: question.prompt,
      type: question.type,
      options: question.type === 'multiple-choice'
        ? question.options.split('\n').map((text) => text.trim()).filter(Boolean).map((text) => ({ text }))
        : [],
      correctAnswer: question.correctAnswer,
      marks: Number(question.marks),
    }));
    if (form.isFinalExam && questions.some((question) => !supportedExamTypes.includes(question.type))) {
      setError('Final exams can only contain multiple-choice or true/false questions.');
      setSaving(false);
      return;
    }

    const payload = {
      title: form.title,
      description: form.description,
      courseId: form.courseId,
      chapter: form.chapter,
      difficulty: form.difficulty,
      marks: Number(form.marks),
      isPublished: form.isPublished,
      isFinalExam: form.isFinalExam,
      questions,
    };
    try {
      if (editingId) await practiceAPI.update(editingId, payload);
      else await practiceAPI.create(payload);
      setMessage(editingId ? 'Practice updated successfully.' : 'Practice created successfully.');
      setEditingId(null);
      setForm(emptyForm());
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to save practice.');
    } finally {
      setSaving(false);
    }
  };

  const removePractice = async (practiceId) => {
    if (!window.confirm('Delete this practice and its submissions?')) return;
    try {
      await practiceAPI.remove(practiceId);
      setPractices((current) => current.filter((practice) => practice._id !== practiceId));
      setMessage('Practice deleted.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to delete practice.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-12">
        <Link to="/admin" className="mb-6 inline-flex items-center gap-2 font-medium text-blue-600 hover:text-blue-700"><FiArrowLeft size={18} /> Back to Admin</Link>
        <div className="flex flex-col gap-8 lg:flex-row">
          <AdminSidebar />
          <main className="min-w-0 flex-1">
            <div className="mb-8">
              <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Content management</p>
              <h1 className="mt-1 text-4xl font-bold text-slate-900">Practice and final exams</h1>
              <p className="mt-2 text-slate-600">Create regular exercises or an automatically graded final exam for a course. Final-exam best scores count toward certificates.</p>
            </div>
            {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            {message && <p role="status" className="mb-5 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{message}</p>}

            <form onSubmit={savePractice} className="mb-10 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
              <h2 className="mb-5 text-xl font-bold text-slate-900">{editingId ? 'Edit practice or exam' : 'Create practice or exam'}</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">Title<input name="title" value={form.title} onChange={updateField} required className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
                <label className="text-sm font-medium text-slate-700">Course<select name="courseId" value={form.courseId} onChange={updateField} required className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"><option value="">Select course</option>{courses.map((course) => <option key={course._id} value={course._id}>{course.title}</option>)}</select></label>
                <label className="text-sm font-medium text-slate-700">Module / chapter<input name="chapter" value={form.chapter} onChange={updateField} required placeholder="Final exam" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
                <label className="text-sm font-medium text-slate-700">Difficulty<select name="difficulty" value={form.difficulty} onChange={updateField} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
              </div>
              <label className="mt-4 block text-sm font-medium text-slate-700">Instructions<textarea name="description" value={form.description} onChange={updateField} required rows="3" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
              <label className="mt-4 flex items-center gap-2 text-sm font-medium text-slate-700">
                <input name="isFinalExam" type="checkbox" checked={form.isFinalExam} onChange={updateField} className="h-4 w-4 rounded text-blue-600" />
                Use as this course&apos;s final certificate exam (60% required)
              </label>
              {form.isFinalExam && <p className="mt-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">Final exams support multiple-choice and true/false questions, unlimited attempts, and the highest percentage score is used.</p>}

              <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-semibold text-slate-900">Questions</h3>
                  <Button type="button" variant="secondary" onClick={() => setForm((current) => ({ ...current, questions: [...current.questions, blankQuestion()] }))}><FiPlus /> Add question</Button>
                </div>
                {form.questions.map((question, index) => (
                  <fieldset key={index} className="rounded-xl border border-slate-200 p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <legend className="font-semibold text-slate-900">Question {index + 1}</legend>
                      {form.questions.length > 1 && <button type="button" onClick={() => setForm((current) => ({ ...current, questions: current.questions.filter((_, questionIndex) => questionIndex !== index) }))} aria-label={`Remove question ${index + 1}`} className="rounded p-2 text-red-600 hover:bg-red-50"><FiTrash2 /></button>}
                    </div>
                    <label className="block text-sm font-medium text-slate-700">Prompt<textarea value={question.prompt} onChange={(event) => updateQuestion(index, 'prompt', event.target.value)} required rows="2" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
                    <div className="mt-3 grid gap-3 md:grid-cols-3">
                      <label className="text-sm font-medium text-slate-700">Type<select value={question.type} onChange={(event) => updateQuestion(index, 'type', event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2">{(form.isFinalExam ? supportedExamTypes : ['multiple-choice', 'short-answer', 'true-false', 'fill-blank', 'explain-list']).map((type) => <option key={type} value={type}>{type.replace('-', ' ')}</option>)}</select></label>
                      <label className="text-sm font-medium text-slate-700">Correct answer<input value={question.correctAnswer} onChange={(event) => updateQuestion(index, 'correctAnswer', event.target.value)} required className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
                      <label className="text-sm font-medium text-slate-700">Question marks<input type="number" min="1" value={question.marks} onChange={(event) => updateQuestion(index, 'marks', event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
                    </div>
                    {question.type === 'multiple-choice' && <label className="mt-3 block text-sm font-medium text-slate-700">Options <span className="font-normal text-slate-500">(one per line)</span><textarea value={question.options} onChange={(event) => updateQuestion(index, 'options', event.target.value)} required rows="3" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>}
                  </fieldset>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-slate-700"><input name="isPublished" type="checkbox" checked={form.isPublished} onChange={updateField} className="h-4 w-4 rounded text-blue-600" /> Publish immediately</label>
                <Button type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Update practice' : 'Create practice'}</Button>
                {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm()); }} className="text-sm font-semibold text-slate-600">Cancel</button>}
              </div>
            </form>

            <section>
              <h2 className="mb-4 text-2xl font-bold text-slate-900">Existing practices and exams</h2>
              {loading ? <p className="text-slate-600">Loading content...</p> : <div className="space-y-3">{practices.map((practice) => <div key={practice._id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200"><div><h3 className="font-bold text-slate-900">{practice.title}</h3><p className="text-sm text-slate-500">{practice.courseId?.title || 'Course'} · {practice.chapter} · {practice.isPublished ? 'Published' : 'Draft'}{practice.isFinalExam ? ' · Final exam' : ''}</p></div><div className="flex items-center gap-2"><button type="button" onClick={() => editPractice(practice)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-50"><FiEdit2 size={15} /> Edit</button><button type="button" onClick={() => removePractice(practice._id)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"><FiTrash2 size={15} /> Delete</button></div></div>)}</div>}
            </section>
          </main>
        </div>
      </div>
    </div>
  );
};

export default AdminPractices;
