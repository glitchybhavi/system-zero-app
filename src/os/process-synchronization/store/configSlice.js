import { createSlice } from '@reduxjs/toolkit';
import {
  INITIAL_BALANCE,
  INCREMENT_VALUE,
  INITIAL_SEMAPHORE,
  INITIAL_BUFFER_SIZE,
  INITIAL_PRODUCER_COUNT,
  INITIAL_CONSUMER_COUNT,
  INITIAL_READER_COUNT,
  INITIAL_WRITER_COUNT,
} from '../base/utils';

const initialState = {
  initialBalance: INITIAL_BALANCE,
  incrementValue: INCREMENT_VALUE,
  threadCount: 3,
  initialSemaphore: INITIAL_SEMAPHORE,
  bufferSize: INITIAL_BUFFER_SIZE,
  producerCount: INITIAL_PRODUCER_COUNT,
  consumerCount: INITIAL_CONSUMER_COUNT,
  readerCount: INITIAL_READER_COUNT,
  writerCount: INITIAL_WRITER_COUNT,
  configVersion: 0,
};

export const configSlice = createSlice({
  name: 'config',
  initialState,
  reducers: {
    applyConfig: (state, action) => {
      state.initialBalance = action.payload.initialBalance;
      state.incrementValue = action.payload.incrementValue;
      if (action.payload.threadCount !== undefined) {
        state.threadCount = action.payload.threadCount;
      }
      if (action.payload.initialSemaphore !== undefined) {
        state.initialSemaphore = action.payload.initialSemaphore;
      }
      if (action.payload.bufferSize !== undefined) {
        state.bufferSize = action.payload.bufferSize;
      }
      if (action.payload.producerCount !== undefined) {
        state.producerCount = action.payload.producerCount;
      }
      if (action.payload.consumerCount !== undefined) {
        state.consumerCount = action.payload.consumerCount;
      }
      if (action.payload.readerCount !== undefined) {
        state.readerCount = action.payload.readerCount;
      }
      if (action.payload.writerCount !== undefined) {
        state.writerCount = action.payload.writerCount;
      }
      state.configVersion += 1;
    },
    resetConfig: (state) => {
      state.initialBalance = INITIAL_BALANCE;
      state.incrementValue = INCREMENT_VALUE;
      state.threadCount = 3;
      state.initialSemaphore = INITIAL_SEMAPHORE;
      state.bufferSize = INITIAL_BUFFER_SIZE;
      state.producerCount = INITIAL_PRODUCER_COUNT;
      state.consumerCount = INITIAL_CONSUMER_COUNT;
      state.readerCount = INITIAL_READER_COUNT;
      state.writerCount = INITIAL_WRITER_COUNT;
      state.configVersion += 1;
    },
  },
});

export const { applyConfig, resetConfig } = configSlice.actions;

export default configSlice.reducer;
