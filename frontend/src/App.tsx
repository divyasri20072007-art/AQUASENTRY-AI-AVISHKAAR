import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './hooks/useThemeContext';
import { VillageProvider } from './hooks/useVillageContext';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { VisionPage } from './pages/VisionPage';
import { PredictPage } from './pages/PredictPage';
import { GroundwaterPage } from './pages/GroundwaterPage';
import { LocatePage } from './pages/LocatePage';
import { IntelligencePage } from './pages/IntelligencePage';
import { RiskPage } from './pages/RiskPage';
import { ActionsPage } from './pages/ActionsPage';
import { VillagesPage } from './pages/VillagesPage';
import { SourcesPage } from './pages/SourcesPage';
import { AboutPage } from './pages/AboutPage';

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <VillageProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/vision" element={<VisionPage />} />
              <Route path="/predict" element={<PredictPage />} />
              <Route path="/groundwater" element={<GroundwaterPage />} />
              <Route path="/locate" element={<LocatePage />} />
              <Route path="/intelligence" element={<IntelligencePage />} />
              <Route path="/risk" element={<RiskPage />} />
              <Route path="/actions" element={<ActionsPage />} />
              <Route path="/villages" element={<VillagesPage />} />
              <Route path="/sources" element={<SourcesPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </VillageProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
