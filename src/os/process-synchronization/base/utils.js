export const INITIAL_BALANCE = 100;
export const INCREMENT_VALUE = 10;
export const INITIAL_SEMAPHORE = 2;
export const INITIAL_BUFFER_SIZE = 3;
export const INITIAL_PRODUCER_COUNT = 2;
export const INITIAL_CONSUMER_COUNT = 1;
export const INITIAL_READER_COUNT = 2;
export const INITIAL_WRITER_COUNT = 1;

export const THREAD_COLORS = [
  '#ee2a2aff',
  '#22d3ee',
  '#f472b6',
  '#a78bfa',
  '#fb923c',
  '#2dd4bf',
  '#e879f9',
  '#60a5fa',
  '#fda4af',
  '#38bdf8',
  '#d8b4fe',
  '#818cf8',
  '#fdba74',
  '#5eead4',
  '#f9a8d4'
];

export const MUTEX_THREAD_COLORS = [
  '#ef4444',
  '#06b6d4',
  '#f59e0b',
  '#a855f7',
  '#10b981',
];

export const STATE_OPEN = '#22c55e';
export const STATE_BLOCKED = '#ef4444';
export const STATE_SLEEPING = '#64748b';
export const STATE_WAKING = '#f59e0b';
export const STATE_EXECUTING = '#10b981';
export const STATE_WAIT_OP = '#06b6d4';
export const STATE_SIGNALING = '#e4e4e7';

export const HUD_COLORS = {
  ok: '#34d399',
  danger: '#f87171',
  label: '#94a3b8',
  idle: '#64748b',
  info: '#38bdf8',
  warn: '#f59e0b',
  acquiring: '#06b6d4',
  releasing: '#e4e4e7',
};

export function getThreadColor(id) {
  return MUTEX_THREAD_COLORS[id % MUTEX_THREAD_COLORS.length];
}

export function getCodeLineHighlight(color) {
  return {
    lineStyle: {
      background: `linear-gradient(90deg, color-mix(in srgb, ${color} 22%, transparent) 0%, color-mix(in srgb, ${color} 4%, transparent) 100%)`,
      borderLeft: `3px solid ${color}`,
      borderRadius: '6px',
    },
    numStyle: {
      color,
      fontWeight: 700,
    },
  };
}

export function getGateVisual(isLocked, mode) {
  if (mode === 'readers-writers') {
    if (isLocked === 'readers-active') {
      return {
        stateClass: 'locked',
        labelText: 'Readers Active',
        color: STATE_BLOCKED,
      };
    }
    if (isLocked === 'writer-active') {
      return {
        stateClass: 'locked',
        labelText: 'Writer Active',
        color: STATE_BLOCKED,
      };
    }
    if (isLocked === 'open-shared') {
      return {
        stateClass: 'unlocked',
        labelText: 'Open (Shared)',
        color: STATE_OPEN,
      };
    }
    return {
      stateClass: 'unlocked',
      labelText: 'Open',
      color: STATE_OPEN,
    };
  }
  if (mode === 'producer-consumer') {
    if (isLocked === 'full') {
      return {
        stateClass: 'locked',
        labelText: 'Buffer Full',
        color: STATE_BLOCKED,
      };
    }
    if (isLocked === 'empty') {
      return {
        stateClass: 'locked',
        labelText: 'Buffer Empty',
        color: STATE_BLOCKED,
      };
    }
    if (isLocked === 'mutex') {
      return {
        stateClass: 'locked',
        labelText: 'Mutex Locked',
        color: STATE_BLOCKED,
      };
    }
    return {
      stateClass: 'unlocked',
      labelText: 'Open',
      color: STATE_OPEN,
    };
  }
  if (mode === 'semaphore') {
    if (isLocked) {
      return {
        stateClass: 'locked',
        labelText: 'Blocked (S <= 0)',
        color: STATE_BLOCKED,
      };
    }
    return {
      stateClass: 'unlocked',
      labelText: 'Open (S > 0)',
      color: STATE_OPEN,
    };
  }
  if (isLocked) {
    return {
      stateClass: 'locked',
      labelText: 'Locked',
      color: mode === 'mutex' ? STATE_BLOCKED : undefined,
    };
  }
  return {
    stateClass: 'unlocked',
    labelText: 'Unlocked',
    color: mode === 'mutex' ? STATE_OPEN : undefined,
  };
}

export function getProcessPillAppearance(status, mode) {
  if (status === 'idle') {
    return { pillClass: 'card-state-pill idle', pillStyle: { color: HUD_COLORS.idle } };
  }
  if (status === 'acquiring' || status === 'wait-check') {
    return { pillClass: 'card-state-pill acquiring', pillStyle: { color: STATE_WAIT_OP } };
  }
  if (status === 'sleeping') {
    return { pillClass: 'card-state-pill sleeping', pillStyle: { color: STATE_SLEEPING } };
  }
  if (status === 'waking') {
    return { pillClass: 'card-state-pill waking', pillStyle: { color: STATE_WAKING } };
  }
  if (status === 'waiting' || status === 'busy-waiting' || status === 'spinning') {
    return { pillClass: 'card-state-pill waiting', pillStyle: undefined };
  }
  if (status === 'in-bay') {
    if (mode === 'mutex' || mode === 'semaphore' || mode === 'producer-consumer' || mode === 'readers-writers') {
      return { pillClass: 'card-state-pill executing-mutex', pillStyle: { color: STATE_EXECUTING } };
    }
    return { pillClass: 'card-state-pill executing', pillStyle: undefined };
  }
  if (status === 'releasing' || status === 'signaling') {
    return { pillClass: 'card-state-pill releasing', pillStyle: { color: STATE_SIGNALING } };
  }
  if (status === 'completed' || status === 'terminated') {
    return { pillClass: 'card-state-pill terminated', pillStyle: undefined };
  }
  return { pillClass: 'card-state-pill', pillStyle: undefined };
}

export function getLaneTops(count) {
  if (count <= 1) {
    return ['52%'];
  }
  if (count === 2) {
    return ['32%', '68%'];
  }
  if (count === 3) {
    return ['30%', '54%', '78%'];
  }
  if (count === 4) {
    return ['28%', '45.5%', '63%', '80.5%'];
  }
  if (count === 5) {
    return ['28%', '41%', '54%', '67%', '80%'];
  }
  const tops = [];
  const start = 28;
  const end = 80;
  const step = (end - start) / (count - 1);
  for (let i = 0; i < count; i++) {
    tops.push(`${(start + i * step).toFixed(1)}%`);
  }
  return tops;
}

export function getProcessCardClass(status) {
  if (status === 'spawning') {
    return 'card-pos-spawning';
  }
  if (status === 'sleeping') {
    return 'card-pos-waiting card-sleeping';
  }
  if (status === 'waking') {
    return 'card-pos-waiting card-waking';
  }
  if (status === 'waiting' || status === 'busy-waiting' || status === 'spinning') {
    return 'card-pos-waiting';
  }
  if (status === 'ready' || status === 'idle' || status === 'wait-check') {
    return 'card-pos-ready';
  }
  if (status === 'releasing' || status === 'signaling') {
    return 'card-pos-releasing';
  }
  if (status === 'completed') {
    return 'card-pos-completed';
  }
  if (status === 'terminated') {
    return 'card-pos-terminated';
  }
  return 'card-pos-bay';
}

export function getProcessStatusText(status, spins, queuePos, blockedOn) {
  if (status === 'idle') {
    return 'Idle';
  }
  if (status === 'acquiring') {
    return 'Acquiring';
  }
  if (status === 'wait-check') {
    return 'Wait (S--)';
  }
  if (status === 'sleeping') {
    if (blockedOn === 'empty') {
      return 'Wait (Full)';
    }
    if (blockedOn === 'full') {
      return 'Wait (Empty)';
    }
    if (blockedOn === 'mutex') {
      return 'Wait (Mutex)';
    }
    if (blockedOn === 'rw') {
      return 'Wait (RW)';
    }
    let posText = 1;
    if (queuePos !== null && queuePos !== undefined) {
      posText = queuePos;
    }
    return `Sleeping (Q#${posText})`;
  }
  if (status === 'waking') {
    return 'Waking Up';
  }
  if (status === 'spinning') {
    return `Spinning (${spins ?? 0})`;
  }
  if (status === 'releasing') {
    return 'Releasing';
  }
  if (status === 'signaling') {
    return 'Signaling (S++)';
  }
  if (status === 'completed') {
    return 'Completed';
  }
  if (status === 'spawning' || status === 'ready') {
    return 'Ready';
  }
  if (status === 'waiting' || status === 'busy-waiting') {
    return 'Waiting';
  }
  if (status === 'terminated') {
    return 'Terminated';
  }
  return 'Executing';
}

export function updateProcessOnTrack(processes, trackIndex, changes) {
  const newList = [];
  for (let i = 0; i < processes.length; i++) {
    if (i === trackIndex) {
      newList.push({ ...processes[i], ...changes });
    } else {
      newList.push(processes[i]);
    }
  }
  return newList;
}

export function replaceAt(list, index, newItem) {
  const newList = [];
  for (let i = 0; i < list.length; i++) {
    if (i === index) {
      newList.push(newItem);
    } else {
      newList.push(list[i]);
    }
  }
  return newList;
}
