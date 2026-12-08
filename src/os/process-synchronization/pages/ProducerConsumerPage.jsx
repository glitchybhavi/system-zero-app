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
  INITIAL_BUFFER_SIZE,
  INITIAL_PRODUCER_COUNT,
  INITIAL_CONSUMER_COUNT,
  HUD_COLORS,
  STATE_OPEN,
  STATE_BLOCKED,
  STATE_WAKING,
  getThreadColor,
  getLaneTops,
  updateProcessOnTrack,
  replaceAt,
} from '../base/utils';

const WAIT_SEM_LINE = 1;
const WAIT_MUTEX_LINE = 2;
const BUFFER_OP_LINE = 3;
const SIGNAL_MUTEX_LINE = 4;
const SIGNAL_OTHER_LINE = 5;

const NO_PACKET = { type: null, id: 0, color: '', value: null };

const PRODUCER_CODE = [
  { line: 1, text: 'wait(empty);' },
  { line: 2, text: 'wait(mutex);' },
  { line: 3, text: 'buffer[in] = item;' },
  { line: 4, text: 'signal(mutex);' },
  { line: 5, text: 'signal(full);' },
];

const CONSUMER_CODE = [
  { line: 1, text: 'wait(full);' },
  { line: 2, text: 'wait(mutex);' },
  { line: 3, text: 'item = buffer[out];' },
  { line: 4, text: 'signal(mutex);' },
  { line: 5, text: 'signal(empty);' },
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
    line: WAIT_SEM_LINE,
    item: null,
    status: 'idle',
    blockedOn: null,
    hasMutex: false,
    color: getThreadColor(id),
  };
}

function createInitialProcesses(producerCount, consumerCount) {
  const total = producerCount + consumerCount;
  const laneTops = getLaneTops(total);
  const list = [];
  for (let i = 0; i < total; i++) {
    if (i < producerCount) {
      list.push(makeProcess(i, `P${i}`, 'producer', i, laneTops[i]));
    } else {
      const consIdx = i - producerCount;
      list.push(makeProcess(i, `C${consIdx}`, 'consumer', i, laneTops[i]));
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

export default function ProducerConsumerPage() {
  useEffect(() => {
    document.title = 'System Zero | Producer-Consumer';

    return () => {
      document.title = 'System Zero | Interactive Computer Architecture and OS Simulator';
    };
  }, []);

  const syncUI = useContext(SyncUIContext);
  const { isCompactLandscape } = useCompactLandscape();
  const rawProducers = useSelector((state) => {
    if (state.config && state.config.producerCount !== undefined) {
      return state.config.producerCount;
    }
    return INITIAL_PRODUCER_COUNT;
  });
  const rawConsumers = useSelector((state) => {
    if (state.config && state.config.consumerCount !== undefined) {
      return state.config.consumerCount;
    }
    return INITIAL_CONSUMER_COUNT;
  });
  const rawBufferSize = useSelector((state) => {
    if (state.config && state.config.bufferSize !== undefined) {
      return state.config.bufferSize;
    }
    return INITIAL_BUFFER_SIZE;
  });
  const configVersion = useSelector((state) => {
    if (state.config && state.config.configVersion !== undefined) {
      return state.config.configVersion;
    }
    return 0;
  });

  const producerCount = clampCount(rawProducers, 1, 2, INITIAL_PRODUCER_COUNT);
  const consumerCount = clampCount(rawConsumers, 1, 2, INITIAL_CONSUMER_COUNT);
  const bufferSize = clampCount(rawBufferSize, 2, 4, INITIAL_BUFFER_SIZE);
  const totalThreads = producerCount + consumerCount;

  const [mode, setMode] = useState('manual');
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [autoTurn, setAutoTurn] = useState(0);

  const [buffer, setBuffer] = useState(() => createEmptySlots(bufferSize, null));
  const [inIdx, setInIdx] = useState(0);
  const [outIdx, setOutIdx] = useState(0);
  const [nextItemId, setNextItemId] = useState(1);

  const [mutex, setMutex] = useState(1);
  const [empty, setEmpty] = useState(bufferSize);
  const [full, setFull] = useState(0);

  const [emptyQueue, setEmptyQueue] = useState([]);
  const [fullQueue, setFullQueue] = useState([]);
  const [mutexQueue, setMutexQueue] = useState([]);

  const [processes, setProcesses] = useState(() => createInitialProcesses(producerCount, consumerCount));
  const [exiting, setExiting] = useState(() => createEmptySlots(totalThreads, null));
  const [nextId, setNextId] = useState(totalThreads);
  const [nextProdNum, setNextProdNum] = useState(producerCount);
  const [nextConsNum, setNextConsNum] = useState(consumerCount);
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
    setBuffer(createEmptySlots(bufferSize, null));
    setInIdx(0);
    setOutIdx(0);
    setNextItemId(1);
    setMutex(1);
    setEmpty(bufferSize);
    setFull(0);
    setEmptyQueue([]);
    setFullQueue([]);
    setMutexQueue([]);
    setProcesses(createInitialProcesses(producerCount, consumerCount));
    setExiting(createEmptySlots(totalThreads, null));
    setNextId(totalThreads);
    setNextProdNum(producerCount);
    setNextConsNum(consumerCount);
    setBusPackets(createEmptySlots(totalThreads, NO_PACKET));
    setAutoTurn(0);
    setIsPulsing(false);
    setIsPaused(false);
    setLastTransition(null);
  }

  useEffect(() => {
    resetSim();
  }, [configVersion]);

  function triggerPacket(trackIndex, packetType, color, itemVal, duration) {
    const packet = { type: packetType, id: Date.now() + trackIndex, color, value: itemVal };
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

  function enterBufferBay(trackIndex, p) {
    if (p.role === 'producer') {
      const itemVal = nextItemId;
      const slotUsed = inIdx;
      const updatedBuffer = replaceAt(buffer, slotUsed, { id: itemVal });
      setNextItemId(itemVal + 1);
      setBuffer(updatedBuffer);
      setInIdx((inIdx + 1) % bufferSize);

      setProcesses(
        updateProcessOnTrack(processes, trackIndex, {
          line: BUFFER_OP_LINE,
          status: 'in-bay',
          item: itemVal,
          hasMutex: true,
          blockedOn: null,
        })
      );
      setIsPulsing(true);
      scheduleTimeout(() => setIsPulsing(false), 600);
      triggerPacket(trackIndex, 'store', p.color, itemVal, 1800);

      setLastTransition({
        type: 'produce',
        label: p.label,
        itemVal,
        slot: slotUsed,
      });
    } else {
      const slotObj = buffer[outIdx];
      let itemVal = 0;
      if (slotObj !== null && slotObj !== undefined) {
        itemVal = slotObj.id;
      }
      const slotUsed = outIdx;
      const updatedBuffer = replaceAt(buffer, slotUsed, null);
      setBuffer(updatedBuffer);
      setOutIdx((outIdx + 1) % bufferSize);

      setProcesses(
        updateProcessOnTrack(processes, trackIndex, {
          line: BUFFER_OP_LINE,
          status: 'in-bay',
          item: itemVal,
          hasMutex: true,
          blockedOn: null,
        })
      );
      setIsPulsing(true);
      scheduleTimeout(() => setIsPulsing(false), 600);
      triggerPacket(trackIndex, 'load', p.color, itemVal, 1100);

      setLastTransition({
        type: 'consume',
        label: p.label,
        itemVal,
        slot: slotUsed,
      });
    }
  }

  function wakeQueueOrIncrement(queue, setQueue, countVal, setCountVal, trackIndex, semName, pLabel) {
    if (queue.length > 0) {
      const wokenTrack = queue[0];
      setQueue(queue.slice(1));
      const nextList = [];
      let wokenLabel = '';
      for (let i = 0; i < processes.length; i++) {
        if (i === trackIndex) {
          nextList.push({ ...processes[i], line: SIGNAL_OTHER_LINE, status: 'signaling' });
        } else if (i === wokenTrack) {
          wokenLabel = processes[i].label;
          nextList.push({ ...processes[i], line: WAIT_MUTEX_LINE, status: 'waking', blockedOn: null });
        } else {
          nextList.push(processes[i]);
        }
      }
      setProcesses(nextList);
      setLastTransition({
        type: 'signal-wakeup',
        label: pLabel,
        semName,
        wokenLabel,
      });
    } else {
      const nextVal = countVal + 1;
      setCountVal(nextVal);
      setProcesses(updateProcessOnTrack(processes, trackIndex, { line: SIGNAL_OTHER_LINE, status: 'signaling' }));
      setLastTransition({
        type: 'signal-sem',
        label: pLabel,
        semName,
        val: nextVal,
      });
    }
  }

  function nextStep(trackIndex) {
    const p = processes[trackIndex];
    if (!p || p.status === 'spawning' || p.status === 'sleeping') {
      return;
    }

    if (p.line === WAIT_SEM_LINE) {
      if (p.role === 'producer') {
        if (empty > 0) {
          const nextEmpty = empty - 1;
          setEmpty(nextEmpty);
          setProcesses(updateProcessOnTrack(processes, trackIndex, { line: WAIT_MUTEX_LINE, status: 'acquiring' }));
          setLastTransition({ type: 'wait-sem', role: 'producer', label: p.label, semName: 'empty', val: nextEmpty });
        } else {
          setEmptyQueue([...emptyQueue, trackIndex]);
          setProcesses(updateProcessOnTrack(processes, trackIndex, { status: 'sleeping', blockedOn: 'empty' }));
          setLastTransition({ type: 'block-sem', role: 'producer', label: p.label, semName: 'empty' });
        }
      } else {
        if (full > 0) {
          const nextFull = full - 1;
          setFull(nextFull);
          setProcesses(updateProcessOnTrack(processes, trackIndex, { line: WAIT_MUTEX_LINE, status: 'acquiring' }));
          setLastTransition({ type: 'wait-sem', role: 'consumer', label: p.label, semName: 'full', val: nextFull });
        } else {
          setFullQueue([...fullQueue, trackIndex]);
          setProcesses(updateProcessOnTrack(processes, trackIndex, { status: 'sleeping', blockedOn: 'full' }));
          setLastTransition({ type: 'block-sem', role: 'consumer', label: p.label, semName: 'full' });
        }
      }
      return;
    }

    if (p.line === WAIT_MUTEX_LINE) {
      if (p.hasMutex) {
        enterBufferBay(trackIndex, p);
      } else if (mutex === 1) {
        setMutex(0);
        enterBufferBay(trackIndex, p);
      } else {
        setMutexQueue([...mutexQueue, trackIndex]);
        setProcesses(updateProcessOnTrack(processes, trackIndex, { status: 'sleeping', blockedOn: 'mutex' }));
        setLastTransition({ type: 'block-mutex', label: p.label });
      }
      return;
    }

    if (p.line === BUFFER_OP_LINE) {
      if (mutexQueue.length > 0) {
        const wokenTrack = mutexQueue[0];
        setMutexQueue(mutexQueue.slice(1));
        const nextList = [];
        let wokenLabel = '';
        for (let i = 0; i < processes.length; i++) {
          if (i === trackIndex) {
            nextList.push({ ...processes[i], line: SIGNAL_MUTEX_LINE, status: 'releasing', hasMutex: false });
          } else if (i === wokenTrack) {
            wokenLabel = processes[i].label;
            nextList.push({ ...processes[i], status: 'waking', blockedOn: null, hasMutex: true });
          } else {
            nextList.push(processes[i]);
          }
        }
        setProcesses(nextList);
        setLastTransition({ type: 'release-handoff', label: p.label, wokenLabel });
      } else {
        setMutex(1);
        setProcesses(
          updateProcessOnTrack(processes, trackIndex, {
            line: SIGNAL_MUTEX_LINE,
            status: 'releasing',
            hasMutex: false,
          })
        );
        setLastTransition({ type: 'release-mutex', label: p.label });
      }
      return;
    }

    if (p.line === SIGNAL_MUTEX_LINE) {
      if (p.role === 'producer') {
        wakeQueueOrIncrement(fullQueue, setFullQueue, full, setFull, trackIndex, 'full', p.label);
      } else {
        wakeQueueOrIncrement(emptyQueue, setEmptyQueue, empty, setEmpty, trackIndex, 'empty', p.label);
      }
      return;
    }

    if (p.line === SIGNAL_OTHER_LINE) {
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
      if (p.role === 'producer') {
        newLabel = `P${nextProdNum}`;
        setNextProdNum(nextProdNum + 1);
      } else {
        newLabel = `C${nextConsNum}`;
        setNextConsNum(nextConsNum + 1);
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
  }, [mode, speed, processes, mutex, empty, full, emptyQueue, fullQueue, mutexQueue, buffer, inIdx, outIdx, nextItemId, autoTurn, exiting, nextId, nextProdNum, nextConsNum, isPaused, producerCount, consumerCount, bufferSize]);

  const laneTops = getLaneTops(totalThreads);
  const tracks = [];
  for (let i = 0; i < laneTops.length; i++) {
    tracks.push({ id: i, top: laneTops[i] });
  }

  const gates = [];
  for (let i = 0; i < processes.length; i++) {
    const p = processes[i];
    if (p.status === 'in-bay' || p.status === 'releasing' || p.status === 'signaling' || p.hasMutex) {
      gates.push('open');
    } else if (p.status === 'sleeping') {
      if (p.blockedOn === 'empty') {
        gates.push('full');
      } else if (p.blockedOn === 'full') {
        gates.push('empty');
      } else {
        gates.push('mutex');
      }
    } else if (p.line === WAIT_SEM_LINE) {
      if (p.role === 'producer' && empty === 0) {
        gates.push('full');
      } else if (p.role === 'consumer' && full === 0) {
        gates.push('empty');
      } else {
        gates.push('open');
      }
    } else if (mutex === 0) {
      gates.push('mutex');
    } else {
      gates.push('open');
    }
  }

  const bays = [];
  for (let i = 0; i < tracks.length; i++) {
    let bayLabel = `Cons C${i - producerCount}`;
    if (i < producerCount) {
      bayLabel = `Prod P${i}`;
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

  let mutexText = '0 (Locked)';
  let mutexColor = STATE_BLOCKED;
  if (mutex === 1) {
    mutexText = '1 (Free)';
    mutexColor = STATE_OPEN;
  }

  let emptyColor = STATE_OPEN;
  if (empty === 0) {
    emptyColor = STATE_BLOCKED;
  }

  let fullColor = STATE_OPEN;
  if (full === 0) {
    fullColor = STATE_BLOCKED;
  }

  const allWaiterLabels = [];
  const allQueueIndices = [...emptyQueue, ...fullQueue, ...mutexQueue];
  for (let i = 0; i < allQueueIndices.length; i++) {
    const proc = processes[allQueueIndices[i]];
    if (proc) {
      allWaiterLabels.push(proc.label);
    }
  }
  let queueText = 'Empty';
  let queueColor = HUD_COLORS.idle;
  if (allWaiterLabels.length > 0) {
    queueText = `[${allWaiterLabels.join(', ')}]`;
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
          mode="producer-consumer"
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
        mode="producer-consumer"
      />
    );
  }

  function getGuideText() {
    if (!lastTransition) {
      return `Bounded Buffer initialized with ${bufferSize} empty slots, mutex = 1, empty = ${bufferSize}, full = 0 across ${producerCount} Producer(s) and ${consumerCount} Consumer(s).`;
    }
    if (lastTransition.type === 'wait-sem') {
      return `${lastTransition.label} executes wait(${lastTransition.semName}), decrementing ${lastTransition.semName} to ${lastTransition.val}. Slot permit secured; next wait(mutex).`;
    }
    if (lastTransition.type === 'block-sem') {
      if (lastTransition.role === 'producer') {
        return `Buffer is full (empty = 0). ${lastTransition.label} sleeps instead of busy-waiting until a Consumer calls signal(empty).`;
      }
      return `Buffer is empty (full = 0). ${lastTransition.label} sleeps instead of busy-waiting until a Producer calls signal(full).`;
    }
    if (lastTransition.type === 'block-mutex') {
      return `${lastTransition.label} sees mutex = 0 and sleeps in the mutex queue while another thread holds buffer access.`;
    }
    if (lastTransition.type === 'produce') {
      return `${lastTransition.label} acquires mutex and writes Item #${lastTransition.itemVal} into buffer[${lastTransition.slot}].`;
    }
    if (lastTransition.type === 'consume') {
      return `${lastTransition.label} acquires mutex and consumes Item #${lastTransition.itemVal} from buffer[${lastTransition.slot}].`;
    }
    if (lastTransition.type === 'release-handoff') {
      return `${lastTransition.label} calls signal(mutex) and passes mutex ownership directly to ${lastTransition.wokenLabel}.`;
    }
    if (lastTransition.type === 'release-mutex') {
      return `${lastTransition.label} executes signal(mutex), setting mutex = 1 so the next thread may access the buffer.`;
    }
    if (lastTransition.type === 'signal-wakeup') {
      return `${lastTransition.label} calls signal(${lastTransition.semName}) and wakes up sleeping ${lastTransition.wokenLabel}.`;
    }
    if (lastTransition.type === 'signal-sem') {
      return `${lastTransition.label} executes signal(${lastTransition.semName}), incrementing ${lastTransition.semName} to ${lastTransition.val}.`;
    }
    return `${lastTransition.label} finished its cycle and ${lastTransition.newLabel} spawned on Track ${lastTransition.track}.`;
  }

  const hudPanelNode = (
    <StateHudPanel title="Shared Semaphores" className="mutex-mode-hud semaphore-mode-hud">
      <HudRow label="mutex" labelColor={HUD_COLORS.label} value={mutexText} valueColor={mutexColor} />
      <HudRow label="empty" labelColor={HUD_COLORS.label} value={empty} valueColor={emptyColor} />
      <HudRow label="full" labelColor={HUD_COLORS.label} value={full} valueColor={fullColor} />
      <HudRow label="sleep_queue" labelColor={HUD_COLORS.label} value={queueText} valueColor={queueColor} />
    </StateHudPanel>
  );

  const arenaBody = (
    <>
      <ArenaTrackLayer tracks={tracks} gates={gates} mode="producer-consumer" />

      {exitingCards}
      {activeCards}

      <CriticalSectionZone
        mode="producer-consumer"
        bays={bays}
        buffer={buffer}
        inIdx={inIdx}
        outIdx={outIdx}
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
      simMode="producer-consumer"
    />
  );

  const codeViewerNode = (
    <CodeViewer
      title="producer_consumer.c"
      code={PRODUCER_CODE}
      secondaryCode={CONSUMER_CODE}
      primaryLabel="producer()"
      secondaryLabel="consumer()"
      processes={processes}
      maxLine={SIGNAL_OTHER_LINE}
      mode="producer-consumer"
    />
  );

  if (isCompactLandscape) {
    return (
      <CompactSimLayout
        title="Producer–Consumer"
        trackCount={totalThreads}
        arenaClassName={`sim-arena tracks-${totalThreads}`}
        arenaContent={arenaBody}
        hudPanel={hudPanelNode}
        guideText={getGuideText()}
        controlsPanel={controlsNode}
        continueLink={{ to: '/os/sync#readers-writers', label: 'Continue Reading: Readers–Writers' }}
        codePanel={codeViewerNode}
        maxLine={SIGNAL_OTHER_LINE}
        processes={processes}
        onStep={nextStep}
        execMode={mode}
        onSetMode={handleSetMode}
        isPaused={isPaused}
        onTogglePause={handleTogglePause}
        onStop={handleStop}
        onReset={resetSim}
        simMode="producer-consumer"
        configModal={<SimulationConfigModal mode="producer-consumer" />}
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

      <Link to="/os/sync#readers-writers" className="continue-reading-btn" title="Continue to Readers–Writers section">
        <span>Continue Reading: Readers–Writers</span>
        <ArrowRight size={15} />
      </Link>

      <SimulationConfigModal mode="producer-consumer" />
    </section>
  );
}
