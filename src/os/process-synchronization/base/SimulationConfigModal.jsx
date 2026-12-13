import { useState, useContext, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Check, X } from 'lucide-react';
import { applyConfig } from '../store/configSlice';
import { SyncUIContext } from '../context/SyncUIContext';

export default function SimulationConfigModal({ mode }) {
  const syncUI = useContext(SyncUIContext);
  const dispatch = useDispatch();

  const currentBalance = useSelector((state) => state.config?.initialBalance ?? state.raceCondition?.initialBalance ?? 100);
  const currentStep = useSelector((state) => state.config?.incrementValue ?? state.raceCondition?.incrementValue ?? 10);
  const currentThreads = useSelector((state) => state.config?.threadCount ?? 3);
  const currentPermits = useSelector((state) => state.config?.initialSemaphore ?? 2);
  const currentProducers = useSelector((state) => state.config?.producerCount ?? 2);
  const currentConsumers = useSelector((state) => state.config?.consumerCount ?? 1);
  const currentBufferSize = useSelector((state) => state.config?.bufferSize ?? 3);
  const currentReaders = useSelector((state) => state.config?.readerCount ?? 2);
  const currentWriters = useSelector((state) => state.config?.writerCount ?? 1);

  const [guide, setGuide] = useState(false);
  const [balance, setBalance] = useState(String(currentBalance));
  const [step, setStep] = useState(String(currentStep));
  const [threads, setThreads] = useState(currentThreads);
  const [permits, setPermits] = useState(currentPermits);
  const [producers, setProducers] = useState(currentProducers);
  const [consumers, setConsumers] = useState(currentConsumers);
  const [bufferSize, setBufferSize] = useState(currentBufferSize);
  const [readers, setReaders] = useState(currentReaders);
  const [writers, setWriters] = useState(currentWriters);
  const [error, setError] = useState('');
  const [errorField, setErrorField] = useState('');

  useEffect(() => {
    if (syncUI?.isConfigOpen) {
      setGuide(syncUI.showGuide ?? false);
      setBalance(String(currentBalance));
      setStep(String(currentStep));
      setThreads(currentThreads);
      setPermits(currentPermits);
      setProducers(currentProducers);
      setConsumers(currentConsumers);
      setBufferSize(currentBufferSize);
      setReaders(currentReaders);
      setWriters(currentWriters);
      setError('');
      setErrorField('');
    }
  }, [syncUI?.isConfigOpen, syncUI?.showGuide, currentBalance, currentStep, currentThreads, currentPermits, currentProducers, currentConsumers, currentBufferSize, currentReaders, currentWriters]);

  function handleClose() {
    setError('');
    setErrorField('');
    syncUI?.setIsConfigOpen(false);
  }

  useEffect(() => {
    if (!syncUI?.isConfigOpen) return;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        handleClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [syncUI?.isConfigOpen]);

  if (!syncUI) {
    return null;
  }

  if (!syncUI.isConfigOpen) {
    return null;
  }

  function isInteger(str) {
    const trimmed = str.trim();
    if (trimmed === '') {
      return false;
    }
    return /^-?\d+$/.test(trimmed);
  }

  function handleSubmit(e) {
    e.preventDefault();

    if (mode === 'producer-consumer') {
      setError('');
      setErrorField('');
      dispatch(
        applyConfig({
          initialBalance: currentBalance,
          incrementValue: currentStep,
          producerCount: producers,
          consumerCount: consumers,
          bufferSize: bufferSize,
        })
      );
      syncUI.setShowGuide(guide);
      syncUI.setIsConfigOpen(false);
      return;
    }

    if (!isInteger(balance)) {
      setError('Enter a valid number');
      setErrorField('balance');
      return;
    }

    const balNum = Number(balance);
    if (balNum < 0) {
      setError('Initial balance cannot be negative.');
      setErrorField('balance');
      return;
    }

    if (balNum > 10000) {
      setError('Initial balance cannot exceed 10000.');
      setErrorField('balance');
      return;
    }

    if (!isInteger(step)) {
      setError('Enter a valid number');
      setErrorField('step');
      return;
    }

    const stepNum = Number(step);
    if (stepNum <= 0) {
      setError('Increment value must be greater than 0.');
      setErrorField('step');
      return;
    }

    setError('');
    setErrorField('');
    const payload = {
      initialBalance: balNum,
      incrementValue: stepNum,
    };
    if (mode === 'mutex' || mode === 'semaphore') {
      payload.threadCount = threads;
    }
    if (mode === 'semaphore') {
      payload.initialSemaphore = permits;
    }
    if (mode === 'readers-writers') {
      payload.readerCount = readers;
      payload.writerCount = writers;
    }
    dispatch(applyConfig(payload));
    syncUI.setShowGuide(guide);
    syncUI.setIsConfigOpen(false);
  }

  function handleReset() {
    setBalance('100');
    setStep('10');
    setThreads(3);
    setPermits(2);
    setProducers(2);
    setConsumers(1);
    setBufferSize(3);
    setReaders(2);
    setWriters(1);
    setError('');
    setErrorField('');
    setGuide(false);
  }


  let errorDisplay = null;
  if (error !== '') {
    errorDisplay = (
      <div className="modal-error-message">
        {error}
      </div>
    );
  }

  let balanceClass = 'modal-text-input';
  if (errorField === 'balance') {
    balanceClass = 'modal-text-input has-error';
  }

  let stepClass = 'modal-text-input';
  if (errorField === 'step') {
    stepClass = 'modal-text-input has-error';
  }

  let formFields = null;
  if (mode === 'producer-consumer') {
    const producerButtons = [];
    const producerChoices = [1, 2];
    for (let i = 0; i < producerChoices.length; i++) {
      const count = producerChoices[i];
      let btnClass = 'segmented-btn';
      if (producers === count) {
        btnClass = 'segmented-btn active';
      }
      let suffix = 'Producer';
      if (count > 1) {
        suffix = 'Producers';
      }
      producerButtons.push(
        <button
          key={count}
          type="button"
          className={btnClass}
          onClick={() => setProducers(count)}
        >
          {count} {suffix}
        </button>
      );
    }

    const consumerButtons = [];
    const consumerChoices = [1, 2];
    for (let i = 0; i < consumerChoices.length; i++) {
      const count = consumerChoices[i];
      let btnClass = 'segmented-btn';
      if (consumers === count) {
        btnClass = 'segmented-btn active';
      }
      let suffix = 'Consumer';
      if (count > 1) {
        suffix = 'Consumers';
      }
      consumerButtons.push(
        <button
          key={count}
          type="button"
          className={btnClass}
          onClick={() => setConsumers(count)}
        >
          {count} {suffix}
        </button>
      );
    }

    const bufferButtons = [];
    const bufferChoices = [2, 3, 4];
    for (let i = 0; i < bufferChoices.length; i++) {
      const size = bufferChoices[i];
      let btnClass = 'segmented-btn';
      if (bufferSize === size) {
        btnClass = 'segmented-btn active';
      }
      bufferButtons.push(
        <button
          key={size}
          type="button"
          className={btnClass}
          onClick={() => setBufferSize(size)}
        >
          {size} Slots
        </button>
      );
    }

    formFields = (
      <>
        <div className="modal-field-group">
          <label className="modal-field-label">
            Producers (P0 – P{producers - 1})
          </label>
          <div className="segmented-control">{producerButtons}</div>
        </div>

        <div className="modal-field-group">
          <label className="modal-field-label">
            Consumers (C0 – C{consumers - 1})
          </label>
          <div className="segmented-control">{consumerButtons}</div>
        </div>

        <div className="modal-field-group">
          <label className="modal-field-label">
            Buffer Capacity (Slots)
          </label>
          <div className="segmented-control">{bufferButtons}</div>
        </div>
      </>
    );
  } else {
    let rwControls = null;
    if (mode === 'readers-writers') {
      function buildCountButtons(choices, activeVal, onSelect, singular, plural) {
        const items = [];
        for (let i = 0; i < choices.length; i++) {
          const count = choices[i];
          let btnClass = 'segmented-btn';
          if (activeVal === count) {
            btnClass = 'segmented-btn active';
          }
          let unitLabel = singular;
          if (count > 1) {
            unitLabel = plural;
          }
          items.push(
            <button
              key={count}
              type="button"
              className={btnClass}
              onClick={() => onSelect(count)}
            >
              {count} {unitLabel}
            </button>
          );
        }
        return items;
      }

      const readerButtons = buildCountButtons([2, 3], readers, setReaders, 'Reader', 'Readers');
      const writerButtons = buildCountButtons([1, 2], writers, setWriters, 'Writer', 'Writers');

      rwControls = (
        <>
          <div className="modal-field-group">
            <label className="modal-field-label">
              Readers (R0 – R{readers - 1})
            </label>
            <div className="segmented-control">{readerButtons}</div>
          </div>

          <div className="modal-field-group">
            <label className="modal-field-label">
              Writers (W0 – W{writers - 1})
            </label>
            <div className="segmented-control">{writerButtons}</div>
          </div>
        </>
      );
    }

    formFields = (
      <>
        <div className="modal-field-group">
          <label className="modal-field-label">
            Initial Vault Balance (₹)
          </label>
          <input
            type="text"
            inputMode="numeric"
            className={balanceClass}
            value={balance}
            onChange={(e) => {
              setBalance(e.target.value);
              if (errorField === 'balance') {
                setError('');
                setErrorField('');
              }
            }}
          />
        </div>

        <div className="modal-field-group">
          <label className="modal-field-label">
            Increment Amount per Step (₹)
          </label>
          <input
            type="text"
            inputMode="numeric"
            className={stepClass}
            value={step}
            onChange={(e) => {
              setStep(e.target.value);
              if (errorField === 'step') {
                setError('');
                setErrorField('');
              }
            }}
          />
        </div>

        {(mode === 'mutex' || mode === 'semaphore') && (
          <div className="modal-field-group">
            <label className="modal-field-label">
              Thread Count (P0 – P{threads - 1})
            </label>
            <div className="segmented-control">
              {[2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`segmented-btn ${threads === n ? 'active' : ''}`}
                  onClick={() => setThreads(n)}
                >
                  {n} Threads
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'semaphore' && (
          <div className="modal-field-group">
            <label className="modal-field-label">
              Initial Semaphore Permits (S)
            </label>
            <div className="segmented-control">
              {[1, 2, 3].map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`segmented-btn ${permits === p ? 'active' : ''}`}
                  onClick={() => setPermits(p)}
                >
                  S = {p}
                </button>
              ))}
            </div>
          </div>
        )}

        {rwControls}
      </>
    );
  }

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div className="modal-card modal-config-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-config-header">
          <h2 className="modal-title">Simulation Configurations</h2>
          <button
            type="button"
            className="modal-config-close"
            onClick={handleClose}
            aria-label="Close simulation configurations"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {errorDisplay}
          {formFields}

          <label htmlFor="guideToggle" className="modal-checkbox-label-wrap">
            <input
              type="checkbox"
              id="guideToggle"
              checked={guide}
              onChange={(e) => setGuide(e.target.checked)}
              className="modal-hidden-checkbox"
            />
            <span className={`modal-checkbox-box ${guide ? 'checked' : ''}`}>
              {guide && <Check size={12} strokeWidth={3.5} className="modal-check-icon" />}
            </span>
            <span className={`modal-checkbox-text ${guide ? 'active' : ''}`}>
              Guided Text Assist
            </span>
          </label>

          <div className="modal-btn-actions">
            <button
              type="button"
              className="modal-btn-secondary"
              onClick={handleReset}
            >
              Reset
            </button>
            <button
              type="submit"
              className="modal-config-apply-btn"
            >
              Apply
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
