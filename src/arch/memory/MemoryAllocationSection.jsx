import { useState, useMemo, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { HardDrive, Plus, Trash2, RotateCcw, Minimize2, HelpCircle, X, AlertCircle } from 'lucide-react';
import {
  setAllocationStrategy,
  allocateRamBlock,
  freeRamBlock,
  compactRamBlocks,
  resetRamBlocks,
} from './store/memorySlice';
import { TOTAL_RAM_KB, getAllocationStats } from './memoryEngine';
import { useMemoryUI } from './context/MemoryUIContext';
import MemoryFieldInput from './components/MemoryFieldInput';
import MemoryRam3D from './MemoryRam3D';

const STRATEGIES = [
  { id: 'FIRST_FIT', label: 'First-Fit', desc: 'Uses the first free hole large enough.' },
  { id: 'BEST_FIT', label: 'Best-Fit', desc: 'Uses the smallest hole that fits (minimizes waste).' },
  { id: 'WORST_FIT', label: 'Worst-Fit', desc: 'Uses the largest hole to leave big remainders.' },
];

export default function MemoryAllocationSection() {
  const dispatch = useDispatch();
  const { strategy, blocks, lastError } = useSelector((state) => state.memory.allocation);
  const { showMemoryToast } = useMemoryUI();

  const [procName, setProcName] = useState('App_Buffer');
  const [sizeText, setSizeText] = useState('32');
  const [formError, setFormError] = useState('');
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const stats = useMemo(() => getAllocationStats(blocks, TOTAL_RAM_KB), [blocks]);

  useEffect(() => {
    if (!isGuideOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsGuideOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isGuideOpen]);

  const handleAllocate = (e) => {
    e.preventDefault();
    const trimmed = procName.trim();
    if (trimmed.length < 2 || trimmed.length > 16) {
      setFormError('Block name must be 2–16 characters');
      return;
    }
    const sizeKb = Number(sizeText);
    if (!Number.isInteger(sizeKb) || sizeKb < 8 || sizeKb > TOTAL_RAM_KB) {
      setFormError(`Size must be an integer between 8 and ${TOTAL_RAM_KB} KB`);
      return;
    }

    setFormError('');
    dispatch(allocateRamBlock({ name: trimmed, sizeKb }));
    if (stats.largestHoleKb >= sizeKb) {
      showMemoryToast(`Allocated ${trimmed} (${sizeKb} KB) via ${strategy.replace('_', '-')}`);
    }
  };

  const activeStrategyObj = STRATEGIES.find((s) => s.id === strategy) || STRATEGIES[0];

  return (
    <div className="module-section min-h-screen flex items-center justify-center py-20 px-6 border-b border-borderLine">
      <div className="w-full max-w-6xl mx-auto flex flex-col md:flex-row-reverse items-center justify-between gap-10">

        {/* Right/Top: Contiguous Partition Allocation Form */}
        <div className="w-full md:w-1/2 flex justify-center">
          <div className="module-card w-full max-w-md bg-card/60 backdrop-blur-xl border border-borderLine p-7 rounded-2xl shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-[#8b5cf6]/20 text-violet-600 dark:text-[#8b5cf6]">
                  <HardDrive size={20} />
                </div>
                <h3 className="font-mono font-bold text-xl text-textMain">Contiguous Allocation</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsGuideOpen(true)}
                className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#8b5cf6]/10 text-violet-600 dark:text-[#8b5cf6] border border-[#8b5cf6]/20 flex items-center gap-1 hover:bg-[#8b5cf6]/20 cursor-pointer"
              >
                <HelpCircle size={11} /> Guide
              </button>
            </div>

            <p className="text-sm text-textMuted leading-relaxed mb-5">
              Allocate and free variable-sized partitions inside 256 KB physical RAM. Watch external fragmentation emerge and adjacent holes coalesce on deallocation.
            </p>

            <div className="bg-background/80 p-4 rounded-xl border border-borderLine space-y-4 font-mono text-xs">
              {/* Strategy Selector */}
              <div>
                <span className="text-textMuted block mb-1.5">1. Placement Strategy:</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {STRATEGIES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => dispatch(setAllocationStrategy(s.id))}
                      className={`py-1.5 px-2 rounded border text-[11px] transition-all cursor-pointer ${
                        strategy === s.id
                          ? 'bg-[#8b5cf6]/20 border-[#8b5cf6] text-violet-600 dark:text-[#8b5cf6] font-bold'
                          : 'bg-background border-borderLine text-textMuted hover:text-textMain'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-textMuted mt-1 block">{activeStrategyObj.desc}</span>
              </div>

              {/* Allocate Form */}
              <form onSubmit={handleAllocate} noValidate className="space-y-3">
                <MemoryFieldInput
                  id="ram-block-name"
                  label="2. Segment Name:"
                  value={procName}
                  onChange={(e) => setProcName(e.target.value)}
                  maxLength={16}
                  placeholder="e.g. Video_Buf"
                />

                <MemoryFieldInput
                  id="ram-block-size"
                  label="3. Request Size (8–256 KB):"
                  type="number"
                  min={8}
                  max={TOTAL_RAM_KB}
                  value={sizeText}
                  error={formError}
                  onChange={(e) => {
                    setSizeText(e.target.value);
                    if (formError) setFormError('');
                  }}
                  actionButton={
                    <button
                      type="submit"
                      className="py-1.5 px-3 rounded bg-[#8b5cf6]/20 hover:bg-[#8b5cf6]/30 border border-[#8b5cf6]/40 text-violet-600 dark:text-[#8b5cf6] font-bold text-xs whitespace-nowrap flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={13} /> malloc()
                    </button>
                  }
                />
              </form>

              {lastError && (
                <div className="p-2 rounded border border-red-500/40 bg-red-500/10 text-red-500 dark:text-red-400 text-[11px] flex items-start gap-1.5" role="alert">
                  <AlertCircle size={13} className="shrink-0 mt-0.5" />
                  <span>{lastError}</span>
                </div>
              )}

              {/* Active Allocations List (Free / Coalesce) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-textMuted">Active Blocks (click to free):</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        dispatch(compactRamBlocks());
                        showMemoryToast('Compacted RAM into one contiguous free hole');
                      }}
                      className="px-2 py-0.5 rounded border border-borderLine bg-background text-[10px] text-textMuted hover:text-textMain flex items-center gap-1 cursor-pointer"
                      title="Compact free holes"
                    >
                      <Minimize2 size={10} /> Compact
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch(resetRamBlocks())}
                      aria-label="Reset RAM partitions"
                      className="p-1 rounded border border-borderLine bg-background text-textMuted hover:text-red-500 cursor-pointer"
                      title="Reset RAM"
                    >
                      <RotateCcw size={11} />
                    </button>
                  </div>
                </div>

                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {blocks
                    .filter((b) => b.type === 'allocated')
                    .map((block) => (
                      <div
                        key={block.id}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-borderLine bg-card/70 text-[11px]"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: block.color || '#8b5cf6' }}
                          />
                          <span className="text-textMain font-bold truncate">{block.name}</span>
                          <span className="text-textMuted text-[10px]">
                            @{block.startKb}K ({block.sizeKb} KB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            dispatch(freeRamBlock(block.id));
                            showMemoryToast(`Freed ${block.name} (${block.sizeKb} KB)`, 'info');
                          }}
                          aria-label={`Free ${block.name}`}
                          className="text-textMuted hover:text-red-500 dark:hover:text-red-400 p-0.5 cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Left: Minimal 3D RAM Bank + 256 KB Contiguous Partition Map */}
        <div className="w-full md:w-1/2 flex justify-center">
          <div className="module-card w-full max-w-md bg-card/60 backdrop-blur-xl border border-borderLine p-7 rounded-2xl shadow-xl flex flex-col">
            <div className="w-full flex items-center justify-between border-b border-borderLine pb-3 mb-4">
              <span className="font-mono text-xs text-textMuted tracking-wider uppercase">
                Physical RAM Partition Map
              </span>
              <span className="font-mono text-[11px] text-textMuted">
                {stats.usedKb} / {TOTAL_RAM_KB} KB Used
              </span>
            </div>

            {/* Minimal Three.js 3D RAM Bank */}
            <MemoryRam3D blocks={blocks} />

            {/* Proportional 256 KB Contiguous Memory Bar */}
            <div className="w-full mb-4">
              <div className="w-full h-11 rounded-xl border border-borderLine bg-background/90 overflow-hidden flex">
                {blocks.map((block) => {
                  const pct = (block.sizeKb / TOTAL_RAM_KB) * 100;
                  const isFree = block.type === 'free';
                  return (
                    <div
                      key={block.id}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: isFree ? 'transparent' : `${block.color}28`,
                        borderColor: isFree ? undefined : block.color,
                      }}
                      className={`h-full flex flex-col items-center justify-center px-1 text-[9px] font-mono border-r last:border-r-0 border-borderLine overflow-hidden ${
                        isFree ? 'text-textMuted bg-background/40' : 'text-textMain font-bold'
                      }`}
                      title={`${block.name}: ${block.startKb}–${block.startKb + block.sizeKb} KB (${block.sizeKb} KB)`}
                    >
                      <span className="truncate max-w-full">{isFree ? 'Free' : block.name}</span>
                      <span className="opacity-75">{block.sizeKb}K</span>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between font-mono text-[9px] text-textMuted mt-1">
                <span>0 KB</span>
                <span>128 KB</span>
                <span>256 KB</span>
              </div>
            </div>

            {/* Fragmentation Stats */}
            <div className="w-full grid grid-cols-3 gap-2 font-mono text-xs pt-2 border-t border-borderLine text-center">
              <div className="p-2 rounded-lg bg-background/80 border border-borderLine">
                <span className="text-[10px] text-textMuted block">FREE HOLES</span>
                <strong className="text-textMain">{stats.holeCount}</strong>
              </div>
              <div className="p-2 rounded-lg bg-background/80 border border-borderLine">
                <span className="text-[10px] text-textMuted block">MAX HOLE</span>
                <strong className="text-sky-600 dark:text-[#00f2fe]">{stats.largestHoleKb} KB</strong>
              </div>
              <div className="p-2 rounded-lg bg-background/80 border border-borderLine">
                <span className="text-[10px] text-textMuted block">EXT. FRAG</span>
                <strong className="text-violet-600 dark:text-[#8b5cf6]">{stats.externalFragPct}%</strong>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Allocation vs Paging Reference Modal (Lectures 61-66) */}
      {isGuideOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mem-guide-title"
          onClick={() => setIsGuideOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-card border border-borderLine p-6 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-borderLine pb-2">
              <h4 id="mem-guide-title" className="font-mono font-bold text-sm text-textMain">
                Contiguous Allocation vs. Paging
              </h4>
              <button
                type="button"
                onClick={() => setIsGuideOpen(false)}
                aria-label="Close guide modal"
                className="p-1 rounded-lg text-textMuted hover:text-textMain cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="text-xs text-textMuted space-y-2 leading-relaxed">
              <p>
                <strong className="text-textMain">External Fragmentation:</strong> Occurs when total free RAM is enough for a request, but split into non-contiguous holes smaller than the request.
              </p>
              <p>
                <strong className="text-textMain">Coalescing &amp; Compaction:</strong> Freeing adjacent blocks merges neighboring holes immediately. Compaction slides allocated blocks together to form one large free space.
              </p>
              <p>
                <strong className="text-textMain">Why Paging Solves This:</strong> Fixed-size frames eliminate external fragmentation completely because any free frame can back any virtual page.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
