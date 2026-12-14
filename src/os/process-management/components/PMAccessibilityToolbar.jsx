import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Accessibility, X } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import {
  increaseFont,
  decreaseFont,
  resetFont,
  setContrastMode,
  toggleHighlightLinks,
  toggleTextSpacing,
  toggleBigCursor,
  toggleReducedMotion,
  toggleSpeech,
  setA11yAnnouncement,
  resetAccessibility,
} from '../store/processSlice';
import './PMAccessibilityToolbar.css';

const FONT_PERCENTAGES = {
  '-2': '85%',
  '-1': '92%',
  '0': '100%',
  '1': '110%',
  '2': '120%',
  '3': '130%',
};

const DEFAULT_A11Y = {
  fontScale: 0,
  contrastMode: 'default',
  highlightLinks: false,
  textSpacing: false,
  bigCursor: false,
  reducedMotion: false,
  speechEnabled: false,
  announcement: '',
};

export default function PMAccessibilityToolbar({ variant = 'floating' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const speechTimerRef = useRef(null);
  const utteranceRef = useRef(null);
  const dispatch = useDispatch();
  const a11y = useSelector((state) => state.processManagement?.accessibility) || DEFAULT_A11Y;

  const stopSpeech = useCallback(() => {
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    utteranceRef.current = null;
    setIsSpeaking(false);
  }, []);

  const speakNow = useCallback((rawText) => {
    const text = (rawText || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    dispatch(setA11yAnnouncement(text));

    if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      return;
    }

    const synth = window.speechSynthesis;
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
    }

    synth.cancel();
    if (synth.paused) {
      synth.resume();
    }

    // Small delay avoids Chromium dropping speak() immediately after cancel()
    speechTimerRef.current = setTimeout(() => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 1;
      utterance.pitch = 1;

      const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
      const englishVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
      if (englishVoice) {
        utterance.voice = englishVoice;
      }

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        utteranceRef.current = null;
        setIsSpeaking(false);
      };
      utterance.onerror = () => {
        utteranceRef.current = null;
        setIsSpeaking(false);
      };

      utteranceRef.current = utterance;
      synth.speak(utterance);
    }, 30);
  }, [dispatch]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = FONT_PERCENTAGES[String(a11y.fontScale)] || '100%';

    root.classList.toggle('pm-a11y-high-contrast', a11y.contrastMode === 'high-contrast');
    root.classList.toggle('pm-a11y-grayscale', a11y.contrastMode === 'grayscale');
    root.classList.toggle('pm-a11y-inverted', a11y.contrastMode === 'inverted');
    root.classList.toggle('pm-a11y-highlight-links', Boolean(a11y.highlightLinks));
    root.classList.toggle('pm-a11y-text-spacing', Boolean(a11y.textSpacing));
    root.classList.toggle('pm-a11y-big-cursor', Boolean(a11y.bigCursor));
    root.classList.toggle('pm-a11y-reduce-motion', Boolean(a11y.reducedMotion));

    return () => {
      root.style.fontSize = '';
      root.classList.remove(
        'pm-a11y-high-contrast',
        'pm-a11y-grayscale',
        'pm-a11y-inverted',
        'pm-a11y-highlight-links',
        'pm-a11y-text-spacing',
        'pm-a11y-big-cursor',
        'pm-a11y-reduce-motion'
      );
    };
  }, [a11y]);

  // Read focused interactive elements aloud when Voice Mode is enabled
  useEffect(() => {
    if (!a11y.speechEnabled) return;

    const handleFocusIn = (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.closest('.pm-a11y-panel')) return;
      const label =
        target.getAttribute('aria-label') ||
        target.innerText ||
        target.textContent ||
        target.getAttribute('placeholder');
      if (label && label.trim().length > 0 && label.trim().length <= 140) {
        speakNow(label.trim());
      }
    };

    document.addEventListener('focusin', handleFocusIn);
    return () => document.removeEventListener('focusin', handleFocusIn);
  }, [a11y.speechEnabled, speakNow]);

  useEffect(() => () => stopSpeech(), [stopSpeech]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    const handleToggleEvent = () => setIsOpen((prev) => !prev);
    window.addEventListener('keydown', handleKeyDown);
    if (variant === 'modal') {
      window.addEventListener('toggle-a11y-modal', handleToggleEvent);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (variant === 'modal') {
        window.removeEventListener('toggle-a11y-modal', handleToggleEvent);
      }
    };
  }, [isOpen, variant]);

  useEffect(() => {
    if (variant !== 'modal' || !isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, variant]);

  const announce = (text) => {
    dispatch(setA11yAnnouncement(text));
    if (a11y.speechEnabled) {
      speakNow(text);
    }
  };

  const handleToggleVoice = () => {
    const nextEnabled = !a11y.speechEnabled;
    dispatch(toggleSpeech());
    if (nextEnabled) {
      speakNow('Voice assistance enabled. Focus any control or click Read Page to listen.');
    } else {
      stopSpeech();
      dispatch(setA11yAnnouncement('Voice assistance turned off'));
    }
  };

  const handleReadPage = () => {
    if (isSpeaking) {
      stopSpeech();
      return;
    }

    const mainEl = document.querySelector('main') || document.body;
    const heading =
      mainEl?.querySelector('h1, h2')?.textContent?.trim() ||
      document.title ||
      'System Zero';
    const rawContent = Array.from(mainEl?.querySelectorAll('h1, h2, h3, p') || [])
      .map((el) => el.textContent?.trim())
      .filter(Boolean)
      .slice(0, 6)
      .join('. ');

    const summary = rawContent
      ? `${heading}. ${rawContent}`.slice(0, 500)
      : `Current page: ${heading}. Press Tab to move across controls, or Alt plus A to toggle accessibility tools.`;

    speakNow(summary);
  };

  const panelContent = (
    <section
      id="pm-a11y-panel"
      className={variant === 'modal' ? 'pm-a11y-panel pm-a11y-modal-card' : 'pm-a11y-panel'}
      role="dialog"
      aria-modal={variant === 'modal' ? 'true' : undefined}
      aria-label="Accessibility Controls"
      onClick={(e) => e.stopPropagation()}
    >
      <header className="pm-a11y-header">
        <div>
          <h2>Accessibility Tools</h2>
          <p>Display &amp; reading controls (Alt+A)</p>
        </div>
        <button
          type="button"
          className="pm-a11y-close"
          aria-label="Close Accessibility Panel"
          onClick={() => setIsOpen(false)}
        >
          <X size={16} />
        </button>
      </header>

      <div className="pm-a11y-section">
        <span className="pm-a11y-label">
          Text Size ({FONT_PERCENTAGES[String(a11y.fontScale)] || '100%'})
        </span>
        <div className="pm-a11y-row" role="group" aria-label="Text size controls">
          <button
            type="button"
            className="pm-a11y-chip"
            disabled={a11y.fontScale <= -2}
            aria-label="Decrease text size"
            onClick={() => {
              dispatch(decreaseFont());
              announce('Text size decreased');
            }}
          >
            A-
          </button>
          <button
            type="button"
            className={`pm-a11y-chip ${a11y.fontScale === 0 ? 'active' : ''}`}
            aria-label="Reset text size"
            onClick={() => {
              dispatch(resetFont());
              announce('Text size reset to default');
            }}
          >
            A
          </button>
          <button
            type="button"
            className="pm-a11y-chip"
            disabled={a11y.fontScale >= 3}
            aria-label="Increase text size"
            onClick={() => {
              dispatch(increaseFont());
              announce('Text size increased');
            }}
          >
            A+
          </button>
        </div>
      </div>

      <div className="pm-a11y-section">
        <span className="pm-a11y-label">Contrast &amp; Color Adjustments</span>
        <div className="pm-a11y-grid" role="group" aria-label="Contrast modes">
          {[
            { id: 'default', label: 'Default' },
            { id: 'high-contrast', label: 'High Contrast' },
            { id: 'grayscale', label: 'Grayscale' },
            { id: 'inverted', label: 'Invert Colors' },
          ].map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={`pm-a11y-chip ${a11y.contrastMode === mode.id ? 'active' : ''}`}
              aria-pressed={a11y.contrastMode === mode.id}
              onClick={() => {
                dispatch(setContrastMode(mode.id));
                announce(`Contrast mode set to ${mode.label}`);
              }}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      <div className="pm-a11y-section">
        <span className="pm-a11y-label">Reading &amp; Navigation Aids</span>
        <div className="pm-a11y-grid">
          <button
            type="button"
            className={`pm-a11y-chip ${a11y.highlightLinks ? 'active' : ''}`}
            aria-pressed={a11y.highlightLinks}
            onClick={() => {
              dispatch(toggleHighlightLinks());
              announce('Toggled highlight links');
            }}
          >
            Highlight Links
          </button>
          <button
            type="button"
            className={`pm-a11y-chip ${a11y.textSpacing ? 'active' : ''}`}
            aria-pressed={a11y.textSpacing}
            onClick={() => {
              dispatch(toggleTextSpacing());
              announce('Toggled text spacing');
            }}
          >
            Text Spacing
          </button>
          <button
            type="button"
            className={`pm-a11y-chip ${a11y.bigCursor ? 'active' : ''}`}
            aria-pressed={a11y.bigCursor}
            onClick={() => {
              dispatch(toggleBigCursor());
              announce('Toggled large cursor');
            }}
          >
            Big Cursor
          </button>
          <button
            type="button"
            className={`pm-a11y-chip ${a11y.reducedMotion ? 'active' : ''}`}
            aria-pressed={a11y.reducedMotion}
            onClick={() => {
              dispatch(toggleReducedMotion());
              announce('Toggled reduced motion');
            }}
          >
            Reduce Motion
          </button>
        </div>
      </div>

      <div className="pm-a11y-section">
        <span className="pm-a11y-label">Screen Reader / Voice Assist</span>
        <div className="pm-a11y-row">
          <button
            type="button"
            className={`pm-a11y-chip ${a11y.speechEnabled ? 'active' : ''}`}
            aria-pressed={a11y.speechEnabled}
            onClick={handleToggleVoice}
          >
            {a11y.speechEnabled ? '🔊 Voice On' : '🔇 Voice Off'}
          </button>
          <button
            type="button"
            className={`pm-a11y-chip ${isSpeaking ? 'active' : ''}`}
            onClick={handleReadPage}
          >
            {isSpeaking ? '⏹ Stop Reading' : '▶ Read Page'}
          </button>
        </div>
      </div>

      <button
        type="button"
        className="pm-a11y-reset"
        onClick={() => {
          dispatch(resetAccessibility());
          stopSpeech();
          dispatch(setA11yAnnouncement('All accessibility settings reset'));
        }}
      >
        ↺ Reset Accessibility
      </button>
    </section>
  );

  if (variant === 'modal') {
    return (
      <>
        {isOpen &&
          createPortal(
            <div className="pm-a11y-modal-backdrop" onClick={() => setIsOpen(false)}>
              {panelContent}
            </div>,
            document.body
          )}
        <div className="pm-sr-only" aria-live="polite" role="status">
          {a11y.announcement}
        </div>
      </>
    );
  }

  return (
    <div className={`pm-a11y-wrapper ${variant === 'navbar' ? 'pm-a11y-navbar' : ''}`}>
      <button
        type="button"
        className="pm-a11y-trigger"
        aria-expanded={isOpen}
        aria-controls="pm-a11y-panel"
        aria-label="Accessibility Options (Alt + A)"
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <Accessibility size={16} aria-hidden="true" />
        <span className="pm-a11y-trigger-text">Accessibility</span>
      </button>

      {isOpen && panelContent}

      <div className="pm-sr-only" aria-live="polite" role="status">
        {a11y.announcement}
      </div>
    </div>
  );
}
