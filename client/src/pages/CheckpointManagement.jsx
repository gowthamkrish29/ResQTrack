import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import { MapPin, Plus, Edit, Search, X } from 'lucide-react';

const CheckpointManagement = () => {
  const { user } = useAuth();
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingCheckpoint, setEditingCheckpoint] = useState(null);
  const [formData, setFormData] = useState({
    checkpointName: '',
    checkpointCode: '',
    location: '',
    latitude: '',
    longitude: '',
    checkpointType: 'Intermediate',
    contactNumber: '',
    isActive: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchCheckpoints = async () => {
    try {
      const res = await api.get('/checkpoints');
      setCheckpoints(res.data.checkpoints || []);
    } catch (err) {
      console.error('Error fetching checkpoints:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCheckpoints();
  }, []);

  const openCreateModal = () => {
    setEditingCheckpoint(null);
    setFormData({
      checkpointName: '',
      checkpointCode: '',
      location: '',
      latitude: '11.5500',
      longitude: '76.6000',
      checkpointType: 'Intermediate',
      contactNumber: '+91 ',
      isActive: true,
    });
    setError('');
    setShowModal(true);
  };

  const openEditModal = (cp) => {
    setEditingCheckpoint(cp);
    setFormData({
      checkpointName: cp.checkpointName,
      checkpointCode: cp.checkpointCode,
      location: cp.location,
      latitude: cp.latitude,
      longitude: cp.longitude,
      checkpointType: cp.checkpointType,
      contactNumber: cp.contactNumber || '',
      isActive: cp.isActive,
    });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const payload = {
        ...formData,
        latitude: parseFloat(formData.latitude),
        longitude: parseFloat(formData.longitude),
      };

      if (editingCheckpoint) {
        await api.put(`/checkpoints/${editingCheckpoint._id}`, payload);
      } else {
        await api.post('/checkpoints', payload);
      }

      setShowModal(false);
      await fetchCheckpoints();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save checkpoint.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCheckpoints = checkpoints.filter((cp) => {
    const matchesFilter = filterType === 'ALL' || cp.checkpointType === filterType;
    const matchesSearch =
      cp.checkpointName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cp.checkpointCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cp.location.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-[#64748B]">Loading checkpoint records...</div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E8EDF2]">
        <div>
          <h1 className="text-2xl font-bold text-[#123B63]">Checkpoint Management</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Manage entry, exit, and intermediate checkpoints ({checkpoints.length} stations configured).
          </p>
        </div>

        {user?.role === 'police' && (
          <button
            type="button"
            onClick={openCreateModal}
            className="btn-gov-primary px-4 py-2 text-xs flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Checkpoint</span>
          </button>
        )}
      </div>

      <div className="gov-card p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search checkpoints, codes, locations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-[#CBD5E1] rounded-md pl-9 pr-3 py-2 text-xs text-[#263445] focus:outline-none focus:border-[#1D5D91]"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          {['ALL', 'Entry', 'Exit', 'Intermediate'].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setFilterType(type)}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                filterType === type
                  ? 'bg-[#1D5D91] text-white'
                  : 'bg-[#F5F7FA] text-[#263445] border border-[#E8EDF2] hover:bg-[#E8EDF2]'
              }`}
            >
              {type === 'ALL' ? 'All Types' : type}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCheckpoints.map((cp) => (
          <div key={cp._id} className="gov-card p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#EBF3FA] text-[#1D5D91] border border-blue-200">
                  {cp.checkpointCode}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[#F5F7FA] text-[#263445] border border-[#E8EDF2]">
                    {cp.checkpointType}
                  </span>
                  <StatusBadge status={cp.isActive ? 'Active' : 'DISMISSED'} />
                </div>
              </div>

              <h2 className="text-base font-bold text-[#123B63] mb-1">{cp.checkpointName}</h2>

              <p className="text-xs text-[#64748B] flex items-start gap-1.5 mb-3">
                <MapPin className="w-3.5 h-3.5 text-[#1D5D91] flex-shrink-0 mt-0.5" />
                <span>{cp.location}</span>
              </p>

              <div className="p-3 rounded bg-[#F5F7FA] border border-[#E8EDF2] space-y-1.5 text-xs mb-3">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Coordinates:</span>
                  <span className="font-mono text-[#263445]">
                    {cp.latitude.toFixed(4)}, {cp.longitude.toFixed(4)}
                  </span>
                </div>
                {cp.contactNumber && (
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Station Phone:</span>
                    <span className="font-mono text-[#263445]">{cp.contactNumber}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Assigned Staff:</span>
                  <span className="font-semibold text-[#123B63]">
                    {cp.assignedStaff?.length > 0
                      ? cp.assignedStaff.map((s) => s.name).join(', ')
                      : 'Unassigned'}
                  </span>
                </div>
              </div>
            </div>

            {user?.role === 'police' && (
              <div className="pt-3 border-t border-[#E8EDF2] flex justify-end">
                <button
                  type="button"
                  onClick={() => openEditModal(cp)}
                  className="btn-gov-secondary px-3 py-1.5 text-xs flex items-center gap-1.5"
                >
                  <Edit className="w-3.5 h-3.5 text-[#1D5D91]" />
                  <span>Edit Station</span>
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-[#E8EDF2] rounded-lg shadow-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E8EDF2]">
              <h2 className="text-base font-bold text-[#123B63]">
                {editingCheckpoint ? 'Edit Checkpoint Details' : 'Create New Checkpoint'}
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

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#263445] mb-1">Checkpoint Name *</label>
                <input
                  type="text"
                  required
                  value={formData.checkpointName}
                  onChange={(e) => setFormData({ ...formData, checkpointName: e.target.value })}
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#263445] mb-1">Checkpoint Code *</label>
                  <input
                    type="text"
                    required
                    value={formData.checkpointCode}
                    onChange={(e) => setFormData({ ...formData, checkpointCode: e.target.value.toUpperCase() })}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 font-mono uppercase text-[#123B63] focus:outline-none focus:border-[#1D5D91]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#263445] mb-1">Checkpoint Type *</label>
                  <select
                    value={formData.checkpointType}
                    onChange={(e) => setFormData({ ...formData, checkpointType: e.target.value })}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  >
                    <option value="Entry">Entry</option>
                    <option value="Exit">Exit</option>
                    <option value="Intermediate">Intermediate</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#263445] mb-1">Location Description *</label>
                <input
                  type="text"
                  required
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#263445] mb-1">Latitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={formData.latitude}
                    onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 font-mono text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#263445] mb-1">Longitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={formData.longitude}
                    onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 font-mono text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#263445] mb-1">Contact Phone</label>
                <input
                  type="text"
                  value={formData.contactNumber}
                  onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value })}
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="accent-[#1D5D91]"
                />
                <label htmlFor="isActive" className="text-[#263445] font-medium">
                  Checkpoint Active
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
                  {submitting ? 'Saving...' : 'Save Checkpoint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CheckpointManagement;
