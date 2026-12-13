import { useEffect, useState } from 'react';

export default function ModuleBottomNav({ tabs, activeId, onSelect, controls, hidden = false }) {
  const [hideNearFooter, setHideNearFooter] = useState(false);

  useEffect(() => {
    const footer = document.querySelector('footer');
    if (!footer) return;

    const observer = new IntersectionObserver(
      ([entry]) => setHideNearFooter(entry.isIntersecting),
      { threshold: 0.05 }
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      aria-label="Section navigation"
      className={`module-bottom-nav fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-card/90 backdrop-blur-xl border border-borderLine px-4 py-2 rounded-full shadow-[0_10px_35px_rgba(0,0,0,0.35)] flex items-center gap-1.5 md:gap-2.5 text-xs font-mono max-w-[95vw] overflow-x-auto ${
        hideNearFooter || hidden ? 'is-hidden' : ''
      }`}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onSelect(tab.id)}
          className={`px-2.5 py-1 rounded-full transition-all whitespace-nowrap ${
            activeId === tab.id ? tab.activeClass : 'text-textMuted hover:text-textMain'
          }`}
        >
          {tab.shortLabel ? (
            <>
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.shortLabel}</span>
            </>
          ) : (
            tab.label
          )}
        </button>
      ))}

      {controls && (
        <div className="module-pill-controls flex items-center gap-1.5 md:gap-2.5">
          <span className="w-px h-4 bg-borderLine mx-0.5" />
          {controls}
        </div>
      )}
    </nav>
  );
}
