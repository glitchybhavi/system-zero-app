import { useState, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Cpu, Play, Pause, RotateCcw, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  setCacheConfig,
  setCacheAddresses,
  stepCache,
  setCacheAutoPlaying,
  resetCacheSim,
} from './store/memorySlice';
import { parseAddressList16, simulateCacheAccesses } from './memoryEngine';
import { useMemoryUI } from './context/MemoryUIContext';
import { useMemoryAutoPlay } from './hooks/useMemoryHelpers';
import MemoryFieldInput from './components/MemoryFieldInput';

const MAPPING_OPTIONS = [
  { id: 'DIRECT', label: 'Direct (1-Way)' },
  { id: '2WAY', label: '2-Way Set' },
  { id: '4WAY', label: '4-Way Set' },
  { id: 'FULL', label: 'Fully Assoc' },
];

const SEQUENCE_PRESETS = [
  { name: 'Spatial', addresses: [0x0040, 0x0044, 0x0048, 0x004c, 0x0050, 0x0040] },
  { name: 'Conflict Thrash', addresses: [0x0040, 0x00c0, 0x0040, 0x00c0, 0x0140, 0x0040] },
  { name: 'Mixed Loop', addresses: [0x0040, 0x0044, 0x00c0, 0x0048, 0x0140, 0x00c4, 0x0040, 0x0240] },
];

export default function CacheMappingSection() {
  const dispatch = useDispatch();
  const { mapping, blockSizeBytes, replacement, addresses, stepIndex, isAutoPlaying } = useSelector(
    (state) => state.memory.cache
  );
  const { stepSpeed, formatRadix, showMemoryToast } = useMemoryUI();

  const [draftSeq, setDraftSeq] = useState(null);
  const [seqError, setSeqError] = useState('');

  const inputSeqText = draftSeq ?? addresses.map((a) => `0x${a.toString(16).toUpperCase().padStart(4, '0')}`).join(', ');

  const simulation = useMemo(() => {
    return simulateCacheAccesses({
      addresses,
      mapping,
      blockSizeBytes,
      replacement,
    });
  }, [addresses, mapping, blockSizeBytes, replacement]);

  const totalSteps = simulation.steps.length;
  const activeStep = simulation.steps[Math.min(stepIndex, Math.max(0, totalSteps - 1))];

  const handleAutoStep = useCallback(() => {
    dispatch(stepCache(totalSteps));
  }, [dispatch, totalSteps]);

  const handleAutoStop = useCallback(() => {
    dispatch(setCacheAutoPlaying(false));
  }, [dispatch]);

  useMemoryAutoPlay({
    isPlaying: isAutoPlaying,
    stepIndex,
    maxIndex: Math.max(0, totalSteps - 1),
    intervalMs: stepSpeed,
    onStep: handleAutoStep,
    onStop: handleAutoStop,
  });

  const handleSeqSubmit = (e) => {
    e.preventDefault();
    const res = parseAddressList16(inputSeqText);
    if (res.error) {
      setSeqError(res.error);
      return;
    }
    setSeqError('');
    setDraftSeq(null);
    dispatch(setCacheAddresses(res.addresses));
    showMemoryToast(`Loaded ${res.addresses.length} cache memory accesses`);
  };

  const handlePreset = (preset) => {
    setDraftSeq(null);
    setSeqError('');
    dispatch(setCacheAddresses(preset.addresses));
  };

  const hitsSoFar = simulation.steps.slice(0, stepIndex + 1).filter((s) => s.isHit).length;
  const missesSoFar = stepIndex + 1 - hitsSoFar;
  const hitRateSoFar = stepIndex + 1 > 0 ? Math.round((hitsSoFar / (stepIndex + 1)) * 100) : 0;

  return (
    <div className="module-section min-h-screen flex items-center justify-center py-20 px-6 border-b border-borderLine">
      <div className="w-full max-w-6xl mx-auto flex flex-col md:flex-row-reverse items-center justify-between gap-10">

        {/* Right/Top on mobile: Controlled Cache Controls */}
        <div className="w-full md:w-1/2 flex justify-center">
          <div className="module-card w-full max-w-md bg-card/60 backdrop-blur-xl border border-borderLine p-7 rounded-2xl shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-[#1fd655]/20 text-emerald-600 dark:text-[#1fd655]">
                  <Cpu size={20} />
                </div>
                <h3 className="font-mono font-bold text-xl text-textMain">Cache Mapping Lab</h3>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#1fd655]/10 text-emerald-600 dark:text-[#1fd655] border border-[#1fd655]/20">
                8-Line Cache
              </span>
            </div>

            <p className="text-sm text-textMuted leading-relaxed mb-5">
              Compare Direct-Mapped conflict misses against Set-Associative and Fully Associative placement by splitting 16-bit addresses into Tag, Index, and Offset bits.
            </p>

            <div className="bg-background/80 p-4 rounded-xl border border-borderLine space-y-4 font-mono text-xs">
              {/* Mapping Mode */}
              <div>
                <span className="text-textMuted block mb-1.5">1. Mapping Organization (8 Lines):</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {MAPPING_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => dispatch(setCacheConfig({ mapping: opt.id }))}
                      className={`py-1.5 px-2 rounded border text-xs transition-all cursor-pointer ${
                        mapping === opt.id
                          ? 'bg-[#1fd655]/20 border-[#1fd655] text-emerald-600 dark:text-[#1fd655] font-bold'
                          : 'bg-background border-borderLine text-textMuted hover:text-textMain'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Block Size & Replacement Policy */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-textMuted block mb-1">Block Size:</span>
                  <div className="grid grid-cols-3 gap-1">
                    {[8, 16, 32].map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => dispatch(setCacheConfig({ blockSizeBytes: b }))}
                        className={`py-1 rounded border text-[11px] cursor-pointer ${
                          blockSizeBytes === b
                            ? 'bg-primary/20 border-primary text-primary font-bold'
                            : 'bg-background border-borderLine text-textMuted'
                        }`}
                      >
                        {b}B
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-textMuted block mb-1">Replacement:</span>
                  <div className="grid grid-cols-2 gap-1">
                    {['LRU', 'FIFO'].map((pol) => (
                      <button
                        key={pol}
                        type="button"
                        disabled={mapping === 'DIRECT'}
                        onClick={() => dispatch(setCacheConfig({ replacement: pol }))}
                        className={`py-1 rounded border text-[11px] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          replacement === pol
                            ? 'bg-secondary/20 border-secondary text-[#CC5500] dark:text-[#B69DFF] font-bold'
                            : 'bg-background border-borderLine text-textMuted'
                        }`}
                      >
                        {pol}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Controlled Address Sequence Form */}
              <form onSubmit={handleSeqSubmit} className="space-y-2">
                <MemoryFieldInput
                  id="cache-seq-input"
                  label="2. 16-Bit Address Stream:"
                  value={inputSeqText}
                  error={seqError}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftSeq(val);
                    if (seqError) {
                      const res = parseAddressList16(val);
                      setSeqError(res.error || '');
                    }
                  }}
                  placeholder="0x0040, 0x0044, 0x00C0"
                  actionButton={
                    <button
                      type="submit"
                      className="py-1.5 px-3 rounded bg-[#1fd655]/20 hover:bg-[#1fd655]/30 border border-[#1fd655]/40 text-emerald-600 dark:text-[#1fd655] font-bold text-xs whitespace-nowrap transition-all cursor-pointer"
                    >
                      Load
                    </button>
                  }
                />

                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  <span className="text-[10px] text-textMuted">Presets:</span>
                  {SEQUENCE_PRESETS.map((p) => (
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

              {/* Step / Play / Reset */}
              <div className="pt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    dispatch(setCacheAutoPlaying(false));
                    dispatch(stepCache(totalSteps));
                  }}
                  disabled={stepIndex >= totalSteps - 1}
                  className={`flex-1 py-2 px-3 border rounded-lg flex items-center justify-center gap-1.5 font-bold transition-all text-xs cursor-pointer ${
                    stepIndex >= totalSteps - 1
                      ? 'opacity-40 border-borderLine text-textMuted cursor-not-allowed'
                      : 'bg-[#1fd655]/20 hover:bg-[#1fd655]/30 border-[#1fd655]/40 text-emerald-600 dark:text-[#1fd655]'
                  }`}
                >
                  <ArrowRight size={14} /> STEP ({stepIndex + 1}/{totalSteps})
                </button>

                <button
                  type="button"
                  onClick={() => dispatch(setCacheAutoPlaying(!isAutoPlaying))}
                  disabled={stepIndex >= totalSteps - 1}
                  aria-label={isAutoPlaying ? 'Pause cache auto-play' : 'Play cache auto-play'}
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
                  onClick={() => dispatch(resetCacheSim())}
                  aria-label="Reset cache simulation"
                  className="p-2 border border-borderLine bg-background/50 hover:bg-red-500/20 text-textMuted hover:text-red-500 dark:hover:text-red-400 rounded-lg transition-all cursor-pointer"
                >
                  <RotateCcw size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Left: Live Address Bit Splitter & Cache Set Table */}
        <div className="w-full md:w-1/2 flex justify-center">
          <div className="module-card w-full max-w-md bg-card/60 backdrop-blur-xl border border-borderLine p-7 rounded-2xl shadow-xl flex flex-col">
            <div className="w-full flex items-center justify-between border-b border-borderLine pb-3 mb-4">
              <span className="font-mono text-xs text-textMuted tracking-wider uppercase">
                Address Splitter &amp; Sets
              </span>
              {activeStep && (
                <span
                  className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded border ${
                    activeStep.isHit
                      ? 'bg-[#1fd655]/15 border-[#1fd655]/40 text-emerald-600 dark:text-[#1fd655]'
                      : 'bg-[#ff007f]/15 border-[#ff007f]/40 text-pink-600 dark:text-[#ff007f]'
                  }`}
                >
                  {activeStep.isHit ? 'CACHE HIT' : `MISS (${activeStep.missType})`}
                </span>
              )}
            </div>

            {activeStep && (
              <>
                {/* 16-Bit Address Decomposition */}
                <div className="w-full grid grid-cols-12 gap-1.5 font-mono text-center mb-4">
                  <div className="col-span-6 p-2 rounded-xl border border-secondary/40 bg-secondary/10 text-[#CC5500] dark:text-[#B69DFF]">
                    <div className="text-[9px] opacity-80">TAG ({simulation.bitWidths.tagBits}b)</div>
                    <div className="text-sm font-bold">{formatRadix(activeStep.tag, 2)}</div>
                    <div className="text-[9px] truncate opacity-80">{activeStep.tagStr}</div>
                  </div>

                  <div className="col-span-3 p-2 rounded-xl border border-[#1fd655]/40 bg-[#1fd655]/10 text-emerald-600 dark:text-[#1fd655]">
                    <div className="text-[9px] opacity-80">SET ({simulation.bitWidths.indexBits}b)</div>
                    <div className="text-sm font-bold">S{activeStep.setIndex}</div>
                    <div className="text-[9px] truncate opacity-80">{activeStep.indexStr || '—'}</div>
                  </div>

                  <div className="col-span-3 p-2 rounded-xl border border-primary/40 bg-primary/10 text-[#C2410C] dark:text-[#C084FC]">
                    <div className="text-[9px] opacity-80">OFF ({simulation.bitWidths.offsetBits}b)</div>
                    <div className="text-sm font-bold">+{activeStep.offset}</div>
                    <div className="text-[9px] truncate opacity-80">{activeStep.offsetStr}</div>
                  </div>
                </div>

                {/* Cache Sets Table (8 Lines Total) */}
                <div className="w-full space-y-1.5 font-mono text-[11px] mb-4">
                  {activeStep.setsSnapshot.map((setLines, sIdx) => (
                    <div
                      key={sIdx}
                      className={`p-2 rounded-xl border transition-all ${
                        sIdx === activeStep.setIndex
                          ? 'bg-background border-primary/50 shadow-sm'
                          : 'bg-background/50 border-borderLine opacity-80'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] text-textMuted mb-1">
                        <span className="font-bold">Set {sIdx}</span>
                        <span>{setLines.length === 1 ? '1-Way' : `${setLines.length}-Way`}</span>
                      </div>
                      <div className="grid grid-cols-1 gap-1">
                        {setLines.map((line) => {
                          const isTargeted =
                            sIdx === activeStep.setIndex && line.wayIdx === activeStep.usedWayIdx;
                          return (
                            <div
                              key={line.wayIdx}
                              className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] ${
                                isTargeted
                                  ? activeStep.isHit
                                    ? 'bg-[#1fd655]/15 border-[#1fd655] text-emerald-700 dark:text-[#1fd655] font-bold'
                                    : 'bg-[#ff007f]/15 border-[#ff007f] text-pink-700 dark:text-[#ff007f] font-bold'
                                  : 'bg-card/60 border-borderLine text-textMuted'
                              }`}
                            >
                              <span>
                                W{line.wayIdx} · V:{line.valid ? '1' : '0'}
                              </span>
                              <span>
                                {line.valid ? `Tag ${formatRadix(line.tag, 2)}` : 'Empty'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Hit / Miss Summary */}
                <div className="w-full grid grid-cols-3 gap-2 font-mono text-xs pt-2 border-t border-borderLine text-center">
                  <div className="p-2 rounded-lg bg-background/80 border border-borderLine">
                    <span className="text-[10px] text-textMuted block">HITS</span>
                    <strong className="text-emerald-600 dark:text-[#1fd655]">{hitsSoFar}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-background/80 border border-borderLine">
                    <span className="text-[10px] text-textMuted block">MISSES</span>
                    <strong className="text-pink-600 dark:text-[#ff007f]">{missesSoFar}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-background/80 border border-borderLine">
                    <span className="text-[10px] text-textMuted block">HIT RATE</span>
                    <strong className="text-[#C2410C] dark:text-[#C084FC]">{hitRateSoFar}%</strong>
                  </div>
                </div>

                <div className="mt-2 text-[11px] font-mono text-textMuted flex items-center gap-1.5">
                  <CheckCircle2 size={12} className="text-emerald-600 dark:text-[#1fd655] shrink-0" />
                  <span>
                    Access {formatRadix(activeStep.address, 4)} → Set {activeStep.setIndex}
                    {activeStep.evictedTag !== null
                      ? ` (Evicted Tag ${formatRadix(activeStep.evictedTag, 2)})`
                      : ''}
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
