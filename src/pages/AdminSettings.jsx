import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import AdminSidebar from '../components/admin/AdminSidebar';
import Button from '../components/common/Button';
import { certificateAPI, courseAPI, lessonAdminAPI, upgradeAPI } from '../services/api';

const errorMessage = (error) => error.response?.data?.message || 'Unable to complete this settings action.';

const AdminSettings = () => {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [lessons, setLessons] = useState([]);
  const [selectedLesson, setSelectedLesson] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [saving, setSaving] = useState(false);
  const [upgradeRequests, setUpgradeRequests] = useState([]);
  const [loadingUpgradeRequests, setLoadingUpgradeRequests] = useState(false);
  const [upgradeCourseId, setUpgradeCourseId] = useState('');
  const [upgradeUserMode, setUpgradeUserMode] = useState('all');
  const [selectedUpgradeUser, setSelectedUpgradeUser] = useState('');
  const [officialCodes, setOfficialCodes] = useState({});
  const [verifyingRequest, setVerifyingRequest] = useState('');
  const [savingAccessMode, setSavingAccessMode] = useState(false);
  const [certificateKey, setCertificateKey] = useState('full-stack');
  const [certificateUsers, setCertificateUsers] = useState([]);
  const [loadingCertificateUsers, setLoadingCertificateUsers] = useState(false);
  const [updatingCertificate, setUpdatingCertificate] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    courseAPI.list()
      .then(({ data }) => {
        if (active) {
          setCourses(data.courses || []);
          if (!upgradeCourseId && data.courses?.length) setUpgradeCourseId(data.courses[0].slug || data.courses[0]._id);
        }
      })
      .catch((requestError) => {
        if (active) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoadingCourses(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingCertificateUsers(true);
    certificateAPI.adminEligibility(certificateKey)
      .then(({ data }) => {
        if (active) setCertificateUsers(data.users || []);
      })
      .catch((requestError) => {
        if (active) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoadingCertificateUsers(false);
      });
    return () => { active = false; };
  }, [certificateKey]);

  useEffect(() => {
    if (!upgradeCourseId) return undefined;
    let active = true;
    const params = { courseId: upgradeCourseId };
    if (upgradeUserMode === 'selected' && selectedUpgradeUser) params.userId = selectedUpgradeUser;
    setLoadingUpgradeRequests(true);
    upgradeAPI.adminList(params)
      .then(({ data }) => {
        if (active) setUpgradeRequests(data.requests || []);
      })
      .catch((requestError) => {
        if (active) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoadingUpgradeRequests(false);
      });
    return () => { active = false; };
  }, [upgradeCourseId, upgradeUserMode, selectedUpgradeUser]);

  useEffect(() => {
    if (!selectedCourse) {
      setLessons([]);
      return undefined;
    }

    let active = true;
    setLoadingLessons(true);
    lessonAdminAPI.list(selectedCourse)
      .then(({ data }) => {
        if (active) setLessons(data.lessons || []);
      })
      .catch((requestError) => {
        if (active) {
          setLessons([]);
          setError(errorMessage(requestError));
        }
      })
      .finally(() => {
        if (active) setLoadingLessons(false);
      });
    return () => { active = false; };
  }, [selectedCourse]);

  const handleCourseChange = (event) => {
    setSelectedCourse(event.target.value);
    setLessons([]);
    setSelectedLesson('');
    setVideoUrl('');
    setError('');
    setMessage('');
  };

  const handleLessonChange = (event) => {
    const lessonId = event.target.value;
    const lesson = lessons.find((item) => item._id === lessonId);
    setSelectedLesson(lessonId);
    setVideoUrl(lesson?.videoUrl || '');
    setError('');
    setMessage('');
  };

  const saveVideoUrl = async (event) => {
    event.preventDefault();
    if (!selectedLesson) return;

    setError('');
    setMessage('');
    setSaving(true);
    try {
      const { data } = await lessonAdminAPI.update(selectedLesson, { videoUrl: videoUrl.trim() });
      setLessons((current) => current.map((lesson) => (
        lesson._id === selectedLesson ? { ...lesson, ...data.lesson } : lesson
      )));
      setVideoUrl(data.lesson.videoUrl || '');
      setMessage(videoUrl.trim() ? 'Video link saved for this slide.' : 'Video link removed from this slide.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const verifyUpgrade = async (event, request) => {
    event.preventDefault();
    const officialCode = officialCodes[request._id];
    if (!officialCode?.trim()) {
      setError('Enter the official reference code before checking this request.');
      return;
    }

    setError('');
    setMessage('');
    setVerifyingRequest(request._id);
    try {
      const { data } = await upgradeAPI.verify(request._id, { officialCode });
      setUpgradeRequests((current) => current.map((item) => (
        item._id === request._id ? data.request : item
      )));
      setOfficialCodes((current) => ({ ...current, [request._id]: '' }));
      setMessage(data.request.status === 'approved'
        ? `${request.userId?.name || 'User'}'s ${request.courseId?.title || 'course'} is now unlocked.`
        : 'The references do not match. The course remains locked; verify the codes and try again.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setVerifyingRequest('');
    }
  };

  const selectedUpgradeCourse = courses.find((course) => (
    (course.slug || course._id) === upgradeCourseId
  ));
  const requestsForCourse = upgradeRequests.filter((request) => (
    String(request.courseId?._id || request.courseId) === String(selectedUpgradeCourse?._id)
  ));
  const usersForCourse = [...new Map(requestsForCourse.map((request) => {
    const user = request.userId;
    return [String(user?._id || user), user];
  })).values()].filter((user) => user && typeof user === 'object');
  const visibleUpgradeRequests = upgradeUserMode === 'all'
    ? requestsForCourse
    : requestsForCourse.filter((request) => (
      String(request.userId?._id || request.userId) === selectedUpgradeUser
    ));

  const saveCourseAccessMode = async (event) => {
    const mode = event.target.value;
    if (!selectedUpgradeCourse) return;
    setError('');
    setMessage('');
    setSavingAccessMode(true);
    try {
      const { data } = await courseAPI.update(selectedUpgradeCourse._id, {
        isPremium: mode === 'private',
      });
      setCourses((current) => current.map((course) => (
        course._id === selectedUpgradeCourse._id ? { ...course, ...data.course } : course
      )));
      setMessage(`${selectedUpgradeCourse.title} is now ${mode === 'private' ? 'private and requires an upgrade' : 'public and open to learners'}.`);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSavingAccessMode(false);
    }
  };

  const toggleCertificateRevocation = async (row) => {
    const certificate = row.certificate;
    if (!certificate) return;
    setError('');
    setMessage('');
    setUpdatingCertificate(`${row.user.id}:${certificate.certificateKey}`);
    try {
      await certificateAPI.updateRevocation({
        userId: row.user.id,
        certificateKey: certificate.certificateKey,
        revoked: !certificate.revoked,
        reason: certificate.revoked ? '' : 'Revoked by an administrator.',
      });
      const { data } = await certificateAPI.adminEligibility(certificateKey);
      setCertificateUsers(data.users || []);
      setMessage(certificate.revoked ? 'Certificate access restored; system eligibility is still required.' : 'Certificate download revoked.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setUpdatingCertificate('');
    }
  };

  const upgradeStatusStyle = {
    pending: 'bg-amber-50 text-amber-800',
    mismatch: 'bg-red-50 text-red-700',
    approved: 'bg-green-50 text-green-700',
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-10">
        <Link to="/admin" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-600"><FiArrowLeft /> Admin dashboard</Link>
        <div className="flex flex-col gap-8 lg:flex-row">
          <AdminSidebar />
          <main className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold text-slate-900">Settings</h1>
            <p className="mt-1 text-slate-600">Manage lesson media and server configuration.</p>

            {error && <p role="alert" className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            {message && <p role="status" className="mt-6 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{message}</p>}

            <section className="mt-6 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-lg font-bold text-slate-900">Course upgrade verification</h2>
              <p className="mt-2 text-sm text-slate-600">Choose a course and user scope. For private courses, enter the received FX receipt number for each request; only a matching reference unlocks that specific course.</p>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                <label className="text-sm font-medium text-slate-700">Course
                  <select value={upgradeCourseId} onChange={(event) => { setUpgradeCourseId(event.target.value); setSelectedUpgradeUser(''); }} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
                    <option value="">Select a course</option>
                    {courses.map((course) => <option key={course._id} value={course.slug || course._id}>{course.title}</option>)}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">User scope
                  <select value={upgradeUserMode} onChange={(event) => { setUpgradeUserMode(event.target.value); setSelectedUpgradeUser(''); }} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
                    <option value="all">All Users</option>
                    <option value="selected">Select User</option>
                  </select>
                </label>
                {upgradeUserMode === 'selected' && <label className="text-sm font-medium text-slate-700">User
                  <select value={selectedUpgradeUser} onChange={(event) => setSelectedUpgradeUser(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
                    <option value="">Select a user with a request</option>
                    {usersForCourse.map((user) => <option key={user._id || user} value={user._id || user}>{user.name || user.email || 'User'}</option>)}
                  </select>
                </label>}
              </div>
              {selectedUpgradeCourse && <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-4">
                <label className="text-sm font-medium text-slate-700">Course access mode
                  <select value={selectedUpgradeCourse.isPremium ? 'private' : 'public'} onChange={saveCourseAccessMode} disabled={savingAccessMode} className="ml-2 rounded-lg border border-slate-300 px-3 py-2">
                    <option value="private">Private — requires upgrade</option>
                    <option value="public">Public — openly viewable</option>
                  </select>
                </label>
              </div>}
              <div className="mt-5 space-y-4">
                {selectedUpgradeCourse && !selectedUpgradeCourse.isPremium
                  ? <p className="rounded-lg bg-blue-50 p-4 text-sm text-blue-800">This course is public. Learners can access it without upgrade verification.</p>
                  : loadingUpgradeRequests
                    ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">Loading upgrade requests...</p>
                  : !visibleUpgradeRequests.length
                    ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">{upgradeUserMode === 'selected' && !selectedUpgradeUser ? 'Select a user to review their request.' : 'No upgrade requests match this course and user scope.'}</p>
                    : visibleUpgradeRequests.map((request) => (
                    <form key={request._id} onSubmit={(event) => verifyUpgrade(event, request)} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-slate-900">{request.courseId?.title || 'Course'}</h3>
                          <p className="mt-1 text-sm text-slate-600">{request.userId?.name || 'User'} · {request.userId?.email || 'Account unavailable'}</p>
                        </div>
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${upgradeStatusStyle[request.status] || 'bg-slate-100 text-slate-600'}`}>
                          {request.status}
                        </span>
                      </div>
                      {request.status !== 'approved' && (
                        <div className="mt-4 flex flex-wrap items-end gap-3">
                          <label className="min-w-[220px] flex-1 text-sm font-medium text-slate-700">FX receipt number
                            <input
                              value={officialCodes[request._id] || ''}
                              onChange={(event) => setOfficialCodes((current) => ({ ...current, [request._id]: event.target.value }))}
                              required
                              maxLength={256}
                              autoComplete="off"
                              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                            />
                          </label>
                          <Button type="submit" disabled={verifyingRequest === request._id}>
                            {verifyingRequest === request._id ? 'Checking...' : 'Compare code'}
                          </Button>
                        </div>
                      )}
                    </form>
                  ))}
              </div>
            </section>

            <section className="mt-6 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-lg font-bold text-slate-900">Certificate eligibility oversight</h2>
              <p className="mt-2 text-sm text-slate-600">Eligibility is calculated from recorded course access, required lessons, active study time, and the best final-exam score. Admins may revoke or restore downloads, but cannot override missing system requirements.</p>
              <label className="mt-4 block max-w-md text-sm font-medium text-slate-700">Certificate track
                <select value={certificateKey} onChange={(event) => setCertificateKey(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
                  <option value="full-stack">Full-Stack certificate</option>
                  {courses.filter((course) => course.isPublished).map((course) => <option key={course._id} value={course.slug}>{course.title}</option>)}
                </select>
              </label>
              {loadingCertificateUsers
                ? <p className="mt-5 text-sm text-slate-500">Checking student eligibility...</p>
                : !certificateUsers.length
                  ? <p className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">No student accounts found.</p>
                  : <div className="mt-5 space-y-3">{certificateUsers.map((row) => (
                    <article key={row.user.id} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-slate-900">{row.user.name}</h3>
                          <p className="text-sm text-slate-500">{row.user.email}</p>
                          {row.certificate?.progress && <p className="mt-1 text-xs text-slate-500">Lessons: {row.certificate.progress.completed}/{row.certificate.progress.required}</p>}
                          {row.certificate?.requiredTimeMinutes > 0 && <p className="text-xs text-slate-500">Study time: {row.certificate.studiedMinutes}/{row.certificate.requiredTimeMinutes} minutes</p>}
                          {row.certificate?.exam && <p className="text-xs text-slate-500">Best exam score: {Number(row.certificate.exam.bestPercentage).toFixed(1)}% · {row.certificate.exam.attempts} attempt(s)</p>}
                        </div>
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${row.certificate?.eligible ? 'bg-green-100 text-green-700' : row.certificate?.revoked ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>
                          {row.certificate?.eligible ? 'Eligible' : row.certificate?.revoked ? 'Revoked' : 'Not eligible'}
                        </span>
                      </div>
                      {row.certificate?.reasons?.length > 0 && <ul className="mt-3 space-y-1 text-sm text-slate-600">{row.certificate.reasons.map((reason) => <li key={reason}>• {reason}</li>)}</ul>}
                      {row.certificate && (row.certificate.systemEligible || row.certificate.revoked) && <Button
                        type="button"
                        variant={row.certificate.revoked ? 'primary' : 'secondary'}
                        className="mt-3"
                        disabled={updatingCertificate === `${row.user.id}:${row.certificate.certificateKey}`}
                        onClick={() => toggleCertificateRevocation(row)}
                      >
                        {updatingCertificate === `${row.user.id}:${row.certificate.certificateKey}` ? 'Updating...' : row.certificate.revoked ? 'Restore download' : 'Revoke download'}
                      </Button>}
                    </article>
                  ))}</div>}
            </section>

            <section className="mt-6 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-lg font-bold text-slate-900">Course slide video links</h2>
              <p className="mt-2 text-sm text-slate-600">Select a course and lesson to add, update, or remove its YouTube video. Changes are saved with the lesson and appear on that slide.</p>
              <form onSubmit={saveVideoUrl} className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">Course
                  <select
                    value={selectedCourse}
                    onChange={handleCourseChange}
                    disabled={loadingCourses}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="">{loadingCourses ? 'Loading courses...' : 'Select a course'}</option>
                    {courses.map((course) => {
                      const courseKey = course.slug || course._id;
                      return <option key={courseKey} value={courseKey}>{course.title}</option>;
                    })}
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700">Slide / lesson
                  <select
                    value={selectedLesson}
                    onChange={handleLessonChange}
                    disabled={!selectedCourse || loadingLessons}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="">{loadingLessons ? 'Loading lessons...' : 'Select a slide / lesson'}</option>
                    {lessons.map((lesson) => (
                      <option key={lesson._id} value={lesson._id}>
                        {`Slide ${lesson.order}: ${lesson.title}`}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700 md:col-span-2">YouTube video URL
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(event) => setVideoUrl(event.target.value)}
                    disabled={!selectedLesson}
                    placeholder="https://youtube.com/watch?v=..."
                    maxLength={2048}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <span className="mt-1 block text-xs font-normal text-slate-500">Leave blank and save to remove the video from this slide.</span>
                </label>
                <div className="md:col-span-2">
                  <Button type="submit" disabled={!selectedLesson || saving}>
                    {saving ? 'Saving...' : 'Save video link'}
                  </Button>
                </div>
              </form>
              {!loadingCourses && courses.length === 0 && !error && (
                <p className="mt-4 text-sm text-slate-500">No courses are available to configure.</p>
              )}
            </section>

            <section className="mt-6 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-lg font-bold text-slate-900">Server configuration</h2>
              <p className="mt-2 text-sm text-slate-600">Secrets stay on the backend. Update server/.env and restart the API when changing MongoDB, JWT, email, or storage configuration.</p>
            </section>
          </main>
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;
