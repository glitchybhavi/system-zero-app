import { useState } from 'react';
import useCompactLandscape from './useCompactLandscape';

export function StateHudPanel(props) {
  const { isCompactLandscape } = useCompactLandscape();
  const [isExpanded, setIsExpanded] = useState(false);

  if (isCompactLandscape) {
    let caret = '▾';
    if (isExpanded) {
      caret = '▴';
    }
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
  return (
    <aside className={panelClass}>
      <header className="mutex-hud-header">
        <span>{props.title}</span>
      </header>
      {props.children}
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
