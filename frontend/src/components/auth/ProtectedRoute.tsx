import React from 'react';
import { Navigate } from 'react-router-dom';
import { usePortal } from '../../hooks/usePortalContext';
import { WaterLoader } from '../WaterLoader';

interface ProtectedRouteProps {
  allowedRole: 'citizen' | 'officer';
  children: React.ReactNode;
}

/**
 * Strict route-level guard enforcing backend-verified session & role.
 * - Unauthenticated users are redirected to the matching login screen.
 * - Citizens cannot open /officer/* URLs.
 * - Officers are routed strictly to /officer/dashboard.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRole, children }) => {
  const { authUser, authChecking, isOfficer } = usePortal();

  if (authChecking) {
    return <WaterLoader fullScreen label="Verifying secure session..." />;
  }

  if (!authUser) {
    return <Navigate to="/" replace />;
  }

  if (allowedRole === 'officer' && !isOfficer) {
    return <Navigate to="/citizen/dashboard" replace />;
  }

  if (allowedRole === 'citizen' && isOfficer) {
    return <Navigate to="/officer/dashboard" replace />;
  }

  return <>{children}</>;
};
