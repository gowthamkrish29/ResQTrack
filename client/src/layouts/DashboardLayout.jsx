import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import {
  Shield,
  Radio,
  Car,
  ScanLine,
  MapPin,
  Clock,
  AlertTriangle,
  LifeBuoy,
  Users,
  BarChart3,
  UserCheck,
  LogOut,
  Bell,
  Menu,
  X,
  Compass,
  FileText,
  ChevronLeft,
  ChevronRight,
  User,
} from 'lucide-react';

const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const { notifications, dismissNotification, clearAllNotifications } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Preserve exact role-based navigation options
  const getNavLinks = () => {
    const role = user?.role;

    if (role === 'police') {
      return [
        { name: 'Police Dashboard', path: '/police/dashboard', icon: Shield },
        { name: 'Vehicle Registration', path: '/vehicles/register', icon: Car },
        { name: 'Plate Scanner & Verify', path: '/vehicles/verify', icon: ScanLine },
        { name: 'Overdue Alerts', path: '/alerts', icon: AlertTriangle, badge: 'Alerts' },
        { name: 'Emergency Cases', path: '/cases', icon: LifeBuoy, badge: 'Cases' },
        { name: 'GPS Tracking Map', path: '/gps-map', icon: Compass },
        { name: 'Journey History', path: '/journeys', icon: Clock },
        { name: 'Checkpoint Manager', path: '/checkpoints', icon: MapPin },
        { name: 'User Management', path: '/users', icon: Users },
        { name: 'Reports & Analytics', path: '/reports', icon: BarChart3 },
        { name: 'Profile & Settings', path: '/profile', icon: UserCheck },
      ];
    }

    if (role === 'checkpoint') {
      return [
        { name: 'Station Dashboard', path: '/checkpoint/dashboard', icon: Radio },
        { name: 'Register Vehicle', path: '/vehicles/register', icon: Car },
        { name: 'Scanner & Exit Verify', path: '/vehicles/verify', icon: ScanLine },
        { name: 'Station Journeys', path: '/journeys', icon: Clock },
        { name: 'Overdue Alerts', path: '/alerts', icon: AlertTriangle },
        { name: 'GPS Spatial Map', path: '/gps-map', icon: Compass },
        { name: 'Profile & Settings', path: '/profile', icon: UserCheck },
      ];
    }

    if (role === 'rescue') {
      return [
        { name: 'Rescue Dashboard', path: '/rescue/dashboard', icon: LifeBuoy },
        { name: 'Assigned Cases', path: '/cases', icon: AlertTriangle, badge: 'Cases' },
        { name: 'GPS Live Map', path: '/gps-map', icon: Compass },
        { name: 'Overdue Watchlist', path: '/alerts', icon: Clock },
        { name: 'Journey Records', path: '/journeys', icon: FileText },
        { name: 'Profile & Settings', path: '/profile', icon: UserCheck },
      ];
    }

    return [];
  };

  const navLinks = getNavLinks();

  const roleDisplayName =
    user?.role === 'police'
      ? 'Police Officer'
      : user?.role === 'checkpoint'
      ? 'Checkpoint Staff'
      : 'Rescue Team';

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#263445] flex flex-col font-sans">
      {/* Official Top Government Header */}
      <header className="bg-white border-t-4 border-t-[#123B63] border-b border-b-[#E8EDF2] sticky top-0 z-40">
        <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Left: Mobile toggle + Logo + Title & Subtitle */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 rounded border border-[#E8EDF2] text-[#123B63] hover:bg-[#F5F7FA] transition"
              aria-label="Toggle navigation menu"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-md bg-[#123B63] text-white flex items-center justify-center flex-shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-lg text-[#123B63] tracking-tight">
                    ResQTrack
                  </span>
                  <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide rounded bg-[#EBF3FA] text-[#1D5D91] border border-blue-200">
                    Official Portal
                  </span>
                </div>
                <p className="text-xs text-[#64748B] truncate hidden sm:block">
                  Vehicle Checkpoint Monitoring & Emergency Rescue Management System
                </p>
              </div>
            </div>
          </div>

          {/* Center: Clean Local & UTC Clock */}
          <div className="hidden xl:flex items-center gap-3 bg-[#F5F7FA] border border-[#E8EDF2] px-3 py-1.5 rounded text-xs text-[#263445]">
            <span className="font-medium">
              Local: <span className="font-mono font-semibold text-[#123B63]">{currentTime.toLocaleTimeString()}</span>
            </span>
            <span className="text-[#CBD5E1]">|</span>
            <span className="text-[#64748B] font-mono">
              UTC: {currentTime.toISOString().substring(11, 19)}
            </span>
          </div>

          {/* Right: Notifications, User Info, Profile, Logout */}
          <div className="flex items-center gap-2.5 sm:gap-3 flex-shrink-0">
            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 rounded border border-[#E8EDF2] bg-white hover:bg-[#F5F7FA] text-[#123B63] transition relative"
                title="System Notifications"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-[#C62828] text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                    {notifications.length > 9 ? '9+' : notifications.length}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#E8EDF2] rounded-lg shadow-lg p-4 z-50">
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#E8EDF2]">
                    <span className="text-sm font-bold text-[#123B63]">Operational Notifications</span>
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={clearAllNotifications}
                        className="text-xs font-medium text-[#1D5D91] hover:underline"
                      >
                        Clear All
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-[#E8EDF2] mt-1">
                    {notifications.length === 0 ? (
                      <div className="py-6 text-center text-xs text-[#64748B]">
                        No new notifications. All monitored systems normal.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="py-2.5 flex items-start justify-between text-xs gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                  n.type === 'danger' || n.type === 'emergency'
                                    ? 'bg-[#C62828]'
                                    : n.type === 'warning'
                                    ? 'bg-[#E6A23C]'
                                    : 'bg-[#1D5D91]'
                                }`}
                              ></span>
                              <span className="font-semibold text-[#263445] truncate">{n.title}</span>
                              <span className="text-[11px] text-[#64748B] ml-auto flex-shrink-0">{n.time}</span>
                            </div>
                            <p className="text-[#64748B] text-xs leading-relaxed">{n.message}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => dismissNotification(n.id)}
                            className="text-[#64748B] hover:text-[#263445] p-0.5"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Info */}
            <div className="flex items-center gap-2.5 pl-2.5 border-l border-[#E8EDF2]">
              <div className="w-8 h-8 rounded-full bg-[#EBF3FA] border border-blue-200 flex items-center justify-center font-bold text-xs text-[#123B63]">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="hidden md:block text-left">
                <div className="text-xs font-semibold text-[#263445] leading-tight">
                  {user?.name || 'Authorized Officer'}
                </div>
                <div className="text-[11px] text-[#64748B] flex items-center gap-1.5 mt-0.5">
                  <span className="font-medium text-[#1D5D91]">{roleDisplayName}</span>
                  {user?.assignedCheckpoint?.checkpointCode && (
                    <span className="px-1.5 py-0.2 rounded bg-[#F5F7FA] border border-[#E8EDF2] text-[10px] font-mono">
                      {user.assignedCheckpoint.checkpointCode}
                    </span>
                  )}
                </div>
              </div>

              <Link
                to="/profile"
                className="p-2 rounded border border-[#E8EDF2] text-[#123B63] hover:bg-[#F5F7FA] transition hidden sm:inline-flex"
                title="Profile & Settings"
              >
                <User className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="px-2.5 py-1.5 rounded border border-[#E8EDF2] text-xs font-semibold text-[#263445] hover:text-[#C62828] hover:border-red-200 hover:bg-red-50 transition flex items-center gap-1.5"
                title="Logout"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Shell */}
      <div className="flex-1 flex overflow-hidden">
        {/* Clean White Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 bg-white border-r border-[#E8EDF2] transform transition-all duration-200 ease-in-out lg:static lg:inset-auto flex flex-col justify-between ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } ${sidebarCollapsed ? 'lg:w-20' : 'w-64'}`}
        >
          <div className="py-4 px-2.5 space-y-1 overflow-y-auto">
            <div className="flex items-center justify-between px-2.5 pb-2 mb-1 border-b border-[#E8EDF2]">
              {!sidebarCollapsed && (
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Navigation Menu
                </span>
              )}
              <button
                type="button"
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                className="hidden lg:inline-flex p-1 rounded hover:bg-[#F5F7FA] text-[#123B63] ml-auto"
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            </div>

            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  title={sidebarCollapsed ? item.name : undefined}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-r-md text-sm transition ${
                    isActive
                      ? 'bg-[#EBF3FA] text-[#123B63] font-semibold border-l-4 border-[#1D5D91]'
                      : 'text-[#263445] hover:bg-[#F5F7FA] border-l-4 border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-[#123B63] flex-shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.name}</span>}
                  </div>

                  {!sidebarCollapsed && item.badge && (
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                        item.badge === 'Alerts'
                          ? 'bg-red-50 text-[#C62828] border border-red-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>

          {/* Assigned Unit / Station Card */}
          {!sidebarCollapsed && (
            <div className="p-3.5 m-3 bg-[#F5F7FA] border border-[#E8EDF2] rounded-lg">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                Assigned Post / Unit
              </div>
              <p className="text-xs font-bold text-[#123B63] truncate mt-1">
                {user?.assignedCheckpoint?.checkpointName ||
                  (user?.role === 'police' ? 'Central Police Command' : 'Emergency Rescue Unit')}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Badge ID: <span className="font-mono text-[#263445]">{user?.badgeNumber || 'OFFICIAL'}</span>
              </p>
            </div>
          )}
        </aside>

        {/* Mobile Overlay */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/40 z-20 lg:hidden"
          ></div>
        )}

        {/* Main Workspace */}
        <main className="flex-1 bg-[#F5F7FA] overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
