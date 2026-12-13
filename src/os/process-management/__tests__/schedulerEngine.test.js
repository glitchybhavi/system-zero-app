import { describe, it, expect } from 'vitest';
import {
  allocateMemoryRange,
  createProcess,
  selectNextProcess,
  PROCESS_STATES,
} from '../sandbox/engine/schedulerEngine';

describe('schedulerEngine pure functions', () => {
  it('allocates non-overlapping 256KB virtual memory ranges per PID index', () => {
    const r0 = allocateMemoryRange(0);
    const r1 = allocateMemoryRange(1);

    expect(r0.base).toBe('0x70000000');
    expect(r0.limit).toBe('0x7003FFFF');
    expect(r1.base).toBe('0x70040000');
    expect(r0.sizeKb).toBe(256);
  });

  it('creates a valid READY PCB with sequential PID and clamped priority', () => {
    const first = createProcess({ name: 'InitTask', priority: 15, burstTime: 100 });
    expect(first.pid).toBe(1001);
    expect(first.priority).toBe(10);
    expect(first.state).toBe(PROCESS_STATES.READY);

    const second = createProcess({
      name: 'ChildTask',
      priority: 3,
      burstTime: 80,
      existingProcesses: [first],
    });
    expect(second.pid).toBe(1002);
  });

  it('selects highest priority process under PRIORITY scheduling and FIFO under FCFS', () => {
    const p1 = createProcess({ name: 'Low', priority: 2, burstTime: 100, customPid: 1001 });
    const p2 = createProcess({ name: 'High', priority: 9, burstTime: 60, customPid: 1002 });

    const fcfs = selectNextProcess({
      readyQueue: [1001, 1002],
      processes: [p1, p2],
      algorithm: 'FCFS',
    });
    expect(fcfs.nextPid).toBe(1001);

    const prio = selectNextProcess({
      readyQueue: [1001, 1002],
      processes: [p1, p2],
      algorithm: 'PRIORITY',
    });
    expect(prio.nextPid).toBe(1002);
  });
});
