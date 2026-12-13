import { useState, useEffect } from 'react';

const COMPACT_LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 500px)';
const PHONE_PORTRAIT_QUERY = '(orientation: portrait) and (max-width: 900px)';

function getMatches(query) {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia(query).matches;
}

export function triggerHaptic(enabled) {
  if (!enabled) {
    return;
  }
  if (typeof navigator !== 'undefined') {
    navigator.vibrate?.(12); //12ms haptic vibration, ?. prevents crashes on IOS/desktop browsers or devices that don't support vibrations
  }
}

export default function useCompactLandscape() {
  const [isCompactLandscape, setIsCompactLandscape] = useState(function () {
    return getMatches(COMPACT_LANDSCAPE_QUERY);
  });
  const [isPhonePortrait, setIsPhonePortrait] = useState(function () {
    return getMatches(PHONE_PORTRAIT_QUERY);
  });

  useEffect(function () {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }

    const landscapeMedia = window.matchMedia(COMPACT_LANDSCAPE_QUERY);
    const portraitMedia = window.matchMedia(PHONE_PORTRAIT_QUERY);

    function handleChange() {
      setIsCompactLandscape(landscapeMedia.matches);
      setIsPhonePortrait(portraitMedia.matches);
    }

    handleChange();
    landscapeMedia.addEventListener('change', handleChange);
    portraitMedia.addEventListener('change', handleChange);

    return function () {
      landscapeMedia.removeEventListener('change', handleChange);
      portraitMedia.removeEventListener('change', handleChange);
    };
  }, []);

  return {
    isCompactLandscape,
    isPhonePortrait,
  };
}
