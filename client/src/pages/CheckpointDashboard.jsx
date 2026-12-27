import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import StatusBadge from '../components/StatusBadge';
import {
  Radio,
  Car,
  CheckCircle,
  Clock,
  AlertTriangle,
  ScanLine,
  MapPin,
  Search,
  QrCode,
  Copy,
  ExternalLink,
  X,
} from 'lucide-react';

const CheckpointDashboard = () => {
  const { user } = useAuth();
  const { socketTick } = useSocket();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // QR Modal state
  const [qrModalInfo, setQrModalInfo] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchCheckpointData = useCallback(async () => {
    try {
      const res = await api.get('/dashboard/checkpoint');
      setData(res.data);
    } catch (err) {
      console.error('Failed to load checkpoint dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCheckpointData();
  }, [fetchCheckpointData]);

  useEffect(() => {
    if (socketTick > 0) {
      fetchCheckpointData();
    }
  }, [socketTick, fetchCheckpointData]);

  const handleOpenQrModal = async (journey) => {
    setQrLoading(true);
    setCopied(false);
    try {
      const res = await api.post(`/vehicles/journeys/${journey._id}/tracking-token`, { revoke: false });
      setQrModalInfo({
        journeyCode: journey.journeyCode || journey._id.slice(-8).toUpperCase(),
        plate: journey.vehicle?.registrationNumber,
        driverName: journey.vehicle?.driverName || journey.vehicle?.ownerName,
        url: `${window.location.origin}${res.data.trackingPath}`,
        path: res.data.trackingPath,
      });
    } catch (err) {
      console.error('Error generating QR link:', err);
    } finally {
      setQrLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-[#64748B]">
        <div className="w-10 h-10 border-4 border-[#E8EDF2] border-t-[#1D5D91] rounded-full animate-spin mb-3"></div>
        <p className="text-sm font-medium text-[#123B63]">Loading Checkpoint Operations Console...</p>
      </div>
    );
  }

  const { checkpoint, stats, relevantOverdue, recentScans, stationJourneys } = data || {};

  const filteredJourneys = (stationJourneys || []).filter((j) => {
    const matchesStatus = statusFilter === 'ALL' || j.status === statusFilter;
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (j.vehicle?.registrationNumber || '').toLowerCase().includes(q) ||
      (j.vehicle?.driverName || j.vehicle?.ownerName || '').toLowerCase().includes(q) ||
      (j.journeyCode || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Checkpoint Operations Header & Primary Action Bar */}
      <div className="gov-card p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-md bg-[#EBF3FA] border border-blue-200 text-[#123B63] flex items-center justify-center flex-shrink-0">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#EBF3FA] text-[#1D5D91] border border-blue-200">
                  {checkpoint?.checkpointCode || 'CP-STATION'}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[#F5F7FA] text-[#263445] border border-[#E8EDF2]">
                  {checkpoint?.checkpointType || 'Checkpoint'} Station
                </span>
              </div>
              <h1 className="text-xl font-bold text-[#123B63] mt-1">
                {checkpoint?.checkpointName || 'Checkpoint Operations Dashboard'}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] mt-1">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#1D5D91]" />
                  <span>{checkpoint?.location || 'Assigned Sector'}</span>
                </span>
                <span>•</span>
                <span>
                  Duty Staff: <strong className="text-[#263445]">{user?.name}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/vehicles/register"
              className="btn-gov-primary px-4 py-2.5 text-xs flex items-center gap-1.5"
            >
              <Car className="w-4 h-4" />
              <span>Register Vehicle</span>
            </Link>
            <Link
              to="/vehicles/verify"
              className="btn-gov-secondary px-4 py-2.5 text-xs flex items-center gap-1.5"
            >
              <ScanLine className="w-4 h-4 text-[#1D5D91]" />
              <span>Verify Vehicle Exit</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Checkpoint Statistics (Focused Operations Only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="gov-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-1">
            <span>Today&apos;s Entries</span>
            <Car className="w-4 h-4 text-[#1D5D91]" />
          </div>
          <div className="text-2xl font-bold text-[#123B63]">{stats?.entriesToday || 0}</div>
          <p className="text-[11px] text-[#64748B] mt-1">Registered at this checkpoint today</p>
        </div>

        <div className="gov-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-1">
            <span>Vehicles Currently Inside</span>
            <Clock className="w-4 h-4 text-[#198754]" />
          </div>
          <div className="text-2xl font-bold text-[#198754]">{stats?.currentlyRegistered || 0}</div>
          <p className="text-[11px] text-[#64748B] mt-1">Active journeys from this post</p>
        </div>

        <div className="gov-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-1">
            <span>Completed Exits</span>
            <CheckCircle className="w-4 h-4 text-[#1D5D91]" />
          </div>
          <div className="text-2xl font-bold text-[#123B63]">{stats?.exitsToday || 0}</div>
          <p className="text-[11px] text-[#64748B] mt-1">Exit scans verified today</p>
        </div>

        <div
          className={`gov-card p-4 ${
            (stats?.overdueCount || 0) > 0 ? 'border-red-300 bg-red-50/30' : ''
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-1">
            <span>Overdue Journeys</span>
            <AlertTriangle
              className={`w-4 h-4 ${(stats?.overdueCount || 0) > 0 ? 'text-[#C62828]' : 'text-[#64748B]'}`}
            />
          </div>
          <div
            className={`text-2xl font-bold ${
              (stats?.overdueCount || 0) > 0 ? 'text-[#C62828]' : 'text-[#123B63]'
            }`}
          >
            {stats?.overdueCount || 0}
          </div>
          <p className="text-[11px] text-[#64748B] mt-1">Exceeded expected return time</p>
        </div>
      </div>

      {/* Overdue Vehicles Section */}
      {relevantOverdue && relevantOverdue.length > 0 && (
        <div className="gov-card p-5 border-red-300 bg-red-50/30">
          <div className="flex items-center gap-2.5 mb-3">
            <AlertTriangle className="w-5 h-5 text-[#C62828]" />
            <div>
              <h2 className="text-sm font-bold text-[#C62828]">Overdue Vehicles at This Checkpoint</h2>
              <p className="text-xs text-[#64748B]">
                Vehicles scheduled to return or originating from this checkpoint whose expected return time has passed.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {relevantOverdue.map((j) => (
              <div
                key={j._id}
                className="p-3.5 bg-white border border-red-200 rounded-md flex items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#123B63]">
                      {j.vehicle?.registrationNumber}
                    </span>
                    <StatusBadge status="OVERDUE" />
                    <StatusBadge status={j.gpsStatus || 'NOT_STARTED'} />
                  </div>
                  <div className="text-[#263445] font-medium">
                    {j.vehicle?.driverName || j.vehicle?.ownerName} •{' '}
                    {j.vehicle?.driverMobile || j.vehicle?.contactNumber}
                  </div>
                  <div className="text-[#64748B]">
                    Expected Return:{' '}
                    <span className="font-mono text-[#C62828]">
                      {new Date(j.expectedReturnTime).toLocaleString()}
                    </span>
                  </div>
                </div>

                <Link
                  to={`/vehicles/verify?reg=${encodeURIComponent(j.vehicle?.registrationNumber || '')}`}
                  className="btn-gov-primary px-3 py-1.5 text-xs flex-shrink-0"
                >
                  Verify Exit
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter + Active/Station Journeys Table */}
      <div className="gov-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#E8EDF2]">
          <div>
            <h2 className="text-base font-bold text-[#123B63]">
              Checkpoint Vehicles & Active Journeys
            </h2>
            <p className="text-xs text-[#64748B]">
              Showing records assigned to {checkpoint?.checkpointName} only.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search plate, driver, Journey ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-white border border-[#CBD5E1] rounded-md pl-8 pr-3 py-1.5 text-xs text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>

            <div className="flex items-center gap-1">
              {['ALL', 'ACTIVE', 'OVERDUE', 'COMPLETED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1.5 rounded text-xs font-semibold transition ${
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
        </div>

        {filteredJourneys.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#E8EDF2] text-[#64748B] uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3 font-semibold">Journey ID</th>
                  <th className="py-2.5 px-3 font-semibold">Registration No.</th>
                  <th className="py-2.5 px-3 font-semibold">Driver & Pax</th>
                  <th className="py-2.5 px-3 font-semibold">Entry Time</th>
                  <th className="py-2.5 px-3 font-semibold">Expected Return</th>
                  <th className="py-2.5 px-3 font-semibold">Driver GPS Status</th>
                  <th className="py-2.5 px-3 font-semibold">Journey Status</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF2]">
                {filteredJourneys.map((j) => (
                  <tr key={j._id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#1D5D91]">
                      {j.journeyCode || j._id.slice(-8).toUpperCase()}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#123B63]">
                      {j.vehicle?.registrationNumber}
                    </td>
                    <td className="py-2.5 px-3 text-[#263445]">
                      <div className="font-semibold">{j.vehicle?.driverName || j.vehicle?.ownerName}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {j.vehicle?.passengerCount} pax • {j.vehicle?.vehicleType}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#64748B]">
                      {new Date(j.entryTime).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#263445]">
                      {new Date(j.expectedReturnTime).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={j.gpsStatus || 'NOT_STARTED'} />
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={j.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                      {j.status !== 'COMPLETED' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenQrModal(j)}
                            disabled={qrLoading}
                            className="btn-gov-secondary px-2 py-1 text-[11px] inline-flex items-center gap-1"
                            title="Show driver GPS tracking QR code"
                          >
                            <QrCode className="w-3 h-3 text-[#1D5D91]" />
                            <span>QR Link</span>
                          </button>
                          <Link
                            to={`/vehicles/verify?reg=${encodeURIComponent(j.vehicle?.registrationNumber || '')}`}
                            className="btn-gov-primary px-2.5 py-1 text-[11px] inline-block"
                          >
                            Verify Exit
                          </Link>
                        </>
                      )}
                      {j.status === 'COMPLETED' && (
                        <span className="text-[11px] text-[#64748B]">
                          Exited {j.actualExitTime ? new Date(j.actualExitTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-[#64748B]">
            No vehicles match your search or status filter at this checkpoint.
          </div>
        )}
      </div>

      {/* Recent Entry & Exit Activity */}
      <div className="gov-card p-5">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E8EDF2]">
          <h2 className="text-sm font-bold text-[#123B63]">Recent Entry & Exit Activity</h2>
          <span className="text-xs text-[#64748B]">Latest checkpoint scans</span>
        </div>

        {recentScans && recentScans.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#E8EDF2] text-[#64748B] uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3 font-semibold">Event</th>
                  <th className="py-2.5 px-3 font-semibold">Vehicle Plate</th>
                  <th className="py-2.5 px-3 font-semibold">Driver / Contact</th>
                  <th className="py-2.5 px-3 font-semibold">Timestamp</th>
                  <th className="py-2.5 px-3 font-semibold">Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF2]">
                {recentScans.map((scan) => (
                  <tr key={scan._id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3">
                      <StatusBadge
                        status={
                          scan.scanType === 'ENTRY'
                            ? 'ACTIVE'
                            : scan.scanType === 'EXIT'
                            ? 'COMPLETED'
                            : 'Pending'
                        }
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#123B63]">
                      {scan.vehicle?.registrationNumber || 'N/A'}
                    </td>
                    <td className="py-2.5 px-3 text-[#64748B]">
                      {scan.vehicle?.driverName || scan.vehicle?.ownerName || 'Driver'} •{' '}
                      {scan.vehicle?.contactNumber}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#64748B]">
                      {new Date(scan.timestamp).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-[#263445]">{scan.scannedBy?.name || 'Staff'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-[#64748B]">
            No entry or exit activity recorded at this station today.
          </div>
        )}
      </div>

      {/* Driver Tracking QR Code Modal */}
      {qrModalInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="bg-white border border-[#E8EDF2] rounded-lg shadow-xl w-full max-w-md p-6 text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8EDF2]">
              <div>
                <h3 className="text-base font-bold text-[#123B63]">Driver GPS Tracking Link</h3>
                <p className="text-[#64748B]">
                  {qrModalInfo.plate} • {qrModalInfo.journeyCode} ({qrModalInfo.driverName})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalInfo(null)}
                className="text-[#64748B] hover:text-[#263445]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex justify-center py-2">
              <div className="p-3 bg-white border border-[#E8EDF2] rounded-md">
                <QRCodeSVG value={qrModalInfo.url} size={170} level="M" />
              </div>
            </div>

            <div className="p-2.5 bg-[#F5F7FA] border border-[#E8EDF2] rounded font-mono text-[11px] break-all text-[#263445]">
              {qrModalInfo.url}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E8EDF2]">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(qrModalInfo.url);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="btn-gov-secondary px-3 py-1.5 text-xs flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5 text-[#1D5D91]" />
                <span>{copied ? 'Copied!' : 'Copy Link'}</span>
              </button>
              <a
                href={qrModalInfo.path}
                target="_blank"
                rel="noreferrer"
                className="btn-gov-primary px-3 py-1.5 text-xs flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Page</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CheckpointDashboard;
