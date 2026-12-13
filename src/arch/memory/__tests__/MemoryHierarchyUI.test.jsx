import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import memoryReducer from '../store/memorySlice';
import { MemoryUIProvider } from '../context/MemoryUIContext';
import MemoryHierarchySection from '../MemoryHierarchySection';
import MemoryAllocationSection from '../MemoryAllocationSection';

function renderWithMemory(ui) {
  const store = configureStore({
    reducer: { memory: memoryReducer },
  });
  return render(
    <Provider store={store}>
      <MemoryUIProvider>{ui}</MemoryUIProvider>
    </Provider>
  );
}

const SAMPLE_TIERS = [
  {
    id: 'registers',
    tier: '01',
    name: 'CPU Registers',
    category: 'Volatile',
    latencyNs: 0.3,
    capacityLabel: '< 1 KB',
    bandwidthGbps: 2000,
    costPerGb: 'Integrated',
    managedBy: 'ISA',
    role: 'Fastest on-core storage.',
  },
  {
    id: 'nvme-ssd',
    tier: '06',
    name: 'NVMe SSD (Flash)',
    category: 'Non-Volatile',
    latencyNs: 80000,
    capacityLabel: '1 TB',
    bandwidthGbps: 7,
    costPerGb: '$0.08',
    managedBy: 'OS Block Layer',
    role: 'Persistent flash storage.',
  },
];

class MockObserver {
  observe() {}
  disconnect() {}
  unobserve() {}
}

describe('MemoryHierarchySection REST fetch, search, and retry states', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', MockObserver);
    vi.stubGlobal('ResizeObserver', MockObserver);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows loading state, renders fetched tiers, and filters via search', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve(SAMPLE_TIERS),
        })
      )
    );

    renderWithMemory(<MemoryHierarchySection />);
    expect(screen.getByText(/loading memory-tiers\.json/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('01. CPU Registers')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/search memory tiers/i), {
      target: { value: 'NVMe' },
    });

    await waitFor(() => {
      expect(screen.queryByText('01. CPU Registers')).not.toBeInTheDocument();
      expect(screen.getByText('06. NVMe SSD (Flash)')).toBeInTheDocument();
    });
  });

  it('displays error alert on fetch failure and recovers on Retry Fetch', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(SAMPLE_TIERS),
      });
    vi.stubGlobal('fetch', fetchMock);

    renderWithMemory(<MemoryHierarchySection />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/network down/i);
    });

    fireEvent.click(screen.getByRole('button', { name: /retry fetch/i }));

    await waitFor(() => {
      expect(screen.getByText('06. NVMe SSD (Flash)')).toBeInTheDocument();
    });
  });
});

describe('MemoryAllocationSection controlled form, coalescing, and modal', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', MockObserver);
    vi.stubGlobal('ResizeObserver', MockObserver);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates block size, allocates & frees RAM blocks, and opens/closes guide modal', () => {
    renderWithMemory(<MemoryAllocationSection />);

    const sizeInput = screen.getByLabelText(/request size/i);
    fireEvent.change(sizeInput, { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: /malloc/i }));

    expect(screen.getByText(/size must be an integer between 8 and 256/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/segment name/i), { target: { value: 'Audio_Buf' } });
    fireEvent.change(sizeInput, { target: { value: '32' } });
    fireEvent.click(screen.getByRole('button', { name: /malloc/i }));

    expect(screen.getByText('176 / 256 KB Used')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /free audio_buf/i }));
    expect(screen.getByText('144 / 256 KB Used')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /guide/i }));
    expect(screen.getByRole('dialog', { name: /contiguous allocation vs\. paging/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
