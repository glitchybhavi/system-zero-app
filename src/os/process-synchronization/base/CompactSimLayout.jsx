import { useState, useEffect, useRef, useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, SlidersHorizontal, X, Home, ArrowRight, ChevronRight, ChevronLeft, Maximize2, Minimize2, Expand, Shrink, Play, Pause, Square, RotateCcw, TerminalSquare } from 'lucide-react';
import { SyncUIContext } from '../context/SyncUIContext';
import { SYNC_ROUTES } from './Sidebar';
import { formatLineSummary } from './CodeViewer';
import { triggerHaptic } from './useCompactLandscape';

const LOGICAL_WIDTH = 980;
const SWIPE_CLOSE_THRESHOLD = 45;
const EDGE_GESTURE_GUARD = 32;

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
  const syncUI = useContext(SyncUIContext);
  const location = useLocation();
  const focusRootRef = useRef(null);
  const enteredNativeFsRef = useRef(false);
  const viewportRef = useRef(null);
  const dragStartXRef = useRef(null);
  const dragSideRef = useRef(null);
  const codeDragStartXRef = useRef(null);
  const codeStartedNearEdgeRef = useRef(false);
  const leftTabStartXRef = useRef(null);

  const [scale, setScale] = useState(0.6);
  const [dragOffset, setDragOffset] = useState(0);
  const [isCodeOpen, setIsCodeOpen] = useState(true);
  const [codeDragX, setCodeDragX] = useState(0);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);

  let canBrowserFullscreen = false;
  if (typeof document !== 'undefined' && document.documentElement && document.documentElement.requestFullscreen) {
    canBrowserFullscreen = true;
  }

  let openDrawer = null;
  if (syncUI && syncUI.openDrawer) {
    openDrawer = syncUI.openDrawer;
  }

  let hapticsEnabled = true;
  if (syncUI && syncUI.hapticsEnabled !== undefined) {
    hapticsEnabled = syncUI.hapticsEnabled;
  }

  let showGuide = false;
  if (syncUI && syncUI.showGuide) {
    showGuide = true;
  }

  function toggleGuide() {
    if (syncUI && syncUI.setShowGuide) {
      syncUI.setShowGuide(!showGuide);
    }
  }

  function setDrawer(side) {
    if (syncUI && syncUI.setOpenDrawer) {
      syncUI.setOpenDrawer(side);
    }
  }

  function closeDrawer(withHaptic) {
    const wasOpen = openDrawer !== null;
    setDragOffset(0);
    setDrawer(null);
    if (withHaptic && wasOpen) {
      triggerHaptic(hapticsEnabled);
    }
  }

  function toggleDrawer(side) {
    setDragOffset(0);
    if (openDrawer === side) {
      setDrawer(null);
    } else {
      setDrawer(side);
    }
    triggerHaptic(hapticsEnabled);
  }

  function snapCodePanel(nextOpen) {
    if (nextOpen !== isCodeOpen) {
      setIsCodeOpen(nextOpen);
      triggerHaptic(hapticsEnabled);
    }
  }

  function toggleHaptics() {
    if (syncUI && syncUI.setHapticsEnabled) {
      const nextVal = !hapticsEnabled;
      syncUI.setHapticsEnabled(nextVal);
      if (nextVal) {
        triggerHaptic(true);
      }
    }
  }

  function toggleBrowserFullscreen() {
    if (!canBrowserFullscreen) {
      return;
    }
    if (document.fullscreenElement) {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(function () {});
      }
      return;
    }
    document.documentElement.requestFullscreen().catch(function () {});
  }

  function enterFocusMode() {
    closeDrawer();
    setIsFocusMode(true);
    const rootNode = focusRootRef.current;
    if (!document.fullscreenElement && rootNode && rootNode.requestFullscreen) {
      rootNode
        .requestFullscreen()
        .then(function () {
          enteredNativeFsRef.current = true;
        })
        .catch(function () {
          enteredNativeFsRef.current = false;
        });
    }
  }

  function exitFocusMode() {
    setIsFocusMode(false);
    if (enteredNativeFsRef.current && document.fullscreenElement && document.exitFullscreen) {
      enteredNativeFsRef.current = false;
      document.exitFullscreen().catch(function () {});
    } else {
      enteredNativeFsRef.current = false;
    }
  }

  let trackCount = 2;
  if (props.trackCount) {
    trackCount = props.trackCount;
  }
  const logicalHeight = getLogicalHeight(trackCount);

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
  }, [logicalHeight, isFocusMode]);

  useEffect(function () {
    closeDrawer();
    exitFocusMode();
  }, [location.pathname]);

  useEffect(function () {
    function handleFullscreenChange() {
      const active = Boolean(document.fullscreenElement);
      setIsBrowserFullscreen(active);
      if (!active && enteredNativeFsRef.current) {
        enteredNativeFsRef.current = false;
        setIsFocusMode(false);
      }
    }

    handleFullscreenChange();
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return function () {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  useEffect(function () {
    if (syncUI && syncUI.isConfigOpen) {
      closeDrawer();
    }
  }, [syncUI?.isConfigOpen]);

  useEffect(function () {
    if (openDrawer === null && !isFocusMode) {
      return;
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        if (openDrawer !== null) {
          closeDrawer();
        } else if (isFocusMode) {
          exitFocusMode();
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return function () {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openDrawer, isFocusMode]);

  function isInSystemEdgeZone(clientX) {
    if (typeof window === 'undefined') {
      return false;
    }
    return clientX <= EDGE_GESTURE_GUARD || clientX >= window.innerWidth - EDGE_GESTURE_GUARD;
  }

  function handleDrawerPointerDown(side, e) {
    if (e.target && e.target.closest && e.target.closest('input')) {
      return;
    }
    if (isInSystemEdgeZone(e.clientX)) {
      return;
    }
    dragStartXRef.current = e.clientX;
    dragSideRef.current = side;
    setDragOffset(0);
  }

  function handleDrawerPointerMove(e) {
    if (dragStartXRef.current === null || dragSideRef.current === null) {
      return;
    }
    const dx = e.clientX - dragStartXRef.current;
    if (dragSideRef.current === 'left' && dx < 0) {
      setDragOffset(dx);
    } else if (dragSideRef.current === 'right' && dx > 0) {
      setDragOffset(dx);
    }
  }

  function handleDrawerPointerEnd() {
    if (dragStartXRef.current === null || dragSideRef.current === null) {
      return;
    }
    const side = dragSideRef.current;
    const finalOffset = dragOffset;
    dragStartXRef.current = null;
    dragSideRef.current = null;
    setDragOffset(0);

    if (side === 'left' && finalOffset <= -SWIPE_CLOSE_THRESHOLD) {
      closeDrawer(true);
    } else if (side === 'right' && finalOffset >= SWIPE_CLOSE_THRESHOLD) {
      closeDrawer(true);
    }
  }

  function handleCodeDragDown(e) {
    const nearEdge = isInSystemEdgeZone(e.clientX);
    codeDragStartXRef.current = e.clientX;
    codeStartedNearEdgeRef.current = nearEdge;
    setCodeDragX(0);
    if (!nearEdge && e.currentTarget && e.currentTarget.setPointerCapture) {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  }

  function handleCodeDragMove(e) {
    if (codeDragStartXRef.current === null || codeStartedNearEdgeRef.current) {
      return;
    }
    const dx = e.clientX - codeDragStartXRef.current;
    if (isCodeOpen && dx > 0) {
      setCodeDragX(dx);
    } else if (!isCodeOpen && dx < 0) {
      setCodeDragX(dx);
    }
  }

  function handleCodeDragEnd(e) {
    if (codeDragStartXRef.current === null) {
      return;
    }
    const startX = codeDragStartXRef.current;
    const nearEdge = codeStartedNearEdgeRef.current;
    const finalDx = codeDragX;
    codeDragStartXRef.current = null;
    codeStartedNearEdgeRef.current = false;
    setCodeDragX(0);

    if (nearEdge) {
      if (e && Math.abs(e.clientX - startX) < 6) {
        snapCodePanel(!isCodeOpen);
      }
      return;
    }

    if (isCodeOpen) {
      if (finalDx >= SWIPE_CLOSE_THRESHOLD || Math.abs(finalDx) < 6) {
        snapCodePanel(false);
      }
    } else {
      if (finalDx <= -SWIPE_CLOSE_THRESHOLD || Math.abs(finalDx) < 6) {
        snapCodePanel(true);
      }
    }
  }

  function handleLeftTabDown(e) {
    leftTabStartXRef.current = e.clientX;
    if (e.currentTarget && e.currentTarget.setPointerCapture) {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  }

  function handleLeftTabEnd(e) {
    if (leftTabStartXRef.current === null) {
      return;
    }
    const dx = e.clientX - leftTabStartXRef.current;
    leftTabStartXRef.current = null;
    if (dx >= 18 || Math.abs(dx) < 6) {
      toggleDrawer('left');
    }
  }

  function handleLeftTabCancel() {
    leftTabStartXRef.current = null;
  }

  function handleTopPlayPause() {
    if (props.execMode === 'auto') {
      if (props.onTogglePause) {
        props.onTogglePause();
      }
    } else if (props.onSetMode) {
      props.onSetMode('auto');
    }
  }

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

  const navLinks = [];
  for (let i = 0; i < SYNC_ROUTES.length; i++) {
    const route = SYNC_ROUTES[i];
    let isActive = false;
    if (route.path === '/os/sync') {
      if (location.pathname === '/os/sync' || location.pathname === '/os/sync/') {
        isActive = true;
      }
    } else if (location.pathname.startsWith(route.path)) {
      isActive = true;
    }

    let linkClass = 'compact-drawer-link';
    if (isActive) {
      linkClass = 'compact-drawer-link active';
    }

    navLinks.push(
      <Link key={route.path} to={route.path} className={linkClass} onClick={closeDrawer}>
        {route.label}
      </Link>
    );
  }

  let continueReadingNode = null;
  if (props.continueLink) {
    continueReadingNode = (
      <div className="compact-drawer-footer">
        <Link
          to={props.continueLink.to}
          className="compact-drawer-continue"
          onClick={closeDrawer}
        >
          <span>{props.continueLink.label}</span>
          <ArrowRight size={14} />
        </Link>
      </div>
    );
  }

  let guideStripNode = null;
  if (showGuide && props.guideText) {
    guideStripNode = (
      <div className="compact-guide-strip">
        <span className="compact-guide-strip-text">{props.guideText}</span>
      </div>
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

  let scrimClass = 'compact-drawer-scrim';
  if (openDrawer !== null) {
    scrimClass = 'compact-drawer-scrim is-visible';
  }

  let leftDrawerClass = 'compact-drawer compact-drawer-left';
  let leftDrawerStyle = undefined;
  if (openDrawer === 'left') {
    leftDrawerClass = 'compact-drawer compact-drawer-left is-open';
    if (dragSideRef.current === 'left' && dragOffset < 0) {
      leftDrawerStyle = { transform: `translateX(${dragOffset}px)`, transition: 'none' };
    }
  }

  let rightDrawerClass = 'compact-drawer compact-drawer-right';
  let rightDrawerStyle = undefined;
  if (openDrawer === 'right') {
    rightDrawerClass = 'compact-drawer compact-drawer-right is-open';
    if (dragSideRef.current === 'right' && dragOffset > 0) {
      rightDrawerStyle = { transform: `translateX(${dragOffset}px)`, transition: 'none' };
    }
  }

  let leftTabNode = null;
  if (openDrawer === null) {
    leftTabNode = (
      <button
        type="button"
        className="compact-left-tab"
        aria-label="Tap or swipe right to open navigation drawer"
        onPointerDown={handleLeftTabDown}
        onPointerUp={handleLeftTabEnd}
        onPointerCancel={handleLeftTabCancel}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleDrawer('left');
          }
        }}
      >
        <ChevronRight size={12} />
      </button>
    );
  }

  let maxLine = 6;
  if (props.maxLine) {
    maxLine = props.maxLine;
  }
  const lineSummary = formatLineSummary(processList, maxLine);

  let rightColumnNode = null;
  let closedDockNode = null;
  if (isCodeOpen) {
    let rightColStyle = undefined;
    if (codeDragX > 0) {
      rightColStyle = { transform: `translateX(${codeDragX}px)`, transition: 'none' };
    }
    rightColumnNode = (
      <aside className="compact-right-col" style={rightColStyle}>
        <div className="compact-code-panel-wrap">
          <div
            className="compact-code-drag-handle"
            role="button"
            tabIndex={0}
            aria-label="Drag right or tap to collapse code panel"
            onPointerDown={handleCodeDragDown}
            onPointerMove={handleCodeDragMove}
            onPointerUp={handleCodeDragEnd}
            onPointerCancel={handleCodeDragEnd}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                snapCodePanel(false);
              }
            }}
          >
            <span className="compact-drag-pill" />
          </div>
          <div className="compact-code-slot">{props.codePanel}</div>
        </div>
        <div className="compact-step-bar">{stepButtons}</div>
      </aside>
    );
  } else {
    closedDockNode = (
      <div className="compact-closed-dock">
        <div className="compact-closed-steps">{stepButtons}</div>
        <div
          className="compact-line-strip"
          role="button"
          tabIndex={0}
          aria-label="Open code panel"
          onPointerDown={handleCodeDragDown}
          onPointerMove={handleCodeDragMove}
          onPointerUp={handleCodeDragEnd}
          onPointerCancel={handleCodeDragEnd}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              snapCodePanel(true);
            }
          }}
        >
          <span className="compact-line-strip-text">{lineSummary}</span>
          <span className="compact-line-strip-open">
            <ChevronLeft size={12} />
            <span>Code</span>
          </span>
        </div>
      </div>
    );
  }

  let focusGuideToggleText = 'Guide: Off';
  let focusGuideBtnClass = 'compact-focus-btn';
  if (showGuide) {
    focusGuideToggleText = 'Guide: On';
    focusGuideBtnClass = 'compact-focus-btn is-on';
  }

  let focusCaptionNode = null;
  if (showGuide && props.guideText) {
    focusCaptionNode = (
      <div className="compact-focus-caption">
        <span>{props.guideText}</span>
      </div>
    );
  }

  if (isFocusMode) {
    return (
      <section className="compact-sim-root is-focus-mode" ref={focusRootRef}>
        <div className="compact-focus-top-actions">
          <button
            type="button"
            className={focusGuideBtnClass}
            aria-pressed={showGuide}
            onClick={toggleGuide}
          >
            {focusGuideToggleText}
          </button>
          <button
            type="button"
            className="compact-focus-btn"
            aria-label="Exit focus mode"
            onClick={exitFocusMode}
          >
            <Minimize2 size={13} />
            <span>Exit</span>
          </button>
        </div>

        <div className="compact-arena-viewport compact-focus-viewport" ref={viewportRef}>
          <div className="compact-arena-stage" style={stageStyle}>
            <div className={arenaClass}>{props.arenaContent}</div>
          </div>
        </div>

        <div className="compact-focus-bottom">
          {focusCaptionNode}
          <div className="compact-focus-controls-row">
            <div className="compact-closed-steps">{stepButtons}</div>
            <div className="compact-focus-line-strip">{lineSummary}</div>
          </div>
        </div>
      </section>
    );
  }

  let hapticsBtnClass = 'compact-haptics-btn';
  let hapticsBtnText = 'Off';
  if (hapticsEnabled) {
    hapticsBtnClass = 'compact-haptics-btn is-on';
    hapticsBtnText = 'On';
  }

  let fullscreenBtnNode = null;
  if (canBrowserFullscreen) {
    let fsLabel = 'Enter full screen';
    let fsIcon = <Expand size={14} />;
    if (isBrowserFullscreen) {
      fsLabel = 'Exit full screen';
      fsIcon = <Shrink size={14} />;
    }
    fullscreenBtnNode = (
      <button
        type="button"
        className="compact-icon-btn"
        aria-label={fsLabel}
        title={fsLabel}
        aria-pressed={isBrowserFullscreen}
        onClick={toggleBrowserFullscreen}
      >
        {fsIcon}
      </button>
    );
  }

  const isAutoRunning = props.execMode === 'auto' && !props.isPaused;
  let playPauseLabel = 'Play Auto';
  let playPauseIcon = <Play size={13} fill="currentColor" />;
  let playPauseClass = 'compact-icon-btn';
  if (isAutoRunning) {
    playPauseLabel = 'Pause';
    playPauseIcon = <Pause size={13} fill="currentColor" />;
    playPauseClass = 'compact-icon-btn is-active';
  } else if (props.execMode === 'auto' && props.isPaused) {
    playPauseLabel = 'Resume';
  }

  const stopDisabled = props.execMode !== 'auto';

  return (
    <section className="compact-sim-root" ref={focusRootRef}>
      <header className="compact-topbar">
        <div className="compact-topbar-left">
          <button
            type="button"
            className="compact-icon-btn"
            aria-label="Open navigation menu"
            aria-expanded={openDrawer === 'left'}
            onClick={() => toggleDrawer('left')}
          >
            <Menu size={16} />
          </button>

          <Link to="/" className="compact-brand-logo" aria-label="SYSTEM_ZERO Home">
            <span className="compact-brand-icon" aria-hidden="true">
              <TerminalSquare size={12} />
            </span>
            <span className="compact-brand-text">
              SYSTEM<span className="compact-brand-accent">_ZERO</span>
            </span>
          </Link>
        </div>

        <h1 className="compact-title">{props.title}</h1>

        <div className="compact-topbar-actions">
          <div className="compact-transport-group">
            <button
              type="button"
              className={playPauseClass}
              aria-label={playPauseLabel}
              title={playPauseLabel}
              onClick={handleTopPlayPause}
            >
              {playPauseIcon}
            </button>

            <button
              type="button"
              className="compact-icon-btn"
              aria-label="Stop"
              title="Stop"
              disabled={stopDisabled}
              onClick={props.onStop}
            >
              <Square size={12} fill="currentColor" />
            </button>

            <button
              type="button"
              className="compact-icon-btn"
              aria-label="Reset simulation"
              title="Reset"
              onClick={props.onReset}
            >
              <RotateCcw size={13} />
            </button>
          </div>

          <span className="compact-topbar-sep" aria-hidden="true" />

          {fullscreenBtnNode}

          <button
            type="button"
            className="compact-controls-btn"
            aria-label="Enter focus mode"
            title="Focus mode"
            onClick={enterFocusMode}
          >
            <Maximize2 size={13} />
            <span>Focus</span>
          </button>

          <button
            type="button"
            className="compact-controls-btn"
            aria-label="Open simulation controls"
            aria-expanded={openDrawer === 'right'}
            onClick={() => toggleDrawer('right')}
          >
            <SlidersHorizontal size={14} />
            <span>Controls</span>
          </button>
        </div>
      </header>

      <div className="compact-workspace">
        <div className="compact-arena-col">
          <div className="compact-arena-viewport" ref={viewportRef}>
            {hudAnchor}
            {leftTabNode}
            <div className="compact-arena-stage" style={stageStyle}>
              <div className={arenaClass}>{props.arenaContent}</div>
            </div>
          </div>
          {guideStripNode}
          {closedDockNode}
        </div>

        {rightColumnNode}
      </div>

      <div className={scrimClass} onClick={() => closeDrawer(true)} aria-hidden="true" />

      <aside
        className={leftDrawerClass}
        style={leftDrawerStyle}
        aria-label="Process Synchronization navigation"
        onPointerDown={(e) => handleDrawerPointerDown('left', e)}
        onPointerMove={handleDrawerPointerMove}
        onPointerUp={handleDrawerPointerEnd}
        onPointerCancel={handleDrawerPointerEnd}
      >
        <div className="compact-drawer-header">
          <span className="compact-drawer-title">Process Synchronization</span>
          <button type="button" className="compact-drawer-close" aria-label="Close navigation drawer" onClick={() => closeDrawer(true)}>
            <X size={15} />
          </button>
        </div>

        <nav className="compact-drawer-nav">
          <Link to="/" className="compact-drawer-link compact-drawer-home" onClick={() => closeDrawer(false)}>
            <Home size={14} />
            <span>Home</span>
          </Link>
          <div className="compact-drawer-divider" />
          {navLinks}
        </nav>

        {continueReadingNode}
      </aside>

      <aside
        className={rightDrawerClass}
        style={rightDrawerStyle}
        aria-label="Simulation controls drawer"
        onPointerDown={(e) => handleDrawerPointerDown('right', e)}
        onPointerMove={handleDrawerPointerMove}
        onPointerUp={handleDrawerPointerEnd}
        onPointerCancel={handleDrawerPointerEnd}
      >
        <div className="compact-drawer-header">
          <span className="compact-drawer-title">Controls</span>
          <button type="button" className="compact-drawer-close" aria-label="Close controls drawer" onClick={() => closeDrawer(true)}>
            <X size={15} />
          </button>
        </div>

        <div className="compact-drawer-body">
          <div className="compact-drawer-controls">{props.controlsPanel}</div>
          <div className="compact-haptics-row">
            <span className="compact-haptics-label">Haptics</span>
            <button
              type="button"
              className={hapticsBtnClass}
              aria-pressed={hapticsEnabled}
              onClick={toggleHaptics}
            >
              {hapticsBtnText}
            </button>
          </div>
        </div>
      </aside>

      {props.configModal}
    </section>
  );
}
