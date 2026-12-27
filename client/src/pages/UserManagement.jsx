import React, { useState, useEffect } from 'react';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import { UserPlus, Search, X } from 'lucide-react';

const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'checkpoint',
    assignedCheckpoint: '',
    badgeNumber: '',
    contactPhone: '',
    isActive: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmToggleUser, setConfirmToggleUser] = useState(null);

  const fetchUsers = async () => {
    try {
      const res = await api.get('/users');
      setUsers(res.data.users || []);
    } catch (err) {
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCheckpoints = async () => {
    try {
      const res = await api.get('/checkpoints');
      setCheckpoints(res.data.checkpoints || []);
    } catch (err) {
      console.error('Error fetching checkpoints:', err);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchCheckpoints();
  }, []);

  const openCreateModal = () => {
    setEditingUser(null);
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'checkpoint',
      assignedCheckpoint: checkpoints.length > 0 ? checkpoints[0]._id : '',
      badgeNumber: 'STF-001',
      contactPhone: '+91 ',
      isActive: true,
    });
    setError('');
    setShowModal(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setFormData({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      assignedCheckpoint: u.assignedCheckpoint?._id || '',
      badgeNumber: u.badgeNumber || '',
      contactPhone: u.contactPhone || '',
      isActive: u.isActive,
    });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const payload = { ...formData };
      if (payload.role !== 'checkpoint') {
        payload.assignedCheckpoint = null;
      }
      if (editingUser && !payload.password) {
        delete payload.password;
      }

      if (editingUser) {
        await api.put(`/users/${editingUser._id}`, payload);
      } else {
        await api.post('/users', payload);
      }

      setShowModal(false);
      await fetchUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save user record.');
    } finally {
      setSubmitting(false);
    }
  };

  const executeToggleActive = async () => {
    if (!confirmToggleUser) return;
    try {
      await api.put(`/users/${confirmToggleUser._id}`, { isActive: !confirmToggleUser.isActive });
      await fetchUsers();
    } catch (err) {
      console.error('Error toggling user status:', err);
    } finally {
      setConfirmToggleUser(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const matchesSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.badgeNumber || '').toLowerCase().includes(search.toLowerCase());
    return matchesRole && matchesSearch;
  });

  if (loading) {
    return <div className="py-16 text-center text-sm text-[#64748B]">Loading personnel accounts...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E8EDF2]">
        <div>
          <h1 className="text-2xl font-bold text-[#123B63]">User Management</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Create and manage accounts for Police Officers, Checkpoint Staff, and Rescue Teams.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="btn-gov-primary px-4 py-2 text-xs flex items-center gap-1.5 self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add User Account</span>
        </button>
      </div>

      <div className="gov-card p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, email, or badge..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white border border-[#CBD5E1] rounded-md pl-9 pr-3 py-2 text-xs text-[#263445] focus:outline-none focus:border-[#1D5D91]"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          {['ALL', 'police', 'checkpoint', 'rescue'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 rounded text-xs font-semibold capitalize transition ${
                roleFilter === r
                  ? 'bg-[#1D5D91] text-white'
                  : 'bg-[#F5F7FA] text-[#263445] border border-[#E8EDF2] hover:bg-[#E8EDF2]'
              }`}
            >
              {r === 'ALL' ? 'All Roles' : r}
            </button>
          ))}
        </div>
      </div>

      <div className="gov-card p-5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#F5F7FA] border-b border-[#E8EDF2] text-[#64748B] uppercase tracking-wider text-[11px]">
                <th className="py-3 px-3 font-semibold">Name & Email</th>
                <th className="py-3 px-3 font-semibold">Role</th>
                <th className="py-3 px-3 font-semibold">Badge ID</th>
                <th className="py-3 px-3 font-semibold">Contact</th>
                <th className="py-3 px-3 font-semibold">Assigned Checkpoint</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EDF2]">
              {filteredUsers.map((u) => (
                <tr key={u._id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3 px-3">
                    <div className="font-semibold text-[#263445]">{u.name}</div>
                    <div className="text-[11px] text-[#64748B]">{u.email}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded bg-[#EBF3FA] text-[#1D5D91] border border-blue-200 font-semibold uppercase text-[10px]">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-[#263445]">{u.badgeNumber || '—'}</td>
                  <td className="py-3 px-3 font-mono text-[#64748B]">{u.contactPhone || '—'}</td>
                  <td className="py-3 px-3 text-[#263445]">
                    {u.assignedCheckpoint?.checkpointName || (u.role === 'police' ? 'Central HQ' : 'Field Unit')}
                  </td>
                  <td className="py-3 px-3">
                    <button type="button" onClick={() => setConfirmToggleUser(u)}>
                      <StatusBadge status={u.isActive ? 'Active' : 'OVERDUE'} />
                    </button>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      className="btn-gov-secondary px-2.5 py-1 text-[11px]"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-[#E8EDF2] rounded-lg shadow-xl w-full max-w-lg p-6 text-xs">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E8EDF2]">
              <h2 className="text-base font-bold text-[#123B63]">
                {editingUser ? 'Edit User Account' : 'Create User Account'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-[#64748B] hover:text-[#263445]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-xs text-[#C62828]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#263445] mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#263445] mb-1">Role *</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  >
                    <option value="checkpoint">Checkpoint Staff</option>
                    <option value="rescue">Rescue Team</option>
                    <option value="police">Police Officer</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#263445] mb-1">Official Email *</label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#263445] mb-1">
                    {editingUser ? 'New Password (optional)' : 'Password *'}
                  </label>
                  <input
                    type="password"
                    required={!editingUser}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  />
                </div>
              </div>

              {formData.role === 'checkpoint' && (
                <div>
                  <label className="block font-semibold text-[#263445] mb-1">Assigned Checkpoint *</label>
                  <select
                    value={formData.assignedCheckpoint}
                    onChange={(e) => setFormData({ ...formData, assignedCheckpoint: e.target.value })}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  >
                    {checkpoints.map((cp) => (
                      <option key={cp._id} value={cp._id}>
                        {cp.checkpointName} ({cp.checkpointCode})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#263445] mb-1">Badge ID</label>
                  <input
                    type="text"
                    value={formData.badgeNumber}
                    onChange={(e) => setFormData({ ...formData, badgeNumber: e.target.value })}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 font-mono text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#263445] mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={formData.contactPhone}
                    onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 font-mono text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="userActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="accent-[#1D5D91]"
                />
                <label htmlFor="userActive" className="text-[#263445] font-medium">
                  Account Active
                </label>
              </div>

              <div className="pt-4 border-t border-[#E8EDF2] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-gov-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-gov-primary px-5 py-2 text-xs">
                  {submitting ? 'Saving...' : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmToggleUser)}
        title={confirmToggleUser?.isActive ? 'Deactivate User Account' : 'Activate User Account'}
        message={`Are you sure you want to ${
          confirmToggleUser?.isActive ? 'deactivate' : 'activate'
        } the account for ${confirmToggleUser?.name} (${confirmToggleUser?.email})?`}
        confirmLabel={confirmToggleUser?.isActive ? 'Deactivate' : 'Activate'}
        variant={confirmToggleUser?.isActive ? 'danger' : 'primary'}
        onConfirm={executeToggleActive}
        onCancel={() => setConfirmToggleUser(null)}
      />
    </div>
  );
};

export default UserManagement;
