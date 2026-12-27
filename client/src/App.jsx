import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

// Layout
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import Login from './pages/Login';
import DriverTracking from './pages/DriverTracking';
import PoliceDashboard from './pages/PoliceDashboard';
import CheckpointDashboard from './pages/CheckpointDashboard';
import RescueDashboard from './pages/RescueDashboard';
import VehicleRegistration from './pages/VehicleRegistration';
import VehicleVerification from './pages/VehicleVerification';
import CheckpointManagement from './pages/CheckpointManagement';
import VehicleJourneyHistory from './pages/VehicleJourneyHistory';
import OverdueAlerts from './pages/OverdueAlerts';
import EmergencyCaseManagement from './pages/EmergencyCaseManagement';
import GpsTrackingMap from './pages/GpsTrackingMap';
import UserManagement from './pages/UserManagement';
import ReportsAndAnalytics from './pages/ReportsAndAnalytics';
import ProfileSettings from './pages/ProfileSettings';

const HomeRedirect = () => {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) return null;

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (user?.role === 'police') return <Navigate to="/police/dashboard" replace />;
  if (user?.role === 'checkpoint') return <Navigate to="/checkpoint/dashboard" replace />;
  if (user?.role === 'rescue') return <Navigate to="/rescue/dashboard" replace />;

  return <Navigate to="/login" replace />;
};

function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/track/:token" element={<DriverTracking />} />

      {/* Protected Command Center Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<HomeRedirect />} />

        {/* 1. Police Command */}
        <Route
          path="police/dashboard"
          element={
            <ProtectedRoute allowedRoles={['police']}>
              <PoliceDashboard />
            </ProtectedRoute>
          }
        />

        {/* 2. Checkpoint Staff Command */}
        <Route
          path="checkpoint/dashboard"
          element={
            <ProtectedRoute allowedRoles={['checkpoint', 'police']}>
              <CheckpointDashboard />
            </ProtectedRoute>
          }
        />

        {/* 3. Rescue Operations Command */}
        <Route
          path="rescue/dashboard"
          element={
            <ProtectedRoute allowedRoles={['rescue', 'police']}>
              <RescueDashboard />
            </ProtectedRoute>
          }
        />

        {/* 4. Vehicle Operations */}
        <Route
          path="vehicles/register"
          element={
            <ProtectedRoute allowedRoles={['police', 'checkpoint']}>
              <VehicleRegistration />
            </ProtectedRoute>
          }
        />
        <Route
          path="vehicles/verify"
          element={
            <ProtectedRoute allowedRoles={['police', 'checkpoint']}>
              <VehicleVerification />
            </ProtectedRoute>
          }
        />
        <Route path="journeys" element={<VehicleJourneyHistory />} />
        <Route path="journeys/:id" element={<VehicleJourneyHistory />} />

        {/* 5. Checkpoint Network */}
        <Route path="checkpoints" element={<CheckpointManagement />} />

        {/* 6. Alerts & Emergency Cases */}
        <Route path="alerts" element={<OverdueAlerts />} />
        <Route path="cases" element={<EmergencyCaseManagement />} />

        {/* 7. Tactical GPS Map */}
        <Route path="gps-map" element={<GpsTrackingMap />} />

        {/* 8. User Management (Police Admin Only) */}
        <Route
          path="users"
          element={
            <ProtectedRoute allowedRoles={['police']}>
              <UserManagement />
            </ProtectedRoute>
          }
        />

        {/* 9. Intelligence Reports */}
        <Route path="reports" element={<ReportsAndAnalytics />} />

        {/* 10. Profile Settings */}
        <Route path="profile" element={<ProfileSettings />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
