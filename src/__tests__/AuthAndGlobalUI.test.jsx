import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { AuthProvider, useAuth } from '../context/AuthContext';
import LoginForm from '../auth/LoginForm';
import PMAccessibilityToolbar from '../os/process-management/components/PMAccessibilityToolbar';
import processReducer from '../os/process-management/store/processSlice';
import NotFound from '../notFound/NotFound';

function AuthStateProbe() {
  const { user, isAuthenticated } = useAuth();
  return (
    <div data-testid="auth-probe">
      {isAuthenticated ? `logged:${user.email}` : 'anon'}
    </div>
  );
}

describe('AuthProvider and LoginForm validation & storage', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('shows validation errors on empty submit and authenticates demo student into sessionStorage when Remember Me is unchecked', async () => {
    render(
      <AuthProvider>
        <LoginForm />
        <AuthStateProbe />
      </AuthProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(screen.getByText(/email is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^student$/i }));
    fireEvent.click(screen.getByLabelText(/remember me/i)); // uncheck
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-probe')).toHaveTextContent('logged:student@systemzero.io');
    });
    expect(localStorage.getItem('system_zero_session')).toBeNull();
    expect(sessionStorage.getItem('system_zero_session')).toContain('student@systemzero.io');
  });

  it('rejects duplicate email registration', async () => {
    render(
      <AuthProvider>
        <LoginForm />
      </AuthProvider>
    );

    fireEvent.click(screen.getByRole('tab', { name: /register/i }));
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Alex Tester' } });
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'student@systemzero.io' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'Password123!' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'Password123!' } });

    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/already exists/i);
    });
  });
});

describe('Global PMAccessibilityToolbar variant="modal" (post-pull)', () => {
  beforeEach(() => {
    document.documentElement.className = '';
    document.documentElement.style.fontSize = '';
  });

  it('opens via toggle-a11y-modal event, toggles contrast & reading aids, and closes on Escape', () => {
    const store = configureStore({
      reducer: { processManagement: processReducer },
    });

    render(
      <Provider store={store}>
        <PMAccessibilityToolbar variant="modal" />
      </Provider>
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent(window, new Event('toggle-a11y-modal'));
    expect(screen.getByRole('dialog', { name: /accessibility controls/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /decrease text size/i }));
    expect(document.documentElement.style.fontSize).toBe('92%');

    fireEvent.click(screen.getByRole('button', { name: /grayscale/i }));
    expect(document.documentElement.classList.contains('pm-a11y-grayscale')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /highlight links/i }));
    expect(document.documentElement.classList.contains('pm-a11y-highlight-links')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /reset accessibility/i }));
    expect(document.documentElement.style.fontSize).toBe('100%');
    expect(document.documentElement.classList.contains('pm-a11y-grayscale')).toBe(false);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('NotFound 404 route fallback', () => {
  it('renders 404 heading and home link', () => {
    window.matchMedia = () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    render(
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter>
            <NotFound />
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    );
    expect(screen.getByRole('link', { name: /return to core/i })).toHaveAttribute('href', '/');
  });
});
