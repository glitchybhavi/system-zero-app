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
  { id: 'boot', label: '1. Boot', shortLabel: 'Boot', activeClass: 'bg-[#00f2fe]/20 text-[#00f2fe] font-bold border border-[#00f2fe]/40 shadow-sm' },
  { id: 'registers', label: '2. Registers', shortLabel: 'Registers', activeClass: 'bg-[#1fd655]/20 text-[#1fd655] font-bold border border-[#1fd655]/40 shadow-sm' },
  { id: 'alu', label: '3. ALU', shortLabel: 'ALU', activeClass: 'bg-[#ffcc00]/20 text-[#ffcc00] font-bold border border-[#ffcc00]/40 shadow-sm' },
  { id: 'synthesis', label: '4. Synthesis', shortLabel: 'Synthesis', activeClass: 'bg-[#8b5cf6]/20 text-[#8b5cf6] font-bold border border-[#8b5cf6]/40 shadow-sm' },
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

        <section id="registers" className="scroll-mt-16">
          <CpuRegisters />
        </section>

        <section id="alu" className="scroll-mt-16">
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