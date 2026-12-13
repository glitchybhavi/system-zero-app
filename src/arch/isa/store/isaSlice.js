import { createSlice } from '@reduxjs/toolkit';

export const OPCODES = [
  { name: 'AND', bin: '000', desc: 'Bitwise AND memory with AC' },
  { name: 'ADD', bin: '001', desc: 'Add memory word to AC' },
  { name: 'LDA', bin: '010', desc: 'Load AC from memory' },
  { name: 'STA', bin: '011', desc: 'Store AC to memory' },
  { name: 'BUN', bin: '100', desc: 'Branch unconditionally' },
  { name: 'BSA', bin: '101', desc: 'Branch and save return address' },
  { name: 'ISZ', bin: '110', desc: 'Increment memory and skip if zero' },
  { name: 'SYS', bin: '111', desc: 'Register / I-O system operation' },
];

const compute16Bit = (mode, opBin, address) => {
  const addrInt = parseInt(address, 16) || 0;
  const addrBin = (addrInt & 0xfff).toString(2).padStart(12, '0');
  return `${mode}${opBin}${addrBin}`;
};

const initialInstruction = {
  mode: '0',
  opcode: 'ADD',
  opBin: '001',
  address: '0x08A',
  desc: 'Add memory word to AC',
  full16Bit: compute16Bit('0', '001', '0x08A'),
};

const initialState = {
  instruction: initialInstruction,
  cycle: {
    currentStep: 0,
    isAutoPlaying: false,
  },
  control: {
    b14: 0,
    b13: 0,
    b12: 1, // '001' -> ADD (D1)
  },
  datapath: {
    acVal: 14,
    drVal: 8,
    operation: 'ADD',
    isExecuting: false,
    lastResult: null,
  },
};

export const isaSlice = createSlice({
  name: 'isa',
  initialState,
  reducers: {
    // Instruction Format Actions
    setInstruction: (state, action) => {
      const { mode, opcode, address } = action.payload;
      const foundOp = OPCODES.find((op) => op.name === opcode) || OPCODES[1];
      state.instruction = {
        mode: mode ?? state.instruction.mode,
        opcode: foundOp.name,
        opBin: foundOp.bin,
        address: address ?? state.instruction.address,
        desc: foundOp.desc,
        full16Bit: compute16Bit(
          mode ?? state.instruction.mode,
          foundOp.bin,
          address ?? state.instruction.address
        ),
      };
      // Keep control bits in sync with selected opcode
      state.control.b14 = parseInt(foundOp.bin[0], 10);
      state.control.b13 = parseInt(foundOp.bin[1], 10);
      state.control.b12 = parseInt(foundOp.bin[2], 10);
    },

    // Cycle Stepping Actions
    stepCycle: (state) => {
      state.cycle.currentStep = (state.cycle.currentStep + 1) % 4;
    },
    setCycleStep: (state, action) => {
      state.cycle.currentStep = action.payload % 4;
    },
    resetCycle: (state) => {
      state.cycle.currentStep = 0;
      state.cycle.isAutoPlaying = false;
    },
    setAutoPlaying: (state, action) => {
      state.cycle.isAutoPlaying = action.payload;
    },

    // Control Unit Decoder Actions
    setControlBit: (state, action) => {
      const { bit, value } = action.payload; // bit: 14 | 13 | 12
      if (bit === 14) state.control.b14 = value;
      if (bit === 13) state.control.b13 = value;
      if (bit === 12) state.control.b12 = value;

      const bits = `${state.control.b14}${state.control.b13}${state.control.b12}`;
      const foundOp = OPCODES.find((op) => op.bin === bits);
      if (foundOp) {
        state.instruction.opcode = foundOp.name;
        state.instruction.opBin = foundOp.bin;
        state.instruction.desc = foundOp.desc;
        state.instruction.full16Bit = compute16Bit(
          state.instruction.mode,
          foundOp.bin,
          state.instruction.address
        );
      }
    },
    setControlOpcodePreset: (state, action) => {
      const bits = action.payload; // e.g. '001'
      state.control.b14 = parseInt(bits[0], 10);
      state.control.b13 = parseInt(bits[1], 10);
      state.control.b12 = parseInt(bits[2], 10);

      const foundOp = OPCODES.find((op) => op.bin === bits);
      if (foundOp) {
        state.instruction.opcode = foundOp.name;
        state.instruction.opBin = foundOp.bin;
        state.instruction.desc = foundOp.desc;
        state.instruction.full16Bit = compute16Bit(
          state.instruction.mode,
          foundOp.bin,
          state.instruction.address
        );
      }
    },

    // Datapath Actions
    setDatapathOperands: (state, action) => {
      const { acVal, drVal } = action.payload;
      if (acVal !== undefined) state.datapath.acVal = acVal;
      if (drVal !== undefined) state.datapath.drVal = drVal;
    },
    setDatapathOperation: (state, action) => {
      state.datapath.operation = action.payload;
    },
    setDatapathExecuting: (state, action) => {
      state.datapath.isExecuting = action.payload;
    },
    commitDatapathResult: (state, action) => {
      state.datapath.acVal = action.payload.res;
      state.datapath.lastResult = action.payload;
      state.datapath.isExecuting = false;
    },
    resetDatapath: (state) => {
      state.datapath.acVal = 14;
      state.datapath.drVal = 8;
      state.datapath.operation = 'ADD';
      state.datapath.lastResult = null;
      state.datapath.isExecuting = false;
    },
  },
});

export const {
  setInstruction,
  stepCycle,
  setCycleStep,
  resetCycle,
  setAutoPlaying,
  setControlBit,
  setControlOpcodePreset,
  setDatapathOperands,
  setDatapathOperation,
  setDatapathExecuting,
  commitDatapathResult,
  resetDatapath,
} = isaSlice.actions;

export default isaSlice.reducer;
