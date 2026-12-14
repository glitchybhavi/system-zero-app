import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import AuthModal from './auth/AuthModal';
import AuthToast from './auth/AuthToast';
import PMAccessibilityToolbar from './os/process-management/components/PMAccessibilityToolbar';

// Notes for team: Used lazy() over here to prevent vite from loading all modules at once and renders
// separate CSS and JS chunks per route
const LoginPage = lazy(() => import('./auth/LoginPage'));
const LandingPage = lazy(() => import('./landingPage/LandingPage'));
const SimulationPage = lazy(() => import('./bootSystem/SimulationPage'));
const IsaDesignPage = lazy(() => import('./arch/isa/IsaDesignPage'));
const MemoryHierarchyPage = lazy(() => import('./arch/memory/MemoryHierarchyPage'));
const DiskSchedulingPage = lazy(() => import('./storage/disk/DiskSchedulingPage'));
const ProcessSync = lazy(() => import('./os/process-synchronization/ProcessSync'));
const ProcessManagement = lazy(() => import('./os/process-management/ProcessManagement'));
const NotFound = lazy(() => import('./notFound/NotFound'));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center text-sm opacity-70">
      Loading...
    </div>
  );
}

const SECTION_SUBROUTES = /^\/(arch\/isa\/(format|cycle|control|datapath)|arch\/memory\/(hierarchy|cache|paging|allocation)|os\/disk\/(platter|trajectory|benchmark))\/?$/;

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    if (SECTION_SUBROUTES.test(pathname)) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}

function App() {
  return (
    <ThemeProvider>
      <div className="relative min-h-screen motion-safe:transition-colors motion-safe:duration-[250ms] bg-background text-textMain font-sans overflow-x-clip">
        <Router>
          <AuthProvider>
            <ScrollToTop />
            <AuthModal />
            <AuthToast />
            <PMAccessibilityToolbar variant="modal" />
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/simulation" element={<SimulationPage />} />
                <Route path="/arch/isa/*" element={<IsaDesignPage />} />
                <Route path="/arch/memory/*" element={<MemoryHierarchyPage />} />
                <Route path="/os/disk/*" element={<DiskSchedulingPage />} />
                <Route path="/os/sync/*" element={<ProcessSync />} />

                {/* Process Management Module & Simulator Sandbox Routes */}
                <Route path="/learn/process-management/*" element={<ProcessManagement />} />
                <Route path="/os/process-management/*" element={<ProcessManagement />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </Router>
      </div>
    </ThemeProvider>
  );
}

export default App;
