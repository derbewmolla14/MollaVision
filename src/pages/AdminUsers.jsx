import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiEdit2, FiSearch, FiTrash2, FiX } from 'react-icons/fi';
import AdminSidebar from '../components/admin/AdminSidebar';
import Button from '../components/common/Button';
import { adminAPI } from '../services/api';

const formatDateTime = (date) => date ? new Date(date).toLocaleString() : '—';

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ name: '', email: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await adminAPI.users({ search, role, status, page, limit: 50 });
      setUsers(data.users);
      setPages(data.pagination.pages || 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [role, status, page]);

  const viewUser = async (user) => {
    try {
      const { data } = await adminAPI.user(user._id);
      setSelected(data.user);
      setForm({ name: data.user.name, email: data.user.email });
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load account details.');
    }
  };

  const saveUser = async (event) => {
    event.preventDefault();
    try {
      const { data } = await adminAPI.updateUser(selected._id, form);
      setSelected(data.user);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update user details.');
    }
  };

  const changeRole = async (user) => {
    const nextRole = user.role === 'admin' ? 'student' : 'admin';
    const confirmation = nextRole === 'admin'
      ? `Grant administrator access to ${user.name}?`
      : `Remove administrator access from ${user.name}?`;
    if (!window.confirm(confirmation)) return;
    try {
      await adminAPI.updateRole(user._id, nextRole);
      await load();
      if (selected?._id === user._id) await viewUser(user);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update user role.');
    }
  };

  const changeStatus = async (user) => {
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    try {
      await adminAPI.updateStatus(user._id, nextStatus);
      await load();
      if (selected?._id === user._id) await viewUser(user);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to update account status.');
    }
  };

  const deleteUser = async (user) => {
    if (!window.confirm(`Permanently delete ${user.name} (${user.email}) and their account progress?`)) return;
    try {
      await adminAPI.deleteUser(user._id);
      if (selected?._id === user._id) setSelected(null);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to delete user.');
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
              <h1 className="text-3xl font-bold text-slate-900">User management</h1>
              <p className="mt-1 text-slate-600">Search accounts, review registration dates, edit details, and manage access.</p>
            </div>
            {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <div className="mb-5 flex flex-wrap gap-3">
              <form className="relative min-w-[220px] flex-1" onSubmit={(event) => { event.preventDefault(); setPage(1); load(); }}>
                <FiSearch className="absolute left-3 top-3 text-slate-400" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3" />
              </form>
              <select aria-label="Filter by role" value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }} className="rounded-lg border border-slate-300 px-3">
                <option value="">All roles</option><option value="student">Users</option><option value="admin">Administrators</option>
              </select>
              <select aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="rounded-lg border border-slate-300 px-3">
                <option value="">All statuses</option><option value="active">Active</option><option value="suspended">Inactive</option>
              </select>
            </div>
            <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <tr><th className="px-5 py-3">Account</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Registered</th><th className="px-5 py-3">Actions</th></tr>
                </thead>
                <tbody>
                  {loading ? <tr><td colSpan="5" className="px-5 py-8 text-center text-slate-500">Loading accounts...</td></tr>
                    : users.length === 0 ? <tr><td colSpan="5" className="px-5 py-8 text-center text-slate-500">No accounts found.</td></tr>
                      : users.map((account) => (
                        <tr key={account._id} className="border-b border-slate-100 last:border-0">
                          <td className="px-5 py-4"><p className="font-semibold text-slate-900">{account.name}</p><p className="text-slate-500">{account.email}</p></td>
                          <td className="px-5 py-4"><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">{account.role === 'admin' ? 'Admin' : 'User'}</span></td>
                          <td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${account.status === 'active' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{account.status === 'active' ? 'Active' : 'Inactive'}</span></td>
                          <td className="whitespace-nowrap px-5 py-4 text-slate-500">{formatDateTime(account.createdAt)}</td>
                          <td className="whitespace-nowrap px-5 py-4">
                            <button onClick={() => viewUser(account)} className="rounded-lg p-2 text-blue-600 hover:bg-blue-50" title="View and edit account"><FiEdit2 /></button>
                            <button onClick={() => changeRole(account)} className="rounded-lg px-2 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100" title="Change role">{account.role === 'admin' ? 'Make user' : 'Make admin'}</button>
                            <button onClick={() => changeStatus(account)} className="rounded-lg px-2 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">{account.status === 'active' ? 'Deactivate' : 'Activate'}</button>
                            <button onClick={() => deleteUser(account)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" title="Delete account"><FiTrash2 /></button>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
              <span>Page {page} of {pages}</span>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</Button>
                <Button variant="secondary" disabled={page >= pages || loading} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </div>
            {selected && (
              <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="account-details-title">
                <section className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
                  <div className="mb-5 flex items-start justify-between">
                    <div><h2 id="account-details-title" className="text-xl font-bold text-slate-900">Account details</h2><p className="text-sm text-slate-500">{selected.role === 'admin' ? 'Administrator' : 'User'} · {selected.status === 'active' ? 'Active' : 'Inactive'}</p></div>
                    <button onClick={() => setSelected(null)} aria-label="Close account details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><FiX /></button>
                  </div>
                  <dl className="mb-5 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                    <div><dt className="text-slate-500">Registered</dt><dd className="font-medium">{formatDateTime(selected.createdAt)}</dd></div>
                    <div><dt className="text-slate-500">Last updated</dt><dd className="font-medium">{formatDateTime(selected.updatedAt)}</dd></div>
                  </dl>
                  <form onSubmit={saveUser} className="space-y-4">
                    <label className="block text-sm font-medium text-slate-700">Full name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength={100} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
                    <label className="block text-sm font-medium text-slate-700">Email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
                    <Button type="submit">Save changes</Button>
                  </form>
                </section>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

export default AdminUsers;
