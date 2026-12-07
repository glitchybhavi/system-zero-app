import { useState, useEffect, useRef } from 'react';
import { Menu, SlidersHorizontal } from 'lucide-react';

const LOGICAL_WIDTH = 980;

function getLogicalHeight(trackCount) {
  if (trackCount >= 5) {
    return 500;
  }
  if (trackCount === 4) {
    return 450;
  }
  return 420;
}

export default function CompactSimLayout(props) {
  const viewportRef = useRef(null);
  const [scale, setScale] = useState(0.6);

  let trackCount = 2;
  if (props.trackCount) {
    trackCount = props.trackCount;
  }
  const logicalHeight = getLogicalHeight(trackCount);

  // Measure the arena container so the fixed desktop frame scales cleanly on any phone size
  useEffect(function () {
    const node = viewportRef.current;
    if (!node) {
      return;
    }

    function updateScale() {
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }
      const nextScale = Math.min(rect.width / LOGICAL_WIDTH, rect.height / logicalHeight, 1);
      setScale(nextScale);
    }

    updateScale();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateScale);
      return function () {
        window.removeEventListener('resize', updateScale);
      };
    }

    const observer = new ResizeObserver(updateScale);
    observer.observe(node);
    return function () {
      observer.disconnect();
    };
  }, [logicalHeight]);

  let slotMod = 4;
  if (
    props.simMode === 'mutex' ||
    props.simMode === 'semaphore' ||
    props.simMode === 'producer-consumer' ||
    props.simMode === 'readers-writers'
  ) {
    slotMod = 5;
  }

  const processList = props.processes || [];
  const stepButtons = [];
  for (let i = 0; i < processList.length; i++) {
    const p = processList[i];
    let cannotStep = false;
    if (
      p.status === 'spawning' ||
      p.status === 'terminated' ||
      p.status === 'completed' ||
      p.status === 'waiting' ||
      p.status === 'sleeping'
    ) {
      cannotStep = true;
    }

    let btnLabel = `Step P${p.id}`;
    if (p.label) {
      btnLabel = `Step ${p.label}`;
    }

    stepButtons.push(
      <button
        key={p.id}
        type="button"
        className={`btn-track compact-step-btn thread-slot-${p.id % slotMod}`}
        disabled={cannotStep}
        onClick={() => props.onStep(i)}
        style={{ '--btn-border': p.color }}
      >
        {btnLabel}
      </button>
    );
  }

  let arenaClass = 'sim-arena';
  if (props.arenaClassName) {
    arenaClass = props.arenaClassName;
  }

  let hudAnchor = null;
  if (props.hudPanel) {
    hudAnchor = <div className="compact-hud-anchor">{props.hudPanel}</div>;
  }

  const stageStyle = {
    width: `${LOGICAL_WIDTH}px`,
    height: `${logicalHeight}px`,
    transform: `translate(-50%, -50%) scale(${scale})`,
  };

  return (
    <section className="compact-sim-root">
      <header className="compact-topbar">
        <button
          type="button"
          className="compact-icon-btn"
          aria-label="Open navigation menu"
          onClick={props.onOpenLeftDrawer}
        >
          <Menu size={16} />
        </button>

        <h1 className="compact-title">{props.title}</h1>

        <button
          type="button"
          className="compact-controls-btn"
          aria-label="Open simulation controls"
          onClick={props.onOpenRightDrawer}
        >
          <SlidersHorizontal size={14} />
          <span>Controls</span>
        </button>
      </header>

      <div className="compact-workspace">
        <div className="compact-arena-viewport" ref={viewportRef}>
          {hudAnchor}
          <div className="compact-arena-stage" style={stageStyle}>
            <div className={arenaClass}>{props.arenaContent}</div>
          </div>
        </div>

        <aside className="compact-right-col">
          <div className="compact-code-slot">{props.codePanel}</div>
          <div className="compact-step-bar">{stepButtons}</div>
        </aside>
      </div>

      {props.configModal}
    </section>
  );
}
