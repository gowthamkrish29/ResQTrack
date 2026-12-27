import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import StatusBadge from '../components/StatusBadge';
import { RefreshCw, Info, Navigation } from 'lucide-react';

const GpsTrackingMap = () => {
  const { user } = useAuth();
  const { socketTick } = useSocket();
  const [searchParams] = useSearchParams();
  const initialJourneyId = searchParams.get('journeyId');

  const mapRef = useRef(null);
  const leafletMap = useRef(null);
  const markersLayer = useRef(null);
  const historyLayer = useRef(null);

  const [gpsData, setGpsData] = useState(null);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [gpsHistory, setGpsHistory] = useState([]);
  const [sharingLocation, setSharingLocation] = useState(false);
  const [geoStatus, setGeoStatus] = useState('');

  const fetchHistoryForVehicle = useCallback(async (journeyId) => {
    if (!journeyId) {
      setGpsHistory([]);
      return;
    }
    try {
      const res = await api.get(`/gps/history/${journeyId}`);
      setGpsHistory(res.data.history || []);
    } catch {
      setGpsHistory([]);
    }
  }, []);

  const fetchGpsData = useCallback(async () => {
    try {
      const res = await api.get('/gps/live');
      setGpsData(res.data);
      setSelectedVehicle((prev) => {
        const list = res.data.vehicles || [];
        if (list.length === 0) return null;
        if (prev) return list.find((v) => v.journeyId === prev.journeyId) || list[0];
        if (initialJourneyId) return list.find((v) => v.journeyId === initialJourneyId) || list[0];
        return list[0];
      });
    } catch (err) {
      console.error('Error fetching GPS data:', err);
    }
  }, [initialJourneyId]);

  useEffect(() => {
    fetchGpsData();
  }, [fetchGpsData]);

  useEffect(() => {
    if (socketTick > 0) {
      fetchGpsData();
    }
  }, [socketTick, fetchGpsData]);

  useEffect(() => {
    if (selectedVehicle?.journeyId) {
      fetchHistoryForVehicle(selectedVehicle.journeyId);
    } else {
      setGpsHistory([]);
    }
  }, [selectedVehicle?.journeyId, socketTick, fetchHistoryForVehicle]);

  useEffect(() => {
    if (!mapRef.current) return;

    if (!leafletMap.current) {
      const map = L.map(mapRef.current, {
        center: [11.58, 76.60],
        zoom: 11,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      historyLayer.current = L.layerGroup().addTo(map);
      markersLayer.current = L.layerGroup().addTo(map);
      leafletMap.current = map;
    }

    return () => {
      if (leafletMap.current) {
        leafletMap.current.remove();
        leafletMap.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!leafletMap.current || !markersLayer.current || !gpsData) return;

    markersLayer.current.clearLayers();

    // 1. Render Checkpoints
    gpsData.checkpoints?.forEach((cp) => {
      const bg =
        cp.checkpointType === 'Entry'
          ? '#198754'
          : cp.checkpointType === 'Exit'
          ? '#1D5D91'
          : '#123B63';

      const checkpointHtml = `
        <div style="background: ${bg}; color: #FFFFFF; font-weight: 700; font-size: 10px; padding: 3px 6px; border-radius: 4px; border: 1.5px solid #FFFFFF; box-shadow: 0 2px 6px rgba(0,0,0,0.25); white-space: nowrap;">
          ${cp.checkpointCode} (${cp.checkpointType})
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'gov-checkpoint-pin',
        html: checkpointHtml,
        iconSize: [90, 24],
        iconAnchor: [45, 12],
      });

      const marker = L.marker([cp.latitude, cp.longitude], { icon: customIcon });
      marker.bindPopup(`
        <div style="font-size: 12px; color: #263445;">
          <strong style="color: #123B63;">${cp.checkpointName}</strong><br/>
          <span>Type: <strong>${cp.checkpointType} Checkpoint</strong> (${cp.checkpointCode})</span><br/>
          <span>Location: ${cp.location}</span><br/>
          <span style="color: #64748B; font-family: monospace;">Coords: ${cp.latitude.toFixed(4)}, ${cp.longitude.toFixed(4)}</span>
        </div>
      `);
      markersLayer.current.addLayer(marker);
    });

    // 2. Render Vehicles ONLY when real GPS coordinates exist
    gpsData.vehicles?.forEach((v) => {
      if (!v.isGpsExact || v.gpsLatitude == null || v.gpsLongitude == null) return;

      const isOverdue = v.status === 'OVERDUE';
      const isDisconnected = v.gpsStatus === 'DISCONNECTED';
      const color = isOverdue ? '#C62828' : isDisconnected ? '#E6A23C' : '#198754';
      const labelPrefix = isDisconnected ? 'LAST GPS' : 'LIVE GPS';

      const vehicleHtml = `
        <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
          <div style="background: ${color}; color: #FFFFFF; font-family: monospace; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; border: 2px solid #FFFFFF; box-shadow: 0 2px 6px rgba(0,0,0,0.3); white-space: nowrap;">
            ${labelPrefix}: ${v.registrationNumber}
          </div>
        </div>
      `;

      const vehicleIcon = L.divIcon({
        className: 'gov-vehicle-gps-pin',
        html: vehicleHtml,
        iconSize: [130, 26],
        iconAnchor: [65, 13],
      });

      const marker = L.marker([v.gpsLatitude, v.gpsLongitude], { icon: vehicleIcon });
      marker.bindPopup(`
        <div style="font-size: 12px; color: #263445;">
          <strong style="color: ${color}; font-family: monospace;">${v.registrationNumber}</strong><br/>
          <span>Driver: <strong>${v.ownerName}</strong> (${v.contactNumber})</span><br/>
          <span>Journey Status: <strong>${v.status}</strong> | GPS: <strong>${v.gpsStatus}</strong></span><br/>
          <span>Last Checkpoint: ${v.lastCheckpointName || '—'}</span><br/>
          <span style="color: #64748B;">GPS Updated: ${new Date(v.gpsUpdatedAt).toLocaleString()}</span>
        </div>
      `);
      marker.on('click', () => setSelectedVehicle(v));
      markersLayer.current.addLayer(marker);
    });

    // 3. Render Rescue Team Locations
    gpsData.rescueTeams?.forEach((rt) => {
      const rescueHtml = `
        <div style="background: #E6A23C; color: #123B63; font-weight: 700; font-size: 10px; padding: 2px 6px; border-radius: 4px; border: 1.5px solid #123B63; box-shadow: 0 2px 6px rgba(0,0,0,0.25); white-space: nowrap;">
          RESCUE: ${rt.badgeNumber || rt.name}
        </div>
      `;

      const rescueIcon = L.divIcon({
        className: 'gov-rescue-pin',
        html: rescueHtml,
        iconSize: [110, 24],
        iconAnchor: [55, 12],
      });

      const marker = L.marker([rt.latitude, rt.longitude], { icon: rescueIcon });
      marker.bindPopup(`
        <div style="font-size: 12px; color: #263445;">
          <strong style="color: #123B63;">Rescue Unit: ${rt.name}</strong><br/>
          <span>Badge: ${rt.badgeNumber || '—'}</span><br/>
          <span>Contact: ${rt.contactPhone || '—'}</span><br/>
          <span style="color: #64748B;">Updated: ${new Date(rt.updatedAt).toLocaleString()}</span>
        </div>
      `);
      markersLayer.current.addLayer(marker);
    });
  }, [gpsData]);

  // Render GPS Location History Polyline for selected vehicle
  useEffect(() => {
    if (!leafletMap.current || !historyLayer.current) return;
    historyLayer.current.clearLayers();

    if (gpsHistory.length > 0) {
      const latLngs = gpsHistory.map((p) => [p.latitude, p.longitude]);
      const polyline = L.polyline(latLngs, {
        color: '#1D5D91',
        weight: 3,
        dashArray: '6 4',
      });
      historyLayer.current.addLayer(polyline);

      gpsHistory.forEach((pt, idx) => {
        const dot = L.circleMarker([pt.latitude, pt.longitude], {
          radius: idx === gpsHistory.length - 1 ? 6 : 4,
          color: '#123B63',
          fillColor: '#1D5D91',
          fillOpacity: 0.85,
        });
        dot.bindPopup(
          `<div style="font-size:11px;"><strong>GPS Breadcrumb #${idx + 1}</strong><br/>${pt.latitude.toFixed(
            5
          )}, ${pt.longitude.toFixed(5)}<br/>${new Date(pt.timestamp).toLocaleString()}</div>`
        );
        historyLayer.current.addLayer(dot);
      });
    }
  }, [gpsHistory]);

  const panToVehicle = (v) => {
    setSelectedVehicle(v);
    if (!leafletMap.current) return;
    if (v.isGpsExact && v.gpsLatitude != null && v.gpsLongitude != null) {
      leafletMap.current.flyTo([v.gpsLatitude, v.gpsLongitude], 13, { duration: 1.0 });
    } else if (v.lastCheckpointLat != null && v.lastCheckpointLng != null) {
      leafletMap.current.flyTo([v.lastCheckpointLat, v.lastCheckpointLng], 12, { duration: 1.0 });
    }
  };

  const handleShareRescueUnitLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser Geolocation API is not supported.');
      return;
    }
    setSharingLocation(true);
    setGeoStatus('Acquiring unit GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await api.post('/gps/rescue-location', {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
          setGeoStatus('Rescue unit GPS location updated on map.');
          await fetchGpsData();
        } catch (err) {
          setGeoStatus(err.response?.data?.message || 'Failed to update unit GPS.');
        } finally {
          setSharingLocation(false);
        }
      },
      (err) => {
        setGeoStatus(`Geolocation unavailable (${err.message}).`);
        setSharingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8EDF2]">
        <div>
          <h1 className="text-2xl font-bold text-[#123B63]">GPS Spatial Tracking Map</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Displays checkpoints, latest mobile GPS coordinates (when available), GPS location history trail, and rescue units.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(user?.role === 'rescue' || user?.role === 'police') && (
            <button
              type="button"
              onClick={handleShareRescueUnitLocation}
              disabled={sharingLocation}
              className="btn-gov-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{sharingLocation ? 'Updating GPS...' : 'Share My Unit GPS'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={fetchGpsData}
            className="btn-gov-secondary px-3.5 py-2 text-xs flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#1D5D91]" />
            <span>Refresh Map</span>
          </button>
        </div>
      </div>

      <div className="p-3.5 bg-[#EBF3FA] border border-blue-200 rounded-md text-xs text-[#263445] flex items-center gap-2.5">
        <Info className="w-4 h-4 text-[#123B63] flex-shrink-0" />
        <span>
          <strong>Location Transparency:</strong> Checkpoint pins show fixed gate positions. Vehicle pins and trails show only real driver/device GPS coordinates; when GPS is disconnected or unstarted, the last known GPS timestamp or checkpoint location is labeled clearly.
          {geoStatus && <strong className="ml-2 text-[#1D5D91]">{geoStatus}</strong>}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-[620px]">
        <div className="lg:col-span-3 rounded-lg overflow-hidden border border-[#E8EDF2] relative bg-white shadow-sm">
          <div ref={mapRef} className="w-full h-full z-10" />

          <div className="absolute bottom-4 left-4 z-20 bg-white/95 border border-[#E8EDF2] p-3 rounded-md text-[11px] space-y-1.5 text-[#263445] shadow-md">
            <div className="font-bold text-[#123B63] uppercase tracking-wider text-[10px]">Map Legend</div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-[#198754]"></span>
              <span>Entry / Live GPS</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-[#123B63]"></span>
              <span>Intermediate Checkpoint</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-[#1D5D91]"></span>
              <span>Exit Checkpoint / GPS Trail</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#C62828]"></span>
              <span>Overdue Vehicle GPS</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-[#E6A23C] border border-[#123B63]"></span>
              <span>Rescue Team / Disconnected GPS</span>
            </div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="gov-card p-4 flex flex-col justify-between overflow-hidden">
          <div>
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#E8EDF2]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#123B63]">
                Active & Overdue Vehicles
              </h2>
              <span className="px-2 py-0.5 rounded bg-[#EBF3FA] text-[#1D5D91] text-xs font-bold">
                {gpsData?.vehicles?.length || 0}
              </span>
            </div>

            <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
              {gpsData?.vehicles?.map((v) => {
                const isSelected = selectedVehicle?.journeyId === v.journeyId;
                return (
                  <div
                    key={v.journeyId}
                    onClick={() => panToVehicle(v)}
                    className={`p-2.5 rounded-md border cursor-pointer text-xs transition ${
                      isSelected
                        ? 'bg-[#EBF3FA] border-[#1D5D91]'
                        : 'bg-white border-[#E8EDF2] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono font-bold text-[#123B63]">{v.registrationNumber}</span>
                      <StatusBadge status={v.status} />
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate">
                      {v.ownerName} • {v.journeyCode}
                    </div>
                    <div className="flex items-center justify-between mt-1 pt-1 border-t border-[#E8EDF2] text-[10px]">
                      <span className="text-[#263445] truncate">{v.lastCheckpointName}</span>
                      <StatusBadge status={v.gpsStatus} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {selectedVehicle ? (
            <div className="pt-3 border-t border-[#E8EDF2] space-y-2 text-xs">
              <div className="text-[11px] font-bold uppercase text-[#64748B]">
                Location & GPS History ({gpsHistory.length} pts)
              </div>
              <div className="p-3 rounded bg-[#F5F7FA] border border-[#E8EDF2] space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Plate:</span>
                  <span className="font-mono font-bold text-[#123B63]">{selectedVehicle.registrationNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Last Checkpoint:</span>
                  <span className="font-semibold text-[#263445] text-right">{selectedVehicle.lastCheckpointName || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">GPS Status:</span>
                  <StatusBadge status={selectedVehicle.gpsStatus} />
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Vehicle GPS:</span>
                  <span className={`font-mono text-right ${selectedVehicle.isGpsExact ? 'text-[#198754] font-semibold' : 'text-[#64748B]'}`}>
                    {selectedVehicle.isGpsExact
                      ? `${selectedVehicle.gpsLatitude.toFixed(4)}, ${selectedVehicle.gpsLongitude.toFixed(4)}`
                      : 'Unavailable'}
                  </span>
                </div>
                <div className="text-[11px] text-[#64748B] pt-1 border-t border-[#E8EDF2]">
                  {selectedVehicle.isGpsExact
                    ? `GPS updated: ${new Date(selectedVehicle.gpsUpdatedAt).toLocaleString()}`
                    : `Last checkpoint scan: ${new Date(selectedVehicle.lastCheckpointTime).toLocaleString()}`}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center text-xs text-[#64748B] py-4">
              Select a vehicle to inspect location details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GpsTrackingMap;
