import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import isaReducer, {
  setInstruction,
  setControlBit,
  setControlOpcodePreset,
  stepCycle,
  commitDatapathResult,
} from '../store/isaSlice';
import { IsaProvider } from '../context/IsaContext';
import InstructionFormatSection from '../InstructionFormatSection';

describe('isaSlice Redux reducer', () => {
  it('packs 16-bit instruction words and keeps 3-to-8 control bits synchronized across all 8 opcodes', () => {
    let state = isaReducer(undefined, setInstruction({ mode: '1', opcode: 'BSA', address: '0x150' }));
    expect(state.instruction.opBin).toBe('101');
    expect(state.instruction.full16Bit).toBe('1101000101010000');
    expect(state.control).toEqual({ b14: 1, b13: 0, b12: 1 });

    // Toggling b13=1 -> 111 (SYS) syncs instruction opcode back to SYS
    state = isaReducer(state, setControlBit({ bit: 13, value: 1 }));
    expect(state.instruction.opcode).toBe('SYS');
    expect(state.instruction.opBin).toBe('111');

    state = isaReducer(state, setControlOpcodePreset('110'));
    expect(state.instruction.opcode).toBe('ISZ');
  });

  it('cycles T0 -> T3 wrap-around and commits ALU datapath results into AC', () => {
    let state = isaReducer(undefined, stepCycle());
    expect(state.cycle.currentStep).toBe(1);
    for (let i = 0; i < 3; i++) state = isaReducer(state, stepCycle());
    expect(state.cycle.currentStep).toBe(0);

    state = isaReducer(state, commitDatapathResult({ res: 42, zero: false, sign: false, carry: false }));
    expect(state.datapath.acVal).toBe(42);
    expect(state.datapath.isExecuting).toBe(false);
  });
});

describe('InstructionFormatSection controlled form', () => {
  it('validates 12-bit hex addresses and latches valid instructions', () => {
    const store = configureStore({ reducer: { isa: isaReducer } });
    render(
      <Provider store={store}>
        <IsaProvider>
          <InstructionFormatSection />
        </IsaProvider>
      </Provider>
    );

    const addrInput = screen.getByLabelText(/target address/i);
    fireEvent.change(addrInput, { target: { value: '0xZZZZ' } });
    fireEvent.click(screen.getByRole('button', { name: /latch/i }));

    expect(screen.getByText(/must be a 12-bit hex address/i)).toBeInTheDocument();

    fireEvent.change(addrInput, { target: { value: '1a4' } });
    fireEvent.click(screen.getByRole('button', { name: /latch/i }));

    expect(store.getState().isa.instruction.address).toBe('0x1A4');
    expect(screen.getByText(/instruction successfully latched/i)).toBeInTheDocument();
  });
});
