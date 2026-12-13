import { useState, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Cpu, Play, Pause, RotateCcw, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  setPagingConfig,
  setVirtualAddresses,
  stepPaging,
  setPagingAutoPlaying,
  resetPagingSim,
} from './store/memorySlice';
import { parseVirtualAddressList, simulateVirtualPaging } from './memoryEngine';
import { useMemoryUI } from './context/MemoryUIContext';
import { useMemoryAutoPlay } from './hooks/useMemoryHelpers';
import MemoryFieldInput from './components/MemoryFieldInput';

const PAGING_PRESETS = [
  { name: 'Locality', addrs: [0x120, 0x140, 0x180, 0x220, 0x240, 0x124] },
  { name: 'Belady / Thrash', addrs: [0x100, 0x200, 0x300, 0x400, 0x100, 0x200, 0x500, 0x100] },
];

export default function VirtualPagingSection() {
  const dispatch = useDispatch();
  const { frameCount, policy, virtualAddresses, stepIndex, isAutoPlaying } = useSelector(
    (state) => state.memory.paging
  );
  const { stepSpeed, formatRadix, showMemoryToast } = useMemoryUI();

  const [draftSeq, setDraftSeq] = useState(null);
  const [seqError, setSeqError] = useState('');

  const inputSeqText =
    draftSeq ?? virtualAddresses.map((va) => `0x${va.toString(16).toUpperCase().padStart(3, '0')}`).join(', ');

  const simulation = useMemo(() => {
    return simulateVirtualPaging({
      virtualAddresses,
      frameCount,
      policy,
    });
  }, [virtualAddresses, frameCount, policy]);

  const totalSteps = simulation.steps.length;
  const activeStep = simulation.steps[Math.min(stepIndex, Math.max(0, totalSteps - 1))];

  const handleAutoStep = useCallback(() => {
    dispatch(stepPaging(totalSteps));
  }, [dispatch, totalSteps]);

  const handleAutoStop = useCallback(() => {
    dispatch(setPagingAutoPlaying(false));
  }, [dispatch]);

  useMemoryAutoPlay({
    isPlaying: isAutoPlaying,
    stepIndex,
    maxIndex: Math.max(0, totalSteps - 1),
    intervalMs: stepSpeed,
    onStep: handleAutoStep,
    onStop: handleAutoStop,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = parseVirtualAddressList(inputSeqText);
    if (res.error) {
      setSeqError(res.error);
      return;
    }
    setSeqError('');
    setDraftSeq(null);
    dispatch(setVirtualAddresses(res.virtualAddresses));
    showMemoryToast(`Loaded ${res.virtualAddresses.length} virtual address references`);
  };

  const handlePreset = (preset) => {
    setDraftSeq(null);
    setSeqError('');
    dispatch(setVirtualAddresses(preset.addrs));
  };

  const tlbHitsSoFar = simulation.steps.slice(0, stepIndex + 1).filter((s) => s.outcome === 'TLB_HIT').length;
  const faultsSoFar = simulation.steps.slice(0, stepIndex + 1).filter((s) => s.outcome === 'PAGE_FAULT').length;

  return (
    <div className="module-section min-h-screen flex items-center justify-center py-20 px-6 border-b border-borderLine">
      <div className="w-full max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-10">

        {/* Left: MMU / Paging Controls */}
        <div className="w-full md:w-1/2 flex justify-center">
          <div className="module-card w-full max-w-md bg-card/60 backdrop-blur-xl border border-borderLine p-7 rounded-2xl shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-[#ffcc00]/20 text-amber-600 dark:text-[#ffcc00]">
                  <Cpu size={20} />
                </div>
                <h3 className="font-mono font-bold text-xl text-textMain">Virtual Memory &amp; TLB</h3>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#ffcc00]/10 text-amber-600 dark:text-[#ffcc00] border border-[#ffcc00]/20">
                256B Pages
              </span>
            </div>

            <p className="text-sm text-textMuted leading-relaxed mb-5">
              Programs emit 12-bit virtual addresses (VPN + 8-bit Offset). The MMU checks the fast 2-entry TLB first, then the Page Table, loading missing pages into physical frames on page faults.
            </p>

            <div className="bg-background/80 p-4 rounded-xl border border-borderLine space-y-4 font-mono text-xs">
              {/* Policy & Frame Count */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-textMuted block mb-1">1. Replacement Policy:</span>
                  <div className="grid grid-cols-3 gap-1">
                    {['LRU', 'FIFO', 'OPT'].map((pol) => (
                      <button
                        key={pol}
                        type="button"
                        onClick={() => dispatch(setPagingConfig({ policy: pol }))}
                        className={`py-1 rounded border text-[11px] cursor-pointer ${
                          policy === pol
                            ? 'bg-[#ffcc00]/20 border-[#ffcc00] text-amber-600 dark:text-[#ffcc00] font-bold'
                            : 'bg-background border-borderLine text-textMuted hover:text-textMain'
                        }`}
                      >
                        {pol}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-textMuted block mb-1">Physical Frames:</span>
                  <div className="grid grid-cols-2 gap-1">
                    {[3, 4].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => dispatch(setPagingConfig({ frameCount: cnt }))}
                        className={`py-1 rounded border text-[11px] cursor-pointer ${
                          frameCount === cnt
                            ? 'bg-primary/20 border-primary text-primary font-bold'
                            : 'bg-background border-borderLine text-textMuted'
                        }`}
                      >
                        {cnt} Frames
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Controlled Virtual Address Reference Form */}
              <form onSubmit={handleSubmit} className="space-y-2">
                <MemoryFieldInput
                  id="paging-seq-input"
                  label="2. Virtual Addresses (0x000–0xFFF):"
                  value={inputSeqText}
                  error={seqError}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftSeq(val);
                    if (seqError) {
                      const res = parseVirtualAddressList(val);
                      setSeqError(res.error || '');
                    }
                  }}
                  placeholder="0x120, 0x240, 0x180, 0x310"
                  actionButton={
                    <button
                      type="submit"
                      className="py-1.5 px-3 rounded bg-[#ffcc00]/20 hover:bg-[#ffcc00]/30 border border-[#ffcc00]/40 text-amber-600 dark:text-[#ffcc00] font-bold text-xs whitespace-nowrap transition-all cursor-pointer"
                    >
                      Load
                    </button>
                  }
                />

                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  <span className="text-[10px] text-textMuted">Presets:</span>
                  {PAGING_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => handlePreset(p)}
                      className="py-0.5 px-1.5 rounded border border-borderLine bg-background text-[10px] text-textMuted hover:text-textMain cursor-pointer"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </form>

              {/* Step / Auto-play / Reset */}
              <div className="pt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    dispatch(setPagingAutoPlaying(false));
                    dispatch(stepPaging(totalSteps));
                  }}
                  disabled={stepIndex >= totalSteps - 1}
                  className={`flex-1 py-2 px-3 border rounded-lg flex items-center justify-center gap-1.5 font-bold transition-all text-xs cursor-pointer ${
                    stepIndex >= totalSteps - 1
                      ? 'opacity-40 border-borderLine text-textMuted cursor-not-allowed'
                      : 'bg-[#ffcc00]/20 hover:bg-[#ffcc00]/30 border-[#ffcc00]/40 text-amber-600 dark:text-[#ffcc00]'
                  }`}
                >
                  <ArrowRight size={14} /> TRANSLATE ({stepIndex + 1}/{totalSteps})
                </button>

                <button
                  type="button"
                  onClick={() => dispatch(setPagingAutoPlaying(!isAutoPlaying))}
                  disabled={stepIndex >= totalSteps - 1}
                  aria-label={isAutoPlaying ? 'Pause paging auto-play' : 'Play paging auto-play'}
                  className={`p-2 border rounded-lg transition-all cursor-pointer disabled:opacity-40 ${
                    isAutoPlaying
                      ? 'bg-primary/20 border-primary text-primary'
                      : 'border-borderLine bg-background/50 text-textMuted hover:text-textMain'
                  }`}
                >
                  {isAutoPlaying ? <Pause size={14} /> : <Play size={14} />}
                </button>

                <button
                  type="button"
                  onClick={() => dispatch(resetPagingSim())}
                  aria-label="Reset paging simulation"
                  className="p-2 border border-borderLine bg-background/50 hover:bg-red-500/20 text-textMuted hover:text-red-500 dark:hover:text-red-400 rounded-lg transition-all cursor-pointer"
                >
                  <RotateCcw size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Pure React MMU Pipeline (TLB -> Page Table -> Physical Frames) */}
        <div className="w-full md:w-1/2 flex justify-center">
          <div className="module-card w-full max-w-md bg-card/60 backdrop-blur-xl border border-borderLine p-7 rounded-2xl shadow-xl flex flex-col">
            <div className="w-full flex items-center justify-between border-b border-borderLine pb-3 mb-4">
              <span className="font-mono text-xs text-textMuted tracking-wider uppercase">
                MMU Address Translation
              </span>
              {activeStep && (
                <span
                  className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${
                    activeStep.outcome === 'TLB_HIT'
                      ? 'bg-[#1fd655]/15 border-[#1fd655]/40 text-emerald-600 dark:text-[#1fd655]'
                      : activeStep.outcome === 'PAGE_TABLE_HIT'
                      ? 'bg-[#00f2fe]/15 border-[#00f2fe]/40 text-sky-600 dark:text-[#00f2fe]'
                      : 'bg-[#ff007f]/15 border-[#ff007f]/40 text-pink-600 dark:text-[#ff007f]'
                  }`}
                >
                  {activeStep.outcome.replace(/_/g, ' ')}
                </span>
              )}
            </div>

            {activeStep && (
              <>
                {/* Virtual -> Physical Translation Strip */}
                <div className="w-full grid grid-cols-3 gap-2 font-mono text-center mb-4">
                  <div className="p-2.5 rounded-xl border border-[#ffcc00]/40 bg-[#ffcc00]/10 text-amber-600 dark:text-[#ffcc00]">
                    <div className="text-[9px] opacity-80">VIRTUAL ADDR</div>
                    <div className="text-sm font-bold">{formatRadix(activeStep.va, 3)}</div>
                    <div className="text-[9px] opacity-80">VPN {activeStep.vpn} · +{activeStep.offsetHex}</div>
                  </div>
                  <div className="p-2.5 rounded-xl border border-borderLine bg-background/80 flex flex-col justify-center">
                    <div className="text-[9px] text-textMuted">MAPPED FRAME</div>
                    <div className="text-sm font-bold text-textMain">Frame #{activeStep.frameIdx}</div>
                  </div>
                  <div className="p-2.5 rounded-xl border border-[#1fd655]/40 bg-[#1fd655]/10 text-emerald-600 dark:text-[#1fd655]">
                    <div className="text-[9px] opacity-80">PHYSICAL ADDR</div>
                    <div className="text-sm font-bold">{activeStep.paHex}</div>
                    <div className="text-[9px] opacity-80">PFN {activeStep.frameIdx} + Offset</div>
                  </div>
                </div>

                {/* TLB + Physical Frames Grid */}
                <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[11px] mb-4">
                  {/* TLB Cache */}
                  <div className="p-3 rounded-xl border border-borderLine bg-background/80 space-y-1.5">
                    <div className="text-[10px] text-textMuted uppercase font-bold">TLB (2 Entries)</div>
                    {activeStep.tlbSnapshot.map((entry) => (
                      <div
                        key={entry.vpn}
                        className={`px-2 py-1 rounded border flex justify-between text-[10px] ${
                          entry.vpn === activeStep.vpn
                            ? 'bg-[#00f2fe]/15 border-[#00f2fe] text-sky-700 dark:text-[#00f2fe] font-bold'
                            : 'bg-card border-borderLine text-textMuted'
                        }`}
                      >
                        <span>VPN 0x{entry.vpn.toString(16).toUpperCase()}</span>
                        <span>→ F{entry.frameIdx}</span>
                      </div>
                    ))}
                  </div>

                  {/* Page Table Active Mappings */}
                  <div className="p-3 rounded-xl border border-borderLine bg-background/80 space-y-1.5">
                    <div className="text-[10px] text-textMuted uppercase font-bold">Valid Page Table</div>
                    <div className="space-y-1 max-h-20 overflow-y-auto">
                      {activeStep.pageTableSnapshot.map((row) => (
                        <div
                          key={row.vpn}
                          className="px-2 py-0.5 rounded bg-card border border-borderLine flex justify-between text-[10px] text-textMuted"
                        >
                          <span>Page {row.vpn}</span>
                          <span className="text-textMain font-semibold">Frame {row.frameIdx}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Physical RAM Frames */}
                <div className="w-full space-y-1.5 font-mono text-[11px] mb-4">
                  <div className="text-[10px] text-textMuted uppercase font-bold">Physical RAM Frames</div>
                  <div className={`grid gap-2 ${frameCount === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
                    {activeStep.framesSnapshot.map((frame) => {
                      const isCurrent = frame.frameIdx === activeStep.frameIdx;
                      return (
                        <div
                          key={frame.frameIdx}
                          className={`p-2 rounded-xl border text-center transition-all ${
                            isCurrent
                              ? 'bg-[#ffcc00]/15 border-[#ffcc00] text-amber-700 dark:text-[#ffcc00] font-bold shadow-sm'
                              : 'bg-background/70 border-borderLine text-textMuted'
                          }`}
                        >
                          <div className="text-[9px] opacity-75">FRAME {frame.frameIdx}</div>
                          <div className="text-xs mt-0.5">
                            {frame.vpn !== null ? `VPN ${frame.vpn}` : 'Free'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Summary Strip */}
                <div className="w-full grid grid-cols-3 gap-2 font-mono text-xs pt-2 border-t border-borderLine text-center">
                  <div className="p-2 rounded-lg bg-background/80 border border-borderLine">
                    <span className="text-[10px] text-textMuted block">TLB HITS</span>
                    <strong className="text-emerald-600 dark:text-[#1fd655]">{tlbHitsSoFar}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-background/80 border border-borderLine">
                    <span className="text-[10px] text-textMuted block">PAGE FAULTS</span>
                    <strong className="text-pink-600 dark:text-[#ff007f]">{faultsSoFar}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-background/80 border border-borderLine">
                    <span className="text-[10px] text-textMuted block">POLICY</span>
                    <strong className="text-amber-600 dark:text-[#ffcc00]">{policy}</strong>
                  </div>
                </div>

                <div className="mt-2 text-[11px] font-mono text-textMuted flex items-center gap-1.5">
                  <CheckCircle2 size={12} className="text-amber-600 dark:text-[#ffcc00] shrink-0" />
                  <span>
                    {activeStep.evictedVpn !== null
                      ? `Page fault evicted VPN ${activeStep.evictedVpn} → loaded VPN ${activeStep.vpn} into Frame ${activeStep.frameIdx}.`
                      : `Translated ${activeStep.vaHex} → Physical ${activeStep.paHex}.`}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
