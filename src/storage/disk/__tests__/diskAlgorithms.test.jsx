import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import diskReducer from '../store/diskSlice';
import { solveDiskScheduling } from '../diskAlgorithms';
import DiskControlsCard from '../DiskControlsCard';

const CLASSIC_QUEUE = [98, 183, 37, 122, 14, 124, 65, 67];
const START_HEAD = 53;

describe('diskAlgorithms pure scheduler', () => {
  it('computes exact Total Head Movement for FCFS, SSTF, SCAN, C-SCAN, LOOK, and C-LOOK', () => {
    expect(solveDiskScheduling('FCFS', CLASSIC_QUEUE, START_HEAD).totalDistance).toBe(640);
    expect(solveDiskScheduling('SSTF', CLASSIC_QUEUE, START_HEAD).totalDistance).toBe(236);
    expect(solveDiskScheduling('SCAN', CLASSIC_QUEUE, START_HEAD, 'inward').totalDistance).toBe(331);
    expect(solveDiskScheduling('C-SCAN', CLASSIC_QUEUE, START_HEAD, 'inward').totalDistance).toBe(382);
    expect(solveDiskScheduling('LOOK', CLASSIC_QUEUE, START_HEAD, 'inward').totalDistance).toBe(299);
    expect(solveDiskScheduling('C-LOOK', CLASSIC_QUEUE, START_HEAD, 'inward').totalDistance).toBe(322);
  });

  it('does not insert duplicate 0 or 199 boundary steps in C-SCAN when already queued', () => {
    const res = solveDiskScheduling('C-SCAN', [0, 80, 199, 20], 50, 'inward');
    expect(res.sequence).toEqual([80, 199, 0, 20]);
  });
});

describe('DiskControlsCard controlled queue form', () => {
  it('rejects out-of-bounds cylinder numbers and loads valid queues into Redux', () => {
    const store = configureStore({ reducer: { disk: diskReducer } });
    render(
      <Provider store={store}>
        <DiskControlsCard totalSteps={8} />
      </Provider>
    );

    const input = screen.getByLabelText(/cylinder request queue/i);
    fireEvent.change(input, { target: { value: '10, 250, 30' } });
    fireEvent.click(screen.getByRole('button', { name: /load/i }));

    expect(screen.getByText(/cylinder #250 is out of bounds/i)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: '10, 120, 45' } });
    fireEvent.click(screen.getByRole('button', { name: /load/i }));

    expect(store.getState().disk.queue).toEqual([10, 120, 45]);
    expect(screen.getByText(/queue loaded and seek sequence calculated/i)).toBeInTheDocument();
  });
});
