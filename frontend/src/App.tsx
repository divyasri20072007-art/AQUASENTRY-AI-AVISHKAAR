import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './hooks/useThemeContext';
import { VillageProvider } from './hooks/useVillageContext';
import { PortalProvider } from './hooks/usePortalContext';
import { VoiceGuidanceProvider } from './hooks/useVoiceGuidance';
import { Layout } from './components/Layout';
import { MobileConnectivityBanner } from './components/MobileConnectivityBanner';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { initNativeShell } from './services/nativeMobile';
import { LandingPage } from './pages/LandingPage';
import { CitizenLoginPage } from './pages/auth/CitizenLoginPage';
import { OfficerLoginPage } from './pages/auth/OfficerLoginPage';
import { CitizenDashboardPage } from './pages/citizen/CitizenDashboardPage';
import { CitizenAquaAgriPage } from './pages/citizen/CitizenAquaAgriPage';
import { CitizenWaterSummaryPage } from './pages/citizen/CitizenWaterSummaryPage';
import { CitizenComplaintsPage } from './pages/citizen/CitizenComplaintsPage';
import { TeluguAssistantPage } from './pages/citizen/TeluguAssistantPage';
import { CitizenProfilePage } from './pages/citizen/CitizenProfilePage';
import { OfficerDashboardPage } from './pages/officer/OfficerDashboardPage';
import { OfficerAquaWaterPage } from './pages/officer/OfficerAquaWaterPage';
import { OfficerAquaGroundPage } from './pages/officer/OfficerAquaGroundPage';
import { OfficerAquaAgriPage } from './pages/officer/OfficerAquaAgriPage';
import { OfficerComplaintsPage } from './pages/officer/OfficerComplaintsPage';
import { OfficerDataManagementPage } from './pages/officer/OfficerDataManagementPage';
import { OfficerSettingsPage } from './pages/officer/OfficerSettingsPage';

export function App() {
  useEffect(() => {
    void initNativeShell();
  }, []);

  return (
    <ThemeProvider>
      <BrowserRouter>
        <PortalProvider>
          <VoiceGuidanceProvider>
            <VillageProvider>
              <MobileConnectivityBanner />
              <Routes>
                {/* Public Opening Welcome & Role-Specific Login Screens */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login/citizen" element={<CitizenLoginPage />} />
                <Route path="/login/officer" element={<OfficerLoginPage />} />

                {/* Citizen Portal — Strictly 6 pages, Citizen role verified by backend */}
                <Route
                  path="/citizen/*"
                  element={
                    <ProtectedRoute allowedRole="citizen">
                      <Layout>
                        <Routes>
                          <Route index element={<Navigate to="/citizen/dashboard" replace />} />
                          <Route path="dashboard" element={<CitizenDashboardPage />} />
                          <Route path="agri" element={<CitizenAquaAgriPage />} />
                          <Route path="water" element={<CitizenWaterSummaryPage />} />
                          <Route path="complaints" element={<CitizenComplaintsPage />} />
                          <Route path="assistant" element={<TeluguAssistantPage />} />
                          <Route path="profile" element={<CitizenProfilePage />} />
                          <Route path="*" element={<Navigate to="/citizen/dashboard" replace />} />
                        </Routes>
                      </Layout>
                    </ProtectedRoute>
                  }
                />

                {/* Officer Portal — Strictly 7 pages, Officer/Admin role verified by backend */}
                <Route
                  path="/officer/*"
                  element={
                    <ProtectedRoute allowedRole="officer">
                      <Layout>
                        <Routes>
                          <Route index element={<Navigate to="/officer/dashboard" replace />} />
                          <Route path="dashboard" element={<OfficerDashboardPage />} />
                          <Route path="aquawater" element={<OfficerAquaWaterPage />} />
                          <Route path="aquaground" element={<OfficerAquaGroundPage />} />
                          <Route path="aquaagri" element={<OfficerAquaAgriPage />} />
                          <Route path="complaints" element={<OfficerComplaintsPage />} />
                          <Route path="reports" element={<Navigate to="/officer/dashboard" replace />} />
                          <Route path="data" element={<OfficerDataManagementPage />} />
                          <Route path="settings" element={<OfficerSettingsPage />} />
                          <Route path="*" element={<Navigate to="/officer/dashboard" replace />} />
                        </Routes>
                      </Layout>
                    </ProtectedRoute>
                  }
                />

                {/* Catch-all redirects safely to Welcome / Role Login */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </VillageProvider>
          </VoiceGuidanceProvider>
        </PortalProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
