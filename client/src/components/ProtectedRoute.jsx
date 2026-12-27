import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert } from 'lucide-react';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center text-[#263445]">
        <div className="w-10 h-10 border-4 border-[#E8EDF2] border-t-[#1D5D91] rounded-full animate-spin mb-3"></div>
        <p className="text-sm font-medium text-[#123B63]">
          Verifying Authorized Session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center p-6 text-center">
        <div className="gov-card p-6 mb-5 max-w-md border-red-200">
          <ShieldAlert className="w-12 h-12 mx-auto mb-3 text-[#C62828]" />
          <h2 className="text-lg font-bold text-[#123B63]">Access Restricted (403)</h2>
          <p className="text-sm text-[#64748B] mt-2 leading-relaxed">
            Your assigned role (<span className="font-semibold text-[#263445]">{user.role.toUpperCase()}</span>) is not authorized to access this section.
          </p>
        </div>
        <a
          href={user.role === 'police' ? '/police/dashboard' : user.role === 'checkpoint' ? '/checkpoint/dashboard' : '/rescue/dashboard'}
          className="btn-gov-primary px-5 py-2.5 text-sm"
        >
          Return to Authorized Dashboard
        </a>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
