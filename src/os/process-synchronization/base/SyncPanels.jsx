import { useState, useEffect } from 'react';
import useCompactLandscape from './useCompactLandscape';

const HUD_AUTO_SHRINK_QUERY = '(max-width: 1280px), (max-height: 820px)';

function shouldStartCollapsed() {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia(HUD_AUTO_SHRINK_QUERY).matches;
}

export function StateHudPanel(props) {
  const { isCompactLandscape } = useCompactLandscape();
  const [isExpanded, setIsExpanded] = useState(function () {
    return !shouldStartCollapsed();
  });

  useEffect(function () {
    if (isCompactLandscape) {
      setIsExpanded(false);
      return;
    }
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia(HUD_AUTO_SHRINK_QUERY);
    setIsExpanded(!mq.matches);

    function handleChange(event) {
      setIsExpanded(!event.matches);
    }

    if (mq.addEventListener) {
      mq.addEventListener('change', handleChange);
    } else if (mq.addListener) {
      mq.addListener(handleChange);
    }

    return function () {
      if (mq.removeEventListener) {
        mq.removeEventListener('change', handleChange);
      } else if (mq.removeListener) {
        mq.removeListener(handleChange);
      }
    };
  }, [isCompactLandscape]);

  let caret = '▾';
  if (isExpanded) {
    caret = '▴';
  }

  if (isCompactLandscape) {
    let popover = null;
    if (isExpanded) {
      popover = <div className="compact-hud-popover">{props.children}</div>;
    }
    return (
      <div className="compact-hud-chip-wrap">
        <button
          type="button"
          className="compact-hud-chip"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
        >
          <span>{props.title}</span>
          <span className="compact-hud-caret">{caret}</span>
        </button>
        {popover}
      </div>
    );
  }

  let panelClass = 'mutex-hud-panel';
  if (props.className) {
    panelClass = `mutex-hud-panel ${props.className}`;
  }
  if (!isExpanded) {
    panelClass = `${panelClass} is-collapsed`;
  }

  let bodyRows = null;
  if (isExpanded) {
    bodyRows = props.children;
  }

  let toggleHint = 'Click or tap to expand';
  if (isExpanded) {
    toggleHint = 'Click or tap to shrink';
  }

  return (
    <aside
      className={panelClass}
      onClick={() => setIsExpanded(!isExpanded)}
      title={toggleHint}
    >
      <button
        type="button"
        className="mutex-hud-header mutex-hud-toggle"
        aria-expanded={isExpanded}
      >
        <span>{props.title}</span>
        <span className="mutex-hud-caret">{caret}</span>
      </button>
      {bodyRows}
    </aside>
  );
}

export function HudRow(props) {
  return (
    <div className="mutex-hud-row" data-label={props.label}>
      <span className="hud-label" style={{ color: props.labelColor }}>{props.label}</span>
      <output className="hud-value" data-val={String(props.value)} style={{ color: props.valueColor, fontWeight: 700 }}>
        {props.value}
      </output>
    </div>
  );
}
