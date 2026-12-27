import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import { RefreshCw, CheckCircle, LifeBuoy, Shield, X } from 'lucide-react';

const OverdueAlerts = () => {
  const { user } = useAuth();
  const { socketTick } = useSocket();
  const navigate = useNavigate();

  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [rescueTeams, setRescueTeams] = useState([]);

  const [dispatchModalAlert, setDispatchModalAlert] = useState(null);
  const [selectedRescueTeam, setSelectedRescueTeam] = useState('');
  const [casePriority, setCasePriority] = useState('HIGH');
  const [incidentDescription, setIncidentDescription] = useState('');
  const [submittingCase, setSubmittingCase] = useState(false);

  const [statusModalAlert, setStatusModalAlert] = useState(null);
  const [newStatus, setNewStatus] = useState('INVESTIGATING');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState(false);

  const [confirmDispatchOpen, setConfirmDispatchOpen] = useState(false);

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await api.get('/alerts');
      setAlerts(res.data.alerts || []);
    } catch (err) {
      console.error('Error fetching alerts:', err);
    } finally {
      setLoading(false);
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  useEffect(() => {
    if (socketTick > 0) {
      fetchAlerts();
    }
  }, [socketTick, fetchAlerts]);

  useEffect(() => {
    if (user?.role === 'police') {
      api
        .get('/users?role=rescue')
        .then((res) => {
          setRescueTeams(res.data.users || []);
          if (res.data.users?.length > 0) {
            setSelectedRescueTeam(res.data.users[0]._id);
          }
        })
        .catch((err) => console.error('Error fetching rescue teams:', err));
    }
  }, [user]);

  const handleManualCheck = async () => {
    setChecking(true);
    try {
      await api.post('/alerts/check-overdue');
      await fetchAlerts();
    } catch (err) {
      console.error('Manual check error:', err);
      setChecking(false);
    }
  };

  const openDispatchModal = (alert) => {
    setDispatchModalAlert(alert);
    setIncidentDescription(
      `Vehicle ${alert.vehicle?.registrationNumber} failed to return by deadline (${
        alert.journey?.expectedReturnTime
          ? new Date(alert.journey.expectedReturnTime).toLocaleTimeString()
          : 'N/A'
      }). Last known checkpoint: ${alert.lastKnownCheckpoint?.checkpointName || 'Unknown'}. Field verification requested.`
    );
  };

  const executeCreateCase = async () => {
    if (!dispatchModalAlert) return;

    setSubmittingCase(true);
    try {
      await api.post('/cases', {
        vehicleId: dispatchModalAlert.vehicle?._id,
        journeyId: dispatchModalAlert.journey?._id,
        alertId: dispatchModalAlert._id,
        assignedRescueTeam: selectedRescueTeam || null,
        incidentDescription,
        priority: casePriority,
      });

      setConfirmDispatchOpen(false);
      setDispatchModalAlert(null);
      await fetchAlerts();
      navigate('/cases');
    } catch (err) {
      console.error('Error creating emergency case:', err);
    } finally {
      setSubmittingCase(false);
    }
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!statusModalAlert) return;

    setSubmittingStatus(true);
    try {
      await api.put(`/alerts/${statusModalAlert._id}/status`, {
        status: newStatus,
        resolutionNotes,
      });

      setStatusModalAlert(null);
      await fetchAlerts();
    } catch (err) {
      console.error('Error updating alert status:', err);
    } finally {
      setSubmittingStatus(false);
    }
  };

  const filteredAlerts = alerts.filter((a) => {
    if (statusFilter === 'ALL') return true;
    return a.status === statusFilter;
  });

  const pageTitle = user?.role === 'rescue' ? 'Overdue Watchlist' : 'Overdue Alerts';

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-[#64748B]">Loading overdue alerts...</div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E8EDF2]">
        <div>
          <h1 className="text-2xl font-bold text-[#123B63]">{pageTitle}</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Automated deadline monitoring for vehicles that have not recorded an exit scan before expected return time.
          </p>
        </div>

        <button
          type="button"
          onClick={handleManualCheck}
          disabled={checking}
          className="btn-gov-secondary px-4 py-2 text-xs flex items-center gap-2 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#1D5D91] ${checking ? 'animate-spin' : ''}`} />
          <span>{checking ? 'Checking Deadlines...' : 'Check Deadlines Now'}</span>
        </button>
      </div>

      {/* Verification Principle Notice */}
      <div className="p-4 rounded-lg bg-[#EBF3FA] border border-blue-200 text-xs text-[#263445] flex items-start gap-3">
        <Shield className="w-5 h-5 text-[#123B63] flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-[#123B63]">Verification Protocol Principle</p>
          <p className="text-[#263445] mt-0.5 leading-relaxed">
            A missed deadline triggers a verification alert to check on the vehicle and driver, not an automatic assumption that passengers are in danger. Police officers may review checkpoint logs, attempt contact, and create an emergency rescue case when appropriate.
          </p>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="gov-card p-2 flex flex-wrap items-center gap-1.5 text-xs">
        {['ALL', 'OPEN', 'INVESTIGATING', 'RESOLVED', 'DISMISSED'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded font-semibold transition ${
              statusFilter === st
                ? 'bg-[#1D5D91] text-white'
                : 'text-[#263445] hover:bg-[#F5F7FA]'
            }`}
          >
            {st} ({alerts.filter((a) => (st === 'ALL' ? true : a.status === st)).length})
          </button>
        ))}
      </div>

      {/* Detailed Alert Cards */}
      <div className="space-y-4">
        {filteredAlerts.length > 0 ? (
          filteredAlerts.map((alert) => {
            const j = alert.journey;
            const hasGps = Boolean(
              j?.lastKnownLocation?.isGpsExact &&
              j?.lastKnownLocation?.latitude != null &&
              j?.lastKnownLocation?.longitude != null
            );

            return (
              <div
                key={alert._id}
                className={`gov-card p-5 space-y-4 ${
                  alert.status === 'OPEN' ? 'border-red-300' : ''
                }`}
              >
                {/* Card Top Row */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#E8EDF2]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono font-bold text-base text-[#123B63]">
                      {alert.vehicle?.registrationNumber || 'UNKNOWN'}
                    </span>
                    <span className="text-xs text-[#64748B] font-medium">
                      ({alert.vehicle?.vehicleType || 'Vehicle'})
                    </span>
                    <StatusBadge status={alert.alertType} />
                    <StatusBadge status={alert.status} />
                  </div>
                  <div className="text-xs text-[#64748B]">
                    Alert Created:{' '}
                    <span className="font-mono text-[#263445]">
                      {new Date(alert.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#263445] leading-relaxed">{alert.description}</p>

                {/* Complete Alert Dossier Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-[#F5F7FA] p-3.5 rounded border border-[#E8EDF2]">
                  <div>
                    <span className="text-[#64748B] block text-[11px]">Visitor Name & Passengers</span>
                    <strong className="text-[#263445]">
                      {alert.vehicle?.ownerName || '—'} ({alert.vehicle?.passengerCount || 1} pax)
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[11px]">Contact Number</span>
                    <strong className="text-[#123B63]">{alert.vehicle?.contactNumber || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[11px]">Entry Checkpoint & Time</span>
                    <strong className="text-[#263445]">
                      {j?.entryCheckpoint?.checkpointName || '—'}
                    </strong>
                    <span className="block font-mono text-[11px] text-[#64748B]">
                      {j?.entryTime ? new Date(j.entryTime).toLocaleString() : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[11px]">Expected Exit Time</span>
                    <strong className="font-mono text-[#C62828]">
                      {j?.expectedReturnTime ? new Date(j.expectedReturnTime).toLocaleString() : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[11px]">Last Recorded Checkpoint</span>
                    <strong className="text-[#123B63]">
                      {j?.lastRecordedCheckpoint?.checkpointName ||
                        alert.lastKnownCheckpoint?.checkpointName ||
                        '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[11px]">Last GPS Coordinates</span>
                    <strong className="font-mono text-[#263445]">
                      {hasGps
                        ? `${j.lastKnownLocation.latitude.toFixed(5)}, ${j.lastKnownLocation.longitude.toFixed(5)}`
                        : 'Not available (Checkpoint only)'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[11px]">GPS Update Timestamp</span>
                    <strong className="font-mono text-[#263445]">
                      {hasGps && j.lastKnownLocation.recordedAt
                        ? new Date(j.lastKnownLocation.recordedAt).toLocaleString()
                        : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#64748B] block text-[11px]">Resolution Notes</span>
                    <span className="text-[#263445]">{alert.resolutionNotes || 'Pending review'}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                {(user?.role === 'police' || user?.role === 'checkpoint') && (
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStatusModalAlert(alert);
                        setNewStatus(alert.status);
                        setResolutionNotes(alert.resolutionNotes || '');
                      }}
                      className="btn-gov-secondary px-3 py-1.5 text-xs"
                    >
                      Update Alert Status
                    </button>

                    {user?.role === 'police' &&
                      alert.status !== 'RESOLVED' &&
                      alert.status !== 'DISMISSED' && (
                        <button
                          type="button"
                          onClick={() => openDispatchModal(alert)}
                          className="btn-gov-danger px-3.5 py-1.5 text-xs flex items-center gap-1.5"
                        >
                          <LifeBuoy className="w-3.5 h-3.5" />
                          <span>Create & Assign Emergency Case</span>
                        </button>
                      )}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="gov-card py-14 text-center">
            <CheckCircle className="w-10 h-10 text-[#198754] mx-auto mb-2" />
            <h3 className="text-sm font-bold text-[#123B63]">No Overdue Alerts Found</h3>
            <p className="text-xs text-[#64748B] mt-1">
              All vehicles are operating within their scheduled return deadlines.
            </p>
          </div>
        )}
      </div>

      {/* Create Emergency Case Modal */}
      {dispatchModalAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-[#E8EDF2] rounded-lg shadow-xl w-full max-w-lg p-6 text-xs">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E8EDF2]">
              <h2 className="text-base font-bold text-[#123B63] flex items-center gap-2">
                <LifeBuoy className="w-4 h-4 text-[#C62828]" />
                <span>Create & Assign Emergency Case</span>
              </h2>
              <button
                type="button"
                onClick={() => setDispatchModalAlert(null)}
                className="text-[#64748B] hover:text-[#263445]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setConfirmDispatchOpen(true);
              }}
              className="space-y-4"
            >
              <div className="p-3 bg-[#F5F7FA] border border-[#E8EDF2] rounded space-y-1">
                <div>
                  Vehicle:{' '}
                  <strong className="font-mono text-[#123B63]">
                    {dispatchModalAlert.vehicle?.registrationNumber}
                  </strong>
                </div>
                <div>
                  Visitor: <strong>{dispatchModalAlert.vehicle?.ownerName}</strong> (
                  {dispatchModalAlert.vehicle?.contactNumber})
                </div>
                <div>
                  Last Checkpoint:{' '}
                  <strong>{dispatchModalAlert.lastKnownCheckpoint?.checkpointName || '—'}</strong>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#263445] mb-1">
                  Assign Rescue Team *
                </label>
                <select
                  required
                  value={selectedRescueTeam}
                  onChange={(e) => setSelectedRescueTeam(e.target.value)}
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                >
                  {rescueTeams.map((team) => (
                    <option key={team._id} value={team._id}>
                      {team.name} ({team.badgeNumber || 'Rescue Team'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#263445] mb-1">Priority *</label>
                <select
                  value={casePriority}
                  onChange={(e) => setCasePriority(e.target.value)}
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                >
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#263445] mb-1">
                  Incident Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={incidentDescription}
                  onChange={(e) => setIncidentDescription(e.target.value)}
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                ></textarea>
              </div>

              <div className="pt-3 border-t border-[#E8EDF2] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDispatchModalAlert(null)}
                  className="btn-gov-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-gov-danger px-4 py-2 text-xs">
                  Create Emergency Case
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Alert Status Modal */}
      {statusModalAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-[#E8EDF2] rounded-lg shadow-xl w-full max-w-md p-6 text-xs">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E8EDF2]">
              <h2 className="text-base font-bold text-[#123B63]">Update Verification Alert</h2>
              <button
                type="button"
                onClick={() => setStatusModalAlert(null)}
                className="text-[#64748B] hover:text-[#263445]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateStatus} className="space-y-4">
              <div>
                <label className="block font-semibold text-[#263445] mb-1">Alert Status *</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="INVESTIGATING">INVESTIGATING</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="DISMISSED">DISMISSED</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#263445] mb-1">
                  Verification / Resolution Notes
                </label>
                <textarea
                  rows={3}
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Enter driver contact outcome or verification details..."
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                ></textarea>
              </div>

              <div className="pt-3 border-t border-[#E8EDF2] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStatusModalAlert(null)}
                  className="btn-gov-secondary px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submittingStatus} className="btn-gov-primary px-4 py-2 text-xs">
                  {submittingStatus ? 'Saving...' : 'Save Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDispatchOpen}
        title="Confirm Emergency Case Dispatch"
        message={`Dispatch an emergency rescue case for vehicle ${dispatchModalAlert?.vehicle?.registrationNumber} (${casePriority} priority)? The assigned rescue team will receive this case immediately on their dashboard.`}
        confirmLabel="Confirm Dispatch"
        variant="danger"
        loading={submittingCase}
        onConfirm={executeCreateCase}
        onCancel={() => setConfirmDispatchOpen(false)}
      />
    </div>
  );
};

export default OverdueAlerts;
