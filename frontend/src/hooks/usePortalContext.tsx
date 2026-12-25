import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { portalApi } from '../services/portalApi';

export type PortalMode = 'citizen' | 'officer';
export type AppLanguage = 'en' | 'te';
export type UserRole = 'citizen' | 'officer' | 'admin';

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  village_id?: number | null;
  phone?: string | null;
  language?: AppLanguage;
  notifications_enabled?: boolean;
}

interface UserProfilePrefs {
  fullName: string;
  phone: string;
  language: AppLanguage;
  smsAlerts: boolean;
  emailAlerts: boolean;
  email: string;
}

interface PortalContextValue {
  portal: PortalMode;
  setPortal: (p: PortalMode) => void;
  language: AppLanguage;
  setLanguage: (l: AppLanguage) => void;
  profile: UserProfilePrefs;
  updateProfile: (partial: Partial<UserProfilePrefs>) => void;
  authToken: string | null;
  setAuthToken: (t: string | null) => void;
  authUser: AuthUser | null;
  authChecking: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  loginSession: (token: string, user: AuthUser) => void;
  logoutSession: () => Promise<void>;
  isOfficer: boolean;
}

const DEFAULT_PROFILE: UserProfilePrefs = {
  fullName: 'Guest Citizen',
  phone: '',
  email: '',
  language: 'en',
  smsAlerts: true,
  emailAlerts: false,
};

const PortalContext = createContext<PortalContextValue | undefined>(undefined);

export const PortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<UserProfilePrefs>(() => {
    try {
      const saved = localStorage.getItem('aquasentry_profile');
      return saved ? { ...DEFAULT_PROFILE, ...JSON.parse(saved) } : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });
  const [authToken, setAuthTokenState] = useState<string | null>(() =>
    localStorage.getItem('aquasentry_token')
  );
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(() =>
    Boolean(localStorage.getItem('aquasentry_token'))
  );
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [portalState, setPortalState] = useState<PortalMode>(() =>
    localStorage.getItem('aquasentry_portal') === 'officer' ? 'officer' : 'citizen'
  );

  const setAuthToken = useCallback((t: string | null) => {
    setAuthTokenState(t);
    if (t) localStorage.setItem('aquasentry_token', t);
    else localStorage.removeItem('aquasentry_token');
  }, []);

  const clearAuth = useCallback(
    (notice?: string) => {
      setAuthToken(null);
      setAuthUser(null);
      localStorage.removeItem('aquasentry_portal');
      if (notice) setSessionNotice(notice);
    },
    [setAuthToken]
  );

  // Verify existing token against backend on startup (never trust stale localStorage role)
  useEffect(() => {
    const token = localStorage.getItem('aquasentry_token');
    if (!token) {
      setAuthChecking(false);
      return;
    }
    let cancelled = false;
    portalApi
      .me()
      .then((user: AuthUser) => {
        if (cancelled) return;
        setAuthUser(user);
        const derivedPortal: PortalMode =
          user.role === 'officer' || user.role === 'admin' ? 'officer' : 'citizen';
        setPortalState(derivedPortal);
        localStorage.setItem('aquasentry_portal', derivedPortal);
        setProfile((prev) => {
          const next: UserProfilePrefs = {
            ...prev,
            fullName: user.full_name,
            email: user.email,
            phone: user.phone || '',
            language: user.language === 'te' ? 'te' : prev.language,
          };
          localStorage.setItem('aquasentry_profile', JSON.stringify(next));
          return next;
        });
      })
      .catch(() => {
        if (!cancelled) {
          clearAuth('Your session has expired. Please sign in again.');
        }
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clearAuth]);

  // Listen for mid-session 401 expiry events from API client
  useEffect(() => {
    const onExpired = (e: Event) => {
      const msg = (e as CustomEvent)?.detail?.message || 'Your session expired. Please sign in again.';
      clearAuth(msg);
    };
    window.addEventListener('aquasentry-session-expired', onExpired);
    return () => window.removeEventListener('aquasentry-session-expired', onExpired);
  }, [clearAuth]);

  const loginSession = useCallback(
    (token: string, user: AuthUser) => {
      setAuthToken(token);
      setAuthUser(user);
      setSessionNotice(null);
      const derivedPortal: PortalMode =
        user.role === 'officer' || user.role === 'admin' ? 'officer' : 'citizen';
      setPortalState(derivedPortal);
      localStorage.setItem('aquasentry_portal', derivedPortal);
      setProfile((prev) => {
        const next: UserProfilePrefs = {
          ...prev,
          fullName: user.full_name,
          email: user.email,
          phone: user.phone || '',
          language: user.language === 'te' ? 'te' : prev.language,
        };
        localStorage.setItem('aquasentry_profile', JSON.stringify(next));
        return next;
      });
    },
    [setAuthToken]
  );

  const logoutSession = useCallback(async () => {
    try {
      await portalApi.logout();
    } catch {}
    clearAuth();
    setProfile((prev) => ({
      ...DEFAULT_PROFILE,
      language: prev.language,
    }));
    localStorage.setItem(
      'aquasentry_profile',
      JSON.stringify({ ...DEFAULT_PROFILE, language: profile.language })
    );
  }, [clearAuth, profile.language]);

  // When authenticated, portal mode is strictly locked to backend role
  const isOfficer = Boolean(authUser && (authUser.role === 'officer' || authUser.role === 'admin'));
  const portal: PortalMode = authUser ? (isOfficer ? 'officer' : 'citizen') : portalState;

  const setPortal = useCallback(
    (p: PortalMode) => {
      if (authUser) return; // NEVER allow switching portals while signed in
      setPortalState(p);
      localStorage.setItem('aquasentry_portal', p);
    },
    [authUser]
  );

  const setLanguage = (l: AppLanguage) => {
    const next = { ...profile, language: l };
    setProfile(next);
    localStorage.setItem('aquasentry_profile', JSON.stringify(next));
  };

  const updateProfile = (partial: Partial<UserProfilePrefs>) => {
    const next = { ...profile, ...partial };
    setProfile(next);
    localStorage.setItem('aquasentry_profile', JSON.stringify(next));
  };

  return (
    <PortalContext.Provider
      value={{
        portal,
        setPortal,
        language: profile.language,
        setLanguage,
        profile,
        updateProfile,
        authToken,
        setAuthToken,
        authUser,
        authChecking,
        sessionNotice,
        clearSessionNotice: () => setSessionNotice(null),
        loginSession,
        logoutSession,
        isOfficer,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
};

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal must be used inside PortalProvider');
  return ctx;
}
