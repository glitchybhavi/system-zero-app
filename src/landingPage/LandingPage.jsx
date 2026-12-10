import { lazy, Suspense } from 'react';
import Navbar from './Navbar';
import Hero3D from './Hero3D';
import Footer from './Footer';
import './styles/LandingResponsive.css';

const HardwareScroll = lazy(() => import('./HardwareScroll'));
const OsVisualizer = lazy(() => import('./OsVisualizer'));
const CurriculumCards = lazy(() => import('./CurriculumCards'));
const IdeView = lazy(() => import('./IdeView'));

export default function LandingPage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero3D />
        <Suspense fallback={null}>
          <HardwareScroll />
          <OsVisualizer />
          <CurriculumCards />
          <IdeView />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
