import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Shield,
  Lock,
  Mail,
  AlertCircle,
  ArrowRight,
  Radio,
  LifeBuoy,
} from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const user = await login(email, password);
      if (user.role === 'police') navigate('/police/dashboard');
      else if (user.role === 'checkpoint') navigate('/checkpoint/dashboard');
      else if (user.role === 'rescue') navigate('/rescue/dashboard');
      else navigate('/police/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed. Please verify your email and password.');
    } finally {
      setLoading(false);
    }
  };

  const fillCredentials = (roleEmail, rolePass) => {
    setEmail(roleEmail);
    setPassword(rolePass);
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col font-sans">
      {/* Official Top Portal Bar */}
      <header className="bg-white border-t-4 border-t-[#123B63] border-b border-b-[#E8EDF2] py-3.5 px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-[#123B63] text-white flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#123B63] leading-tight">ResQTrack</h1>
              <p className="text-xs text-[#64748B]">
                Vehicle Checkpoint Monitoring & Emergency Rescue Management System
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-block px-3 py-1 rounded bg-[#EBF3FA] text-[#1D5D91] border border-blue-200 text-xs font-semibold">
            Public Safety & Emergency Assistance Portal
          </span>
        </div>
      </header>

      {/* Main Centered Login Workspace */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-5 gap-6 items-stretch">
          {/* Left Informational Panel */}
          <div className="md:col-span-2 bg-[#123B63] text-white rounded-lg p-6 sm:p-8 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-white/10 text-xs font-semibold">
                <Shield className="w-4 h-4" />
                <span>Authorized Personnel Portal</span>
              </div>
              <h2 className="text-xl font-bold leading-snug">
                Forest & Remote Corridor Vehicle Monitoring
              </h2>
              <p className="text-sm text-blue-100 leading-relaxed">
                Designed for public safety and emergency rescue coordination across hill stations, forest reserves, and isolated checkpoints.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-white/15 space-y-3 text-xs text-blue-100">
              <div>
                <strong className="text-white block">1. Checkpoint Entry & Exit</strong>
                Register vehicles, set expected return deadlines, and verify exits.
              </div>
              <div>
                <strong className="text-white block">2. Automated Overdue Alerts</strong>
                Server-side deadline checks flag overdue journeys for verification.
              </div>
              <div>
                <strong className="text-white block">3. Rescue Coordination</strong>
                Dispatch rescue teams with last known checkpoint & available GPS data.
              </div>
            </div>
          </div>

          {/* Right Login Card */}
          <div className="md:col-span-3 gov-card p-6 sm:p-8 flex flex-col justify-center">
            <div className="pb-4 mb-5 border-b border-[#E8EDF2]">
              <h2 className="text-lg font-bold text-[#123B63]">Officer & Staff Sign In</h2>
              <p className="text-xs text-[#64748B] mt-1">
                Enter your official credentials to access your role dashboard.
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded bg-red-50 border border-red-200 text-[#C62828] text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                  Official Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@resqtrack.gov"
                    className="w-full bg-white border border-[#CBD5E1] rounded-md pl-9 pr-3.5 py-2.5 text-sm text-[#263445] placeholder-[#94A3B8] focus:outline-none focus:border-[#1D5D91] focus:ring-1 focus:ring-[#1D5D91]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#263445] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full bg-white border border-[#CBD5E1] rounded-md pl-9 pr-3.5 py-2.5 text-sm text-[#263445] placeholder-[#94A3B8] focus:outline-none focus:border-[#1D5D91] focus:ring-1 focus:ring-[#1D5D91]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-gov-primary w-full py-2.5 px-4 text-sm flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>Signing In...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Role Quick-Fill Section for Testing */}
            <div className="mt-6 pt-5 border-t border-[#E8EDF2]">
              <p className="text-xs font-semibold text-[#64748B] mb-2.5 text-center">
                Quick-Fill Demonstration Accounts
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => fillCredentials('police@resqtrack.gov', 'Password123')}
                  className="p-2.5 rounded-md bg-[#F5F7FA] hover:bg-[#EBF3FA] border border-[#E8EDF2] hover:border-[#1D5D91] transition flex flex-col items-center text-center"
                >
                  <Shield className="w-4 h-4 text-[#123B63] mb-1" />
                  <span className="text-xs font-semibold text-[#263445]">Police Officer</span>
                  <span className="text-[11px] text-[#64748B]">Command HQ</span>
                </button>

                <button
                  type="button"
                  onClick={() => fillCredentials('staff@resqtrack.gov', 'Password123')}
                  className="p-2.5 rounded-md bg-[#F5F7FA] hover:bg-[#EBF3FA] border border-[#E8EDF2] hover:border-[#1D5D91] transition flex flex-col items-center text-center"
                >
                  <Radio className="w-4 h-4 text-[#1D5D91] mb-1" />
                  <span className="text-xs font-semibold text-[#263445]">Checkpoint</span>
                  <span className="text-[11px] text-[#64748B]">CP-B01 Staff</span>
                </button>

                <button
                  type="button"
                  onClick={() => fillCredentials('rescue@resqtrack.gov', 'Password123')}
                  className="p-2.5 rounded-md bg-[#F5F7FA] hover:bg-[#EBF3FA] border border-[#E8EDF2] hover:border-[#1D5D91] transition flex flex-col items-center text-center"
                >
                  <LifeBuoy className="w-4 h-4 text-[#198754] mb-1" />
                  <span className="text-xs font-semibold text-[#263445]">Rescue Team</span>
                  <span className="text-[11px] text-[#64748B]">Unit Alpha</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-3 px-6 text-center text-xs text-[#64748B] border-t border-[#E8EDF2] bg-white">
        ResQTrack — Vehicle Checkpoint Monitoring & Emergency Rescue Management System
      </footer>
    </div>
  );
};

export default Login;
