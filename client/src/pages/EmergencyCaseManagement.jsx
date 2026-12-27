import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import { Send, Compass, X, Phone } from 'lucide-react';

const RESOLVED_STATUSES = ['Resolved', 'Closed', 'RESOLVED', 'CLOSED'];

const CASE_WORKFLOW_STATUSES = [
  'Pending Verification',
  'Confirmed Emergency',
  'Assigned',
  'Rescue Team Dispatched',
  'Search in Progress',
  'Vehicle Located',
  'Rescue in Progress',
  'Resolved',
  'Closed',
];

const EmergencyCaseManagement = () => {
  const { user } = useAuth();
  const { socketTick } = useSocket();

  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCase, setSelectedCase] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [noteText, setNoteText] = useState('');
  const [updateStatus, setUpdateStatus] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);
  const [confirmResolveOpen, setConfirmResolveOpen] = useState(false);

  const [showReassignModal, setShowReassignModal] = useState(false);
  const [rescueTeams, setRescueTeams] = useState([]);
  const [newRescueTeamId, setNewRescueTeamId] = useState('');
  const [submittingReassign, setSubmittingReassign] = useState(false);

  const fetchCases = useCallback(async () => {
    try {
      const res = await api.get('/cases');
      const list = res.data.cases || [];
      setCases(list);
      setSelectedCase((prev) => {
        if (list.length === 0) return null;
        if (!prev) return list[0];
        return list.find((c) => c._id === prev._id) || list[0];
      });
    } catch (err) {
      console.error('Error fetching emergency cases:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  useEffect(() => {
    if (socketTick > 0) {
      fetchCases();
    }
  }, [socketTick, fetchCases]);

  useEffect(() => {
    if (user?.role === 'police') {
      api
        .get('/users?role=rescue')
        .then((res) => {
          setRescueTeams(res.data.users || []);
          if (res.data.users?.length > 0) {
            setNewRescueTeamId(res.data.users[0]._id);
          }
        })
        .catch((err) => console.error('Error fetching rescue teams:', err));
    }
  }, [user]);

  const executeAddNote = async () => {
    if (!noteText.trim() || !selectedCase) return;

    setSubmittingNote(true);
    try {
      const res = await api.post(`/cases/${selectedCase._id}/notes`, {
        note: noteText,
        updateStatus: updateStatus || undefined,
      });

      setSelectedCase(res.data.case);
      setNoteText('');
      setUpdateStatus('');
      await fetchCases();
    } catch (err) {
      console.error('Error adding progress note:', err);
    } finally {
      setSubmittingNote(false);
      setConfirmResolveOpen(false);
    }
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    if (!noteText.trim() || !selectedCase) return;
    if (updateStatus === 'Resolved' || updateStatus === 'Closed') {
      setConfirmResolveOpen(true);
    } else {
      executeAddNote();
    }
  };

  const handleReassign = async (e) => {
    e.preventDefault();
    if (!newRescueTeamId || !selectedCase) return;

    setSubmittingReassign(true);
    try {
      const res = await api.put(`/cases/${selectedCase._id}/assign`, {
        rescueTeamId: newRescueTeamId,
      });
      setSelectedCase(res.data.case);
      setShowReassignModal(false);
      await fetchCases();
    } catch (err) {
      console.error('Error reassigning rescue team:', err);
    } finally {
      setSubmittingReassign(false);
    }
  };

  const filteredCases = cases.filter((c) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'ACTIVE') return !RESOLVED_STATUSES.includes(c.status);
    if (statusFilter === 'RESOLVED') return RESOLVED_STATUSES.includes(c.status);
    return c.status === statusFilter;
  });

  const pageTitle = user?.role === 'rescue' ? 'Assigned Cases' : 'Emergency Case Management';

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-[#64748B]">Loading emergency cases...</div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E8EDF2]">
        <div>
          <h1 className="text-2xl font-bold text-[#123B63]">{pageTitle}</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            {user?.role === 'rescue'
              ? 'Cases assigned to your rescue team. Update status and record field progress notes.'
              : 'Coordinate emergency dispatches, rescue unit assignments, and progress tracking.'}
          </p>
        </div>

        <div className="gov-card p-1 flex items-center gap-1 text-xs self-start sm:self-auto">
          {['ALL', 'ACTIVE', 'RESOLVED'].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`px-3 py-1.5 rounded font-semibold transition ${
                statusFilter === f
                  ? 'bg-[#1D5D91] text-white'
                  : 'text-[#263445] hover:bg-[#F5F7FA]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Queue */}
        <div className="gov-card p-5">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E8EDF2]">
            <h2 className="text-sm font-bold text-[#123B63]">Cases Queue</h2>
            <span className="px-2 py-0.5 rounded bg-[#EBF3FA] text-[#1D5D91] text-xs font-bold">
              {filteredCases.length}
            </span>
          </div>

          <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
            {filteredCases.length > 0 ? (
              filteredCases.map((c) => {
                const isSelected = selectedCase?._id === c._id;
                return (
                  <div
                    key={c._id}
                    onClick={() => setSelectedCase(c)}
                    className={`p-3.5 rounded-md border cursor-pointer transition text-xs ${
                      isSelected
                        ? 'bg-[#EBF3FA] border-[#1D5D91]'
                        : 'bg-white border-[#E8EDF2] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-mono font-bold text-[#123B63]">{c.caseNumber}</span>
                      <StatusBadge status={c.priority} />
                    </div>
                    <div className="font-mono font-bold text-[#263445] mb-1">
                      {c.vehicle?.registrationNumber || 'VEHICLE'}
                    </div>
                    <p className="text-[#64748B] line-clamp-2 mb-2 leading-relaxed">
                      {c.incidentDescription}
                    </p>
                    <div className="flex items-center justify-between pt-2 border-t border-[#E8EDF2]">
                      <StatusBadge status={c.status} />
                      <span className="text-[11px] text-[#64748B] truncate ml-2">
                        {c.assignedRescueTeam?.name || 'Unassigned'}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-12 text-center text-xs text-[#64748B]">
                No emergency cases matching the selected filter.
              </div>
            )}
          </div>
        </div>

        {/* Right Case Details */}
        <div className="lg:col-span-2 gov-card p-6">
          {selectedCase ? (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E8EDF2]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-bold font-mono text-[#123B63]">
                      {selectedCase.caseNumber}
                    </span>
                    <StatusBadge status={selectedCase.status} />
                    <StatusBadge status={selectedCase.priority} />
                  </div>
                  <p className="text-xs text-[#64748B] mt-1">
                    Assigned Police Officer: <strong className="text-[#263445]">{selectedCase.openedBy?.name}</strong> ({selectedCase.openedBy?.badgeNumber || 'Police'}) •{' '}
                    {new Date(selectedCase.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {user?.role === 'police' && (
                    <button
                      type="button"
                      onClick={() => setShowReassignModal(true)}
                      className="btn-gov-secondary px-3 py-1.5 text-xs"
                    >
                      Reassign Team
                    </button>
                  )}
                  <Link
                    to={`/gps-map?journeyId=${selectedCase.journey?._id || ''}`}
                    className="btn-gov-primary px-3 py-1.5 text-xs flex items-center gap-1.5"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>View GPS Map</span>
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 bg-[#F5F7FA] border border-[#E8EDF2] rounded-md space-y-1.5">
                  <div className="font-bold uppercase text-[11px] text-[#64748B]">
                    Vehicle & Visitor Information
                  </div>
                  <div>
                    Registration No.:{' '}
                    <strong className="font-mono text-[#123B63]">
                      {selectedCase.vehicle?.registrationNumber}
                    </strong>
                  </div>
                  <div>
                    Driver Name: <strong className="text-[#263445]">{selectedCase.vehicle?.driverName || selectedCase.vehicle?.ownerName}</strong>
                  </div>
                  <div className="flex items-center gap-1">
                    <span>Contact:</span>
                    <a
                      href={`tel:${selectedCase.vehicle?.driverMobile || selectedCase.vehicle?.contactNumber}`}
                      className="text-[#1D5D91] font-semibold flex items-center gap-1 hover:underline"
                    >
                      <Phone className="w-3 h-3" />
                      <span>{selectedCase.vehicle?.driverMobile || selectedCase.vehicle?.contactNumber}</span>
                    </a>
                  </div>
                  <div>
                    Passengers:{' '}
                    <strong>
                      {selectedCase.vehicle?.passengerCount} ({selectedCase.vehicle?.vehicleType})
                    </strong>
                  </div>
                </div>

                <div className="p-4 bg-[#F5F7FA] border border-[#E8EDF2] rounded-md space-y-1.5">
                  <div className="font-bold uppercase text-[11px] text-[#64748B]">
                    Checkpoint & Location Information
                  </div>
                  <div>
                    Entry Checkpoint:{' '}
                    <strong>{selectedCase.journey?.entryCheckpoint?.checkpointName || '—'}</strong>
                  </div>
                  <div>
                    Expected Return:{' '}
                    <span className="font-mono">
                      {selectedCase.journey?.expectedReturnTime
                        ? new Date(selectedCase.journey.expectedReturnTime).toLocaleString()
                        : '—'}
                    </span>
                  </div>
                  <div>
                    Last Checkpoint:{' '}
                    <strong className="text-[#123B63]">
                      {selectedCase.journey?.lastRecordedCheckpoint?.checkpointName ||
                        selectedCase.lastKnownLocation?.checkpointName}
                    </strong>
                  </div>
                  <div>
                    Available GPS:{' '}
                    <span className="font-mono">
                      {selectedCase.journey?.lastKnownLocation?.isGpsExact &&
                      selectedCase.journey?.lastKnownLocation?.latitude
                        ? `${selectedCase.journey.lastKnownLocation.latitude.toFixed(5)}, ${selectedCase.journey.lastKnownLocation.longitude.toFixed(5)}`
                        : 'Unavailable (Checkpoint location only)'}
                    </span>
                  </div>
                  <div>
                    Assigned Rescue Team:{' '}
                    <strong className="text-[#198754]">
                      {selectedCase.assignedRescueTeam?.name || 'Unassigned'}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-[#F5F7FA] border border-[#E8EDF2] rounded-md text-xs">
                <div className="font-bold uppercase text-[11px] text-[#64748B] mb-1">
                  Incident Description
                </div>
                <p className="text-[#263445] leading-relaxed">{selectedCase.incidentDescription}</p>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2.5">
                  Case Activity History ({selectedCase.progressNotes?.length || 0})
                </h3>
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {selectedCase.progressNotes?.map((note, idx) => (
                    <div
                      key={note._id || idx}
                      className="p-3 rounded-md bg-[#F5F7FA] border border-[#E8EDF2] text-xs"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-[#123B63]">
                          {note.author?.name} ({note.author?.role?.toUpperCase()})
                        </span>
                        <span className="text-[#64748B] font-mono text-[11px]">
                          {new Date(note.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-[#263445]">{note.note}</p>
                      {(note.previousStatus || note.statusAtNote) && (
                        <span className="inline-block mt-1 text-[11px] font-semibold text-[#1D5D91]">
                          {note.previousStatus && note.previousStatus !== note.statusAtNote
                            ? `Status: ${note.previousStatus} → ${note.statusAtNote}`
                            : `Status: ${note.statusAtNote}`}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAddNote} className="pt-4 border-t border-[#E8EDF2] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      required
                      placeholder="Add rescue progress note..."
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-xs text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                    />
                  </div>
                  <div>
                    <select
                      value={updateStatus}
                      onChange={(e) => setUpdateStatus(e.target.value)}
                      className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-xs text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                    >
                      <option value="">Keep Status ({selectedCase.status})</option>
                      {CASE_WORKFLOW_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingNote || !noteText.trim()}
                    className="btn-gov-primary px-4 py-2 text-xs flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{submittingNote ? 'Saving...' : 'Update Case & Add Note'}</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="py-20 text-center text-xs text-[#64748B]">
              Select a case from the list to view details.
            </div>
          )}
        </div>
      </div>

      {showReassignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-[#E8EDF2] rounded-lg shadow-xl w-full max-w-md p-6 text-xs">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E8EDF2]">
              <h2 className="text-base font-bold text-[#123B63]">Reassign Rescue Team</h2>
              <button
                type="button"
                onClick={() => setShowReassignModal(false)}
                className="text-[#64748B] hover:text-[#263445]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReassign} className="space-y-4">
              <div>
                <label className="block font-semibold text-[#263445] mb-1">Select Rescue Team</label>
                <select
                  value={newRescueTeamId}
                  onChange={(e) => setNewRescueTeamId(e.target.value)}
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                >
                  {rescueTeams.map((team) => (
                    <option key={team._id} value={team._id}>
                      {team.name} ({team.badgeNumber})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-[#E8EDF2] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReassignModal(false)}
                  className="btn-gov-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submittingReassign} className="btn-gov-primary px-4 py-2 text-xs">
                  {submittingReassign ? 'Assigning...' : 'Confirm Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmResolveOpen}
        title="Confirm Case Resolution"
        message={`Mark emergency case ${selectedCase?.caseNumber} as ${updateStatus}? Please confirm all passengers and vehicle recovery steps have been verified.`}
        confirmLabel={`Confirm ${updateStatus}`}
        loading={submittingNote}
        onConfirm={executeAddNote}
        onCancel={() => setConfirmResolveOpen(false)}
      />
    </div>
  );
};

export default EmergencyCaseManagement;
