import { useState, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Layers, Gauge, Search, RotateCcw, AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { setSelectedTier, setHitRates } from './store/memorySlice';
import { useMemoryUI } from './context/MemoryUIContext';
import { calculateEffectiveAccessTime } from './memoryEngine';
import { useDebounce } from './hooks/useMemoryHelpers';

const WORKLOAD_PRESETS = [
  { name: 'Tight Loop', l1: 98, l2: 90 },
  { name: 'Array Scan', l1: 92, l2: 78 },
  { name: 'Pointer Chase', l1: 68, l2: 52 },
  { name: 'Cold Start', l1: 50, l2: 40 },
];

const TIER_WIDTHS = {
  'registers': 'w-[34%]',
  'l1-cache': 'w-[45%]',
  'l2-cache': 'w-[56%]',
  'l3-cache': 'w-[67%]',
  'ram': 'w-[78%]',
  'nvme-ssd': 'w-[89%]',
  'hdd': 'w-full',
};

export default function MemoryHierarchySection() {
  const dispatch = useDispatch();
  const { selectedTierId, l1HitRate, l2HitRate } = useSelector((state) => state.memory.hierarchy);
  const { l2Enabled, toggleL2Enabled, showMemoryToast } = useMemoryUI();

  // Fetch API state (Lectures 67-72: loading, error, retry, search, filter, sort, pagination)
  const [tiers, setTiers] = useState([]);
  const [fetchStatus, setFetchStatus] = useState('loading'); // 'loading' | 'success' | 'error'
  const [fetchError, setFetchError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('tier'); // 'tier' | 'latency' | 'bandwidth'
  const [page, setPage] = useState(1);

  const debouncedQuery = useDebounce(searchQuery, 200);
  const PAGE_SIZE = 4;

  useEffect(() => {
    let cancelled = false;

    fetch('/memory-tiers.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} while loading memory-tiers.json`);
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setTiers(Array.isArray(data) ? data : []);
        setFetchError('');
        setFetchStatus('success');
      })
      .catch((err) => {
        if (cancelled) return;
        setFetchError(err.message || 'Failed to load hierarchy specifications');
        setFetchStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [retryCount]);

  const handleRetryFetch = () => {
    setFetchStatus('loading');
    setFetchError('');
    setRetryCount((c) => c + 1);
  };

  const eatMetrics = useMemo(() => {
    return calculateEffectiveAccessTime({
      l1HitRate: l1HitRate / 100,
      l2Enabled,
      l2HitRate: l2HitRate / 100,
    });
  }, [l1HitRate, l2Enabled, l2HitRate]);

  const filteredTiers = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const filtered = tiers.filter((t) => {
      const matchesCat = categoryFilter === 'ALL' || t.category === categoryFilter;
      const matchesQuery =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.role.toLowerCase().includes(q) ||
        t.managedBy.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'latency') return a.latencyNs - b.latencyNs;
      if (sortBy === 'bandwidth') return b.bandwidthGbps - a.bandwidthGbps;
      return Number(a.tier) - Number(b.tier);
    });
  }, [tiers, debouncedQuery, categoryFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredTiers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleTiers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTiers.slice(start, start + PAGE_SIZE);
  }, [filteredTiers, safePage]);

  const activeTier = tiers.find((t) => t.id === selectedTierId) || tiers[1] || null;

  return (
    <div className="module-section min-h-screen flex items-center justify-center py-20 px-6 border-b border-borderLine">
      <div className="w-full max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-10">

        {/* Left: Effective Access Time & Locality Controls */}
        <div className="w-full md:w-1/2 flex justify-center">
          <div className="module-card w-full max-w-md bg-card/60 backdrop-blur-xl border border-borderLine p-7 rounded-2xl shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/20 text-[#C2410C] dark:text-[#C084FC]">
                  <Layers size={20} />
                </div>
                <h3 className="font-mono font-bold text-xl text-textMain">Hierarchy &amp; Latency</h3>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                EAT Simulator
              </span>
            </div>

            <p className="text-sm text-textMuted leading-relaxed mb-5">
              Fast SRAM is small and expensive; large DRAM and Flash are slower. CPUs bridge this gap using locality of reference across tiered caches.
            </p>

            <div className="bg-background/80 p-4 rounded-xl border border-borderLine space-y-4 font-mono text-xs">
              {/* L1 Hit Rate Slider */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="l1-hit-slider" className="text-textMuted">
                    1. L1 Cache Hit Rate (1 ns):
                  </label>
                  <span className="text-[#C2410C] dark:text-[#C084FC] font-bold">{l1HitRate}%</span>
                </div>
                <input
                  id="l1-hit-slider"
                  type="range"
                  min="50"
                  max="99"
                  value={l1HitRate}
                  onChange={(e) => dispatch(setHitRates({ l1HitRate: Number(e.target.value) }))}
                  className="w-full accent-primary cursor-pointer"
                />
              </div>

              {/* L2 Cache Toggle & Slider */}
              <div className="space-y-2 pt-1 border-t border-borderLine">
                <div className="flex items-center justify-between">
                  <span className="text-textMuted">2. L2 Cache Layer (4 ns):</span>
                  <button
                    type="button"
                    onClick={toggleL2Enabled}
                    aria-pressed={l2Enabled}
                    className={`px-2 py-0.5 rounded border text-[11px] font-bold transition-all cursor-pointer ${
                      l2Enabled
                        ? 'bg-[#1fd655]/20 border-[#1fd655] text-emerald-600 dark:text-[#1fd655]'
                        : 'bg-background border-borderLine text-textMuted'
                    }`}
                  >
                    {l2Enabled ? 'L2 Enabled' : 'L2 Bypassed'}
                  </button>
                </div>

                {l2Enabled && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="l2-hit-slider" className="text-textMuted text-[11px]">
                        L2 Hit Rate (on L1 miss):
                      </label>
                      <span className="text-emerald-600 dark:text-[#1fd655] font-bold">{l2HitRate}%</span>
                    </div>
                    <input
                      id="l2-hit-slider"
                      type="range"
                      min="40"
                      max="98"
                      value={l2HitRate}
                      onChange={(e) => dispatch(setHitRates({ l2HitRate: Number(e.target.value) }))}
                      className="w-full accent-secondary cursor-pointer"
                    />
                  </div>
                )}
              </div>

              {/* Workload Locality Presets */}
              <div>
                <span className="text-textMuted block mb-1.5">3. Workload Locality Presets:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {WORKLOAD_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        dispatch(setHitRates({ l1HitRate: preset.l1, l2HitRate: preset.l2 }));
                        showMemoryToast(`Loaded "${preset.name}" locality profile`, 'info');
                      }}
                      className="py-1.5 px-2 rounded border border-borderLine bg-background hover:border-primary/50 text-textMuted hover:text-textMain text-[11px] transition-all cursor-pointer"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Effective Access Time Readout */}
              <div className="pt-3 border-t border-borderLine space-y-2" aria-live="polite">
                <div className="flex items-center justify-between">
                  <span className="text-textMuted">Effective Access Time:</span>
                  <span className="text-lg font-bold text-[#C2410C] dark:text-[#C084FC]">
                    {eatMetrics.eatNs} ns
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-card border border-borderLine">
                    <span className="text-textMuted block text-[10px]">No-Cache RAM</span>
                    <strong className="text-textMain">{eatMetrics.ramOnlyNs} ns</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-card border border-borderLine">
                    <span className="text-textMuted block text-[10px]">Hierarchy Speedup</span>
                    <strong className="text-emerald-600 dark:text-[#1fd655]">{eatMetrics.speedup}x</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Interactive Pyramid + Fetch Tier Spec Explorer */}
        <div className="w-full md:w-1/2 flex justify-center">
          <div className="module-card w-full max-w-md bg-card/60 backdrop-blur-xl border border-borderLine p-7 rounded-2xl shadow-xl flex flex-col">
            <div className="w-full flex items-center justify-between border-b border-borderLine pb-3 mb-4">
              <span className="font-mono text-xs text-textMuted tracking-wider uppercase flex items-center gap-1.5">
                <Gauge size={14} className="text-[#C2410C] dark:text-[#C084FC]" /> Tier Pyramid &amp; Specs
              </span>
              <span className="font-mono text-[10px] text-textMuted">
                {tiers.length} Hardware Tiers
              </span>
            </div>

            {fetchStatus === 'loading' && (
              <div className="py-12 text-center font-mono text-xs text-textMuted">
                Loading memory-tiers.json...
              </div>
            )}

            {fetchStatus === 'error' && (
              <div className="p-4 rounded-xl border border-red-500/40 bg-red-500/10 font-mono text-xs space-y-2 my-4" role="alert">
                <div className="flex items-center gap-1.5 text-red-500 dark:text-red-400 font-bold">
                  <AlertCircle size={14} /> Failed to load tier dataset
                </div>
                <p className="text-textMuted text-[11px]">{fetchError}</p>
                <button
                  type="button"
                  onClick={handleRetryFetch}
                  className="px-3 py-1 rounded border border-red-500/40 bg-background text-textMain hover:border-red-500 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={12} /> Retry Fetch
                </button>
              </div>
            )}

            {fetchStatus === 'success' && (
              <>
                {/* Visual Interactive Pyramid */}
                <div className="w-full flex flex-col items-center gap-1.5 mb-4">
                  {tiers.map((tier) => {
                    const isSelected = tier.id === (activeTier?.id || '');
                    const isL2Disabled = tier.id === 'l2-cache' && !l2Enabled;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => dispatch(setSelectedTier(tier.id))}
                        className={`${TIER_WIDTHS[tier.id] || 'w-full'} py-1.5 px-3 rounded-lg border font-mono text-[11px] flex items-center justify-between transition-all cursor-pointer ${
                          isL2Disabled
                            ? 'opacity-40 border-dashed border-borderLine bg-background/40 text-textMuted'
                            : isSelected
                            ? 'bg-primary/20 border-primary text-[#C2410C] dark:text-[#C084FC] font-bold shadow-sm'
                            : 'bg-background/70 border-borderLine text-textMuted hover:text-textMain hover:border-textMuted/40'
                        }`}
                      >
                        <span className="truncate">{tier.name}</span>
                        <span className="text-[10px] shrink-0 ml-2">
                          {tier.latencyNs >= 1000 ? `${tier.latencyNs / 1000} µs` : `${tier.latencyNs} ns`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Tier Inspector */}
                {activeTier && (
                  <div className="w-full bg-background/80 p-3 rounded-xl border border-borderLine font-mono text-xs space-y-1.5 mb-4">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#C2410C] dark:text-[#C084FC]">{activeTier.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-card border border-borderLine text-textMuted">
                        {activeTier.category}
                      </span>
                    </div>
                    <p className="text-[11px] font-sans text-textMuted leading-snug">{activeTier.role}</p>
                    <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px] border-t border-borderLine">
                      <div>
                        <span className="text-textMuted block">Capacity</span>
                        <strong className="text-textMain">{activeTier.capacityLabel}</strong>
                      </div>
                      <div>
                        <span className="text-textMuted block">Bandwidth</span>
                        <strong className="text-textMain">{activeTier.bandwidthGbps} GB/s</strong>
                      </div>
                      <div>
                        <span className="text-textMuted block">Managed By</span>
                        <strong className="text-textMain">{activeTier.managedBy}</strong>
                      </div>
                    </div>
                  </div>
                )}

                {/* Search, Filter, Sort & Pagination Controls */}
                <div className="w-full space-y-2 pt-3 border-t border-borderLine font-mono text-[11px]">
                  <div className="flex gap-1.5">
                    <div className="relative flex-1">
                      <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-textMuted pointer-events-none" />
                      <input
                        type="text"
                        aria-label="Search memory tiers"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Search tiers..."
                        className="w-full pl-7 pr-2 py-1 rounded border border-borderLine bg-background text-textMain outline-none focus:border-primary text-[11px]"
                      />
                    </div>
                    <select
                      aria-label="Filter by volatility"
                      value={categoryFilter}
                      onChange={(e) => {
                        setCategoryFilter(e.target.value);
                        setPage(1);
                      }}
                      className="px-2 py-1 rounded border border-borderLine bg-background text-textMain outline-none text-[11px]"
                    >
                      <option value="ALL">All</option>
                      <option value="Volatile">Volatile</option>
                      <option value="Non-Volatile">Non-Volatile</option>
                    </select>
                    <select
                      aria-label="Sort memory tiers"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="px-2 py-1 rounded border border-borderLine bg-background text-textMain outline-none text-[11px]"
                    >
                      <option value="tier">Tier</option>
                      <option value="latency">Latency</option>
                      <option value="bandwidth">Speed</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    {visibleTiers.length === 0 ? (
                      <div className="text-center text-textMuted py-2">No matching memory tiers.</div>
                    ) : (
                      visibleTiers.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between px-2.5 py-1 rounded bg-background/60 border border-borderLine text-[10px]"
                        >
                          <span className="text-textMain font-medium truncate">
                            {t.tier}. {t.name}
                          </span>
                          <span className="text-textMuted shrink-0 ml-2">
                            {t.capacityLabel} · {t.costPerGb}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center justify-between pt-1 text-[10px] text-textMuted">
                      <span>
                        Page {safePage} / {totalPages}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          disabled={safePage <= 1}
                          aria-label="Previous tier page"
                          className="p-1 rounded border border-borderLine bg-background disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronLeft size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                          disabled={safePage >= totalPages}
                          aria-label="Next tier page"
                          className="p-1 rounded border border-borderLine bg-background disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronRight size={12} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
