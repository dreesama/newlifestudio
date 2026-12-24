import React, { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import Lenis from 'lenis';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { MobileActionDock } from './components/layout/MobileActionDock';
import { MaintenanceOverlay } from './components/ui/MaintenanceOverlay';
import { useSiteStore } from './context/SiteStoreContext';
import { HomePage } from './pages/HomePage';
import { VisitPage } from './pages/VisitPage';
import { AboutPage } from './pages/AboutPage';
import { MinistriesPage } from './pages/MinistriesPage';
import { WatchPage } from './pages/WatchPage';
import { GivePage } from './pages/GivePage';
import { PrayerPage } from './pages/PrayerPage';
import { AdminPage } from './pages/AdminPage';

const ScrollManager: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || pathname.startsWith('/admin')) return;

    const lenis = new Lenis({
      duration: 1.0,
      smoothWheel: true,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [pathname]);

  return null;
};

const AppShell: React.FC = () => {
  const location = useLocation();
  const { store } = useSiteStore();
  const normalizedPath = location.pathname.replace(/\/+$/, '') || '/';

  // Standalone Admin Portal — completely detached from public church header, footer & mobile dock
  if (normalizedPath === '/admin' || normalizedPath.startsWith('/admin/')) {
    return <AdminPage />;
  }

  // Maintenance Gate for Public Routes
  if (store.maintenance.maintenanceMode === true) {
    return <MaintenanceOverlay />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#101612]">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/visit" element={<VisitPage />} />
          <Route path="/connect" element={<MinistriesPage />} />
          <Route path="/ministries" element={<MinistriesPage />} />
          <Route path="/watch" element={<WatchPage />} />
          <Route path="/give" element={<GivePage />} />
          <Route path="/prayer" element={<PrayerPage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>
      <Footer />
      <MobileActionDock />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ScrollManager />
      <AppShell />
    </BrowserRouter>
  );
};

export default App;
