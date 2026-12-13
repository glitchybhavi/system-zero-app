import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import processReducer from '../store/processSlice';
import PMAccessibilityToolbar from '../components/PMAccessibilityToolbar';

function renderToolbar() {
  const store = configureStore({
    reducer: {
      processManagement: processReducer,
    },
  });

  return render(
    <Provider store={store}>
      <PMAccessibilityToolbar />
    </Provider>
  );
}

describe('PMAccessibilityToolbar (mygov.in-style controls)', () => {
  beforeEach(() => {
    document.documentElement.className = '';
    document.documentElement.style.fontSize = '';
  });

  it('opens dialog, adjusts font size, toggles high contrast, and resets cleanly', () => {
    renderToolbar();

    fireEvent.click(screen.getByRole('button', { name: /accessibility options/i }));
    expect(screen.getByRole('dialog', { name: /accessibility controls/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /increase text size/i }));
    expect(document.documentElement.style.fontSize).toBe('110%');

    fireEvent.click(screen.getByRole('button', { name: /high contrast/i }));
    expect(document.documentElement.classList.contains('pm-a11y-high-contrast')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /reset accessibility/i }));
    expect(document.documentElement.style.fontSize).toBe('100%');
    expect(document.documentElement.classList.contains('pm-a11y-high-contrast')).toBe(false);
  });
});
