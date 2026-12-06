import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Button from '../components/common/Button';
import { useAuth } from '../context/AuthContext';

const Register = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, loading, register } = useAuth();
  const redirectFromQuery = new URLSearchParams(location.search).get('redirect_url');
  const from = location.state?.from || redirectFromQuery || '/dashboard';
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', role: 'student', invitationCode: '' });
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && isAuthenticated) navigate(from, { replace: true });
  }, [from, isAuthenticated, loading, navigate]);

  if (loading || isAuthenticated) return <div className="min-h-screen flex items-center justify-center text-gray-600">Loading authentication...</div>;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must contain at least 6 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await register(form);
      navigate(from, { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to create your account. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md rounded-lg bg-white p-8 shadow-md">
        <div className="mb-6 text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white shadow-sm">M</div>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">MollaVision</h1>
          <p className="mt-2 text-sm text-slate-600">Create an account to start learning.</p>
        </div>
        {error && <p className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-5">
          <label className="block text-sm font-medium text-gray-700">Full name
            <input type="text" autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </label>
          <label className="block text-sm font-medium text-gray-700">Email address
            <input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </label>
          <label className="block text-sm font-medium text-gray-700">Password
            <input type="password" autoComplete="new-password" minLength={6} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </label>
          <label className="block text-sm font-medium text-gray-700">Confirm password
            <input type="password" autoComplete="new-password" minLength={6} value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} required className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </label>
          <label className="block text-sm font-medium text-gray-700">Account type
            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value, invitationCode: '' })} className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="student">User</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          {form.role === 'admin' && (
            <label className="block text-sm font-medium text-gray-700">Administrator invitation code
              <input type="password" autoComplete="off" value={form.invitationCode} onChange={(event) => setForm({ ...form, invitationCode: event.target.value })} required className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" />
              <span className="mt-1 block text-xs font-normal text-slate-500">The server verifies this code; it is never stored in the frontend.</span>
            </label>
          )}
          <Button type="submit" disabled={isSubmitting} className="w-full">{isSubmitting ? 'Creating account...' : 'Sign Up'}</Button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account? <Link to={`/login?redirect_url=${encodeURIComponent(from)}`} className="font-medium text-blue-600 hover:text-blue-700">Log in</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
