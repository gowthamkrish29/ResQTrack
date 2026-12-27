import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import StatusBadge from '../components/StatusBadge';
import {
  Shield,
  Navigation,
  MapPin,
  Clock,
  CheckCircle,
  AlertCircle,
  StopCircle,
  PlayCircle,
  Info,
} from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const DriverTracking = () => {
  const { token } = useParams();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [isSharing, setIsSharing] = useState(false);
  const [lastCoords, setLastCoords] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [updatesCount, setUpdatesCount] = useState(0);

  const watchIdRef = useRef(null);
  const lastSentAtRef = useRef(0);
  const intervalRef = useRef(null);
  const latestCoordsRef = useRef(null);

  const fetchSession = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/tracking/${token}`);
      setSession(res.data.session);
      if (res.data.session?.lastKnownLocation) {
        setLastCoords(res.data.session.lastKnownLocation);
      }
      setError('');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load tracking session. The link may be invalid or expired.'
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  const sendLocationToServer = useCallback(
    async (coords) => {
      if (!coords) return;
      try {
        const res = await axios.post(`${API_BASE_URL}/tracking/${token}/location`, {
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
          timestamp: new Date().toISOString(),
        });
        lastSentAtRef.current = Date.now();
        setUpdatesCount((c) => c + 1);
        setLastCoords(res.data.location);
        setSession((prev) => (prev ? { ...prev, gpsStatus: res.data.gpsStatus } : prev));
        setStatusMessage(
          res.data.reconnected
            ? 'GPS reconnected and location updated.'
            : 'Location transmitted to ResQTrack monitoring center.'
        );
      } catch (err) {
        const msg = err.response?.data?.message || 'Failed to transmit GPS update.';
        setStatusMessage(msg);
        if (err.response?.status === 410 || err.response?.status === 403) {
          stopSharingLocalOnly();
          setError(msg);
        }
      }
    },
    [token]
  );

  const stopSharingLocalOnly = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsSharing(false);
  };

  const handleStopSharing = async () => {
    stopSharingLocalOnly();
    try {
      await axios.post(`${API_BASE_URL}/tracking/${token}/stop`);
      setSession((prev) => (prev ? { ...prev, gpsStatus: 'STOPPED' } : prev));
      setStatusMessage('Location sharing stopped.');
    } catch {
      setStatusMessage('Location sharing stopped locally.');
    }
  };

  const handleStartSharing = () => {
    if (!navigator.geolocation) {
      setStatusMessage('Browser Geolocation is not supported on this device.');
      return;
    }

    setStatusMessage('Requesting GPS location permission...');
    setIsSharing(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        };
        latestCoordsRef.current = coords;

        // Send immediately on first fix or every 15+ seconds
        if (Date.now() - lastSentAtRef.current >= 15000) {
          sendLocationToServer(coords);
        }
      },
      (geoErr) => {
        setStatusMessage(`Location error: ${geoErr.message}. Please allow GPS location permission.`);
        stopSharingLocalOnly();
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 15000,
      }
    );

    // Periodic heartbeat every 30s while page remains open & active
    intervalRef.current = setInterval(() => {
      if (latestCoordsRef.current && Date.now() - lastSentAtRef.current >= 28000) {
        sendLocationToServer(latestCoordsRef.current);
      }
    }, 30000);
  };

  useEffect(() => {
    return () => {
      stopSharingLocalOnly();
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-10 h-10 border-4 border-[#E8EDF2] border-t-[#1D5D91] rounded-full animate-spin mb-3"></div>
        <p className="text-sm font-semibold text-[#123B63]">Loading ResQTrack Journey Session...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col font-sans">
      {/* Official Header */}
      <header className="bg-white border-t-4 border-t-[#123B63] border-b border-b-[#E8EDF2] px-4 py-3.5">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-[#123B63] text-white flex items-center justify-center flex-shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-[#123B63]">ResQTrack</h1>
            <p className="text-[11px] text-[#64748B]">
              Track the Journey. Protect Every Life.
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 p-4">
        <div className="max-w-lg mx-auto space-y-4">
          {error ? (
            <div className="gov-card p-6 text-center space-y-3 border-red-200">
              <AlertCircle className="w-10 h-10 text-[#C62828] mx-auto" />
              <h2 className="text-base font-bold text-[#123B63]">Tracking Session Unavailable</h2>
              <p className="text-xs text-[#64748B] leading-relaxed">{error}</p>
            </div>
          ) : session ? (
            <>
              {/* Journey Summary Card */}
              <div className="gov-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E8EDF2]">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                      Active Journey ID
                    </span>
                    <div className="text-lg font-bold font-mono text-[#123B63]">
                      {session.journeyCode}
                    </div>
                  </div>
                  <StatusBadge status={session.gpsStatus || 'NOT_STARTED'} />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded bg-[#F5F7FA] border border-[#E8EDF2]">
                    <span className="text-[#64748B] block text-[11px]">Vehicle Plate</span>
                    <strong className="font-mono text-sm text-[#123B63]">
                      {session.registrationNumber}
                    </strong>
                    {session.vehicleModel && (
                      <span className="block text-[11px] text-[#64748B] mt-0.5">
                        {session.vehicleModel}
                      </span>
                    )}
                  </div>

                  <div className="p-3 rounded bg-[#F5F7FA] border border-[#E8EDF2]">
                    <span className="text-[#64748B] block text-[11px]">Driver</span>
                    <strong className="text-sm text-[#263445]">{session.driverName}</strong>
                    <span className="block text-[11px] text-[#64748B] mt-0.5">
                      {session.vehicleType}
                    </span>
                  </div>

                  <div className="p-3 rounded bg-[#F5F7FA] border border-[#E8EDF2]">
                    <span className="text-[#64748B] flex items-center gap-1 text-[11px]">
                      <MapPin className="w-3 h-3 text-[#1D5D91]" />
                      <span>Entry Checkpoint</span>
                    </span>
                    <strong className="text-[#263445] mt-0.5 block">
                      {session.entryCheckpointName}
                    </strong>
                  </div>

                  <div className="p-3 rounded bg-[#F5F7FA] border border-[#E8EDF2]">
                    <span className="text-[#64748B] flex items-center gap-1 text-[11px]">
                      <Clock className="w-3 h-3 text-[#1D5D91]" />
                      <span>Expected Return</span>
                    </span>
                    <strong className="font-mono text-[#123B63] mt-0.5 block">
                      {new Date(session.expectedReturnTime).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </strong>
                  </div>
                </div>
              </div>

              {/* GPS Controls Card */}
              <div className="gov-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Navigation className="w-5 h-5 text-[#1D5D91]" />
                    <h2 className="text-sm font-bold text-[#123B63]">GPS Location Sharing</h2>
                  </div>
                  <span className="text-xs font-mono text-[#64748B]">
                    Updates sent: <strong>{updatesCount}</strong>
                  </span>
                </div>

                {!isSharing ? (
                  <button
                    type="button"
                    onClick={handleStartSharing}
                    className="btn-gov-primary w-full py-3 px-4 text-sm flex items-center justify-center gap-2"
                  >
                    <PlayCircle className="w-5 h-5" />
                    <span>Start Location Sharing</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopSharing}
                    className="btn-gov-danger w-full py-3 px-4 text-sm flex items-center justify-center gap-2"
                  >
                    <StopCircle className="w-5 h-5" />
                    <span>Stop Location Sharing</span>
                  </button>
                )}

                {statusMessage && (
                  <div className="p-3 rounded bg-[#EBF3FA] border border-blue-200 text-xs text-[#123B63] flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#1D5D91]" />
                    <span>{statusMessage}</span>
                  </div>
                )}

                {lastCoords && (
                  <div className="p-3.5 rounded bg-[#F5F7FA] border border-[#E8EDF2] text-xs space-y-1">
                    <div className="font-semibold text-[#123B63]">Last Recorded GPS Location</div>
                    <div className="font-mono text-[#263445]">
                      Lat: {Number(lastCoords.latitude).toFixed(6)} | Lng:{' '}
                      {Number(lastCoords.longitude).toFixed(6)}
                    </div>
                    <div className="text-[#64748B] flex justify-between">
                      <span>
                        Accuracy:{' '}
                        {lastCoords.accuracy ? `±${Math.round(lastCoords.accuracy)}m` : 'Standard'}
                      </span>
                      <span className="font-mono">
                        {new Date(lastCoords.recordedAt).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Permission & Technical Limitation Instructions */}
              <div className="gov-card p-5 space-y-2.5 text-xs text-[#263445]">
                <div className="flex items-center gap-2 font-bold text-[#123B63]">
                  <Info className="w-4 h-4 text-[#1D5D91]" />
                  <span>Location Permission & Usage Instructions</span>
                </div>
                <ul className="list-disc pl-5 space-y-1 text-[#64748B] leading-relaxed">
                  <li>
                    Tap <strong>Start Location Sharing</strong> and select <strong>Allow</strong> when your browser prompts for location access.
                  </li>
                  <li>
                    Ensure your device Location / GPS toggle is switched on for accurate emergency assistance coordinates.
                  </li>
                  <li>
                    <strong>Important:</strong> Browser GPS sharing may pause if you close the browser tab, lock your phone screen, or switch power-saving modes. Keep this page open while traveling in monitored forest zones.
                  </li>
                  <li>
                    Location sharing stops automatically once checkpoint staff verify your vehicle exit.
                  </li>
                </ul>
              </div>
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
};

export default DriverTracking;
