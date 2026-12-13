import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import AuthModal from './auth/AuthModal';
import AuthToast from './auth/AuthToast';
<<<<<<< HEAD

// Notes for team: Used lazy() over here to prevent vite from loading all modules at once and renders 
// seperate CSS and JS chunks per route 
const LoginPage = lazy(() => import('./auth/LoginPage'));
const LandingPage = lazy(() => import('./landingPage/LandingPage'));
const SimulationPage = lazy(() => import('./bootSystem/SimulationPage'));
const IsaDesignPage = lazy(() => import('./arch/isa/IsaDesignPage'));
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

const SECTION_SUBROUTES = /^\/(arch\/isa\/(format|cycle|control|datapath)|os\/disk\/(platter|trajectory|benchmark))\/?$/;
=======
import LoginPage from './auth/LoginPage';
import LandingPage from './landingPage/LandingPage';
import SimulationPage from './bootSystem/SimulationPage';
import IsaDesignPage from './arch/isa/IsaDesignPage';
import DiskSchedulingPage from './storage/disk/DiskSchedulingPage';
import NotFound from './notFound/NotFound';
import ProcessSync from './os/process-synchronization/ProcessSync';
import ProcessManagement from './os/process-management/ProcessManagement';
import PMAccessibilityToolbar from './os/process-management/components/PMAccessibilityToolbar';
>>>>>>> 4928a82 (Accessibility Button Modify)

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
      <div className="relative min-h-screen transition-colors duration-500 bg-background text-textMain font-sans overflow-x-clip">
        <Router>
          <AuthProvider>
            <ScrollToTop />
            <AuthModal />
            <AuthToast />
<<<<<<< HEAD
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/simulation" element={<SimulationPage />} />
                <Route path="/arch/isa/*" element={<IsaDesignPage />} />
                <Route path="/os/disk/*" element={<DiskSchedulingPage />} />
                <Route path="/os/sync/*" element={<ProcessSync />} />

                {/* Process Management Module & Simulator Sandbox Routes */}
                <Route path="/learn/process-management/*" element={<ProcessManagement />} />
                <Route path="/os/process-management/*" element={<ProcessManagement />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
=======
            <PMAccessibilityToolbar />
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/simulation" element={<SimulationPage />} />
              <Route path="/arch/isa/*" element={<IsaDesignPage />} />
              <Route path="/os/disk/*" element={<DiskSchedulingPage />} />
              <Route path="/os/sync/*" element={<ProcessSync />} />
              
              {/* Process Management Module & Simulator Sandbox Routes */}
              <Route path="/learn/process-management/*" element={<ProcessManagement />} />
              <Route path="/os/process-management/*" element={<ProcessManagement />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
>>>>>>> 4928a82 (Accessibility Button Modify)
          </AuthProvider>
        </Router>
      </div>
    </ThemeProvider>
  );
}

export default App;
