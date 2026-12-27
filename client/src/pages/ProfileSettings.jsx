import React, { useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { CheckCircle, AlertCircle, Server } from 'lucide-react';

const ProfileSettings = () => {
  const { user, updateUser } = useAuth();
  const { socket } = useSocket();

  const [name, setName] = useState(user?.name || '');
  const [contactPhone, setContactPhone] = useState(user?.contactPhone || '');
  const [badgeNumber, setBadgeNumber] = useState(user?.badgeNumber || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (password && password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (password && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name,
        contactPhone,
        badgeNumber,
      };
      if (password) payload.password = password;

      const res = await api.put('/auth/profile', payload);
      updateUser(res.data.user);
      setMessage('Profile and credentials updated successfully.');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="pb-4 border-b border-[#E8EDF2]">
        <h1 className="text-2xl font-bold text-[#123B63]">Profile & Settings</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Manage your official account details, password, and system connection status.
        </p>
      </div>

      {message && (
        <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-[#198754] flex items-center gap-2.5">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-[#C62828] flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="gov-card p-6 sm:p-8">
        <div className="flex items-center gap-3.5 pb-4 mb-6 border-b border-[#E8EDF2]">
          <div className="w-12 h-12 rounded-full bg-[#EBF3FA] border border-blue-200 text-[#123B63] font-bold text-lg flex items-center justify-center">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="text-base font-bold text-[#123B63]">{user?.name}</div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="px-2 py-0.5 rounded bg-[#EBF3FA] text-[#1D5D91] border border-blue-200 text-[10px] font-bold uppercase">
                {user?.role}
              </span>
              <span className="text-xs text-[#64748B] font-mono">
                Badge: {user?.badgeNumber || 'OFFICIAL'}
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#263445] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#263445] mb-1">
                Official Email (Read-Only)
              </label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full bg-[#F5F7FA] border border-[#E8EDF2] rounded-md px-3.5 py-2 text-sm font-mono text-[#64748B] cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#263445] mb-1">Contact Phone</label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm font-mono text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#263445] mb-1">Badge / Unit Code</label>
              <input
                type="text"
                value={badgeNumber}
                onChange={(e) => setBadgeNumber(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm font-mono text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E8EDF2]">
            <h3 className="text-sm font-bold text-[#123B63] mb-3">Change Password</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-[#263445] mb-1">
                  New Password (optional)
                </label>
                <input
                  type="password"
                  placeholder="Enter new password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#263445] mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E8EDF2] flex justify-end">
            <button type="submit" disabled={saving} className="btn-gov-primary px-6 py-2.5 text-sm">
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      </div>

      <div className="gov-card p-6 text-xs space-y-3">
        <div className="flex items-center gap-2 text-[#123B63] font-bold">
          <Server className="w-4 h-4 text-[#1D5D91]" />
          <span>System Connection Status</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="p-3 bg-[#F5F7FA] rounded border border-[#E8EDF2]">
            <span className="text-[#64748B] block mb-1">Database Target</span>
            <span className="font-mono text-[#123B63]">mongodb://127.0.0.1:27017/resqtrack</span>
          </div>

          <div className="p-3 bg-[#F5F7FA] rounded border border-[#E8EDF2]">
            <span className="text-[#64748B] block mb-1">Real-Time Socket.IO</span>
            <span className={`font-semibold ${socket?.connected ? 'text-[#198754]' : 'text-[#64748B]'}`}>
              {socket?.connected ? 'Connected (Real-Time Active)' : 'Connecting...'}
            </span>
          </div>

          <div className="p-3 bg-[#F5F7FA] rounded border border-[#E8EDF2]">
            <span className="text-[#64748B] block mb-1">Time Synchronization</span>
            <span className="font-mono text-[#263445]">UTC Storage / Local Display</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileSettings;
