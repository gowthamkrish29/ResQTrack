import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  LifeBuoy,
  AlertTriangle,
  CheckCircle,
  Compass,
  Phone,
  Send,
  Shield,
  Bell,
  MapPinOff,
  Eye,
  X,
  Clock,
} from 'lucide-react';

const RESCUE_STATUSES = [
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

const RESOLVED_STATUSES = ['Resolved', 'Closed', 'RESOLVED', 'CLOSED'];

const RescueDashboard = () => {
  const { user } = useAuth();
  const { socketTick } = useSocket();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ACTIVE'); // 'ACTIVE' | 'HISTORY'
  const [selectedCase, setSelectedCase] = useState(null);
  const [gpsHistory, setGpsHistory] = useState([]);

  // Quick update / progress note modal or inline controls
  const [newNote, setNewNote] = useState('');
  const [targetStatus, setTargetStatus] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmResolveOpen, setConfirmResolveOpen] = useState(false);

  const fetchRescueData = useCallback(async () => {
    try {
      const res = await api.get('/dashboard/rescue');
      setData(res.data);
      setSelectedCase((prev) => {
        if (!prev) return null;
        return res.data.cases?.find((c) => c._id === prev._id) || null;
      });
    } catch (err) {
      console.error('Failed to load rescue dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRescueData();
  }, [fetchRescueData]);

  useEffect(() => {
    if (socketTick > 0) {
      fetchRescueData();
    }
  }, [socketTick, fetchRescueData]);

  const openCasePanel = async (caseItem) => {
    setSelectedCase(caseItem);
    setTargetStatus('');
    setNewNote('');
    if (caseItem?.journey?._id) {
      try {
        const histRes = await api.get(`/gps/history/${caseItem.journey._id}`);
        setGpsHistory(histRes.data.history || []);
      } catch {
        setGpsHistory([]);
      }
    } else {
      setGpsHistory([]);
    }
  };

  const submitCaseUpdate = async () => {
    if (!newNote.trim() || !selectedCase) return;
    setActionLoading(true);
    try {
      const res = await api.post(`/cases/${selectedCase._id}/notes`, {
        note: newNote,
        updateStatus: targetStatus || undefined,
      });
      setSelectedCase(res.data.case);
      setNewNote('');
      setTargetStatus('');
      await fetchRescueData();
    } catch (err) {
      console.error('Error adding rescue note:', err);
    } finally {
      setActionLoading(false);
      setConfirmResolveOpen(false);
    }
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    if (!newNote.trim() || !selectedCase) return;
    if (targetStatus === 'Resolved' || targetStatus === 'Closed') {
      setConfirmResolveOpen(true);
    } else {
      submitCaseUpdate();
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-[#64748B]">
        <div className="w-10 h-10 border-4 border-[#E8EDF2] border-t-[#1D5D91] rounded-full animate-spin mb-3"></div>
        <p className="text-sm font-medium text-[#123B63]">Loading Rescue Operations Console...</p>
      </div>
    );
  }

  const { stats, cases, latestAlerts } = data || {};
  const activeCases = (cases || []).filter((c) => !RESOLVED_STATUSES.includes(c.status));
  const resolvedCases = (cases || []).filter((c) => RESOLVED_STATUSES.includes(c.status));
  const displayedCases = activeTab === 'ACTIVE' ? activeCases : resolvedCases;

  return (
    <div className="space-y-6">
      {/* Rescue Operations Header */}
      <div className="gov-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-md bg-emerald-50 border border-emerald-200 text-[#198754] flex items-center justify-center flex-shrink-0">
            <LifeBuoy className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#123B63]">Emergency Rescue Operations</h1>
            <p className="text-xs text-[#64748B] mt-0.5">
              Assigned Unit: <strong className="text-[#263445]">{user?.name}</strong> ({user?.badgeNumber || 'Rescue Team'})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/gps-map" className="btn-gov-primary px-4 py-2 text-xs flex items-center gap-1.5">
            <Compass className="w-4 h-4" />
            <span>Open GPS Live Map</span>
          </Link>
          <Link to="/cases" className="btn-gov-secondary px-4 py-2 text-xs">
            All Assigned Cases
          </Link>
        </div>
      </div>

      {/* 5 Emergency Operations Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className={`gov-card p-4 ${(stats?.newAlertsCount || 0) > 0 ? 'border-red-300 bg-red-50/20' : ''}`}>
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-1">
            <span>New Alerts</span>
            <Bell className="w-4 h-4 text-[#C62828]" />
          </div>
          <div className="text-2xl font-bold text-[#C62828]">{stats?.newAlertsCount || 0}</div>
          <p className="text-[11px] text-[#64748B] mt-1">Overdue & GPS disconnected</p>
        </div>

        <div className="gov-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-1">
            <span>Assigned Cases</span>
            <Shield className="w-4 h-4 text-[#123B63]" />
          </div>
          <div className="text-2xl font-bold text-[#123B63]">{stats?.assignedCasesCount || 0}</div>
          <p className="text-[11px] text-[#64748B] mt-1">Total assigned to unit</p>
        </div>

        <div className="gov-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-1">
            <span>Active Rescue Operations</span>
            <AlertTriangle className="w-4 h-4 text-[#1D5D91]" />
          </div>
          <div className="text-2xl font-bold text-[#1D5D91]">{stats?.assignedActiveCases || 0}</div>
          <p className="text-[11px] text-[#64748B] mt-1">Open rescue missions</p>
        </div>

        <div className="gov-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-1">
            <span>Resolved Cases</span>
            <CheckCircle className="w-4 h-4 text-[#198754]" />
          </div>
          <div className="text-2xl font-bold text-[#198754]">{stats?.resolvedCases || 0}</div>
          <p className="text-[11px] text-[#64748B] mt-1">Completed & closed</p>
        </div>

        <div className="gov-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-1">
            <span>GPS Unavailable Cases</span>
            <MapPinOff className="w-4 h-4 text-[#E6A23C]" />
          </div>
          <div className="text-2xl font-bold text-amber-700">{stats?.gpsUnavailableCasesCount || 0}</div>
          <p className="text-[11px] text-[#64748B] mt-1">Use last recorded checkpoint</p>
        </div>
      </div>

      {/* Section 1: New Emergency & Overdue / GPS Disconnection Notifications */}
      <div className="gov-card p-5">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E8EDF2]">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#C62828]" />
            <h2 className="text-base font-bold text-[#123B63]">
              New Overdue & GPS Disconnection Notifications
            </h2>
          </div>
          <Link to="/alerts" className="text-xs font-semibold text-[#1D5D91] hover:underline">
            View Full Watchlist
          </Link>
        </div>

        {latestAlerts && latestAlerts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {latestAlerts.slice(0, 6).map((alert) => {
              const j = alert.journey;
              const hasGps = Boolean(j?.lastKnownLocation?.isGpsExact && j?.lastKnownLocation?.latitude);
              return (
                <div
                  key={alert._id}
                  className="p-3.5 rounded-md bg-[#F5F7FA] border border-[#E8EDF2] text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-[#123B63]">
                        {alert.vehicle?.registrationNumber}
                      </span>
                      <StatusBadge status={alert.alertType} />
                      <StatusBadge status={alert.priority} />
                    </div>
                    <span className="text-[11px] font-mono text-[#64748B]">
                      {new Date(alert.createdAt).toLocaleTimeString()}
                    </span>
                  </div>

                  <p className="text-[#263445] leading-relaxed">{alert.description}</p>

                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-[#64748B]">
                    <div>
                      Driver: <strong className="text-[#263445]">{alert.vehicle?.driverName || alert.vehicle?.ownerName}</strong> ({alert.vehicle?.passengerCount} pax)
                    </div>
                    <div>
                      Contact: <strong className="text-[#263445]">{alert.vehicle?.contactNumber}</strong>
                    </div>
                    <div>
                      Route: <strong className="text-[#263445]">{j?.entryCheckpoint?.checkpointName || '—'}</strong> →{' '}
                      <strong className="text-[#263445]">{j?.expectedExitCheckpoint?.checkpointName || '—'}</strong>
                    </div>
                    <div>
                      Last GPS:{' '}
                      <strong className="font-mono text-[#263445]">
                        {hasGps
                          ? `${j.lastKnownLocation.latitude.toFixed(4)}, ${j.lastKnownLocation.longitude.toFixed(4)}`
                          : 'Unavailable (Use Checkpoint)'}
                      </strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-[#64748B] py-4 text-center">No new overdue or GPS alerts.</p>
        )}
      </div>

      {/* Section 2: Assigned Emergency Cases & Rescue History */}
      <div className="gov-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8EDF2]">
          <div>
            <h2 className="text-base font-bold text-[#123B63]">
              {activeTab === 'ACTIVE' ? 'Assigned Emergency Cases & Active Operations' : 'Completed Rescue History'}
            </h2>
            <p className="text-xs text-[#64748B]">
              Select a case to view full passenger details, GPS location history, and post status updates.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('ACTIVE')}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                activeTab === 'ACTIVE'
                  ? 'bg-[#1D5D91] text-white'
                  : 'bg-[#F5F7FA] text-[#263445] border border-[#E8EDF2]'
              }`}
            >
              Active Cases ({activeCases.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('HISTORY')}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                activeTab === 'HISTORY'
                  ? 'bg-[#1D5D91] text-white'
                  : 'bg-[#F5F7FA] text-[#263445] border border-[#E8EDF2]'
              }`}
            >
              Rescue History ({resolvedCases.length})
            </button>
          </div>
        </div>

        {displayedCases.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#E8EDF2] text-[#64748B] uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3 font-semibold">Case ID</th>
                  <th className="py-2.5 px-3 font-semibold">Vehicle Plate</th>
                  <th className="py-2.5 px-3 font-semibold">Driver & Passengers</th>
                  <th className="py-2.5 px-3 font-semibold">Expected Return</th>
                  <th className="py-2.5 px-3 font-semibold">Last Location & GPS Time</th>
                  <th className="py-2.5 px-3 font-semibold">Priority</th>
                  <th className="py-2.5 px-3 font-semibold">Case Status</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF2]">
                {displayedCases.map((c) => {
                  const j = c.journey;
                  const hasGps = Boolean(j?.lastKnownLocation?.isGpsExact && j?.lastKnownLocation?.latitude);
                  const gpsTime = j?.lastKnownLocation?.recordedAt || c.lastKnownLocation?.recordedAt;
                  const isDisconnected = j?.gpsStatus === 'DISCONNECTED' || !hasGps;

                  return (
                    <tr key={c._id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-3 font-mono font-bold text-[#123B63]">{c.caseNumber}</td>
                      <td className="py-3 px-3 font-mono font-bold text-[#263445]">
                        {c.vehicle?.registrationNumber}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#263445]">
                          {c.vehicle?.driverName || c.vehicle?.ownerName}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {c.vehicle?.driverMobile || c.vehicle?.contactNumber} • {c.vehicle?.passengerCount} pax
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[#263445]">
                        {j?.expectedReturnTime
                          ? new Date(j.expectedReturnTime).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[#123B63]">
                          {j?.lastRecordedCheckpoint?.checkpointName || c.lastKnownLocation?.checkpointName || '—'}
                        </div>
                        <div className="text-[11px] font-mono text-[#64748B]">
                          {hasGps ? (
                            <>
                              GPS: {j.lastKnownLocation.latitude.toFixed(4)}, {j.lastKnownLocation.longitude.toFixed(4)}{' '}
                              {j.gpsStatus === 'DISCONNECTED' && (
                                <span className="text-[#C62828] font-semibold">(Outdated / Disconnected)</span>
                              )}
                            </>
                          ) : (
                            <span className="text-amber-700">GPS Unavailable — Checkpoint Only</span>
                          )}
                        </div>
                        {gpsTime && (
                          <div className="text-[10px] font-mono text-[#64748B]">
                            Updated: {new Date(gpsTime).toLocaleTimeString()}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={c.priority} />
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openCasePanel(c)}
                          className="btn-gov-primary px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View / Update</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/gps-map?journeyId=${j?._id || ''}`)}
                          className="btn-gov-secondary px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
                        >
                          <Compass className="w-3 h-3 text-[#1D5D91]" />
                          <span>Open Map</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-[#64748B]">
            {activeTab === 'ACTIVE'
              ? 'No active rescue cases currently assigned to your team.'
              : 'No resolved rescue cases in history yet.'}
          </div>
        )}
      </div>

      {/* Section 3: Latest Case Updates Across Assigned Missions */}
      {cases && cases.length > 0 && (
        <div className="gov-card p-5">
          <h2 className="text-sm font-bold text-[#123B63] pb-3 mb-3 border-b border-[#E8EDF2]">
            Latest Case Activity Updates
          </h2>
          <div className="divide-y divide-[#E8EDF2]">
            {cases
              .flatMap((c) =>
                (c.progressNotes || []).map((n) => ({
                  ...n,
                  caseNumber: c.caseNumber,
                  plate: c.vehicle?.registrationNumber,
                }))
              )
              .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
              .slice(0, 6)
              .map((item, idx) => (
                <div key={item._id || idx} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono font-bold text-[#123B63]">{item.caseNumber}</span>
                    <span className="mx-1.5 text-[#64748B]">•</span>
                    <span className="font-mono font-semibold text-[#263445]">{item.plate}</span>
                    <span className="mx-1.5 text-[#64748B]">—</span>
                    <span className="text-[#263445]">{item.note}</span>
                  </div>
                  <div className="text-[11px] text-[#64748B] font-mono flex-shrink-0">
                    {item.author?.name} • {new Date(item.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Detailed Case Drawer / Modal with Progress Update + GPS History */}
      {selectedCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-[#E8EDF2] rounded-lg shadow-xl w-full max-w-3xl p-6 max-h-[90vh] flex flex-col text-xs">
            <div className="flex items-start justify-between pb-3 mb-4 border-b border-[#E8EDF2]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-bold font-mono text-[#123B63]">
                    {selectedCase.caseNumber}
                  </span>
                  <StatusBadge status={selectedCase.status} />
                  <StatusBadge status={selectedCase.priority} />
                </div>
                <p className="text-[#64748B] mt-1">
                  Assigned Officer: <strong className="text-[#263445]">{selectedCase.openedBy?.name}</strong> •
                  Vehicle: <strong className="font-mono text-[#123B63]">{selectedCase.vehicle?.registrationNumber}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCase(null)}
                className="text-[#64748B] hover:text-[#263445] p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-[#F5F7FA] border border-[#E8EDF2] rounded space-y-1">
                  <div className="font-bold uppercase text-[10px] text-[#64748B]">Driver & Passengers</div>
                  <div>Driver: <strong>{selectedCase.vehicle?.driverName || selectedCase.vehicle?.ownerName}</strong></div>
                  <div className="flex items-center gap-1">
                    Mobile:{' '}
                    <a
                      href={`tel:${selectedCase.vehicle?.driverMobile || selectedCase.vehicle?.contactNumber}`}
                      className="text-[#1D5D91] font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <Phone className="w-3 h-3" />
                      <span>{selectedCase.vehicle?.driverMobile || selectedCase.vehicle?.contactNumber}</span>
                    </a>
                  </div>
                  <div>Passengers: <strong>{selectedCase.vehicle?.passengerCount}</strong></div>
                  {selectedCase.vehicle?.passengerDetails?.length > 0 && (
                    <div className="pt-1 text-[11px] text-[#64748B]">
                      {selectedCase.vehicle.passengerDetails.map((p, i) => (
                        <div key={i}>
                          • {p.name} {p.contact ? `(${p.contact})` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-3.5 bg-[#F5F7FA] border border-[#E8EDF2] rounded space-y-1">
                  <div className="font-bold uppercase text-[10px] text-[#64748B]">Location & GPS Status</div>
                  <div>Entry Checkpoint: <strong>{selectedCase.journey?.entryCheckpoint?.checkpointName || '—'}</strong></div>
                  <div>Last Checkpoint: <strong className="text-[#123B63]">{selectedCase.journey?.lastRecordedCheckpoint?.checkpointName || '—'}</strong></div>
                  <div>
                    GPS Status: <StatusBadge status={selectedCase.journey?.gpsStatus || 'NOT_STARTED'} />
                  </div>
                  <div>
                    Latest GPS:{' '}
                    <span className="font-mono">
                      {selectedCase.journey?.lastKnownLocation?.isGpsExact &&
                      selectedCase.journey?.lastKnownLocation?.latitude
                        ? `${selectedCase.journey.lastKnownLocation.latitude.toFixed(5)}, ${selectedCase.journey.lastKnownLocation.longitude.toFixed(5)}`
                        : 'Unavailable'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3.5 bg-[#F5F7FA] border border-[#E8EDF2] rounded">
                <div className="font-bold uppercase text-[10px] text-[#64748B] mb-1">Incident Description</div>
                <p className="text-[#263445] leading-relaxed">{selectedCase.incidentDescription}</p>
              </div>

              {/* GPS Location History */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold uppercase text-[11px] text-[#64748B]">
                    GPS Location History ({gpsHistory.length} recorded pings)
                  </h3>
                  <button
                    type="button"
                    onClick={() => navigate(`/gps-map?journeyId=${selectedCase.journey?._id || ''}`)}
                    className="text-[#1D5D91] font-semibold hover:underline flex items-center gap-1"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Show Trail on Map</span>
                  </button>
                </div>
                {gpsHistory.length > 0 ? (
                  <div className="max-h-28 overflow-y-auto border border-[#E8EDF2] rounded divide-y divide-[#E8EDF2]">
                    {gpsHistory.slice().reverse().slice(0, 10).map((pt) => (
                      <div key={pt._id} className="px-3 py-1.5 flex items-center justify-between font-mono text-[11px]">
                        <span>
                          {pt.latitude.toFixed(5)}, {pt.longitude.toFixed(5)}{' '}
                          {pt.accuracy ? `(±${Math.round(pt.accuracy)}m)` : ''}
                        </span>
                        <span className="text-[#64748B]">{new Date(pt.timestamp).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-2.5 bg-[#F5F7FA] border border-[#E8EDF2] rounded text-[#64748B]">
                    No driver mobile GPS updates recorded for this journey. Use last recorded checkpoint location.
                  </div>
                )}
              </div>

              {/* Immutable Case Activity History */}
              <div>
                <h3 className="font-bold uppercase text-[11px] text-[#64748B] mb-2">
                  Case Activity History (Immutable Log)
                </h3>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {selectedCase.progressNotes?.map((note, idx) => (
                    <div key={note._id || idx} className="p-3 rounded bg-[#F5F7FA] border border-[#E8EDF2]">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-[#123B63]">
                          {note.author?.name || 'Officer'} ({note.author?.role?.toUpperCase()})
                        </span>
                        <span className="font-mono text-[11px] text-[#64748B]">
                          {new Date(note.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-[#263445]">{note.note}</p>
                      {(note.previousStatus || note.statusAtNote) && (
                        <div className="mt-1 text-[11px] font-semibold text-[#1D5D91]">
                          {note.previousStatus && note.previousStatus !== note.statusAtNote
                            ? `Status: ${note.previousStatus} → ${note.statusAtNote}`
                            : `Status: ${note.statusAtNote}`}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Update Status & Add Progress Note */}
            <form onSubmit={handleAddNote} className="pt-4 mt-4 border-t border-[#E8EDF2] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    required
                    placeholder="Enter rescue progress note & field observations..."
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-xs text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  />
                </div>
                <div>
                  <select
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-xs text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  >
                    <option value="">Keep Status ({selectedCase.status})</option>
                    {RESCUE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCase(null)}
                  className="btn-gov-secondary px-4 py-2 text-xs"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !newNote.trim()}
                  className="btn-gov-primary px-4 py-2 text-xs flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{actionLoading ? 'Updating...' : 'Save Progress Update'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmResolveOpen}
        title="Confirm Rescue Case Resolution"
        message={`Mark case ${selectedCase?.caseNumber} as ${targetStatus}? Confirm that the vehicle and all passengers are safely accounted for.`}
        confirmLabel={`Confirm ${targetStatus}`}
        loading={actionLoading}
        onConfirm={submitCaseUpdate}
        onCancel={() => setConfirmResolveOpen(false)}
      />
    </div>
  );
};

export default RescueDashboard;
