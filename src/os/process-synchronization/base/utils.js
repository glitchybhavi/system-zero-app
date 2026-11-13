export const INITIAL_BALANCE = 100;
export const INCREMENT_VALUE = 10;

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
    return ['27%', '45%', '63%', '81%'];
  }
  if (count === 5) {
    return ['26%', '39.5%', '53%', '66.5%', '80%'];
  }
  const tops = [];
  const start = 26;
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
  if (status === 'waiting' || status === 'busy-waiting' || status === 'spinning') {
    return 'card-pos-waiting';
  }
  if (status === 'ready' || status === 'idle') {
    return 'card-pos-ready';
  }
  if (status === 'releasing') {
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

export function getProcessStatusText(status, spins) {
  if (status === 'idle') {
    return 'Idle';
  }
  if (status === 'acquiring') {
    return 'Acquiring';
  }
  if (status === 'spinning') {
    return `Spinning (${spins ?? 0})`;
  }
  if (status === 'releasing') {
    return 'Releasing';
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
