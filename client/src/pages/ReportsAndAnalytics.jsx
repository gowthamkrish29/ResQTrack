import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Download, TrendingUp, Car, LifeBuoy } from 'lucide-react';

const ReportsAndAnalytics = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('7d');

  useEffect(() => {
    setLoading(true);
    api
      .get(`/dashboard/reports?timeRange=${timeRange}`)
      .then((res) => setData(res.data))
      .catch((err) => console.error('Error fetching reports data:', err))
      .finally(() => setLoading(false));
  }, [timeRange]);

  const handleExportCSV = () => {
    if (!data?.trendData) return;

    let csvContent = 'data:text/csv;charset=utf-8,Date,Entries,Exits,Overdue\n';
    data.trendData.forEach((row) => {
      csvContent += `${row.date},${row.entries},${row.exits},${row.overdue}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `ResQTrack_Report_${timeRange}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-[#64748B]">Compiling operational reports...</div>;
  }

  const { totalJourneys, totalVehicles, totalEmergencyCases, vehicleTypeData, trendData } = data || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E8EDF2]">
        <div>
          <h1 className="text-2xl font-bold text-[#123B63]">Reports & Analytics</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Official checkpoint entry/exit summary, vehicle breakdown, and emergency case statistics.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="gov-card p-1 flex items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => setTimeRange('7d')}
              className={`px-3 py-1.5 rounded font-semibold transition ${
                timeRange === '7d' ? 'bg-[#1D5D91] text-white' : 'text-[#263445]'
              }`}
            >
              Last 7 Days
            </button>
            <button
              type="button"
              onClick={() => setTimeRange('30d')}
              className={`px-3 py-1.5 rounded font-semibold transition ${
                timeRange === '30d' ? 'bg-[#1D5D91] text-white' : 'text-[#263445]'
              }`}
            >
              Last 30 Days
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="btn-gov-secondary px-3.5 py-2 text-xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#1D5D91]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="gov-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-2">
            <span>Total Journeys in Period</span>
            <TrendingUp className="w-4 h-4 text-[#1D5D91]" />
          </div>
          <div className="text-3xl font-bold text-[#123B63]">{totalJourneys || 0}</div>
          <p className="text-xs text-[#64748B] mt-1">Recorded checkpoint journeys</p>
        </div>

        <div className="gov-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-2">
            <span>Registered Vehicles</span>
            <Car className="w-4 h-4 text-[#198754]" />
          </div>
          <div className="text-3xl font-bold text-[#123B63]">{totalVehicles || 0}</div>
          <p className="text-xs text-[#64748B] mt-1">Unique vehicles in database</p>
        </div>

        <div className="gov-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-2">
            <span>Emergency Cases</span>
            <LifeBuoy className="w-4 h-4 text-[#C62828]" />
          </div>
          <div className="text-3xl font-bold text-[#123B63]">{totalEmergencyCases || 0}</div>
          <p className="text-xs text-[#64748B] mt-1">Cases opened in selected period</p>
        </div>
      </div>

      {/* Structured Data Tables (Clear, Formal Government Portal Presentation) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 gov-card p-5">
          <h2 className="text-base font-bold text-[#123B63] pb-3 mb-4 border-b border-[#E8EDF2]">
            Daily Entry, Exit & Overdue Summary
          </h2>
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#E8EDF2] text-[#64748B] uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3 font-semibold">Date (UTC)</th>
                  <th className="py-2.5 px-3 font-semibold">Vehicle Entries</th>
                  <th className="py-2.5 px-3 font-semibold">Verified Exits</th>
                  <th className="py-2.5 px-3 font-semibold">Overdue Flagged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF2]">
                {trendData?.map((row) => (
                  <tr key={row.date} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3 font-mono text-[#263445]">{row.date}</td>
                    <td className="py-2.5 px-3 font-semibold text-[#123B63]">{row.entries}</td>
                    <td className="py-2.5 px-3 font-semibold text-[#198754]">{row.exits}</td>
                    <td className="py-2.5 px-3 font-semibold text-[#C62828]">{row.overdue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="gov-card p-5">
          <h2 className="text-base font-bold text-[#123B63] pb-3 mb-4 border-b border-[#E8EDF2]">
            Vehicle Classification Breakdown
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F5F7FA] border-b border-[#E8EDF2] text-[#64748B] uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3 font-semibold">Vehicle Category</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF2]">
                {vehicleTypeData?.map((item) => (
                  <tr key={item.name} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3 text-[#263445] font-medium">{item.name}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#123B63]">{item.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportsAndAnalytics;
