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
  INITIAL_SEMAPHORE,
  HUD_COLORS,
  STATE_OPEN,
  STATE_BLOCKED,
  STATE_WAKING,
  STATE_EXECUTING,
  getThreadColor,
  getLaneTops,
  updateProcessOnTrack,
  replaceAt,
} from '../base/utils';

const WAIT_DEC_LINE = 1;
const WAIT_CHECK_LINE = 2;
const BLOCK_LINE = 3;
const CRITICAL_SECTION_LINE = 4;
const SIGNAL_INC_LINE = 5;
const WAKEUP_LINE = 6;

const NO_PACKET = { type: null, id: 0, color: '', value: null };

function makeSemaphoreProcess(id, track, laneTop) {
  return {
    id,
    track,
    laneTop,
    line: WAIT_DEC_LINE,
    local: null,
    status: 'idle',
    hasPermit: false,
    sAfterWait: null,
    color: getThreadColor(id),
  };
}

function createInitialProcesses(threadCount) {
  const laneTops = getLaneTops(threadCount);
  const list = [];
  for (let i = 0; i < threadCount; i++) {
    list.push(makeSemaphoreProcess(i, i, laneTops[i]));
  }
  return list;
}

function createEmptySlots(threadCount, emptyVal) {
  return Array.from({ length: threadCount }, () => emptyVal);
}

export default function SemaphorePage() {
  useEffect(() => {
    document.title = 'System Zero | Counting Semaphore';

    return () => {
      document.title = 'System Zero | Interactive Computer Architecture and OS Simulator';
    };
  }, []);

  const syncUI = useContext(SyncUIContext);
  const { isCompactLandscape } = useCompactLandscape();
  const initialBalance = useSelector((state) => state.config?.initialBalance ?? INITIAL_BALANCE);
  const incrementValue = useSelector((state) => state.config?.incrementValue ?? INCREMENT_VALUE);
  const rawThreadCount = useSelector((state) => state.config?.threadCount ?? 3);
  const threadCount = Math.min(5, Math.max(2, Number(rawThreadCount) || 3));
  const rawPermits = useSelector((state) => state.config?.initialSemaphore ?? INITIAL_SEMAPHORE);
  const initialSemaphore = Math.min(3, Math.max(1, Number(rawPermits) || INITIAL_SEMAPHORE));
  const configVersion = useSelector((state) => state.config?.configVersion ?? 0);

  const [mode, setMode] = useState('manual');
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [balance, setBalance] = useState(initialBalance);
  const [count, setCount] = useState(0);

  const [s, setS] = useState(initialSemaphore);
  const [waitQueue, setWaitQueue] = useState([]);
  const [pendingWakeups, setPendingWakeups] = useState(0);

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
    setS(initialSemaphore);
    setWaitQueue([]);
    setPendingWakeups(0);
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

  function enterCriticalSection(trackIndex, p, fromWakeup) {
    const newBalance = balance + incrementValue;
    setProcesses(
      updateProcessOnTrack(processes, trackIndex, {
        line: CRITICAL_SECTION_LINE,
        status: 'in-bay',
        local: newBalance,
        hasPermit: true,
      })
    );
    setBalance(newBalance);
    setCount((c) => c + 1);
    setIsPulsing(true);
    scheduleTimeout(() => setIsPulsing(false), 600);

    const packet = { type: 'load', id: Date.now() + trackIndex, color: p.color, value: balance };
    setBusPackets((prev) => replaceAt(prev, trackIndex, packet));
    scheduleTimeout(() => {
      setBusPackets((prev) => (prev[trackIndex]?.id === packet.id ? replaceAt(prev, trackIndex, NO_PACKET) : prev));
    }, 1100);

    setLastTransition({
      type: 'enter-cs',
      threadId: p.id,
      sAfterWait: p.sAfterWait,
      newBalance,
      fromWakeup,
    });
  }

  function nextStep(trackIndex) {
    const p = processes[trackIndex];
    if (!p || p.status === 'spawning' || p.status === 'sleeping') {
      return;
    }

    if (p.status === 'waking') {
      enterCriticalSection(trackIndex, p, true);
      return;
    }

    if (p.line === WAIT_DEC_LINE) {
      const nextS = s - 1;
      const hasPermit = nextS >= 0;
      setS(nextS);
      setProcesses(
        updateProcessOnTrack(processes, trackIndex, {
          line: WAIT_CHECK_LINE,
          status: 'wait-check',
          hasPermit,
          sAfterWait: nextS,
        })
      );
      setLastTransition({ type: 'wait-dec', threadId: p.id, sValue: nextS, hasPermit });
    } else if (p.line === WAIT_CHECK_LINE) {
      if (p.hasPermit) {
        enterCriticalSection(trackIndex, p, false);
      } else if (pendingWakeups > 0) {
        setPendingWakeups((w) => w - 1);
        setProcesses(updateProcessOnTrack(processes, trackIndex, { line: BLOCK_LINE, status: 'waking', hasPermit: true }));
        setLastTransition({ type: 'wakeup-credit', threadId: p.id, sValue: s });
      } else {
        const nextQueue = [...waitQueue, trackIndex];
        setWaitQueue(nextQueue);
        setProcesses(updateProcessOnTrack(processes, trackIndex, { line: BLOCK_LINE, status: 'sleeping' }));
        setLastTransition({
          type: 'block',
          threadId: p.id,
          sValue: p.sAfterWait,
          queueSnapshot: nextQueue.map((idx) => `P${processes[idx]?.id ?? idx}`),
        });
      }
    } else if (p.line === CRITICAL_SECTION_LINE) {
      const nextS = s + 1;
      setS(nextS);
      setProcesses(updateProcessOnTrack(processes, trackIndex, { line: SIGNAL_INC_LINE, status: 'signaling' }));
      setLastTransition({ type: 'signal-inc', threadId: p.id, sValue: nextS });
    } else if (p.line === SIGNAL_INC_LINE) {
      if (waitQueue.length > 0) {
        const wokenTrack = waitQueue[0];
        const nextQueue = waitQueue.slice(1);
        const wokenId = processes[wokenTrack]?.id ?? wokenTrack;
        setWaitQueue(nextQueue);
        const nextProcesses = processes.map((proc, idx) => {
          if (idx === trackIndex) {
            return { ...proc, line: WAKEUP_LINE, status: 'signaling' };
          }
          if (idx === wokenTrack) {
            return { ...proc, status: 'waking', hasPermit: true };
          }
          return proc;
        });
        setProcesses(nextProcesses);
        setLastTransition({
          type: 'wakeup',
          threadId: p.id,
          sValue: s,
          wokenName: `P${wokenId}`,
        });
      } else {
        if (s <= 0) {
          setPendingWakeups((w) => w + 1);
        }
        setProcesses(updateProcessOnTrack(processes, trackIndex, { line: WAKEUP_LINE, status: 'signaling' }));
        setLastTransition({ type: 'signal-no-waiters', threadId: p.id, sValue: s });
      }
    } else if (p.line === WAKEUP_LINE) {
      const finished = { ...p, status: 'terminated', wasReleasing: true };
      setExiting((old) => replaceAt(old, trackIndex, finished));
      scheduleTimeout(() => {
        setExiting((old) => (old[trackIndex]?.id === finished.id ? replaceAt(old, trackIndex, null) : old));
      }, 1200);

      const newId = nextId;
      setNextId(newId + 1);
      const laneTops = getLaneTops(threadCount);
      const newProcess = makeSemaphoreProcess(newId, trackIndex, laneTops[trackIndex]);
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
      const proc = processes[idx];
      if (proc.status !== 'spawning' && proc.status !== 'sleeping') {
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
  }, [mode, speed, processes, s, waitQueue, pendingWakeups, autoTurn, balance, count, exiting, nextId, isPaused, incrementValue, threadCount, initialSemaphore]);

  const laneTops = getLaneTops(threadCount);
  const tracks = laneTops.map((top, i) => ({ id: i, top }));

  const gates = processes.map((p) => {
    if (p.status === 'in-bay' || p.status === 'waking' || p.status === 'signaling') {
      return false;
    }
    if (p.status === 'wait-check' && p.hasPermit) {
      return false;
    }
    if (p.status === 'sleeping') {
      return true;
    }
    return s <= 0;
  });

  const bays = tracks.map((t, i) => ({
    label: `Bay ${i}`,
    top: t.top,
    packet: busPackets[i] || NO_PACKET,
  }));

  const expectedBalance = initialBalance + count * incrementValue;
  const activeThreads = processes.filter((p) => p.status === 'in-bay');
  const sleepingThreads = processes.filter((p) => p.status === 'sleeping');
  const activeCount = activeThreads.length;

  const sColor = s > 0 ? STATE_OPEN : STATE_BLOCKED;
  const activeColor = activeCount > 0 ? STATE_EXECUTING : HUD_COLORS.label;
  const queueText = waitQueue.length === 0 ? 'Empty' : `[${waitQueue.map((idx) => `P${processes[idx]?.id ?? idx}`).join(', ')}]`;
  const queueColor = waitQueue.length > 0 ? STATE_WAKING : HUD_COLORS.idle;

  const exitingCards = [];
  for (let i = 0; i < exiting.length; i++) {
    if (exiting[i] !== null) {
      exitingCards.push(
        <ProcessCard key={`proc-exit-${exiting[i].id}`} process={exiting[i]} top={tracks[i].top} isExiting={true} mode="semaphore" />
      );
    }
  }

  function getGuideText() {
    if (!lastTransition) {
      return `Counting Semaphore initialized with S = ${initialSemaphore} permits across ${threadCount} threads. Up to ${initialSemaphore} threads may enter the Critical Section simultaneously.`;
    }

    if (lastTransition.type === 'enter-cs') {
      if (activeThreads.length >= 2 && sleepingThreads.length >= 1) {
        const activeList = activeThreads.map((p) => `P${p.id}`).join(', ');
        const sleepingList = sleepingThreads.map((p) => `P${p.id}`).join(', ');
        return `${activeList} are executing inside the Critical Section simultaneously while ${sleepingList} sleep in the OS wait queue with zero wasted spins.`;
      }
      if (lastTransition.fromWakeup) {
        return `P${lastTransition.threadId} wakes up from the sleep queue and enters the Critical Section Bay, updating Shared Vault to ₹${lastTransition.newBalance}.`;
      }
      return `P${lastTransition.threadId} executes wait() and decrements S to ${lastTransition.sAfterWait}. Since S >= 0, a permit is available and P${lastTransition.threadId} enters the Critical Section directly.`;
    }

    if (lastTransition.type === 'wait-dec') {
      if (lastTransition.hasPermit) {
        return `P${lastTransition.threadId} executes wait() and decrements S to ${lastTransition.sValue}. Since S >= 0, a permit is available to enter the Critical Section.`;
      }
      return `P${lastTransition.threadId} decrements S to ${lastTransition.sValue} (S < 0). No permits remain; step again to call block() and enter the FIFO sleep queue.`;
    }

    if (lastTransition.type === 'block') {
      const queueList = lastTransition.queueSnapshot.join(', ');
      return `P${lastTransition.threadId} decrements S to ${lastTransition.sValue} (S < 0). Instead of busy-waiting, P${lastTransition.threadId} calls block() and is placed in the FIFO wait_queue [${queueList}], consuming 0 CPU cycles.`;
    }

    if (lastTransition.type === 'wakeup-credit') {
      return `P${lastTransition.threadId} receives a pending wakeup signal and transitions to Waking Up without entering the sleep queue.`;
    }

    if (lastTransition.type === 'signal-inc') {
      return `P${lastTransition.threadId} exits the Critical Section and increments S to ${lastTransition.sValue} via signal().`;
    }

    if (lastTransition.type === 'wakeup') {
      return `P${lastTransition.threadId} exits and increments S to ${lastTransition.sValue}. Because S <= 0, P${lastTransition.threadId} calls wakeup(${lastTransition.wokenName}), moving ${lastTransition.wokenName} from the Sleep Queue to Ready.`;
    }

    if (lastTransition.type === 'signal-no-waiters') {
      return `P${lastTransition.threadId} exits and increments S to ${lastTransition.sValue}. No threads are waiting in the sleep queue, so the permit is returned to the pool.`;
    }

    if (count > 0 && processes.every((p) => p.line === WAIT_DEC_LINE)) {
      return `Execution cycle complete with 0 wasted CPU spins. Sleep queues eliminated the busy-waiting overhead of spinlocks.`;
    }

    return `P${lastTransition.threadId} completed with 0 wasted CPU spins and P${lastTransition.newId} spawned on Track ${lastTransition.track}.`;
  }

  const code = [
    { line: 1, text: 'S = S - 1;' },
    { line: 2, text: 'if (S < 0)' },
    { line: 3, text: '    block();' },
    { line: 4, text: `balance = balance + ${incrementValue};` },
    { line: 5, text: 'S = S + 1;' },
    { line: 6, text: 'if (S <= 0) wakeup(P);' },
  ];

  const hudPanelNode = (
    <StateHudPanel title="Shared Variables" className="mutex-mode-hud semaphore-mode-hud">
      <HudRow label="S (permits)" labelColor={HUD_COLORS.label} value={s} valueColor={sColor} />
      <HudRow label="active_in_cs" labelColor={HUD_COLORS.label} value={`${activeCount} / ${initialSemaphore}`} valueColor={activeColor} />
      <HudRow label="wait_queue" labelColor={HUD_COLORS.label} value={queueText} valueColor={queueColor} />
      <HudRow label="wasted_spins" labelColor={HUD_COLORS.label} value={0} valueColor={STATE_OPEN} />
    </StateHudPanel>
  );

  const arenaBody = (
    <>
      <ArenaTrackLayer tracks={tracks} gates={gates} mode="semaphore" />

      {exitingCards}

      {processes.map((p, idx) => {
        const queueIndex = waitQueue.indexOf(idx);
        let queuePos = null;
        if (queueIndex !== -1) {
          queuePos = queueIndex + 1;
        }
        return (
          <ProcessCard
            key={`proc-${p.id}`}
            process={p}
            top={p.laneTop}
            isExiting={false}
            mode="semaphore"
            queuePos={queuePos}
          />
        );
      })}

      <CriticalSectionZone
        mode="semaphore"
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
      simMode="semaphore"
    />
  );

  const codeViewerNode = (
    <CodeViewer title="semaphore.c" code={code} processes={processes} maxLine={WAKEUP_LINE} mode="semaphore" />
  );

  if (isCompactLandscape) {
    return (
      <CompactSimLayout
        title="Counting Semaphores"
        trackCount={threadCount}
        arenaClassName={`sim-arena tracks-${threadCount}`}
        arenaContent={arenaBody}
        hudPanel={hudPanelNode}
        guideText={getGuideText()}
        controlsPanel={controlsNode}
        continueLink={{ to: '/os/sync#conditional-variables', label: 'Continue Reading: Conditional Variables' }}
        codePanel={codeViewerNode}
        maxLine={WAKEUP_LINE}
        processes={processes}
        onStep={nextStep}
        execMode={mode}
        onSetMode={handleSetMode}
        isPaused={isPaused}
        onTogglePause={handleTogglePause}
        onStop={handleStop}
        onReset={resetSim}
        simMode="semaphore"
        configModal={<SimulationConfigModal mode="semaphore" />}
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

      <Link to="/os/sync#conditional-variables" className="continue-reading-btn" title="Continue to Conditional Variables section">
        <span>Continue Reading: Conditional Variables</span>
        <ArrowRight size={15} />
      </Link>

      <SimulationConfigModal mode="semaphore" />
    </section>
  );
}
