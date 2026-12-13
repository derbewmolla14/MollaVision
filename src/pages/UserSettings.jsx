import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '../components/common/Button';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { authAPI, courseAPI, upgradeAPI } from '../services/api';

const requestCourseId = (request) => request.courseId?._id || request.courseId;
const errorMessage = (error) => error.response?.data?.message || 'Unable to save your settings.';

const statusMessage = (status) => ({
  pending: 'Pending: waiting for the admin to enter the received reference code.',
  mismatch: 'The references do not match yet. Check your code or contact the admin.',
  approved: 'Approved: this course is unlocked for your account.',
}[status] || 'No upgrade request submitted for this course.');

const UserSettings = () => {
  const { user, refreshUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [searchParams] = useSearchParams();
  const requestedCourse = searchParams.get('course') || '';
  const [courses, setCourses] = useState([]);
  const [requests, setRequests] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(requestedCourse);
  const [referenceCode, setReferenceCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingUpgrade, setSavingUpgrade] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [email, setEmail] = useState(user?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([courseAPI.list(), upgradeAPI.mine()])
      .then(([courseResponse, requestResponse]) => {
        if (!active) return;
        const availableCourses = courseResponse.data.courses || [];
        setCourses(availableCourses);
        setRequests(requestResponse.data.requests || []);
        if (requestedCourse && availableCourses.some((course) => course.slug === requestedCourse)) {
          setSelectedCourse(requestedCourse);
        }
      })
      .catch((requestError) => {
        if (active) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [requestedCourse]);

  useEffect(() => {
    setEmail(user?.email || '');
  }, [user?.email]);

  const premiumCourses = useMemo(
    () => courses.filter((course) => course.isPremium),
    [courses]
  );
  const selectedCourseInfo = premiumCourses.find((course) => course.slug === selectedCourse);
  const selectedRequest = requests.find((request) => requestCourseId(request) === selectedCourseInfo?._id);

  const submitUpgrade = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSavingUpgrade(true);
    try {
      const { data } = await upgradeAPI.submit({ courseId: selectedCourse, submittedCode: referenceCode });
      setRequests((current) => [
        data.request,
        ...current.filter((request) => requestCourseId(request) !== selectedCourseInfo?._id),
      ]);
      setReferenceCode('');
      setMessage(statusMessage(data.request.status));
      const { data: courseData } = await courseAPI.list();
      setCourses(courseData.courses || []);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSavingUpgrade(false);
    }
  };

  const updateAccount = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (newPassword && newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setError('The new password must contain at least 6 characters.');
      return;
    }

    setSavingProfile(true);
    try {
      const payload = { currentPassword, email };
      if (newPassword) payload.newPassword = newPassword;
      await authAPI.updateProfile(payload);
      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMessage('Account settings updated successfully.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSavingProfile(false);
    }
  };

  const uploadAvatar = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setMessage('');
    if (file.size > 5 * 1024 * 1024) {
      setError('Profile images must be 5 MB or smaller.');
      return;
    }

    const formData = new FormData();
    formData.append('avatar', file);
    setUploadingImage(true);
    try {
      await authAPI.uploadProfileImage(formData);
      await refreshUser();
      setMessage('Profile picture updated.');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setUploadingImage(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container-custom py-10">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Account</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">User Settings</h1>
          <p className="mt-2 text-slate-600">Manage course upgrades, appearance, profile picture, and sign-in details.</p>
        </div>

        {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="mb-5 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{message}</p>}

        <div className="grid gap-6 xl:grid-cols-2">
          <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-xl font-bold text-slate-900">Upgrade a course</h2>
            <p className="mt-2 text-sm text-slate-600">Pay using one of the methods below, then submit the reference code. An administrator compares it with the received code; only a match unlocks this course.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-sm font-medium text-slate-500">Commercial Bank of Ethiopia</p>
                <p className="mt-1 text-lg font-bold text-slate-900">1000520180226</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-4">
                <p className="text-sm font-medium text-slate-500">Telebirr</p>
                <p className="mt-1 text-lg font-bold text-slate-900">0937100547</p>
              </div>
            </div>
            <form onSubmit={submitUpgrade} className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-700">Premium course
                <select
                  required
                  value={selectedCourse}
                  onChange={(event) => {
                    setSelectedCourse(event.target.value);
                    setError('');
                    setMessage('');
                  }}
                  disabled={loading || savingUpgrade}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="">{loading ? 'Loading courses...' : 'Select a course'}</option>
                  {premiumCourses.map((course) => (
                    <option key={course._id} value={course.slug} disabled={course.hasAccess}>
                      {course.title}{course.hasAccess ? ' (unlocked)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              {selectedCourseInfo && (
                <p role="status" className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {selectedCourseInfo.hasAccess
                    ? 'This course is already unlocked.'
                    : statusMessage(selectedRequest?.status)}
                </p>
              )}
              <label className="block text-sm font-medium text-slate-700">FX / receipt reference code
                <input
                  value={referenceCode}
                  onChange={(event) => setReferenceCode(event.target.value)}
                  required
                  maxLength={256}
                  disabled={!selectedCourseInfo || selectedCourseInfo.hasAccess || savingUpgrade}
                  autoComplete="off"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  placeholder="Enter the code from your payment"
                />
              </label>
              <p className="text-xs text-slate-500">Letter case and whitespace are ignored when the administrator checks the code.</p>
              <Button type="submit" disabled={!selectedCourseInfo || selectedCourseInfo.hasAccess || savingUpgrade}>
                {savingUpgrade ? 'Submitting...' : selectedRequest ? 'Update reference code' : 'Submit upgrade request'}
              </Button>
            </form>

            {requests.length > 0 && (
              <div className="mt-6 border-t border-slate-200 pt-5">
                <h3 className="font-semibold text-slate-900">Your upgrade requests</h3>
                <ul className="mt-3 space-y-2">
                  {requests.map((request) => (
                    <li key={request._id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                      <span className="font-medium text-slate-800">{request.courseId?.title || 'Course'}</span>
                      <span className="capitalize text-slate-600">{request.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-xl font-bold text-slate-900">Appearance</h2>
            <p className="mt-2 text-sm text-slate-600">Your theme preference is saved on this device and used across the app.</p>
            <div className="mt-5 flex items-center justify-between gap-4 rounded-lg bg-slate-50 p-4">
              <span className="font-medium text-slate-800">{theme === 'dark' ? 'Dark mode' : 'Light mode'}</span>
              <Button type="button" variant="secondary" aria-pressed={theme === 'dark'} onClick={toggleTheme}>
                Switch to {theme === 'dark' ? 'light' : 'dark'} mode
              </Button>
            </div>

            <div className="mt-8 border-t border-slate-200 pt-6">
              <h2 className="text-xl font-bold text-slate-900">Profile picture</h2>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                {user?.profileImage
                  ? <img src={user.profileImage} alt="Your profile" className="h-20 w-20 rounded-full object-cover" />
                  : <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-100 text-2xl font-bold text-blue-700">{user?.name?.slice(0, 1).toUpperCase()}</div>}
                <label className="text-sm font-medium text-slate-700">
                  <span className="sr-only">Upload a profile picture</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={uploadAvatar}
                    disabled={uploadingImage}
                    className="block max-w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:font-semibold file:text-blue-700"
                  />
                  <span className="mt-1 block text-xs font-normal text-slate-500">{uploadingImage ? 'Uploading...' : 'PNG, JPEG, or WebP · 5 MB maximum'}</span>
                </label>
              </div>
            </div>

            <form onSubmit={updateAccount} className="mt-8 space-y-4 border-t border-slate-200 pt-6">
              <h2 className="text-xl font-bold text-slate-900">Email and password</h2>
              <label className="block text-sm font-medium text-slate-700">Email address
                <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">Current password
                <input type="password" required autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="block text-sm font-medium text-slate-700">New password <span className="font-normal text-slate-500">(optional)</span>
                <input type="password" autoComplete="new-password" minLength={6} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              {newPassword && (
                <label className="block text-sm font-medium text-slate-700">Confirm new password
                  <input type="password" autoComplete="new-password" minLength={6} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
              )}
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? 'Saving...' : 'Save account changes'}
              </Button>
            </form>
          </section>
        </div>

        <Link to="/courses" className="mt-8 inline-flex font-semibold text-blue-600 hover:text-blue-700">Back to courses</Link>
      </div>
    </div>
  );
};

export default UserSettings;
