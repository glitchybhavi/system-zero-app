import { createSlice } from '@reduxjs/toolkit';
import { THREAD_COLORS, INITIAL_BALANCE, INCREMENT_VALUE } from '../base/utils';
import { applyConfig } from './configSlice';

const initialState = {
  initialBalance: INITIAL_BALANCE,
  incrementValue: INCREMENT_VALUE,
  balance: INITIAL_BALANCE,
  expectedBalance: INITIAL_BALANCE,
  count: 0,
  speed: 1,
  mode: 'manual',
  flag: [false, false],
  turn: 0,
  processes: [
    { id: 0, track: 0, line: 1, local: null, loadedBalance: null, status: 'ready', color: THREAD_COLORS[0] },
    { id: 1, track: 1, line: 1, local: null, loadedBalance: null, status: 'ready', color: THREAD_COLORS[1] },
  ],
};

export const raceConditionSlice = createSlice({
  name: 'raceCondition',
  initialState,
  reducers: {
    setMode: (state, action) => {
      state.mode = action.payload;
    },
    setSpeed: (state, action) => {
      state.speed = action.payload;
    },
    stepProcess: (state, action) => {
      const track = action.payload;
      const p = state.processes[track];
      const nextLine = p.line + 1;

      if (nextLine === 2) {
        p.line = 2;
        p.local = state.balance;
        p.loadedBalance = state.balance;
        p.status = 'in-bay';
      } else if (nextLine === 3) {
        p.line = 3;
        p.local = p.local + state.incrementValue;
      } else if (nextLine === 4) {
        state.balance = p.local;
        state.count = state.count + 1;
        state.expectedBalance = state.initialBalance + state.count * state.incrementValue;
        p.line = 4;
      } else if (nextLine === 5) {
        p.id = p.id + 2;
        p.line = 1;
        p.local = null;
        p.loadedBalance = null;
        p.status = 'spawning';
        p.color = THREAD_COLORS[p.id % THREAD_COLORS.length];
      }
    },
    readyProcess: (state, action) => {
      const track = action.payload;
      if (state.processes[track]) {
        state.processes[track].status = 'ready';
      }
    },
    setFlag: (state, action) => {
      state.flag[action.payload.track] = action.payload.value;
    },
    setTurn: (state, action) => {
      state.turn = action.payload;
    },
    resetSim: (state) => {
      state.balance = state.initialBalance;
      state.expectedBalance = state.initialBalance;
      state.count = 0;
      state.flag = [false, false];
      state.turn = 0;
      state.processes = [
        { id: 0, track: 0, line: 1, local: null, loadedBalance: null, status: 'ready', color: THREAD_COLORS[0] },
        { id: 1, track: 1, line: 1, local: null, loadedBalance: null, status: 'ready', color: THREAD_COLORS[1] },
      ];
    },
  },
  extraReducers: (builder) => {
    builder.addCase(applyConfig, (state, action) => {
      state.initialBalance = action.payload.initialBalance;
      state.incrementValue = action.payload.incrementValue;
      state.balance = action.payload.initialBalance;
      state.expectedBalance = action.payload.initialBalance;
      state.count = 0;
      state.flag = [false, false];
      state.turn = 0;
      state.processes = [
        { id: 0, track: 0, line: 1, local: null, loadedBalance: null, status: 'ready', color: THREAD_COLORS[0] },
        { id: 1, track: 1, line: 1, local: null, loadedBalance: null, status: 'ready', color: THREAD_COLORS[1] },
      ];
    });
  },
});

export const {
  setMode,
  setSpeed,
  stepProcess,
  readyProcess,
  setFlag,
  setTurn,
  resetSim,
} = raceConditionSlice.actions;

export { applyConfig };

export default raceConditionSlice.reducer;

