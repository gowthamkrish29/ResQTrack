import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  ScanLine,
  Camera,
  Search,
  CheckCircle,
  AlertCircle,
  Navigation,
} from 'lucide-react';

const VehicleVerification = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [plateQuery, setPlateQuery] = useState(searchParams.get('reg') || '');
  const [checkpoints, setCheckpoints] = useState([]);
  const [selectedCheckpoint, setSelectedCheckpoint] = useState('');
  const [scanType, setScanType] = useState('EXIT');
  const [notes, setNotes] = useState('');
  const [scanLat, setScanLat] = useState('');
  const [scanLng, setScanLng] = useState('');
  const [gpsNotice, setGpsNotice] = useState('');

  const [activeVehicle, setActiveVehicle] = useState(null);
  const [activeJourney, setActiveJourney] = useState(null);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);
  const [escalatedNotice, setEscalatedNotice] = useState(false);
  const [error, setError] = useState('');
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [ocrStatus, setOcrStatus] = useState('');

  const isCheckpointStaff = user?.role === 'checkpoint';

  useEffect(() => {
    const fetchCheckpoints = async () => {
      try {
        const res = await api.get('/checkpoints');
        const list = res.data.checkpoints || [];
        setCheckpoints(list);

        if (user?.assignedCheckpoint?._id) {
          setSelectedCheckpoint(user.assignedCheckpoint._id);
        } else if (list.length > 0) {
          setSelectedCheckpoint(list[0]._id);
        }
      } catch (err) {
        console.error('Error fetching checkpoints:', err);
      }
    };

    fetchCheckpoints();
  }, [user]);

  const handleSearchPlate = async (queryToSearch) => {
    const q = queryToSearch || plateQuery;
    if (!q.trim()) return;

    setSearching(true);
    setError('');
    setMessage(null);
    setEscalatedNotice(false);
    setActiveVehicle(null);
    setActiveJourney(null);

    try {
      const res = await api.get(`/vehicles/search?q=${encodeURIComponent(q.trim())}`);
      if (res.data.vehicles && res.data.vehicles.length > 0) {
        const match = res.data.vehicles[0];
        setActiveVehicle(match);
        setActiveJourney(match.activeJourney || null);

        if (!match.activeJourney) {
          setError(`Vehicle ${match.registrationNumber} is registered, but currently has no active journey in progress.`);
        }
      } else {
        setError(`No vehicle found matching "${q}".`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error searching vehicle.');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    const reg = searchParams.get('reg');
    if (reg) {
      setPlateQuery(reg);
      handleSearchPlate(reg);
    }
  }, [searchParams]);

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setGpsNotice('Browser Geolocation is not supported.');
      return;
    }
    setGpsNotice('Reading device GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setScanLat(pos.coords.latitude.toFixed(6));
        setScanLng(pos.coords.longitude.toFixed(6));
        setGpsNotice(`GPS captured: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
      },
      (err) => {
        setGpsNotice(`GPS unavailable (${err.message}). Checkpoint coordinates will be recorded.`);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSimulateCameraOcr = async () => {
    setIsCameraActive(true);
    setOcrStatus('Capturing frame and analyzing license plate...');

    setTimeout(async () => {
      try {
        const res = await api.post('/vehicles/ocr-simulate', { imageBase64: 'mock_frame' });
        const detected = res.data.ocrDetectedPlate;
        setPlateQuery(detected);
        setOcrStatus(`Detected Plate: ${detected} (${(res.data.confidence * 100).toFixed(0)}% confidence)`);
        await handleSearchPlate(detected);
      } catch {
        setOcrStatus('OCR capture failed');
      } finally {
        setTimeout(() => setIsCameraActive(false), 1800);
      }
    }, 1200);
  };

  const executeScan = async () => {
    if (!activeVehicle || !selectedCheckpoint) return;

    setSubmitting(true);
    setError('');
    setMessage(null);

    try {
      const payload = {
        registrationNumber: activeVehicle.registrationNumber,
        journeyId: activeJourney?._id,
        checkpointId: selectedCheckpoint,
        scanType,
        notes,
        latitude: scanLat !== '' ? Number(scanLat) : undefined,
        longitude: scanLng !== '' ? Number(scanLng) : undefined,
      };

      const res = await api.post('/vehicles/scan', payload);
      setMessage(res.data.message);
      setEscalatedNotice(Boolean(res.data.escalatedCaseNotified));
      setActiveJourney(res.data.journey);
      setNotes('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record checkpoint scan.');
    } finally {
      setSubmitting(false);
      setConfirmExitOpen(false);
    }
  };

  const handleRecordScan = (e) => {
    e.preventDefault();
    if (!activeVehicle || !selectedCheckpoint) return;
    if (scanType === 'EXIT') {
      setConfirmExitOpen(true);
    } else {
      executeScan();
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E8EDF2]">
        <div>
          <h1 className="text-2xl font-bold text-[#123B63]">
            {isCheckpointStaff ? 'Scanner & Exit Verification' : 'Plate Scanner & Vehicle Verification'}
          </h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Search or scan a vehicle registration number to verify its active journey, log exit, and stop mobile GPS sharing.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSimulateCameraOcr}
          className="btn-gov-secondary px-4 py-2 text-xs flex items-center gap-2 self-start sm:self-auto"
        >
          <Camera className="w-4 h-4 text-[#1D5D91]" />
          <span>Camera OCR Scan</span>
        </button>
      </div>

      {isCameraActive && (
        <div className="gov-card p-5 border-[#1D5D91]">
          <div className="flex items-center justify-between mb-3 text-xs font-semibold text-[#123B63]">
            <span>Camera Plate Recognition Feed (OpenCV Integration Ready)</span>
            <span className="text-[#1D5D91]">Active</span>
          </div>
          <div className="h-36 bg-[#F5F7FA] rounded border border-[#E8EDF2] flex flex-col items-center justify-center">
            <div className="w-56 h-16 border-2 border-dashed border-[#1D5D91] rounded flex items-center justify-center bg-white">
              <span className="text-xs font-mono font-bold text-[#123B63]">PLATE SCAN TARGET</span>
            </div>
            <p className="text-xs text-[#64748B] mt-2.5">{ocrStatus}</p>
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="gov-card p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearchPlate();
          }}
          className="flex flex-col sm:flex-row items-center gap-3"
        >
          <div className="relative flex-1 w-full">
            <ScanLine className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Enter registration number (e.g. KA-04-ME-2041 or KL-11-BH-9823)..."
              value={plateQuery}
              onChange={(e) => setPlateQuery(e.target.value.toUpperCase())}
              className="w-full bg-white border border-[#CBD5E1] rounded-md pl-10 pr-4 py-2.5 text-sm font-mono font-semibold text-[#123B63] placeholder-[#94A3B8] focus:outline-none focus:border-[#1D5D91] uppercase"
            />
          </div>

          <button
            type="submit"
            disabled={searching}
            className="btn-gov-primary w-full sm:w-auto px-5 py-2.5 text-sm flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" />
            <span>{searching ? 'Searching...' : 'Verify Vehicle'}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-[#E8EDF2] text-xs text-[#64748B]">
          <span>Sample Plates:</span>
          {['KA-04-ME-2041', 'KL-11-BH-9823', 'TN-38-AF-4512'].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setPlateQuery(sample);
                handleSearchPlate(sample);
              }}
              className="font-mono text-[#1D5D91] hover:underline px-2 py-0.5 rounded bg-[#F5F7FA] border border-[#E8EDF2]"
            >
              {sample}
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-lg border text-sm flex items-center gap-2.5 ${
            escalatedNotice
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-emerald-50 border-emerald-200 text-[#198754]'
          }`}
        >
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span className="font-semibold">{message}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-[#C62828] flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Vehicle & Journey Details */}
      {activeVehicle && (
        <div className="gov-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E8EDF2]">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Vehicle Record Verified
              </span>
              <div className="flex flex-wrap items-center gap-2.5 mt-1">
                <span className="text-2xl font-bold font-mono text-[#123B63]">
                  {activeVehicle.registrationNumber}
                </span>
                {activeJourney?.journeyCode && (
                  <span className="px-2 py-0.5 rounded bg-[#EBF3FA] text-[#1D5D91] border border-blue-200 font-mono text-xs font-bold">
                    {activeJourney.journeyCode}
                  </span>
                )}
                <StatusBadge status={activeJourney?.status || 'COMPLETED'} />
                {activeJourney?.gpsStatus && <StatusBadge status={activeJourney.gpsStatus} />}
              </div>
            </div>
            <div className="text-xs text-[#64748B]">
              Vehicle: <strong className="text-[#263445]">{activeVehicle.vehicleType}</strong>
              {activeVehicle.vehicleModel ? ` (${activeVehicle.vehicleModel})` : ''}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-[#F5F7FA] border border-[#E8EDF2] rounded-md space-y-1.5">
              <div className="font-bold uppercase text-[11px] text-[#64748B]">Driver & Passenger Details</div>
              <div>Driver: <strong className="text-[#263445]">{activeVehicle.driverName || activeVehicle.ownerName}</strong></div>
              <div>Mobile: <strong className="text-[#263445]">{activeVehicle.driverMobile || activeVehicle.contactNumber}</strong></div>
              <div>Passengers: <strong className="text-[#263445]">{activeVehicle.passengerCount}</strong></div>
            </div>

            {activeJourney && (
              <div className="p-4 bg-[#F5F7FA] border border-[#E8EDF2] rounded-md space-y-1.5">
                <div className="font-bold uppercase text-[11px] text-[#64748B]">Journey Information</div>
                <div>Entry Checkpoint: <strong className="text-[#123B63]">{activeJourney.entryCheckpoint?.checkpointName || '—'}</strong></div>
                <div>Entry Time: <span className="font-mono text-[#263445]">{new Date(activeJourney.entryTime).toLocaleString()}</span></div>
                <div>Expected Return: <strong className="font-mono text-[#263445]">{new Date(activeJourney.expectedReturnTime).toLocaleString()}</strong></div>
                {activeJourney.actualExitTime && (
                  <div>Actual Exit Time: <strong className="font-mono text-[#198754]">{new Date(activeJourney.actualExitTime).toLocaleString()}</strong></div>
                )}
              </div>
            )}
          </div>

          {activeJourney && activeJourney.status !== 'COMPLETED' ? (
            <form onSubmit={handleRecordScan} className="pt-4 border-t border-[#E8EDF2] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#123B63]">Record Checkpoint Scan</h3>
                <button
                  type="button"
                  onClick={handleDetectGps}
                  className="btn-gov-secondary px-3 py-1.5 text-xs flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#1D5D91]" />
                  <span>Attach Device GPS (Optional)</span>
                </button>
              </div>
              {gpsNotice && <p className="text-xs text-[#64748B]">{gpsNotice}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                    Checkpoint *
                  </label>
                  <select
                    disabled={isCheckpointStaff && Boolean(user?.assignedCheckpoint?._id)}
                    value={selectedCheckpoint}
                    onChange={(e) => setSelectedCheckpoint(e.target.value)}
                    className="w-full bg-white disabled:bg-[#F5F7FA] border border-[#CBD5E1] rounded-md px-3 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  >
                    {checkpoints.map((cp) => (
                      <option key={cp._id} value={cp._id}>
                        {cp.checkpointName} ({cp.checkpointCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                    Scan Type *
                  </label>
                  <select
                    value={scanType}
                    onChange={(e) => setScanType(e.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  >
                    <option value="EXIT">EXIT (Close Active Journey & Stop GPS)</option>
                    <option value="INTERMEDIATE">INTERMEDIATE (Transit Checkpoint)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                    Inspection Remarks
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Verified passengers safe"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-gov-primary px-6 py-2.5 text-sm flex items-center gap-2"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Recording...'
                      : scanType === 'EXIT'
                      ? 'Record Exit & Close Journey'
                      : 'Record Intermediate Scan'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="p-4 rounded-md bg-[#F5F7FA] border border-[#E8EDF2] text-xs text-center text-[#64748B]">
              This vehicle does not have an open journey. Use Vehicle Registration to log a new entry.
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmExitOpen}
        title="Confirm Vehicle Exit Verification"
        message={`Confirm recording an EXIT scan for vehicle ${activeVehicle?.registrationNumber} (Journey ${activeJourney?.journeyCode || ''})? This will mark the journey as COMPLETED and stop active mobile GPS tracking.`}
        confirmLabel="Confirm Exit"
        loading={submitting}
        onConfirm={executeScan}
        onCancel={() => setConfirmExitOpen(false)}
      />
    </div>
  );
};

export default VehicleVerification;
