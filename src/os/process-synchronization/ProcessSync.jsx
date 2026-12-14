import { useState } from 'react';
import { useLocation, Routes, Route, Link } from 'react-router-dom';
import Navbar from '../../landingPage/Navbar';
import Sidebar from './base/Sidebar';
import Header from './base/Header';
import Footer from '../../landingPage/Footer';
import ProcessSyncHub from './pages/ProcessSyncHub';
import RaceConditionPage from './pages/RaceConditionPage';
import PetersonPage from './pages/PetersonPage';
import MutexPage from './pages/MutexPage';
import SemaphorePage from './pages/SemaphorePage';
import ProducerConsumerPage from './pages/ProducerConsumerPage';
import ReadersWritersPage from './pages/ReadersWritersPage';
import { SyncUIProvider } from './context/SyncUIContext';
import { useTheme } from '../../context/ThemeContext';
import useCompactLandscape from './base/useCompactLandscape';
import './styles/theme.css';
import './styles/Layout.css';
import './styles/animations.css';

export default function ProcessSync() {
  const location = useLocation();
  const { theme } = useTheme();
  const { isCompactLandscape, isPhonePortrait } = useCompactLandscape();
  const [continueInPortrait, setContinueInPortrait] = useState(false);

  const isTheoryHub = location.pathname === '/os/sync' || location.pathname === '/os/sync/';
  const useCompactShell = !isTheoryHub && isCompactLandscape;

  let rootClass = 'process-sync-root';
  if (!isTheoryHub) {
    rootClass = 'process-sync-root is-sim-page';
  }
  if (useCompactShell) {
    rootClass = `${rootClass} is-compact-landscape`;
  }
  rootClass = `${rootClass} ${theme}`;

  let footerComponent = null;
  if (isTheoryHub) {
    footerComponent = <Footer />;
  }

  let portraitNotice = null;
  if (!isTheoryHub && isPhonePortrait && !continueInPortrait) {
    portraitNotice = (
      <div className="portrait-rotate-prompt" role="dialog" aria-label="Rotate device notice">
        <div className="portrait-rotate-card">
          <div className="rotate-phone-stage" aria-hidden="true">
            <div className="rotate-phone-device">
              <span className="rotate-phone-bar" />
            </div>
          </div>
          <p className="portrait-rotate-text">
            Rotate your device to landscape to use the simulator
          </p>
          <button
            type="button"
            className="portrait-rotate-link"
            onClick={() => setContinueInPortrait(true)}
          >
            Continue anyway
          </button>
          <section>

          <Link to="/" className="portrait-rotate-link">
            Go Home
          </Link>

          <Link to='/os/sync' className='portrait-rotate-link'>Go Back</Link>
          </section>
          
        </div>
      </div>
    );
  }

  const routeElement = (
    <Routes>
      <Route index element={<ProcessSyncHub />} />
      <Route path="race-condition" element={<RaceConditionPage />} />
      <Route path="peterson" element={<PetersonPage />} />
      <Route path="mutex" element={<MutexPage />} />
      <Route path="semaphore" element={<SemaphorePage />} />
      <Route path="producer-consumer" element={<ProducerConsumerPage />} />
      <Route path="readers-writers" element={<ReadersWritersPage />} />
      <Route path="*" element={<ProcessSyncHub />} />
    </Routes>
  );

  if (useCompactShell) {
    return (
      <SyncUIProvider>
        <div className={rootClass} data-theme={theme}>
          <div className="compact-page-shell">{routeElement}</div>
          {portraitNotice}
        </div>
      </SyncUIProvider>
    );
  }

  return (
    <SyncUIProvider>
      <div className={rootClass} data-theme={theme}>
        <Navbar />
        <div className="app-layout">
          <Sidebar />
          <main className="main-content">
            <Header />
            <div className="page-wrapper">{routeElement}</div>
          </main>
        </div>
        {footerComponent}
        {portraitNotice}
      </div>
    </SyncUIProvider>
  );
}
