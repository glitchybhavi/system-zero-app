import { createSlice } from '@reduxjs/toolkit';
import { INITIAL_BALANCE, INCREMENT_VALUE, INITIAL_SEMAPHORE } from '../base/utils';

const initialState = {
  initialBalance: INITIAL_BALANCE,
  incrementValue: INCREMENT_VALUE,
  threadCount: 3,
  initialSemaphore: INITIAL_SEMAPHORE,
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
      state.configVersion += 1;
    },
    resetConfig: (state) => {
      state.initialBalance = INITIAL_BALANCE;
      state.incrementValue = INCREMENT_VALUE;
      state.threadCount = 3;
      state.initialSemaphore = INITIAL_SEMAPHORE;
      state.configVersion += 1;
    },
  },
});

export const { applyConfig, resetConfig } = configSlice.actions;

export default configSlice.reducer;
