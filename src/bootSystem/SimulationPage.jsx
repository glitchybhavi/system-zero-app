import { useEffect, useState } from 'react';
import MotherboardHook from './MotherboardHook';
import CpuRegisters from './CpuRegisters';
import CpuAlu from './CpuAlu';
import CpuFinalLeap from './CpuFinalLeap';
import Navbar from '../landingPage/Navbar';
import Footer from '../landingPage/Footer';
import ModuleBottomNav from '../shared/ModuleBottomNav';
import '../shared/ModuleResponsive.css';

const DIGITAL_LOGIC_TABS = [
  { id: 'boot', label: '1. Boot', shortLabel: 'Boot', activeClass: 'bg-primary/20 text-[#C2410C] dark:text-[#C084FC] font-bold border border-primary/40 shadow-sm' },
  { id: 'registers', label: '2. Registers', shortLabel: 'Registers', activeClass: 'bg-[#1fd655]/20 text-emerald-700 dark:text-[#1fd655] font-bold border border-[#1fd655]/40 shadow-sm' },
  { id: 'alu', label: '3. ALU', shortLabel: 'ALU', activeClass: 'bg-[#ffcc00]/20 text-amber-700 dark:text-[#ffcc00] font-bold border border-[#ffcc00]/40 shadow-sm' },
  { id: 'synthesis', label: '4. Synthesis', shortLabel: 'Synthesis', activeClass: 'bg-secondary/20 text-[#CC5500] dark:text-[#B69DFF] font-bold border border-secondary/40 shadow-sm' },
];

export default function SimulationPage() {
  const [activeSection, setActiveSection] = useState('boot');

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  // Track whichever section crosses the center of the viewport (works for tall sections too)
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 }
    );

    DIGITAL_LOGIC_TABS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const handleNavClick = (sectionId) => {
    setActiveSection(sectionId);
    const targetId = sectionId === 'registers' ? 'register-file' : sectionId;
    const element = document.getElementById(targetId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="module-page min-h-screen bg-background text-textMain">
      <Navbar />

      <main className="relative z-10">
        <section id="boot">
          <MotherboardHook />
        </section>

        <section id="registers">
          <CpuRegisters />
        </section>

        <section id="alu">
          <CpuAlu />
        </section>

        <section id="synthesis">
          <CpuFinalLeap />
        </section>

        <ModuleBottomNav
          tabs={DIGITAL_LOGIC_TABS}
          activeId={activeSection}
          onSelect={handleNavClick}
          hidden={activeSection === 'boot'}
        />
      </main>

      <Footer />
    </div>
  );
}