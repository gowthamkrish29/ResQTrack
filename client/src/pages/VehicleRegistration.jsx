import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Car,
  Camera,
  CheckCircle,
  AlertCircle,
  Clock,
  User,
  ArrowRight,
  MapPin,
  Navigation,
  Plus,
  Trash2,
  Copy,
  ExternalLink,
  QrCode,
} from 'lucide-react';

const toLocalInputValue = (dateObj) => {
  const tzOffset = dateObj.getTimezoneOffset() * 60000;
  return new Date(dateObj.getTime() - tzOffset).toISOString().slice(0, 16);
};

const VehicleRegistration = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [checkpoints, setCheckpoints] = useState([]);
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [vehicleType, setVehicleType] = useState('SUV');
  const [vehicleModel, setVehicleModel] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverMobile, setDriverMobile] = useState('');
  const [passengerCount, setPassengerCount] = useState(2);
  const [passengerDetails, setPassengerDetails] = useState([{ name: '', contact: '' }]);

  const [entryCheckpoint, setEntryCheckpoint] = useState('');
  const [expectedExitCheckpoint, setExpectedExitCheckpoint] = useState('');
  const [entryTime, setEntryTime] = useState(() => toLocalInputValue(new Date()));
  const [expectedReturnTime, setExpectedReturnTime] = useState(() =>
    toLocalInputValue(new Date(Date.now() + 5 * 60 * 60 * 1000))
  );
  const [entryLatitude, setEntryLatitude] = useState('');
  const [entryLongitude, setEntryLongitude] = useState('');
  const [gpsStatusMsg, setGpsStatusMsg] = useState('');
  const [destination, setDestination] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);

  const isCheckpointStaff = user?.role === 'checkpoint';

  useEffect(() => {
    const fetchCheckpoints = async () => {
      try {
        const res = await api.get('/checkpoints');
        const list = res.data.checkpoints || [];
        setCheckpoints(list);

        if (user?.assignedCheckpoint?._id) {
          setEntryCheckpoint(user.assignedCheckpoint._id);
        } else if (list.length > 0) {
          setEntryCheckpoint(list[0]._id);
        }

        if (list.length > 1) {
          setExpectedExitCheckpoint(list[list.length - 1]._id);
        } else if (list.length > 0) {
          setExpectedExitCheckpoint(list[0]._id);
        }
      } catch (err) {
        console.error('Error fetching checkpoints:', err);
      }
    };

    fetchCheckpoints();
  }, [user]);

  const handlePlateBlur = async () => {
    if (!registrationNumber || registrationNumber.trim().length < 4) return;
    setLookingUp(true);
    try {
      const res = await api.get(`/vehicles/search?q=${encodeURIComponent(registrationNumber.trim())}`);
      if (res.data.vehicles && res.data.vehicles.length > 0) {
        const match = res.data.vehicles.find(
          (v) => v.registrationNumber.toUpperCase() === registrationNumber.toUpperCase().trim()
        );
        if (match) {
          setDriverName(match.driverName || match.ownerName || '');
          setDriverMobile(match.driverMobile || match.contactNumber || '');
          setVehicleType(match.vehicleType || 'Car');
          setVehicleModel(match.vehicleModel || '');
          setPassengerCount(match.passengerCount || 1);
          if (match.passengerDetails?.length > 0) {
            setPassengerDetails(match.passengerDetails);
          }
        }
      }
    } catch (err) {
      console.warn('Plate lookup error:', err);
    } finally {
      setLookingUp(false);
    }
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setGpsStatusMsg('Browser Geolocation API is not supported on this device.');
      return;
    }
    setGpsStatusMsg('Requesting GPS coordinates from browser...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setEntryLatitude(pos.coords.latitude.toFixed(6));
        setEntryLongitude(pos.coords.longitude.toFixed(6));
        setGpsStatusMsg(`GPS captured (±${Math.round(pos.coords.accuracy)}m accuracy).`);
      },
      (err) => {
        setGpsStatusMsg(`GPS unavailable (${err.message}). Checkpoint location will be recorded.`);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleOcrSimulate = async () => {
    setOcrLoading(true);
    try {
      const res = await api.post('/vehicles/ocr-simulate', { imageBase64: 'sample_camera_frame_mock' });
      if (res.data.ocrDetectedPlate) {
        setRegistrationNumber(res.data.ocrDetectedPlate);
        const searchRes = await api.get(`/vehicles/search?q=${encodeURIComponent(res.data.ocrDetectedPlate)}`);
        if (searchRes.data.vehicles && searchRes.data.vehicles.length > 0) {
          const match = searchRes.data.vehicles[0];
          setDriverName(match.driverName || match.ownerName || '');
          setDriverMobile(match.driverMobile || match.contactNumber || '');
          setVehicleType(match.vehicleType || 'SUV');
          setVehicleModel(match.vehicleModel || '');
        }
      }
    } catch (err) {
      console.error('OCR capture error:', err);
    } finally {
      setOcrLoading(false);
    }
  };

  const updatePassengerRow = (idx, field, val) => {
    setPassengerDetails((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  };

  const addPassengerRow = () => {
    setPassengerDetails((prev) => [...prev, { name: '', contact: '' }]);
  };

  const removePassengerRow = (idx) => {
    setPassengerDetails((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [{ name: '', contact: '' }]));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(null);
    setCopiedLink(false);
    setSubmitting(true);

    try {
      const payload = {
        registrationNumber: registrationNumber.toUpperCase().trim(),
        vehicleType,
        vehicleModel: vehicleModel.trim(),
        driverName: driverName.trim(),
        driverMobile: driverMobile.trim(),
        passengerCount: parseInt(passengerCount, 10) || 1,
        passengerDetails: passengerDetails.filter((p) => p.name.trim() || p.contact.trim()),
        entryCheckpoint,
        expectedExitCheckpoint,
        entryTime: new Date(entryTime).toISOString(),
        expectedReturnTime: new Date(expectedReturnTime).toISOString(),
        entryLatitude: entryLatitude !== '' ? Number(entryLatitude) : undefined,
        entryLongitude: entryLongitude !== '' ? Number(entryLongitude) : undefined,
        destination: destination.trim(),
        purposeOfVisit: destination.trim() || 'Tourism & Sightseeing',
        notes,
      };

      const res = await api.post('/vehicles/register', payload);
      setSuccess(res.data);
      setRegistrationNumber('');
      setVehicleModel('');
      setDriverName('');
      setDriverMobile('');
      setPassengerDetails([{ name: '', contact: '' }]);
      setDestination('');
      setNotes('');
      setEntryLatitude('');
      setEntryLongitude('');
      setGpsStatusMsg('');
      setEntryTime(toLocalInputValue(new Date()));
      setExpectedReturnTime(toLocalInputValue(new Date(Date.now() + 5 * 60 * 60 * 1000)));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to register vehicle entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const fullTrackingUrl = success?.trackingPath
    ? `${window.location.origin}${success.trackingPath}`
    : '';

  const handleCopyLink = () => {
    if (!fullTrackingUrl) return;
    navigator.clipboard.writeText(fullTrackingUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E8EDF2]">
        <div>
          <h1 className="text-2xl font-bold text-[#123B63]">Vehicle Registration</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Register incoming vehicles, generate a driver mobile GPS tracking link & QR code, and synchronize Police & Station dashboards.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOcrSimulate}
          disabled={ocrLoading}
          className="btn-gov-secondary px-4 py-2 text-xs flex items-center gap-2 self-start sm:self-auto"
        >
          <Camera className="w-4 h-4 text-[#1D5D91]" />
          <span>{ocrLoading ? 'Scanning Plate...' : 'Camera OCR Plate Scan'}</span>
        </button>
      </div>

      {/* Registration Success + Driver QR Code & Tracking Link */}
      {success && (
        <div className="gov-card p-6 border-emerald-300 bg-emerald-50/40 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-200">
            <div className="flex items-start gap-3">
              <CheckCircle className="w-6 h-6 text-[#198754] flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-base text-[#198754]">{success.message}</p>
                <p className="text-xs text-[#263445] mt-0.5">
                  Journey ID:{' '}
                  <strong className="font-mono text-[#123B63]">{success.journey?.journeyCode}</strong> •
                  Expected Return:{' '}
                  <strong>{new Date(success.journey?.expectedReturnTime).toLocaleString()}</strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/journeys')}
              className="btn-gov-primary px-3.5 py-2 text-xs flex-shrink-0"
            >
              View Active Journeys
            </button>
          </div>

          {fullTrackingUrl && (
            <div className="bg-white border border-[#E8EDF2] rounded-md p-4 flex flex-col sm:flex-row items-center gap-5">
              <div className="p-2.5 bg-white border border-[#E8EDF2] rounded-md flex-shrink-0">
                <QRCodeSVG value={fullTrackingUrl} size={120} level="M" />
              </div>

              <div className="flex-1 space-y-2 text-xs min-w-0 w-full">
                <div className="flex items-center gap-1.5 font-bold text-[#123B63]">
                  <QrCode className="w-4 h-4 text-[#1D5D91]" />
                  <span>Driver Mobile GPS Tracking Link & QR Code</span>
                </div>
                <p className="text-[#64748B] leading-relaxed">
                  Ask the driver to scan this QR code or open the link below on their mobile phone to share live GPS coordinates during the journey.
                </p>
                <div className="p-2 bg-[#F5F7FA] border border-[#E8EDF2] rounded font-mono text-[11px] text-[#263445] break-all">
                  {fullTrackingUrl}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="btn-gov-secondary px-3 py-1.5 text-xs flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#1D5D91]" />
                    <span>{copiedLink ? 'Copied!' : 'Copy Tracking Link'}</span>
                  </button>
                  <a
                    href={success.trackingPath}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-gov-primary px-3 py-1.5 text-xs flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Driver Tracking Page</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-[#C62828] flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Registration Form */}
      <form onSubmit={handleSubmit} className="gov-card p-6 sm:p-8 space-y-6">
        {/* 1. Vehicle Details */}
        <div>
          <div className="flex items-center gap-2 pb-2 mb-4 border-b border-[#E8EDF2]">
            <Car className="w-4 h-4 text-[#123B63]" />
            <h2 className="text-sm font-bold text-[#123B63]">1. Vehicle Details</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                Registration Number *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="TN-01-AB-1234"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value.toUpperCase())}
                  onBlur={handlePlateBlur}
                  className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-sm font-mono font-semibold text-[#123B63] focus:outline-none focus:border-[#1D5D91] uppercase"
                />
                {lookingUp && (
                  <span className="absolute right-2.5 top-2.5 text-[10px] text-[#1D5D91]">...</span>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                Vehicle Type *
              </label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              >
                <option value="SUV">SUV / 4x4</option>
                <option value="Car">Car</option>
                <option value="Jeep">Jeep</option>
                <option value="Motorcycle">Motorcycle</option>
                <option value="Bus">Bus</option>
                <option value="Truck">Truck</option>
                <option value="Emergency Vehicle">Emergency Vehicle</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                Vehicle Model
              </label>
              <input
                type="text"
                placeholder="e.g. Mahindra Scorpio"
                value={vehicleModel}
                onChange={(e) => setVehicleModel(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                Number of Passengers *
              </label>
              <input
                type="number"
                min="1"
                max="80"
                required
                value={passengerCount}
                onChange={(e) => setPassengerCount(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>
          </div>
        </div>

        {/* 2. Driver & Passenger Details */}
        <div>
          <div className="flex items-center justify-between pb-2 mb-4 border-b border-[#E8EDF2]">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-[#123B63]" />
              <h2 className="text-sm font-bold text-[#123B63]">2. Driver & Passenger Details</h2>
            </div>
            <button
              type="button"
              onClick={addPassengerRow}
              className="btn-gov-secondary px-2.5 py-1 text-xs flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5 text-[#1D5D91]" />
              <span>Add Passenger</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                Driver Name *
              </label>
              <input
                type="text"
                required
                placeholder="Full name of driver"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                Driver Mobile Number *
              </label>
              <input
                type="tel"
                required
                placeholder="+91 98765 43210"
                value={driverMobile}
                onChange={(e) => setDriverMobile(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#64748B]">
              Passenger Names & Contact Details (where available)
            </label>
            {passengerDetails.map((p, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
                <input
                  type="text"
                  placeholder={`Passenger ${idx + 1} Name`}
                  value={p.name}
                  onChange={(e) => updatePassengerRow(idx, 'name', e.target.value)}
                  className="sm:col-span-5 bg-white border border-[#CBD5E1] rounded-md px-3 py-1.5 text-xs text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                />
                <input
                  type="tel"
                  placeholder="Contact Number (optional)"
                  value={p.contact}
                  onChange={(e) => updatePassengerRow(idx, 'contact', e.target.value)}
                  className="sm:col-span-5 bg-white border border-[#CBD5E1] rounded-md px-3 py-1.5 text-xs text-[#263445] focus:outline-none focus:border-[#1D5D91]"
                />
                <button
                  type="button"
                  onClick={() => removePassengerRow(idx)}
                  className="sm:col-span-1 p-1.5 text-[#64748B] hover:text-[#C62828] flex justify-center"
                  title="Remove passenger"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Journey Details */}
        <div>
          <div className="flex items-center gap-2 pb-2 mb-4 border-b border-[#E8EDF2]">
            <Clock className="w-4 h-4 text-[#123B63]" />
            <h2 className="text-sm font-bold text-[#123B63]">3. Journey Details</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                Entry Checkpoint *
              </label>
              <select
                required
                disabled={isCheckpointStaff && Boolean(user?.assignedCheckpoint?._id)}
                value={entryCheckpoint}
                onChange={(e) => setEntryCheckpoint(e.target.value)}
                className="w-full bg-white disabled:bg-[#F5F7FA] border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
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
                Expected Exit Checkpoint *
              </label>
              <select
                required
                value={expectedExitCheckpoint}
                onChange={(e) => setExpectedExitCheckpoint(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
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
                Entry Date & Time *
              </label>
              <input
                type="datetime-local"
                required
                value={entryTime}
                onChange={(e) => setEntryTime(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                Expected Return Date & Time *
              </label>
              <input
                type="datetime-local"
                required
                value={expectedReturnTime}
                onChange={(e) => setExpectedReturnTime(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                Destination / Travel Area
              </label>
              <input
                type="text"
                placeholder="e.g. Mudumalai Viewpoint / Ooty Ridge"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                Additional Notes
              </label>
              <input
                type="text"
                placeholder="Vehicle color, remarks, etc."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm text-[#263445] focus:outline-none focus:border-[#1D5D91]"
              />
            </div>
          </div>
        </div>

        {/* 4. Optional Entry GPS */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 mb-4 border-b border-[#E8EDF2]">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#123B63]" />
              <h2 className="text-sm font-bold text-[#123B63]">4. Entry GPS Coordinates (Optional)</h2>
            </div>
            <button
              type="button"
              onClick={handleDetectGps}
              className="btn-gov-secondary px-3 py-1.5 text-xs flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Navigation className="w-3.5 h-3.5 text-[#1D5D91]" />
              <span>Detect Device GPS</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="number"
              step="any"
              placeholder="Latitude (optional)"
              value={entryLatitude}
              onChange={(e) => setEntryLatitude(e.target.value)}
              className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm font-mono text-[#263445] focus:outline-none focus:border-[#1D5D91]"
            />
            <input
              type="number"
              step="any"
              placeholder="Longitude (optional)"
              value={entryLongitude}
              onChange={(e) => setEntryLongitude(e.target.value)}
              className="w-full bg-white border border-[#CBD5E1] rounded-md px-3.5 py-2 text-sm font-mono text-[#263445] focus:outline-none focus:border-[#1D5D91]"
            />
          </div>
          {gpsStatusMsg && <p className="text-xs text-[#64748B] mt-2">{gpsStatusMsg}</p>}
        </div>

        <div className="pt-4 border-t border-[#E8EDF2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#64748B]">
            Generates a unique Journey ID, secure driver tracking link, and QR code automatically.
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="btn-gov-primary px-6 py-2.5 text-sm flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                <span>Registering...</span>
              </>
            ) : (
              <>
                <span>Register Vehicle & Generate QR</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default VehicleRegistration;
