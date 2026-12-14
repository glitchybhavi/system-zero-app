import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import raceConditionReducer, {
  stepProcess,
  resetSim,
} from '../store/raceConditionSlice';
import configReducer, { applyConfig } from '../store/configSlice';
import { SyncUIContext } from '../context/SyncUIContext';
import SimulationConfigModal from '../base/SimulationConfigModal';

describe('raceConditionSlice Redux reducer', () => {
  it('reproduces the lost update race condition when P0 and P1 interleave', () => {
    // Both processes read the same balance (100) before either writes back
    let state = raceConditionReducer(undefined, stepProcess(0)); // P0 reads 100
    state = raceConditionReducer(state, stepProcess(1));         // P1 reads 100
    state = raceConditionReducer(state, stepProcess(0));         // P0 computes 110
    state = raceConditionReducer(state, stepProcess(1));         // P1 computes 110
    state = raceConditionReducer(state, stepProcess(0));         // P0 writes 110
    state = raceConditionReducer(state, stepProcess(1));         // P1 overwrites 110

    expect(state.balance).toBe(110);
    expect(state.expectedBalance).toBe(120);
  });

  it('applies new config values and resets simulation state cleanly', () => {
    let state = raceConditionReducer(
      undefined,
      applyConfig({ initialBalance: 250, incrementValue: 25 })
    );

    expect(state.balance).toBe(250);
    expect(state.incrementValue).toBe(25);

    // Run P0 sequentially through read -> add -> write
    state = raceConditionReducer(state, stepProcess(0));
    state = raceConditionReducer(state, stepProcess(0));
    state = raceConditionReducer(state, stepProcess(0));
    expect(state.balance).toBe(275);

    state = raceConditionReducer(state, resetSim());
    expect(state.balance).toBe(250);
    expect(state.count).toBe(0);
  });
});

describe('SimulationConfigModal controlled form', () => {
  it('validates balance input and dispatches valid config to Redux', () => {
    const store = configureStore({
      reducer: {
        config: configReducer,
        raceCondition: raceConditionReducer,
      },
    });
    const setIsConfigOpen = vi.fn();
    const setShowGuide = vi.fn();

    render(
      <Provider store={store}>
        <SyncUIContext.Provider
          value={{
            isConfigOpen: true,
            setIsConfigOpen,
            showGuide: false,
            setShowGuide,
          }}
        >
          <SimulationConfigModal mode="race-condition" />
        </SyncUIContext.Provider>
      </Provider>
    );

    const [balanceInput, stepInput] = screen.getAllByRole('textbox');

    // Invalid negative balance shows error and does not close modal
    fireEvent.change(balanceInput, { target: { value: '-50' } });
    fireEvent.click(screen.getByRole('button', { name: /apply/i }));
    expect(screen.getByText(/cannot be negative/i)).toBeInTheDocument();
    expect(setIsConfigOpen).not.toHaveBeenCalled();

    // Valid inputs update Redux store and close modal
    fireEvent.change(balanceInput, { target: { value: '500' } });
    fireEvent.change(stepInput, { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: /apply/i }));

    expect(store.getState().config.initialBalance).toBe(500);
    expect(store.getState().config.incrementValue).toBe(50);
    expect(store.getState().raceCondition.balance).toBe(500);
    expect(setIsConfigOpen).toHaveBeenCalledWith(false);
  });
});
