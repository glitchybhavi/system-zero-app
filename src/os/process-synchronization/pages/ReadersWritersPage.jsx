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
  INITIAL_READER_COUNT,
  INITIAL_WRITER_COUNT,
  HUD_COLORS,
  STATE_OPEN,
  STATE_BLOCKED,
  STATE_WAKING,
  getThreadColor,
  getLaneTops,
  updateProcessOnTrack,
  replaceAt,
} from '../base/utils';

const READER_MAX_LINE = 5;
const WRITER_MAX_LINE = 3;

const NO_PACKET = { type: null, id: 0, color: '', value: null };

const READER_CODE = [
  { line: 1, text: 'read_count++;' },
  { line: 2, text: 'if (read_count == 1) wait(rw_mutex);' },
  { line: 3, text: 'local = balance;' },
  { line: 4, text: 'read_count--;' },
  { line: 5, text: 'if (read_count == 0) signal(rw_mutex);' },
];

function clampCount(val, min, max, fallback) {
  const num = Number(val);
  if (Number.isNaN(num) || num === 0) {
    return fallback;
  }
  return Math.min(max, Math.max(min, num));
}

function makeProcess(id, label, role, track, laneTop) {
  return {
    id,
    label,
    role,
    track,
    laneTop,
    line: 1,
    local: null,
    status: 'idle',
    blockedOn: null,
    hasRwAccess: false,
    color: getThreadColor(id),
  };
}

function createInitialProcesses(readerCount, writerCount) {
  const total = readerCount + writerCount;
  const laneTops = getLaneTops(total);
  const list = [];
  for (let i = 0; i < total; i++) {
    if (i < readerCount) {
      list.push(makeProcess(i, `R${i}`, 'reader', i, laneTops[i]));
    } else {
      const writerIdx = i - readerCount;
      list.push(makeProcess(i, `W${writerIdx}`, 'writer', i, laneTops[i]));
    }
  }
  return list;
}

function createEmptySlots(length, emptyVal) {
  const arr = [];
  for (let i = 0; i < length; i++) {
    arr.push(emptyVal);
  }
  return arr;
}

export default function ReadersWritersPage() {
  useEffect(() => {
    document.title = 'System Zero | Readers-Writers';

    return () => {
      document.title = 'System Zero | Interactive Computer Architecture and OS Simulator';
    };
  }, []);

  const syncUI = useContext(SyncUIContext);
  const { isCompactLandscape } = useCompactLandscape();
  const initialBalance = useSelector((state) => {
    if (state.config && state.config.initialBalance !== undefined) {
      return state.config.initialBalance;
    }
    return INITIAL_BALANCE;
  });
  const incrementValue = useSelector((state) => {
    if (state.config && state.config.incrementValue !== undefined) {
      return state.config.incrementValue;
    }
    return INCREMENT_VALUE;
  });
  const rawReaders = useSelector((state) => {
    if (state.config && state.config.readerCount !== undefined) {
      return state.config.readerCount;
    }
    return INITIAL_READER_COUNT;
  });
  const rawWriters = useSelector((state) => {
    if (state.config && state.config.writerCount !== undefined) {
      return state.config.writerCount;
    }
    return INITIAL_WRITER_COUNT;
  });
  const configVersion = useSelector((state) => {
    if (state.config && state.config.configVersion !== undefined) {
      return state.config.configVersion;
    }
    return 0;
  });

  const readerCount = clampCount(rawReaders, 2, 3, INITIAL_READER_COUNT);
  const writerCount = clampCount(rawWriters, 1, 2, INITIAL_WRITER_COUNT);
  const totalThreads = readerCount + writerCount;

  const [mode, setMode] = useState('manual');
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [autoTurn, setAutoTurn] = useState(0);

  const [balance, setBalance] = useState(initialBalance);
  const [writeCount, setWriteCount] = useState(0);
  const [rwMutex, setRwMutex] = useState(1);
  const [readCount, setReadCount] = useState(0);
  const [activeWriter, setActiveWriter] = useState(null);
  const [rwQueue, setRwQueue] = useState([]);

  const [processes, setProcesses] = useState(() => createInitialProcesses(readerCount, writerCount));
  const [exiting, setExiting] = useState(() => createEmptySlots(totalThreads, null));
  const [nextId, setNextId] = useState(totalThreads);
  const [nextReaderNum, setNextReaderNum] = useState(readerCount);
  const [nextWriterNum, setNextWriterNum] = useState(writerCount);
  const [busPackets, setBusPackets] = useState(() => createEmptySlots(totalThreads, NO_PACKET));
  const [isPulsing, setIsPulsing] = useState(false);
  const [lastTransition, setLastTransition] = useState(null);

  const timeoutsRef = useRef([]);

  function scheduleTimeout(fn, delay) {
    const id = setTimeout(() => {
      const next = [];
      for (let i = 0; i < timeoutsRef.current.length; i++) {
        if (timeoutsRef.current[i] !== id) {
          next.push(timeoutsRef.current[i]);
        }
      }
      timeoutsRef.current = next;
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
    setBalance(initialBalance);
    setWriteCount(0);
    setRwMutex(1);
    setReadCount(0);
    setActiveWriter(null);
    setRwQueue([]);
    setProcesses(createInitialProcesses(readerCount, writerCount));
    setExiting(createEmptySlots(totalThreads, null));
    setNextId(totalThreads);
    setNextReaderNum(readerCount);
    setNextWriterNum(writerCount);
    setBusPackets(createEmptySlots(totalThreads, NO_PACKET));
    setAutoTurn(0);
    setIsPulsing(false);
    setIsPaused(false);
    setLastTransition(null);
  }

  useEffect(() => {
    resetSim();
  }, [configVersion]);

  function triggerPacket(trackIndex, packetType, color, value, duration) {
    const packet = { type: packetType, id: Date.now() + trackIndex, color, value };
    setBusPackets((prev) => replaceAt(prev, trackIndex, packet));
    scheduleTimeout(() => {
      setBusPackets((prev) => {
        const current = prev[trackIndex];
        if (current && current.id === packet.id) {
          return replaceAt(prev, trackIndex, NO_PACKET);
        }
        return prev;
      });
    }, duration);
  }

  function releaseRwMutex(releasingTrack, releasingLabel, releasingLine) {
    if (rwQueue.length === 0) {
      setActiveWriter(null);
      setRwMutex(1);
      setProcesses(
        updateProcessOnTrack(processes, releasingTrack, {
          line: releasingLine,
          status: 'signaling',
          hasRwAccess: false,
        })
      );
      setLastTransition({ type: 'signal-free', label: releasingLabel });
      return;
    }

    const headTrack = rwQueue[0];
    const headProc = processes[headTrack];
    if (headProc && headProc.role === 'writer') {
      setRwQueue(rwQueue.slice(1));
      setActiveWriter(headTrack);
      setRwMutex(0);
      const nextList = [];
      for (let i = 0; i < processes.length; i++) {
        if (i === releasingTrack) {
          nextList.push({ ...processes[i], line: releasingLine, status: 'signaling', hasRwAccess: false });
        } else if (i === headTrack) {
          nextList.push({ ...processes[i], status: 'waking', blockedOn: null, hasRwAccess: true });
        } else {
          nextList.push(processes[i]);
        }
      }
      setProcesses(nextList);
      setLastTransition({
        type: 'signal-wake-writer',
        label: releasingLabel,
        wokenLabel: headProc.label,
      });
      return;
    }

    const wokenTracks = [];
    const wokenLabels = [];
    for (let i = 0; i < rwQueue.length; i++) {
      const idx = rwQueue[i];
      const proc = processes[idx];
      if (proc && proc.role === 'reader') {
        wokenTracks.push(idx);
        wokenLabels.push(proc.label);
      } else {
        break;
      }
    }

    setRwQueue(rwQueue.slice(wokenTracks.length));
    setActiveWriter(null);
    setReadCount(readCount + wokenTracks.length);
    setRwMutex(0);

    const nextList = [];
    for (let i = 0; i < processes.length; i++) {
      if (i === releasingTrack) {
        nextList.push({ ...processes[i], line: releasingLine, status: 'signaling', hasRwAccess: false });
      } else if (wokenTracks.indexOf(i) !== -1) {
        nextList.push({ ...processes[i], line: 2, status: 'waking', blockedOn: null, hasRwAccess: true });
      } else {
        nextList.push(processes[i]);
      }
    }
    setProcesses(nextList);
    setLastTransition({
      type: 'signal-wake-readers',
      label: releasingLabel,
      wokenList: wokenLabels.join(', '),
    });
  }

  function respawnTrack(trackIndex, p) {
    const finished = { ...p, status: 'terminated', wasReleasing: true };
    setExiting((old) => replaceAt(old, trackIndex, finished));
    scheduleTimeout(() => {
      setExiting((old) => {
        const cur = old[trackIndex];
        if (cur && cur.id === finished.id) {
          return replaceAt(old, trackIndex, null);
        }
        return old;
      });
    }, 1200);

    let newLabel = '';
    if (p.role === 'reader') {
      newLabel = `R${nextReaderNum}`;
      setNextReaderNum(nextReaderNum + 1);
    } else {
      newLabel = `W${nextWriterNum}`;
      setNextWriterNum(nextWriterNum + 1);
    }

    const newId = nextId;
    setNextId(newId + 1);
    const laneTops = getLaneTops(totalThreads);
    const newProcess = makeProcess(newId, newLabel, p.role, trackIndex, laneTops[trackIndex]);
    newProcess.status = 'spawning';

    setProcesses(updateProcessOnTrack(processes, trackIndex, newProcess));
    scheduleTimeout(() => {
      setProcesses((old) => {
        const cur = old[trackIndex];
        if (cur && cur.id === newId) {
          return updateProcessOnTrack(old, trackIndex, { status: 'idle' });
        }
        return old;
      });
    }, 900);

    setLastTransition({ type: 'complete', label: p.label, newLabel, track: trackIndex });
  }

  function nextStep(trackIndex) {
    const p = processes[trackIndex];
    if (!p || p.status === 'spawning' || p.status === 'sleeping') {
      return;
    }

    if (p.role === 'reader') {
      if (p.line === 1) {
        if (rwMutex === 1) {
          setRwMutex(0);
          setReadCount(1);
          setProcesses(
            updateProcessOnTrack(processes, trackIndex, {
              line: 2,
              status: 'acquiring',
              hasRwAccess: true,
            })
          );
          setLastTransition({ type: 'first-reader-lock', label: p.label });
        } else if (activeWriter === null && readCount > 0) {
          const nextRC = readCount + 1;
          setReadCount(nextRC);
          setProcesses(
            updateProcessOnTrack(processes, trackIndex, {
              line: 2,
              status: 'acquiring',
              hasRwAccess: true,
            })
          );
          setLastTransition({ type: 'reader-join', label: p.label, readCount: nextRC });
        } else {
          setRwQueue([...rwQueue, trackIndex]);
          setProcesses(
            updateProcessOnTrack(processes, trackIndex, {
              line: 2,
              status: 'sleeping',
              blockedOn: 'rw',
              hasRwAccess: false,
            })
          );
          setLastTransition({ type: 'reader-block', label: p.label });
        }
        return;
      }

      if (p.line === 2) {
        setProcesses(
          updateProcessOnTrack(processes, trackIndex, {
            line: 3,
            status: 'in-bay',
            local: balance,
            blockedOn: null,
          })
        );
        triggerPacket(trackIndex, 'load', p.color, balance, 1100);
        setLastTransition({ type: 'read-data', label: p.label, val: balance, readCount });
        return;
      }

      if (p.line === 3) {
        const nextRC = readCount - 1;
        setReadCount(nextRC);
        setProcesses(updateProcessOnTrack(processes, trackIndex, { line: 4, status: 'releasing' }));
        setLastTransition({ type: 'reader-dec', label: p.label, readCount: nextRC });
        return;
      }

      if (p.line === 4) {
        if (readCount === 0 && activeWriter === null && rwMutex === 0) {
          releaseRwMutex(trackIndex, p.label, 5);
        } else {
          setProcesses(
            updateProcessOnTrack(processes, trackIndex, {
              line: 5,
              status: 'signaling',
              hasRwAccess: false,
            })
          );
          setLastTransition({ type: 'reader-skip-signal', label: p.label, readCount });
        }
        return;
      }

      if (p.line === READER_MAX_LINE) {
        respawnTrack(trackIndex, p);
      }
      return;
    }

    if (p.line === 1) {
      if (p.hasRwAccess || rwMutex === 1) {
        if (rwMutex === 1) {
          setRwMutex(0);
          setActiveWriter(trackIndex);
        }
        const nextVal = balance + incrementValue;
        setBalance(nextVal);
        setWriteCount((c) => c + 1);
        setProcesses(
          updateProcessOnTrack(processes, trackIndex, {
            line: 2,
            status: 'in-bay',
            local: nextVal,
            hasRwAccess: true,
            blockedOn: null,
          })
        );
        setIsPulsing(true);
        scheduleTimeout(() => setIsPulsing(false), 600);
        triggerPacket(trackIndex, 'store', p.color, nextVal, 1800);
        setLastTransition({ type: 'write-data', label: p.label, val: nextVal });
      } else {
        setRwQueue([...rwQueue, trackIndex]);
        setProcesses(
          updateProcessOnTrack(processes, trackIndex, {
            status: 'sleeping',
            blockedOn: 'rw',
          })
        );
        setLastTransition({ type: 'writer-block', label: p.label });
      }
      return;
    }

    if (p.line === 2) {
      releaseRwMutex(trackIndex, p.label, WRITER_MAX_LINE);
      return;
    }

    if (p.line === WRITER_MAX_LINE) {
      respawnTrack(trackIndex, p);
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
  }, [mode, speed, processes, rwMutex, readCount, activeWriter, rwQueue, balance, writeCount, autoTurn, exiting, nextId, nextReaderNum, nextWriterNum, isPaused, readerCount, writerCount, incrementValue]);

  const laneTops = getLaneTops(totalThreads);
  const tracks = [];
  for (let i = 0; i < laneTops.length; i++) {
    tracks.push({ id: i, top: laneTops[i] });
  }

  const gates = [];
  for (let i = 0; i < processes.length; i++) {
    const p = processes[i];
    if (p.status === 'in-bay' || p.status === 'releasing' || p.status === 'signaling' || p.hasRwAccess) {
      gates.push('open');
    } else if (p.role === 'reader') {
      if (activeWriter !== null || (rwMutex === 0 && readCount === 0)) {
        gates.push('writer-active');
      } else if (readCount > 0) {
        gates.push('open-shared');
      } else {
        gates.push('open');
      }
    } else {
      if (activeWriter !== null) {
        gates.push('writer-active');
      } else if (readCount > 0 || rwMutex === 0) {
        gates.push('readers-active');
      } else {
        gates.push('open');
      }
    }
  }

  const bays = [];
  for (let i = 0; i < tracks.length; i++) {
    let bayLabel = `Write W${i - readerCount}`;
    if (i < readerCount) {
      bayLabel = `Read R${i}`;
    }
    let pkt = NO_PACKET;
    if (busPackets[i]) {
      pkt = busPackets[i];
    }
    bays.push({
      label: bayLabel,
      top: tracks[i].top,
      packet: pkt,
    });
  }

  let rwText = '0 (Locked)';
  let rwColor = STATE_BLOCKED;
  if (rwMutex === 1) {
    rwText = '1 (Free)';
    rwColor = STATE_OPEN;
  }

  let accessMode = 'Idle';
  let accessColor = HUD_COLORS.idle;
  if (activeWriter !== null) {
    accessMode = 'Exclusive Write';
    accessColor = STATE_WAKING;
  } else if (readCount > 0) {
    accessMode = 'Shared Read';
    accessColor = STATE_OPEN;
  }

  const waiterLabels = [];
  for (let i = 0; i < rwQueue.length; i++) {
    const proc = processes[rwQueue[i]];
    if (proc) {
      waiterLabels.push(proc.label);
    }
  }
  let queueText = 'Empty';
  let queueColor = HUD_COLORS.idle;
  if (waiterLabels.length > 0) {
    queueText = `[${waiterLabels.join(', ')}]`;
    queueColor = STATE_WAKING;
  }

  const exitingCards = [];
  for (let i = 0; i < exiting.length; i++) {
    if (exiting[i] !== null) {
      exitingCards.push(
        <ProcessCard
          key={`proc-exit-${exiting[i].id}`}
          process={exiting[i]}
          top={tracks[i].top}
          isExiting={true}
          mode="readers-writers"
        />
      );
    }
  }

  const activeCards = [];
  for (let i = 0; i < processes.length; i++) {
    const p = processes[i];
    activeCards.push(
      <ProcessCard
        key={`proc-${p.id}`}
        process={p}
        top={p.laneTop}
        isExiting={false}
        mode="readers-writers"
      />
    );
  }

  function getGuideText() {
    if (!lastTransition) {
      return `First Readers-Writers initialized across ${readerCount} Readers and ${writerCount} Writer(s). Multiple Readers may share access, while Writers require exclusive access.`;
    }
    if (lastTransition.type === 'first-reader-lock') {
      return `${lastTransition.label} is the first Reader (read_count = 1), so it locks rw_mutex to keep Writers out while Readers enter.`;
    }
    if (lastTransition.type === 'reader-join') {
      return `${lastTransition.label} joins the active read group concurrently (read_count = ${lastTransition.readCount}) without waiting for rw_mutex.`;
    }
    if (lastTransition.type === 'reader-block') {
      return `A Writer is active. ${lastTransition.label} blocks on wait(rw_mutex) and enters the sleep queue.`;
    }
    if (lastTransition.type === 'read-data') {
      return `${lastTransition.label} reads Shared Vault balance = ₹${lastTransition.val} inside its bay (${lastTransition.readCount} active Reader(s)).`;
    }
    if (lastTransition.type === 'reader-dec') {
      return `${lastTransition.label} finishes reading and decrements read_count to ${lastTransition.readCount}.`;
    }
    if (lastTransition.type === 'reader-skip-signal') {
      return `${lastTransition.readCount} Reader(s) still remain active, so ${lastTransition.label} keeps rw_mutex locked and prepares to exit.`;
    }
    if (lastTransition.type === 'write-data') {
      return `${lastTransition.label} holds exclusive rw_mutex lock and deposits ₹${incrementValue}, updating Shared Vault balance to ₹${lastTransition.val}.`;
    }
    if (lastTransition.type === 'writer-block') {
      return `rw_mutex is locked. ${lastTransition.label} blocks on wait(rw_mutex) and enters the sleep queue until all current access finishes.`;
    }
    if (lastTransition.type === 'signal-wake-writer') {
      return `${lastTransition.label} calls signal(rw_mutex) and wakes queued Writer ${lastTransition.wokenLabel} for exclusive access.`;
    }
    if (lastTransition.type === 'signal-wake-readers') {
      return `${lastTransition.label} calls signal(rw_mutex) and wakes queued Reader(s) [${lastTransition.wokenList}] to read together.`;
    }
    if (lastTransition.type === 'signal-free') {
      return `${lastTransition.label} calls signal(rw_mutex), setting rw_mutex = 1 so any Reader or Writer can enter.`;
    }
    return `${lastTransition.label} exited and ${lastTransition.newLabel} spawned on Track ${lastTransition.track}.`;
  }

  const expectedBalance = initialBalance + writeCount * incrementValue;
  const writerCode = [
    { line: 1, text: 'wait(rw_mutex);' },
    { line: 2, text: `balance = balance + ${incrementValue};` },
    { line: 3, text: 'signal(rw_mutex);' },
  ];

  const hudPanelNode = (
    <StateHudPanel title="Shared Variables" className="mutex-mode-hud semaphore-mode-hud">
      <HudRow label="rw_mutex" labelColor={HUD_COLORS.label} value={rwText} valueColor={rwColor} />
      <HudRow label="read_count" labelColor={HUD_COLORS.label} value={readCount} valueColor={STATE_OPEN} />
      <HudRow label="access_mode" labelColor={HUD_COLORS.label} value={accessMode} valueColor={accessColor} />
      <HudRow label="sleep_queue" labelColor={HUD_COLORS.label} value={queueText} valueColor={queueColor} />
    </StateHudPanel>
  );

  const arenaBody = (
    <>
      <ArenaTrackLayer tracks={tracks} gates={gates} mode="readers-writers" />

      {exitingCards}
      {activeCards}

      <CriticalSectionZone
        mode="readers-writers"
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
      simMode="readers-writers"
    />
  );

  const codeViewerNode = (
    <CodeViewer
      title="readers_writers.c"
      code={READER_CODE}
      secondaryCode={writerCode}
      primaryLabel="reader()"
      secondaryLabel="writer()"
      primaryRole="reader"
      secondaryRole="writer"
      processes={processes}
      maxLine={READER_MAX_LINE}
      mode="readers-writers"
    />
  );

  if (isCompactLandscape) {
    return (
      <CompactSimLayout
        title="Readers–Writers"
        trackCount={totalThreads}
        arenaClassName={`sim-arena tracks-${totalThreads}`}
        arenaContent={arenaBody}
        hudPanel={hudPanelNode}
        guideText={getGuideText()}
        controlsPanel={controlsNode}
        continueLink={{ to: '/os/sync#conclusion', label: 'Continue Reading: Putting It All Together' }}
        codePanel={codeViewerNode}
        maxLine={READER_MAX_LINE}
        processes={processes}
        onStep={nextStep}
        execMode={mode}
        onSetMode={handleSetMode}
        isPaused={isPaused}
        onTogglePause={handleTogglePause}
        onStop={handleStop}
        onReset={resetSim}
        simMode="readers-writers"
        configModal={<SimulationConfigModal mode="readers-writers" />}
      />
    );
  }

  return (
    <section className="sim-container">
      <div className={`sim-arena tracks-${totalThreads}`}>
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

      <Link to="/os/sync#conclusion" className="continue-reading-btn" title="Continue to Putting It All Together section">
        <span>Continue Reading: Putting It All Together</span>
        <ArrowRight size={15} />
      </Link>

      <SimulationConfigModal mode="readers-writers" />
    </section>
  );
}
