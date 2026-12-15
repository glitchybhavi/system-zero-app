import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../../landingPage/Navbar';
import Footer from '../../landingPage/Footer';
import MemoryHierarchySection from './MemoryHierarchySection';
import CacheMappingSection from './CacheMappingSection';
import VirtualPagingSection from './VirtualPagingSection';
import MemoryAllocationSection from './MemoryAllocationSection';
import { MemoryUIProvider, useMemoryUI } from './context/MemoryUIContext';
import ModuleBottomNav from '../../shared/ModuleBottomNav';
import '../../shared/ModuleResponsive.css';
import { Layers, Cpu, HardDrive, Activity, Settings2, CheckCircle2, X } from 'lucide-react';

const MEMORY_TABS = [
  { id: 'hierarchy', label: '1. Hierarchy', shortLabel: 'Hierarchy', activeClass: 'bg-primary/20 text-[#C2410C] dark:text-[#C084FC] font-bold border border-primary/40 shadow-sm' },
  { id: 'cache', label: '2. Cache', shortLabel: 'Cache', activeClass: 'bg-[#1fd655]/20 text-emerald-600 dark:text-[#1fd655] font-bold border border-[#1fd655]/40 shadow-sm' },
  { id: 'paging', label: '3. Paging', shortLabel: 'Paging', activeClass: 'bg-[#ffcc00]/20 text-amber-600 dark:text-[#ffcc00] font-bold border border-[#ffcc00]/40 shadow-sm' },
  { id: 'allocation', label: '4. RAM Alloc', shortLabel: 'RAM', activeClass: 'bg-secondary/20 text-[#CC5500] dark:text-[#B69DFF] font-bold border border-secondary/40 shadow-sm' },
];

const VALID_SECTIONS = ['hierarchy', 'cache', 'paging', 'allocation'];

function MemoryHierarchyContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    activeSection,
    setActiveSection,
    displayRadix,
    toggleDisplayRadix,
    stepSpeed,
    toggleStepSpeed,
    toast,
    dismissMemoryToast,
  } = useMemoryUI();

  // Sub-route matching (e.g. /arch/memory/cache, /arch/memory/paging)
  useEffect(() => {
    const pathParts = location.pathname.replace(/\/+$/, '').split('/');
    const subRoute = pathParts[pathParts.length - 1];

    if (VALID_SECTIONS.includes(subRoute)) {
      setActiveSection(subRoute);
      const rafId = requestAnimationFrame(() => {
        const element = document.getElementById(subRoute);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
      return () => cancelAnimationFrame(rafId);
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [location.pathname, setActiveSection]);

  // Scroll spy: highlight active section while scrolling
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { threshold: 0.35 }
    );

    VALID_SECTIONS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [setActiveSection]);

  const handleNavClick = (sectionId) => {
    setActiveSection(sectionId);
    const targetPath = `/arch/memory/${sectionId}`;
    if (location.pathname !== targetPath) {
      navigate(targetPath);
    } else {
      const element = document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <div className="module-page min-h-screen bg-background text-textMain">
      <Navbar />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-5 z-50 bg-card/95 backdrop-blur-xl border border-borderLine px-3.5 py-2 rounded-xl shadow-xl font-mono text-xs flex items-center gap-2 text-textMain"
        >
          <CheckCircle2 size={14} className="text-emerald-600 dark:text-[#1fd655] shrink-0" />
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={dismissMemoryToast}
            aria-label="Dismiss notification"
            className="text-textMuted hover:text-textMain ml-1 cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      )}

      <main className="relative z-10">
        {/* HERO / OVERVIEW CARD matching Digital Logic, ISA & Storage */}
        <div className="module-hero-section min-h-[85vh] flex items-center justify-center py-24 px-6 border-b border-borderLine">
          <div className="module-hero-card w-full max-w-4xl bg-card/80 backdrop-blur-2xl border border-borderLine p-8 md:p-12 rounded-3xl shadow-2xl space-y-6">

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borderLine pb-4">
              <span className="font-mono text-primary font-bold text-xs uppercase tracking-widest px-3 py-1 rounded-xl sm:rounded-full bg-primary/10 border border-primary/20">
                [ PHASE 01 : MEMORY ORGANIZATION &amp; HIERARCHY ]
              </span>

              {/* Context API Display Controls */}
              <div className="flex items-center gap-2 text-xs font-mono">
                <button
                  type="button"
                  onClick={toggleDisplayRadix}
                  className="px-2.5 py-1 rounded-lg border border-borderLine bg-background/60 hover:bg-card text-textMuted hover:text-textMain transition-all flex items-center gap-1.5 cursor-pointer"
                  title="Toggle Hexadecimal or Decimal display"
                >
                  <Settings2 size={12} className="text-primary" />
                  <span>RADIX: <strong className="text-primary uppercase">{displayRadix}</strong></span>
                </button>

                <button
                  type="button"
                  onClick={toggleStepSpeed}
                  className="px-2.5 py-1 rounded-lg border border-borderLine bg-background/60 hover:bg-card text-textMuted hover:text-textMain transition-all flex items-center gap-1.5 cursor-pointer"
                  title="Toggle Simulation Stepping Speed"
                >
                  <span>PACE: <strong className="text-secondary">{stepSpeed / 1000}s</strong></span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-textMain">
                Memory Organization: <br className="hidden sm:inline" />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF6B00] via-[#FF8A00] to-[#CC5500] dark:from-[#C084FC] dark:via-[#8054E8] dark:to-[#512DA8]">
                  From Caches to Virtual Frames.
                </span>
              </h1>
              <p className="text-base md:text-lg text-textMuted leading-relaxed">
                Fast memory is scarce while bulk storage is slow. Explore how locality of reference, cache associativity, TLB-backed paging, and contiguous RAM allocation bridge the speed gap.
              </p>
            </div>

            {/* Educational Insight Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-5 rounded-2xl bg-background/60 border border-borderLine space-y-2">
                <div className="text-xs font-mono font-bold text-primary flex items-center gap-2">
                  <Layers size={14} /> LOCALITY &amp; THE MEMORY WALL
                </div>
                <p className="text-xs md:text-sm text-textMuted leading-relaxed">
                  Programs repeatedly access nearby instructions and data. Multi-level SRAM caches capture temporal and spatial locality so CPUs rarely wait on slow DRAM buses.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-background/60 border border-borderLine space-y-2">
                <div className="text-xs font-mono font-bold text-secondary flex items-center gap-2">
                  <HardDrive size={14} /> MAPPING, PAGING &amp; ALLOCATION
                </div>
                <p className="text-xs md:text-sm text-textMuted leading-relaxed">
                  Hardware maps 16-bit addresses into cache sets while the OS and MMU translate virtual pages into physical frames to eliminate external fragmentation.
                </p>
              </div>
            </div>

            {/* 4-Chapter Interactive Roadmap */}
            <div className="pt-2">
              <div className="text-xs font-mono text-textMuted mb-2">CURRICULUM CHAPTERS:</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono text-xs">
                <button
                  type="button"
                  onClick={() => handleNavClick('hierarchy')}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                    activeSection === 'hierarchy'
                      ? 'bg-primary/25 border-primary text-[#C2410C] dark:text-[#C084FC] font-bold shadow-[0_0_15px_var(--accent-primary-glow)] scale-[1.02]'
                      : 'bg-primary/10 border-primary/30 text-[#C2410C] dark:text-[#C084FC] hover:scale-[1.01]'
                  }`}
                >
                  <div className="font-bold flex items-center justify-center gap-1">
                    <Layers size={12} /> 1. HIERARCHY
                  </div>
                  <div className="text-[10px] opacity-80">EAT &amp; Tiers</div>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('cache')}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                    activeSection === 'cache'
                      ? 'bg-[#1fd655]/25 border-[#1fd655] text-emerald-600 dark:text-[#1fd655] font-bold shadow-[0_0_15px_rgba(31,214,85,0.3)] scale-[1.02]'
                      : 'bg-[#1fd655]/10 border-[#1fd655]/30 text-emerald-600 dark:text-[#1fd655] hover:scale-[1.01]'
                  }`}
                >
                  <div className="font-bold flex items-center justify-center gap-1">
                    <Cpu size={12} /> 2. CACHE
                  </div>
                  <div className="text-[10px] opacity-80">Set Associative</div>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('paging')}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                    activeSection === 'paging'
                      ? 'bg-[#ffcc00]/25 border-[#ffcc00] text-amber-600 dark:text-[#ffcc00] font-bold shadow-[0_0_15px_rgba(255,204,0,0.3)] scale-[1.02]'
                      : 'bg-[#ffcc00]/10 border-[#ffcc00]/30 text-amber-600 dark:text-[#ffcc00] hover:scale-[1.01]'
                  }`}
                >
                  <div className="font-bold flex items-center justify-center gap-1">
                    <Activity size={12} /> 3. PAGING
                  </div>
                  <div className="text-[10px] opacity-80">TLB &amp; Frames</div>
                </button>

                <button
                  type="button"
                  onClick={() => handleNavClick('allocation')}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                    activeSection === 'allocation'
                      ? 'bg-secondary/25 border-secondary text-[#CC5500] dark:text-[#B69DFF] font-bold shadow-[0_0_15px_var(--accent-primary-glow)] scale-[1.02]'
                      : 'bg-secondary/10 border-secondary/30 text-[#CC5500] dark:text-[#B69DFF] hover:scale-[1.01]'
                  }`}
                >
                  <div className="font-bold flex items-center justify-center gap-1">
                    <HardDrive size={12} /> 4. RAM ALLOC
                  </div>
                  <div className="text-[10px] opacity-80">Fit &amp; 3D Banks</div>
                </button>
              </div>
            </div>

            <div className="pt-2 text-center text-xs font-mono text-textMuted flex items-center justify-center gap-1.5">
              <span>Click a chapter or scroll to simulate each memory layer</span>
              <span className="text-primary">&darr;</span>
            </div>
          </div>
        </div>

        {/* SECTION 1: HIERARCHY & LATENCY */}
        <section id="hierarchy" className="scroll-mt-20">
          <MemoryHierarchySection />
        </section>

        {/* SECTION 2: CACHE MAPPING */}
        <section id="cache" className="scroll-mt-20">
          <CacheMappingSection />
        </section>

        {/* SECTION 3: VIRTUAL MEMORY & PAGING */}
        <section id="paging" className="scroll-mt-20">
          <VirtualPagingSection />
        </section>

        {/* SECTION 4: CONTIGUOUS ALLOCATION & 3D RAM */}
        <section id="allocation" className="scroll-mt-20">
          <MemoryAllocationSection />
        </section>

        {/* FLOATING QUICK CHAPTER NAVIGATOR & CONTEXT CONTROLS */}
        <ModuleBottomNav
          tabs={MEMORY_TABS}
          activeId={activeSection}
          onSelect={handleNavClick}
          controls={
            <>
              <button
                type="button"
                onClick={toggleDisplayRadix}
                className="px-2 py-0.5 rounded border border-borderLine bg-background/50 hover:bg-card text-textMuted hover:text-primary transition-all text-[11px] whitespace-nowrap cursor-pointer"
                title="Toggle Hexadecimal / Decimal Display"
              >
                {displayRadix.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={toggleStepSpeed}
                className="px-2 py-0.5 rounded border border-borderLine bg-background/50 hover:bg-card text-textMuted hover:text-secondary transition-all text-[11px] whitespace-nowrap cursor-pointer"
                title="Toggle Stepping Speed"
              >
                {stepSpeed / 1000}s
              </button>
            </>
          }
        />
      </main>

      <Footer />
    </div>
  );
}

export default function MemoryHierarchyPage() {
  return (
    <MemoryUIProvider>
      <MemoryHierarchyContent />
    </MemoryUIProvider>
  );
}
