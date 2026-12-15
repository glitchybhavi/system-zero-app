import { createSlice } from '@reduxjs/toolkit';
import {
  TOTAL_RAM_KB,
  allocateContiguousBlock,
  freeContiguousBlock,
  compactContiguousBlocks,
} from '../memoryEngine';

const STORAGE_MEM_KEY = 'system_zero_memory_config';

const DEFAULT_CACHE_ADDRESSES = [0x0040, 0x0044, 0x00c0, 0x0048, 0x0140, 0x00c4, 0x0040, 0x0240];
const DEFAULT_VIRTUAL_ADDRESSES = [0x120, 0x240, 0x180, 0x310, 0x450, 0x124, 0x248, 0x510];

const DEFAULT_RAM_BLOCKS = [
  { id: 'blk_os', type: 'allocated', name: 'Kernel Space', startKb: 0, sizeKb: 48, color: '#ff6b00' },
  { id: 'blk_buf', type: 'allocated', name: 'Buffer_A', startKb: 48, sizeKb: 32, color: '#1fd655' },
  { id: 'hole_80', type: 'free', name: 'Free Hole', startKb: 80, sizeKb: 48 },
  { id: 'blk_heap', type: 'allocated', name: 'Proc_Heap', startKb: 128, sizeKb: 64, color: '#8054e8' },
  { id: 'hole_192', type: 'free', name: 'Free Hole', startKb: 192, sizeKb: 64 },
];

function loadSavedHitRates() {
  try {
    const raw = localStorage.getItem(STORAGE_MEM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.l1HitRate === 'number' && typeof parsed?.l2HitRate === 'number') {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

const savedRates = loadSavedHitRates();

const initialState = {
  hierarchy: {
    selectedTierId: 'l1-cache',
    l1HitRate: savedRates?.l1HitRate ?? 92,
    l2HitRate: savedRates?.l2HitRate ?? 78,
  },
  cache: {
    mapping: 'DIRECT',
    blockSizeBytes: 16,
    replacement: 'LRU',
    addresses: DEFAULT_CACHE_ADDRESSES,
    stepIndex: 0,
    isAutoPlaying: false,
  },
  paging: {
    frameCount: 3,
    policy: 'LRU',
    virtualAddresses: DEFAULT_VIRTUAL_ADDRESSES,
    stepIndex: 0,
    isAutoPlaying: false,
  },
  allocation: {
    strategy: 'FIRST_FIT',
    blocks: DEFAULT_RAM_BLOCKS,
    colorCounter: 3,
    lastError: null,
  },
};

const memorySlice = createSlice({
  name: 'memory',
  initialState,
  reducers: {
    // Section 1: Hierarchy & EAT
    setSelectedTier: (state, action) => {
      state.hierarchy.selectedTierId = action.payload;
    },
    setHitRates: (state, action) => {
      if (action.payload.l1HitRate !== undefined) {
        state.hierarchy.l1HitRate = action.payload.l1HitRate;
      }
      if (action.payload.l2HitRate !== undefined) {
        state.hierarchy.l2HitRate = action.payload.l2HitRate;
      }
      try {
        localStorage.setItem(
          STORAGE_MEM_KEY,
          JSON.stringify({
            l1HitRate: state.hierarchy.l1HitRate,
            l2HitRate: state.hierarchy.l2HitRate,
          })
        );
      } catch {
        // ignore storage quota errors
      }
    },

    // Section 2: Cache Mapping
    setCacheConfig: (state, action) => {
      const { mapping, blockSizeBytes, replacement } = action.payload;
      if (mapping) state.cache.mapping = mapping;
      if (blockSizeBytes) state.cache.blockSizeBytes = blockSizeBytes;
      if (replacement) state.cache.replacement = replacement;
      state.cache.stepIndex = 0;
      state.cache.isAutoPlaying = false;
    },
    setCacheAddresses: (state, action) => {
      state.cache.addresses = action.payload;
      state.cache.stepIndex = 0;
      state.cache.isAutoPlaying = false;
    },
    stepCache: (state, action) => {
      const total = action.payload ?? state.cache.addresses.length;
      if (state.cache.stepIndex < total - 1) {
        state.cache.stepIndex += 1;
      }
    },
    setCacheStepIndex: (state, action) => {
      state.cache.stepIndex = action.payload;
      state.cache.isAutoPlaying = false;
    },
    setCacheAutoPlaying: (state, action) => {
      state.cache.isAutoPlaying = action.payload;
    },
    resetCacheSim: (state) => {
      state.cache.stepIndex = 0;
      state.cache.isAutoPlaying = false;
    },

    // Section 3: Virtual Paging & TLB
    setPagingConfig: (state, action) => {
      const { frameCount, policy } = action.payload;
      if (frameCount) state.paging.frameCount = frameCount;
      if (policy) state.paging.policy = policy;
      state.paging.stepIndex = 0;
      state.paging.isAutoPlaying = false;
    },
    setVirtualAddresses: (state, action) => {
      state.paging.virtualAddresses = action.payload;
      state.paging.stepIndex = 0;
      state.paging.isAutoPlaying = false;
    },
    stepPaging: (state, action) => {
      const total = action.payload ?? state.paging.virtualAddresses.length;
      if (state.paging.stepIndex < total - 1) {
        state.paging.stepIndex += 1;
      }
    },
    setPagingStepIndex: (state, action) => {
      state.paging.stepIndex = action.payload;
      state.paging.isAutoPlaying = false;
    },
    setPagingAutoPlaying: (state, action) => {
      state.paging.isAutoPlaying = action.payload;
    },
    resetPagingSim: (state) => {
      state.paging.stepIndex = 0;
      state.paging.isAutoPlaying = false;
    },

    // Section 4: Contiguous RAM Allocation
    setAllocationStrategy: (state, action) => {
      state.allocation.strategy = action.payload;
      state.allocation.lastError = null;
    },
    allocateRamBlock: (state, action) => {
      const { name, sizeKb } = action.payload;
      const res = allocateContiguousBlock({
        blocks: state.allocation.blocks,
        name,
        sizeKb,
        strategy: state.allocation.strategy,
        colorIndex: state.allocation.colorCounter,
      });
      if (res.error) {
        state.allocation.lastError = res.error;
      } else {
        state.allocation.blocks = res.blocks;
        state.allocation.colorCounter += 1;
        state.allocation.lastError = null;
      }
    },
    freeRamBlock: (state, action) => {
      state.allocation.blocks = freeContiguousBlock({
        blocks: state.allocation.blocks,
        blockId: action.payload,
      });
      state.allocation.lastError = null;
    },
    compactRamBlocks: (state) => {
      state.allocation.blocks = compactContiguousBlocks({
        blocks: state.allocation.blocks,
        totalSizeKb: TOTAL_RAM_KB,
      });
      state.allocation.lastError = null;
    },
    loadRamPreset: (state, action) => {
      state.allocation.blocks = action.payload;
      state.allocation.lastError = null;
    },
    resetRamBlocks: (state) => {
      state.allocation.blocks = DEFAULT_RAM_BLOCKS;
      state.allocation.colorCounter = 3;
      state.allocation.lastError = null;
    },
  },
});

export const {
  setSelectedTier,
  setHitRates,
  setCacheConfig,
  setCacheAddresses,
  stepCache,
  setCacheStepIndex,
  setCacheAutoPlaying,
  resetCacheSim,
  setPagingConfig,
  setVirtualAddresses,
  stepPaging,
  setPagingStepIndex,
  setPagingAutoPlaying,
  resetPagingSim,
  setAllocationStrategy,
  allocateRamBlock,
  freeRamBlock,
  compactRamBlocks,
  loadRamPreset,
  resetRamBlocks,
} = memorySlice.actions;

export default memorySlice.reducer;
