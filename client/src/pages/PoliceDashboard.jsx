import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import StatusBadge from '../components/StatusBadge';
import {
  Car,
  CheckCircle,
  AlertTriangle,
  LifeBuoy,
  Clock,
  RefreshCw,
  ChevronRight,
  Radio,
  Users,
} from 'lucide-react';

const PoliceDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { socketTick } = useSocket();

  const fetchStats = useCallback(async () => {
    try {
      const res = await api.get('/dashboard/police');
      setData(res.data);
    } catch (err) {
      console.error('Failed to load police dashboard stats:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    if (socketTick > 0) {
      fetchStats();
    }
  }, [socketTick, fetchStats]);

  const handleManualCheck = async () => {
    setRefreshing(true);
    try {
      await api.post('/alerts/check-overdue');
      await fetchStats();
    } catch (err) {
      console.error('Error triggering overdue check:', err);
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-[#64748B]">
        <div className="w-10 h-10 border-4 border-[#E8EDF2] border-t-[#1D5D91] rounded-full animate-spin mb-3"></div>
        <p className="text-sm font-medium text-[#123B63]">Loading Police Command Dashboard...</p>
      </div>
    );
  }

  const { stats, recentJourneys, recentScans, overdueList, recentAlerts } = data || {};

  const statCards = [
    {
      title: 'Total Registered Vehicles',
      value: stats?.totalRegisteredVehicles || 0,
      sub: `${stats?.totalEnteredToday || 0} entered today`,
      icon: Car,
      iconBg: 'bg-blue-50 text-[#123B63]',
    },
    {
      title: 'Active Journeys',
      value: stats?.currentlyInside || 0,
      sub: 'Currently inside monitored area',
      icon: Clock,
      iconBg: 'bg-emerald-50 text-[#198754]',
    },
    {
      title: 'Completed Journeys',
      value: stats?.completedJourneys || 0,
      sub: `${stats?.vehiclesExitedToday || 0} exited today`,
      icon: CheckCircle,
      iconBg: 'bg-blue-50 text-[#1D5D91]',
    },
    {
      title: 'Overdue Vehicles',
      value: stats?.overdueVehicles || 0,
      sub: 'Verification required',
      icon: AlertTriangle,
      iconBg: 'bg-red-50 text-[#C62828]',
      isAlert: (stats?.overdueVehicles || 0) > 0,
    },
    {
      title: 'Active Emergency Cases',
      value: stats?.activeEmergencyCases || 0,
      sub: `${stats?.resolvedEmergencyCases || 0} completed rescues`,
      icon: LifeBuoy,
      iconBg: 'bg-amber-50 text-amber-700',
    },
    {
      title: 'Available Rescue Teams',
      value: stats?.availableRescueTeams || 0,
      sub: 'Active response units',
      icon: Users,
      iconBg: 'bg-emerald-50 text-[#198754]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E8EDF2]">
        <div>
          <h1 className="text-2xl font-bold text-[#123B63]">Police Command Dashboard</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Centralized monitoring of checkpoint registrations, overdue verification alerts, and rescue dispatch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleManualCheck}
            disabled={refreshing}
            className="btn-gov-secondary px-3.5 py-2 text-xs flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#1D5D91] ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Checking Deadlines...' : 'Check Deadlines Now'}</span>
          </button>

          <Link
            to="/vehicles/register"
            className="btn-gov-primary px-4 py-2 text-xs flex items-center gap-1.5"
          >
            <Car className="w-3.5 h-3.5" />
            <span>Register Vehicle</span>
          </Link>
        </div>
      </div>

      {/* Key Statistics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              className={`gov-card p-4 ${card.isAlert ? 'border-red-300 bg-red-50/30' : ''}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#64748B]">{card.title}</span>
                <div className={`w-8 h-8 rounded-md flex items-center justify-center ${card.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className={`text-2xl font-bold ${card.isAlert ? 'text-[#C62828]' : 'text-[#123B63]'}`}>
                {card.value}
              </div>
              <p className="text-[11px] text-[#64748B] mt-1">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Overdue Vehicles Verification Table */}
      <div className="gov-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-4 border-b border-[#E8EDF2]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-red-50 text-[#C62828] border border-red-200 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#123B63]">
                Overdue Vehicles — Verification Required
              </h2>
              <p className="text-xs text-[#64748B]">
                Vehicles that have exceeded their scheduled return deadline without an exit scan.
              </p>
            </div>
          </div>

          <Link
            to="/alerts"
            className="text-xs font-semibold text-[#1D5D91] hover:underline flex items-center gap-1"
          >
            <span>View All Overdue Alerts</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {overdueList && overdueList.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#E8EDF2] text-[#64748B] uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3 font-semibold">Registration No.</th>
                  <th className="py-2.5 px-3 font-semibold">Visitor & Contact</th>
                  <th className="py-2.5 px-3 font-semibold">Entry Checkpoint</th>
                  <th className="py-2.5 px-3 font-semibold">Last Recorded Checkpoint</th>
                  <th className="py-2.5 px-3 font-semibold">Expected Return</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF2]">
                {overdueList.map((journey) => (
                  <tr key={journey._id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-3 font-mono font-bold text-[#123B63]">
                      {journey.vehicle?.registrationNumber || 'N/A'}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#263445]">{journey.vehicle?.ownerName}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {journey.vehicle?.contactNumber} • {journey.vehicle?.vehicleType} ({journey.vehicle?.passengerCount} pax)
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[#263445]">
                      {journey.entryCheckpoint?.checkpointName || '—'}
                    </td>
                    <td className="py-3 px-3 text-[#263445] font-medium">
                      {journey.lastRecordedCheckpoint?.checkpointName || '—'}
                    </td>
                    <td className="py-3 px-3 font-mono text-[#263445]">
                      {new Date(journey.expectedReturnTime).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status="OVERDUE" />
                    </td>
                    <td className="py-3 px-3 text-right space-x-2">
                      <Link
                        to="/alerts"
                        className="btn-gov-danger px-2.5 py-1 text-[11px] inline-block"
                      >
                        Review & Dispatch
                      </Link>
                      <Link
                        to="/journeys"
                        className="btn-gov-secondary px-2.5 py-1 text-[11px] inline-block"
                      >
                        Trail
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center bg-[#F5F7FA] rounded border border-[#E8EDF2]">
            <CheckCircle className="w-8 h-8 text-[#198754] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#263445]">No Overdue Vehicles Flagged</p>
            <p className="text-xs text-[#64748B] mt-0.5">
              All active vehicles are currently within their expected return deadlines.
            </p>
          </div>
        )}
      </div>

      {/* Recent Vehicle Registrations & Journeys (Synced from Checkpoint Staff) */}
      <div className="gov-card p-5">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E8EDF2]">
          <div>
            <h2 className="text-base font-bold text-[#123B63]">
              Recent Vehicle Registrations & Journeys
            </h2>
            <p className="text-xs text-[#64748B]">
              Live synchronized records across all checkpoints.
            </p>
          </div>
          <Link to="/journeys" className="text-xs font-semibold text-[#1D5D91] hover:underline flex items-center gap-1">
            <span>Full Journey History</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {recentJourneys && recentJourneys.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#E8EDF2] text-[#64748B] uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3 font-semibold">Plate Number</th>
                  <th className="py-2.5 px-3 font-semibold">Visitor</th>
                  <th className="py-2.5 px-3 font-semibold">Entry Checkpoint</th>
                  <th className="py-2.5 px-3 font-semibold">Expected Exit</th>
                  <th className="py-2.5 px-3 font-semibold">Entry Time</th>
                  <th className="py-2.5 px-3 font-semibold">Return Deadline</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF2]">
                {recentJourneys.map((j) => (
                  <tr key={j._id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#123B63]">
                      {j.vehicle?.registrationNumber}
                    </td>
                    <td className="py-2.5 px-3 text-[#263445]">
                      {j.vehicle?.ownerName} ({j.vehicle?.vehicleType})
                    </td>
                    <td className="py-2.5 px-3 text-[#263445]">
                      {j.entryCheckpoint?.checkpointName}
                    </td>
                    <td className="py-2.5 px-3 text-[#64748B]">
                      {j.actualExitCheckpoint?.checkpointName || j.expectedExitCheckpoint?.checkpointName || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#64748B]">
                      {new Date(j.entryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#263445]">
                      {new Date(j.expectedReturnTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={j.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-[#64748B] py-6 text-center">No vehicle journeys recorded yet.</p>
        )}
      </div>

      {/* Two-Column Activity & Alerts Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Checkpoint Scans */}
        <div className="gov-card p-5">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E8EDF2]">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#1D5D91]" />
              <h2 className="text-sm font-bold text-[#123B63]">Recent Checkpoint Scans</h2>
            </div>
            <Link to="/journeys" className="text-xs font-medium text-[#1D5D91] hover:underline">
              View All
            </Link>
          </div>

          <div className="divide-y divide-[#E8EDF2]">
            {recentScans && recentScans.length > 0 ? (
              recentScans.slice(0, 6).map((scan) => (
                <div key={scan._id} className="py-2.5 flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        scan.scanType === 'ENTRY'
                          ? 'bg-emerald-50 text-[#198754] border border-emerald-200'
                          : scan.scanType === 'EXIT'
                          ? 'bg-blue-50 text-[#1D5D91] border border-blue-200'
                          : 'bg-slate-100 text-[#263445] border border-slate-200'
                      }`}
                    >
                      {scan.scanType}
                    </span>
                    <span className="font-mono font-bold text-[#123B63]">
                      {scan.vehicle?.registrationNumber}
                    </span>
                    <span className="text-[#64748B] truncate">
                      {scan.checkpoint?.checkpointName}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#64748B] flex-shrink-0">
                    {new Date(scan.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#64748B] py-4 text-center">No recent scans logged.</p>
            )}
          </div>
        </div>

        {/* Recent Open Alerts */}
        <div className="gov-card p-5">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E8EDF2]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#C62828]" />
              <h2 className="text-sm font-bold text-[#123B63]">Latest Overdue & Verification Alerts</h2>
            </div>
            <Link to="/alerts" className="text-xs font-medium text-[#1D5D91] hover:underline">
              Manage Alerts
            </Link>
          </div>

          <div className="divide-y divide-[#E8EDF2]">
            {recentAlerts && recentAlerts.length > 0 ? (
              recentAlerts.slice(0, 6).map((alert) => (
                <div key={alert._id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={alert.priority} />
                      <span className="font-mono font-bold text-[#123B63]">
                        {alert.vehicle?.registrationNumber}
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        {new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-[#64748B] line-clamp-2 leading-relaxed">{alert.description}</p>
                  </div>
                  <Link
                    to="/alerts"
                    className="btn-gov-secondary px-2.5 py-1 text-[11px] flex-shrink-0"
                  >
                    Open
                  </Link>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#64748B] py-4 text-center">No open alerts.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PoliceDashboard;
