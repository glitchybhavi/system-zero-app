import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import processReducer from '../store/processSlice';
import { ProcessSandboxProvider } from '../sandbox/state/ProcessSandboxContext';
import ProcessSpawner from '../sandbox/components/ProcessSpawner';
import KnowledgeQuiz from '../components/KnowledgeQuiz';
import { ProgressProvider } from '../context/ProgressContext';

describe('ProcessSpawner controlled form validation', () => {
  it('shows validation error when process name is emptied and spawns when valid', () => {
    render(
      <ProcessSandboxProvider>
        <ProcessSpawner />
      </ProcessSandboxProvider>
    );

    const nameInput = screen.getByLabelText(/process name/i);
    fireEvent.change(nameInput, { target: { value: '' } });
    fireEvent.blur(nameInput);

    expect(screen.getByRole('alert')).toHaveTextContent(/process name is required/i);

    fireEvent.change(nameInput, { target: { value: 'Sensor_Worker' } });
    fireEvent.click(screen.getByRole('button', { name: /spawn process/i }));

    expect(screen.getByRole('status')).toHaveTextContent(/sensor_worker/i);
  });
});

describe('KnowledgeQuiz REST API async states', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function renderQuiz() {
    const store = configureStore({
      reducer: { processManagement: processReducer },
    });
    return render(
      <Provider store={store}>
        <ProgressProvider>
          <KnowledgeQuiz />
        </ProgressProvider>
      </Provider>
    );
  }

  it('displays loading indicator then renders fetched questions', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              {
                id: 'q1',
                topic: 'PCB',
                question: 'What stores CPU registers during a context switch?',
                options: [
                  { id: 'a', text: 'PCB', isCorrect: true, explanation: 'Correct' },
                  { id: 'b', text: 'GPU', isCorrect: false, explanation: 'Wrong' },
                ],
              },
            ]),
        })
      )
    );

    renderQuiz();
    expect(screen.getByText(/fetching diagnostic questions/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/what stores cpu registers/i)).toBeInTheDocument();
    });
  });

  it('renders error alert and allows fallback when API fails', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('API unreachable'))));

    renderQuiz();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/api unreachable/i);
    });

    fireEvent.click(screen.getByRole('button', { name: /load offline questions/i }));
    expect(screen.getByText(/questions: 12/i)).toBeInTheDocument();
  });

  it('supports topic filtering, empty state, and POST grading via REST API', async () => {
    const fetchMock = vi.fn((url, options) => {
      if (options?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              score: 1,
              total: 1,
              passingScore: 1,
              isPassed: true,
            }),
        });
      }

      if (String(url).includes('topic=Process+Concept')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              {
                id: 'fe_1',
                topic: 'Process Concept',
                question: 'Why isolate virtual memory?',
                options: [
                  { id: 'a', text: 'Isolation', isCorrect: true, explanation: 'Isolated' },
                  { id: 'b', text: 'Clock speed', isCorrect: false, explanation: 'Wrong' },
                ],
              },
            ]),
        });
      }

      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve([]),
      });
    });

    vi.stubGlobal('fetch', fetchMock);
    renderQuiz();

    await waitFor(() => {
      expect(screen.getByText(/no diagnostic questions available/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/topic filter/i), {
      target: { value: 'Process Concept' },
    });

    await waitFor(() => {
      expect(screen.getByText(/why isolate virtual memory/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/isolation/i));
    fireEvent.click(screen.getByRole('button', { name: /submit quiz/i }));
    fireEvent.click(screen.getByRole('button', { name: /yes, grade my quiz/i }));

    await waitFor(() => {
      expect(screen.getByText(/score: 1 \/ 1/i)).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/quiz',
      expect.objectContaining({ method: 'POST' })
    );
  });
});
