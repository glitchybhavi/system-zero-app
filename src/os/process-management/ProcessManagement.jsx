import { lazy, Suspense } from 'react';
import { useLocation, Routes, Route } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import Navbar from '../../landingPage/Navbar';
import PMSidebar from './components/PMSidebar';
import PMHeader from './components/PMHeader';
import Footer from '../../landingPage/Footer';
import { ProgressProvider } from './context/ProgressContext';
import '../process-synchronization/styles/theme.css';
import '../process-synchronization/styles/Layout.css';
import '../process-synchronization/styles/animations.css';
import './styles/pmTokens.css';

// Lazy loading / code-splitting for Process Management sub-pages
const ProcessManagementTheoryPage = lazy(() => import('./pages/ProcessManagementTheoryPage'));
const ProcessManagementPage = lazy(() => import('./pages/ProcessManagementPage'));
const ProcessManagementQuizPage = lazy(() => import('./pages/ProcessManagementQuizPage'));

function PageLoader() {
  return (
    <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }} role="status">
      Loading Process Management module...
    </div>
  );
}

export default function ProcessManagement() {
  const location = useLocation();

  const isTheoryHub =
    location.pathname === '/learn/process-management' ||
    location.pathname === '/learn/process-management/' ||
    location.pathname === '/os/process-management' ||
    location.pathname === '/os/process-management/';

  const isQuizPage =
    location.pathname.includes('/quiz') ||
    location.pathname.includes('/exam') ||
    location.pathname.includes('/test');

  const isFullScroll = isTheoryHub || isQuizPage;

  let rootClass = 'process-sync-root';
  if (!isFullScroll) {
    rootClass = 'process-sync-root is-sim-page';
  }

  let footerComponent = null;
  if (isFullScroll) {
    footerComponent = <Footer />;
  }

  const { theme } = useTheme();

  return (
    <ProgressProvider>
      <div className={`${rootClass} pm-module-root ${theme || 'dark'}`}>
        <a className="pm-skip-link" href="#pm-main-content">
          Skip to main content
        </a>
        <Navbar />
        <div className="app-layout">
          <PMSidebar />
          <main className="main-content" id="pm-main-content" tabIndex={-1}>
            <PMHeader />
            <div className="page-wrapper">
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route index element={<ProcessManagementTheoryPage />} />
                  <Route path="sandbox" element={<ProcessManagementPage />} />
                  <Route path="quiz" element={<ProcessManagementQuizPage />} />
                  <Route path="exam" element={<ProcessManagementQuizPage />} />
                  <Route path="test" element={<ProcessManagementQuizPage />} />
                  <Route path="*" element={<ProcessManagementTheoryPage />} />
                </Routes>
              </Suspense>
            </div>
          </main>
        </div>
        {footerComponent}
      </div>
    </ProgressProvider>
  );
}
