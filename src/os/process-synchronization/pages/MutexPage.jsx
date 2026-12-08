import { useState, useEffect, useContext, useRef } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SyncUIContext } from '../context/SyncUIContext';
import ArenaTrackLayer from '../base/ArenaTrackLayer';
import ProcessCard from '../base/ProcessCard';
import CriticalSectionZone from '../base/CriticalSectionZone';
import SimulationControls from '../base/SimulationControls';
import CodeViewer from '../base/CodeViewer';
import SimulationConfigModal from '../base/SimulationConfigModal';
import CompactSimLayout from '../base/CompactSimLayout';
import useCompactLandscape from '../base/useCompactLandscape';
import { StateHudPanel, HudRow } from '../base/SyncPanels';
import {
  INITIAL_BALANCE,
  INCREMENT_VALUE,
  MUTEX_THREAD_COLORS,
  HUD_COLORS,
  getLaneTops,
  updateProcessOnTrack,
  replaceAt,
} from '../base/utils';

const ACQUIRE_LINE = 1;
const SPIN_LINE = 2;
const LOCK_SET_LINE = 3;
const CRITICAL_SECTION_LINE = 4;
const RELEASE_LINE = 5;

const NO_PACKET = { type: null, id: 0, color: '', value: null };

function makeMutexProcess(id, track, laneTop) {
  return {
    id,
    track,
    laneTop,
    line: ACQUIRE_LINE,
    local: null,
    status: 'idle',
    spins: 0,
    color: MUTEX_THREAD_COLORS[id % MUTEX_THREAD_COLORS.length],
  };
}

function createInitialProcesses(threadCount) {
  const laneTops = getLaneTops(threadCount);
  const list = [];
  for (let i = 0; i < threadCount; i++) {
    list.push(makeMutexProcess(i, i, laneTops[i]));
  }
  return list;
}

function createEmptySlots(threadCount, emptyVal) {
  return Array.from({ length: threadCount }, () => emptyVal);
}

export default function MutexPage() {
  useEffect(() => {
    document.title = 'System Zero | Mutex Lock';

    return () => {
      document.title = 'System Zero | Interactive Computer Architecture and OS Simulator';
    };
  }, []);

  const syncUI = useContext(SyncUIContext);
  const { isCompactLandscape } = useCompactLandscape();
  const initialBalance = useSelector((state) => state.config?.initialBalance ?? INITIAL_BALANCE);
  const incrementValue = useSelector((state) => state.config?.incrementValue ?? INCREMENT_VALUE);
  const rawThreadCount = useSelector((state) => state.config?.threadCount ?? 3);
  const threadCount = Math.min(5, Math.max(1, Number(rawThreadCount) || 3));
  const configVersion = useSelector((state) => state.config?.configVersion ?? 0);

  const [mode, setMode] = useState('manual');
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [balance, setBalance] = useState(initialBalance);
  const [count, setCount] = useState(0);

  const [available, setAvailable] = useState(true);
  const [owner, setOwner] = useState(null);
  const [wastedSpins, setWastedSpins] = useState(0);

  const [processes, setProcesses] = useState(() => createInitialProcesses(threadCount));
  const [exiting, setExiting] = useState(() => createEmptySlots(threadCount, null));
  const [nextId, setNextId] = useState(threadCount);
  const [busPackets, setBusPackets] = useState(() => createEmptySlots(threadCount, NO_PACKET));
  const [autoTurn, setAutoTurn] = useState(0);
  const [isPulsing, setIsPulsing] = useState(false);
  const [lastTransition, setLastTransition] = useState(null);

  const timeoutsRef = useRef([]);

  function scheduleTimeout(fn, delay) {
    const id = setTimeout(() => {
      timeoutsRef.current = timeoutsRef.current.filter((t) => t !== id);
      fn();
    }, delay);
    timeoutsRef.current.push(id);
  }

  function clearAllTimeouts() {
    for (let i = 0; i < timeoutsRef.current.length; i++) {
      clearTimeout(timeoutsRef.current[i]);
    }
    timeoutsRef.current = [];
  }

  useEffect(() => {
    return () => clearAllTimeouts();
  }, []);

  function resetSim() {
    clearAllTimeouts();
    setAvailable(true);
    setOwner(null);
    setWastedSpins(0);
    setBalance(initialBalance);
    setCount(0);
    setProcesses(createInitialProcesses(threadCount));
    setExiting(createEmptySlots(threadCount, null));
    setNextId(threadCount);
    setBusPackets(createEmptySlots(threadCount, NO_PACKET));
    setAutoTurn(0);
    setIsPulsing(false);
    setIsPaused(false);
    setLastTransition(null);
  }

  useEffect(() => {
    resetSim();
  }, [configVersion]);

  function nextStep(trackIndex) {
    const p = processes[trackIndex];
    if (!p || p.status === 'spawning') {
      return;
    }

    if (p.line === ACQUIRE_LINE) {
      if (available) {
        setAvailable(false);
        setOwner(trackIndex);
        setProcesses(updateProcessOnTrack(processes, trackIndex, { line: LOCK_SET_LINE, status: 'acquiring' }));
        setLastTransition({ type: 'acquire', threadId: p.id });
      } else {
        setProcesses(updateProcessOnTrack(processes, trackIndex, { line: SPIN_LINE, status: 'spinning', spins: 0 }));
        setLastTransition({ type: 'enter-spin', threadId: p.id });
      }
    } else if (p.line === SPIN_LINE) {
      if (available) {
        setAvailable(false);
        setOwner(trackIndex);
        setProcesses(updateProcessOnTrack(processes, trackIndex, { line: LOCK_SET_LINE, status: 'acquiring' }));
        setLastTransition({ type: 'acquire', threadId: p.id });
      } else {
        const nextSpins = p.spins + 1;
        setWastedSpins((w) => w + 1);
        setProcesses(updateProcessOnTrack(processes, trackIndex, { line: SPIN_LINE, status: 'spinning', spins: nextSpins }));
        setLastTransition({ type: 'spin', threadId: p.id, count: nextSpins });
      }
    } else if (p.line === LOCK_SET_LINE) {
      const newBalance = balance + incrementValue;
      setProcesses(updateProcessOnTrack(processes, trackIndex, { line: CRITICAL_SECTION_LINE, status: 'in-bay', local: newBalance }));
      setBalance(newBalance);
      setCount((c) => c + 1);
      setIsPulsing(true);
      scheduleTimeout(() => setIsPulsing(false), 600);

      const packet = { type: 'load', id: Date.now() + trackIndex, color: p.color, value: balance };
      setBusPackets((prev) => replaceAt(prev, trackIndex, packet));
      scheduleTimeout(() => {
        setBusPackets((prev) => (prev[trackIndex]?.id === packet.id ? replaceAt(prev, trackIndex, NO_PACKET) : prev));
      }, 1100);

      setLastTransition({ type: 'execute', threadId: p.id, newBalance });
    } else if (p.line === CRITICAL_SECTION_LINE) {
      setAvailable(true);
      setOwner(null);
      setProcesses(updateProcessOnTrack(processes, trackIndex, { line: RELEASE_LINE, status: 'releasing' }));
      setLastTransition({ type: 'release', threadId: p.id });
    } else if (p.line === RELEASE_LINE) {
      const finished = { ...p, status: 'terminated', wasReleasing: true };
      setExiting((old) => replaceAt(old, trackIndex, finished));
      scheduleTimeout(() => {
        setExiting((old) => (old[trackIndex]?.id === finished.id ? replaceAt(old, trackIndex, null) : old));
      }, 1200);

      const newId = nextId;
      setNextId(newId + 1);
      const laneTops = getLaneTops(threadCount);
      const newProcess = makeMutexProcess(newId, trackIndex, laneTops[trackIndex]);
      newProcess.status = 'spawning';

      setProcesses(updateProcessOnTrack(processes, trackIndex, newProcess));
      scheduleTimeout(() => {
        setProcesses((old) =>
          old[trackIndex]?.id === newId ? updateProcessOnTrack(old, trackIndex, { status: 'idle' }) : old
        );
      }, 900);

      setLastTransition({ type: 'complete', threadId: p.id, newId, track: trackIndex });
    }
  }

  function handleSetMode(newMode) {
    setIsPaused(false);
    setMode(newMode);
  }

  function handleTogglePause() {
    setIsPaused(!isPaused);
  }

  function handleStop() {
    setIsPaused(false);
    setMode('manual');
  }

  function autoStep() {
    for (let offset = 0; offset < processes.length; offset++) {
      const idx = (autoTurn + offset) % processes.length;
      if (processes[idx].status !== 'spawning') {
        nextStep(idx);
        setAutoTurn((idx + 1) % processes.length);
        return;
      }
    }
  }

  useEffect(() => {
    if (mode === 'auto' && !isPaused) {
      const timer = setInterval(autoStep, 1100 / speed);
      return () => clearInterval(timer);
    }
  }, [mode, speed, processes, available, owner, wastedSpins, autoTurn, balance, count, exiting, nextId, isPaused, incrementValue, threadCount]);

  const laneTops = getLaneTops(threadCount);
  const tracks = laneTops.map((top, i) => ({ id: i, top }));
  const gates = processes.map((_, i) => !available && owner !== i);
  const bays = tracks.map((t, i) => ({
    label: `Bay ${i}`,
    top: t.top,
    packet: busPackets[i] || NO_PACKET,
  }));

  const expectedBalance = initialBalance + count * incrementValue;

  const ownerName = owner === null ? null : `P${processes[owner]?.id ?? owner}`;
  const ownerText = ownerName ?? 'None';
  const ownerColor = owner === null ? HUD_COLORS.label : (processes[owner]?.color ?? MUTEX_THREAD_COLORS[owner % MUTEX_THREAD_COLORS.length]);
  const availableColor = available ? '#22c55e' : '#ef4444';

  const exitingCards = [];
  for (let i = 0; i < exiting.length; i++) {
    if (exiting[i] !== null) {
      exitingCards.push(
        <ProcessCard key={`proc-exit-${exiting[i].id}`} process={exiting[i]} top={tracks[i].top} isExiting={true} mode="mutex" />
      );
    }
  }

  function getGuideText() {
    if (!lastTransition) {
      return 'Mutex initialized with available = true. Select Manual or Auto mode to observe atomic lock acquisition across threads.';
    }

    if (lastTransition.type === 'acquire') {
      return `P${lastTransition.threadId} calls acquire() and sees available == true. It atomically sets available = false and enters the Critical Section.`;
    }

    if (lastTransition.type === 'enter-spin') {
      return `P${lastTransition.threadId} calls acquire(), but available is false. P${lastTransition.threadId} is blocked at the gate and enters the while (!available) spin loop.`;
    }

    const spinningThreads = processes.filter((p) => p.status === 'spinning');
    if (lastTransition.type === 'spin') {
      if (spinningThreads.length >= 2 && ownerName !== null) {
        const spinningList = spinningThreads.map((p) => `P${p.id}`).join(', ');
        return `${spinningList} are all spinning on the CPU waiting for ${ownerName}. High contention causes severe CPU waste (${wastedSpins} total wasted cycles)—showing why sleep-based Semaphores are needed.`;
      }
      return `P${lastTransition.threadId} is busy-waiting on Line 2 (Spin #${lastTransition.count}). It continuously polls the lock in a tight loop, burning CPU cycles without doing useful work.`;
    }

    if (lastTransition.type === 'execute') {
      return `P${lastTransition.threadId} safely updates the Shared Vault to ₹${lastTransition.newBalance}. Mutual exclusion is guaranteed while other threads spin outside.`;
    }

    if (lastTransition.type === 'release') {
      return `P${lastTransition.threadId} is in the Exit Section, setting available = true to release the lock. One spinning thread will now break out of its loop.`;
    }

    if (count > 0 && processes.every((p) => p.line === ACQUIRE_LINE)) {
      return `Execution cycle complete with Expected Balance ₹${expectedBalance}. ${wastedSpins} CPU cycles were wasted in spinlocks so far.`;
    }

    if (spinningThreads.length >= 2 && ownerName !== null) {
      const spinningList = spinningThreads.map((p) => `P${p.id}`).join(', ');
      return `${spinningList} are all spinning on the CPU waiting for ${ownerName}. High contention causes severe CPU waste (${wastedSpins} total wasted cycles)—showing why sleep-based Semaphores are needed.`;
    }

    return `P${lastTransition.threadId} terminated and P${lastTransition.newId} spawned on Track ${lastTransition.track}. Remaining threads continue contending for the lock.`;
  }

  const code = [
    { line: 1, text: 'acquire(&lock);' },
    { line: 2, text: 'while (!available); /* busy wait */' },
    { line: 3, text: 'available = false;' },
    { line: 4, text: `balance = balance + ${incrementValue};` },
    { line: 5, text: 'available = true; /* release() */' },
  ];

  const hudPanelNode = (
    <StateHudPanel title="Shared Variables" className="mutex-mode-hud">
      <HudRow label="available" labelColor={HUD_COLORS.label} value={String(available)} valueColor={availableColor} />
      <HudRow label="owner" labelColor={HUD_COLORS.label} value={ownerText} valueColor={ownerColor} />
      <HudRow label="wasted_spins" labelColor={HUD_COLORS.label} value={wastedSpins} valueColor="#f59e0b" />
    </StateHudPanel>
  );

  const arenaBody = (
    <>
      <ArenaTrackLayer tracks={tracks} gates={gates} />

      {exitingCards}

      {processes.map((p) => (
        <ProcessCard key={`proc-${p.id}`} process={p} top={p.laneTop} isExiting={false} mode="mutex" />
      ))}

      <CriticalSectionZone
        mode="mutex"
        bays={bays}
        sharedBalance={balance}
        expectedBalance={expectedBalance}
        incrementValue={incrementValue}
        drift={0}
        vaultPulse={isPulsing}
        alarmActive={false}
      />
    </>
  );

  const controlsNode = (
    <SimulationControls
      mode={mode}
      setMode={handleSetMode}
      speed={speed}
      setSpeed={setSpeed}
      processes={processes}
      onStep={nextStep}
      onReset={resetSim}
      isPaused={isPaused}
      onTogglePause={handleTogglePause}
      onStop={handleStop}
      simMode="mutex"
    />
  );

  const codeViewerNode = (
    <CodeViewer title="mutex.c" code={code} processes={processes} maxLine={RELEASE_LINE} mode="mutex" />
  );

  if (isCompactLandscape) {
    return (
      <CompactSimLayout
        title="Mutex Locks"
        trackCount={threadCount}
        arenaClassName={`sim-arena tracks-${threadCount}`}
        arenaContent={arenaBody}
        hudPanel={hudPanelNode}
        guideText={getGuideText()}
        controlsPanel={controlsNode}
        continueLink={{ to: '/os/sync#semaphores', label: 'Continue Reading: Semaphores' }}
        codePanel={codeViewerNode}
        maxLine={RELEASE_LINE}
        processes={processes}
        onStep={nextStep}
        execMode={mode}
        onSetMode={handleSetMode}
        isPaused={isPaused}
        onTogglePause={handleTogglePause}
        onStop={handleStop}
        onReset={resetSim}
        simMode="mutex"
        configModal={<SimulationConfigModal mode="mutex" />}
      />
    );
  }

  return (
    <section className="sim-container">
      <div className={`sim-arena tracks-${threadCount}`}>
        {syncUI?.showGuide && (
          <div className="sim-guide-panel mutex-guide">
            <span className="sim-guide-text">{getGuideText()}</span>
          </div>
        )}

        {hudPanelNode}
        {arenaBody}
      </div>

      <footer className="sim-bottom-panel">
        {controlsNode}
        {codeViewerNode}
      </footer>

      <Link to="/os/sync#semaphores" className="continue-reading-btn" title="Continue to Semaphores section">
        <span>Continue Reading: Semaphores</span>
        <ArrowRight size={15} />
      </Link>

      <SimulationConfigModal mode="mutex" />
    </section>
  );
}
