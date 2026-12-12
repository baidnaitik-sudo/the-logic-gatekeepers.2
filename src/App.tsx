import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Nav } from './components/Nav';
import { RecordProvider } from './lib/record';
import { Analytics } from './pages/Analytics';
import { Chip3D } from './pages/Chip3D';
import { DatasetsML } from './pages/DatasetsML';
import { DefectLibrary } from './pages/DefectLibrary';
import { GoldenReference } from './pages/GoldenReference';
import { History } from './pages/History';
import { Home } from './pages/Home';
import { HowItWorks } from './pages/HowItWorks';
import { RepairIQ } from './pages/RepairIQ';
import { Report } from './pages/Report';
import { Reports } from './pages/Reports';
import { Studio } from './pages/Studio';
import { WaferMap } from './pages/WaferMap';

export const App: React.FC = () => {
  return (
    <RecordProvider>
      <HashRouter>
        <div className="min-h-screen flex flex-col bg-[#070B14] text-[#EAF2FF]">
          <Nav />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/inspect" element={<Studio />} />
              <Route path="/compare" element={<GoldenReference />} />
              <Route path="/wafermap" element={<WaferMap />} />
              <Route path="/chip3d" element={<Chip3D />} />
              <Route path="/repair" element={<RepairIQ />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/library" element={<DefectLibrary />} />
              <Route path="/history" element={<History />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/report/:id" element={<Report />} />
              <Route path="/datasets" element={<DatasetsML />} />
              <Route path="/how" element={<HowItWorks />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <footer className="border-t border-white/10 py-4 px-4 text-center font-mono type-meta text-[#7C8DA6] no-print">
            WAFERIQ · Classical CV Surface Inspection · No accuracy figure is claimed · Surface inspection is not an electrical test
          </footer>
        </div>
      </HashRouter>
    </RecordProvider>
  );
};

export default App;
