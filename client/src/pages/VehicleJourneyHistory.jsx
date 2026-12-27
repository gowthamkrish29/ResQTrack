import React, { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import StatusBadge from '../components/StatusBadge';
import { Search, X, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';

const VehicleJourneyHistory = () => {
  const { user } = useAuth();
  const { socketTick } = useSocket();

  const [journeys, setJourneys] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [checkpointFilter, setCheckpointFilter] = useState('');
  const [sortBy, setSortBy] = useState('entryTime');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [selectedJourney, setSelectedJourney] = useState(null);
  const [scanTrail, setScanTrail] = useState([]);
  const [loadingTrail, setLoadingTrail] = useState(false);

  const isCheckpointStaff = user?.role === 'checkpoint';

  const fetchJourneys = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '12',
        sortBy,
        sortOrder,
      });
      if (statusFilter !== 'ALL') params.append('status', statusFilter);
      if (checkpointFilter) params.append('checkpointId', checkpointFilter);
      if (search.trim()) params.append('q', search.trim());

      const res = await api.get(`/vehicles/journeys?${params.toString()}`);
      setJourneys(res.data.journeys || []);
      setTotalPages(res.data.totalPages || 1);
      setTotal(res.data.total || 0);
    } catch (err) {
      console.error('Error fetching journeys:', err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, checkpointFilter, search, sortBy, sortOrder]);

  useEffect(() => {
    fetchJourneys();
  }, [fetchJourneys]);

  useEffect(() => {
    if (socketTick > 0) {
      fetchJourneys();
    }
  }, [socketTick, fetchJourneys]);

  useEffect(() => {
    if (!isCheckpointStaff) {
      api
        .get('/checkpoints')
        .then((res) => setCheckpoints(res.data.checkpoints || []))
        .catch((err) => console.error('Error fetching checkpoints:', err));
    }
  }, [isCheckpointStaff]);

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const openTrailModal = async (journey) => {
    setSelectedJourney(journey);
    setLoadingTrail(true);
    try {
      const res = await api.get(`/vehicles/journeys/${journey._id}`);
      setScanTrail(res.data.scans || []);
    } catch (err) {
      console.error('Error fetching scan trail:', err);
    } finally {
      setLoadingTrail(false);
    }
  };

  const pageTitle = isCheckpointStaff
    ? 'Station Journeys'
    : user?.role === 'rescue'
    ? 'Journey Records'
    : 'Vehicle Journey History';

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#E8EDF2]">
        <h1 className="text-2xl font-bold text-[#123B63]">{pageTitle}</h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          {isCheckpointStaff
            ? `Vehicles registered or scanned at ${user?.assignedCheckpoint?.checkpointName || 'your assigned checkpoint'}.`
            : 'Chronological vehicle entry, return deadline, checkpoint transit, and exit records across all stations.'}
        </p>
      </div>

      {/* Search, Filters & Sorting Controls */}
      <div className="gov-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search plate or visitor name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full bg-white border border-[#CBD5E1] rounded-md pl-9 pr-3 py-2 text-xs text-[#263445] focus:outline-none focus:border-[#1D5D91]"
            />
          </div>

          {!isCheckpointStaff && (
            <select
              value={checkpointFilter}
              onChange={(e) => {
                setCheckpointFilter(e.target.value);
                setPage(1);
              }}
              className="bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-xs text-[#263445] focus:outline-none focus:border-[#1D5D91]"
            >
              <option value="">All Checkpoints</option>
              {checkpoints.map((cp) => (
                <option key={cp._id} value={cp._id}>
                  {cp.checkpointName}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {['ALL', 'ACTIVE', 'OVERDUE', 'COMPLETED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                statusFilter === st
                  ? 'bg-[#1D5D91] text-white'
                  : 'bg-[#F5F7FA] text-[#263445] border border-[#E8EDF2] hover:bg-[#E8EDF2]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Journeys Table */}
      <div className="gov-card p-5 overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-sm text-[#64748B]">Loading journey records...</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F5F7FA] border-b border-[#E8EDF2] text-[#64748B] uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3 font-semibold">Vehicle Plate</th>
                    <th className="py-3 px-3 font-semibold">Visitor</th>
                    <th className="py-3 px-3 font-semibold">Entry Checkpoint</th>
                    <th className="py-3 px-3 font-semibold">Exit Checkpoint</th>
                    <th className="py-3 px-3 font-semibold">
                      <button
                        type="button"
                        onClick={() => toggleSort('entryTime')}
                        className="inline-flex items-center gap-1 hover:text-[#123B63]"
                      >
                        <span>Entry Time</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3 font-semibold">
                      <button
                        type="button"
                        onClick={() => toggleSort('expectedReturnTime')}
                        className="inline-flex items-center gap-1 hover:text-[#123B63]"
                      >
                        <span>Return Deadline</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3 font-semibold">Actual Exit Time</th>
                    <th className="py-3 px-3 font-semibold">Last Checkpoint & GPS</th>
                    <th className="py-3 px-3 font-semibold">
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-[#123B63]"
                      >
                        <span>Status</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right font-semibold">Trail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EDF2]">
                  {journeys.length > 0 ? (
                    journeys.map((j) => (
                      <tr key={j._id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-3">
                          <span className="font-mono font-bold text-[#123B63]">
                            {j.vehicle?.registrationNumber || 'UNKNOWN'}
                          </span>
                          <span className="block text-[11px] text-[#64748B]">
                            {j.vehicle?.vehicleType} • {j.vehicle?.passengerCount} pax
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[#263445]">{j.vehicle?.ownerName}</div>
                          <div className="text-[11px] text-[#64748B]">{j.vehicle?.contactNumber}</div>
                        </td>
                        <td className="py-3 px-3 text-[#263445]">
                          {j.entryCheckpoint?.checkpointName || '—'}
                        </td>
                        <td className="py-3 px-3 text-[#263445]">
                          {j.actualExitCheckpoint?.checkpointName || (
                            <span className="text-[#64748B]">
                              Exp: {j.expectedExitCheckpoint?.checkpointName || '—'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-[#64748B]">
                          {new Date(j.entryTime).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3 px-3 font-mono text-[#263445]">
                          {new Date(j.expectedReturnTime).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3 px-3 font-mono">
                          {j.actualExitTime ? (
                            <span className="text-[#198754] font-semibold">
                              {new Date(j.actualExitTime).toLocaleString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          ) : (
                            <span className="text-[#64748B]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-[#263445]">
                            {j.lastRecordedCheckpoint?.checkpointName || '—'}
                          </div>
                          <div className="text-[11px] font-mono text-[#64748B]">
                            {j.lastKnownLocation?.isGpsExact && j.lastKnownLocation?.latitude
                              ? `GPS: ${j.lastKnownLocation.latitude.toFixed(4)}, ${j.lastKnownLocation.longitude.toFixed(4)}`
                              : 'No vehicle GPS'}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={j.status} />
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => openTrailModal(j)}
                            className="btn-gov-secondary px-2.5 py-1 text-[11px]"
                          >
                            View Trail
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-[#64748B]">
                        No journeys match the current search or filter criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="pt-4 mt-4 border-t border-[#E8EDF2] flex items-center justify-between text-xs text-[#64748B]">
              <span>
                Showing page <strong className="text-[#263445]">{page}</strong> of{' '}
                <strong className="text-[#263445]">{totalPages}</strong> ({total} total journeys)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn-gov-secondary px-3 py-1.5 text-xs flex items-center gap-1 disabled:opacity-50"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="btn-gov-secondary px-3 py-1.5 text-xs flex items-center gap-1 disabled:opacity-50"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Scan Trail Modal */}
      {selectedJourney && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-[#E8EDF2] rounded-lg shadow-xl w-full max-w-2xl p-6 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E8EDF2]">
              <div>
                <h2 className="text-base font-bold text-[#123B63] flex items-center gap-2">
                  <span>Checkpoint Scan History</span>
                  <span className="font-mono text-[#1D5D91]">
                    {selectedJourney.vehicle?.registrationNumber}
                  </span>
                </h2>
                <p className="text-xs text-[#64748B]">
                  Chronological record of checkpoint scans for this journey.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJourney(null)}
                className="text-[#64748B] hover:text-[#263445] p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-2 space-y-3 text-xs">
              {loadingTrail ? (
                <div className="py-10 text-center text-[#64748B]">Loading scan trail...</div>
              ) : scanTrail.length > 0 ? (
                scanTrail.map((scan) => (
                  <div key={scan._id} className="p-3.5 rounded-md bg-[#F5F7FA] border border-[#E8EDF2] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <StatusBadge
                        status={
                          scan.scanType === 'ENTRY'
                            ? 'ACTIVE'
                            : scan.scanType === 'EXIT'
                            ? 'COMPLETED'
                            : 'Pending'
                        }
                      />
                      <span className="font-mono text-[#64748B]">
                        {new Date(scan.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div className="font-bold text-[#123B63]">
                      {scan.checkpoint?.checkpointName} ({scan.scanType})
                    </div>
                    <div className="text-[#64748B] flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Officer: <strong className="text-[#263445]">{scan.scannedBy?.name || 'Staff'}</strong>
                      </span>
                      <span className="font-mono">
                        {scan.isGpsExact
                          ? `Device GPS: ${scan.latitude.toFixed(4)}, ${scan.longitude.toFixed(4)}`
                          : `Checkpoint Coords: ${scan.latitude.toFixed(4)}, ${scan.longitude.toFixed(4)}`}
                      </span>
                    </div>
                    {scan.notes && (
                      <p className="text-[#263445] bg-white p-2 rounded border border-[#E8EDF2]">
                        {scan.notes}
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-[#64748B]">No scans logged for this journey.</div>
              )}
            </div>

            <div className="pt-4 mt-4 border-t border-[#E8EDF2] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedJourney(null)}
                className="btn-gov-secondary px-4 py-1.5 text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VehicleJourneyHistory;
