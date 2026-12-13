import { useState, useEffect } from 'react';

/**
 * Debounces rapidly changing values (e.g. search queries) for smooth UI filtering.
 */
export function useDebounce(value, delayMs = 250) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}

/**
 * Drives step-by-step simulator auto-play and stops automatically at the end.
 */
export function useMemoryAutoPlay({ isPlaying, stepIndex, maxIndex, intervalMs, onStep, onStop }) {
  useEffect(() => {
    if (!isPlaying) return undefined;
    if (stepIndex >= maxIndex) {
      onStop();
      return undefined;
    }

    const timer = setTimeout(() => {
      onStep();
    }, intervalMs);

    return () => clearTimeout(timer);
  }, [isPlaying, stepIndex, maxIndex, intervalMs, onStep, onStop]);
}
