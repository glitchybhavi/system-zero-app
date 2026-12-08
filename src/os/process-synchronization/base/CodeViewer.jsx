import { getCodeLineHighlight } from './utils';

export function formatProcessProgress(p, maxLine) {
  let progress = `Line ${p.line}`;
  if (p.status === 'waiting') {
    progress = `Line ${p.line} (Wait)`;
  } else if (p.status === 'spinning') {
    progress = `Line ${p.line} (Spin)`;
  } else if (p.status === 'sleeping') {
    progress = `Line ${p.line} (Sleep)`;
  } else if (p.status === 'waking') {
    progress = `Line ${p.line} (Wake)`;
  } else if (p.status === 'completed' || p.line > maxLine) {
    progress = 'Done';
  }
  return progress;
}

export function formatLineSummary(processes, maxLine) {
  const list = processes || [];
  const parts = [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    let threadLabel = `P${p.id}`;
    if (p.label) {
      threadLabel = p.label;
    }
    parts.push(`${threadLabel}: ${formatProcessProgress(p, maxLine)}`);
  }
  return parts.join(' · ');
}

export default function CodeViewer(props) {
  let slotMod = 4;
  if (
    props.mode === 'mutex' ||
    props.mode === 'semaphore' ||
    props.mode === 'producer-consumer' ||
    props.mode === 'readers-writers'
  ) {
    slotMod = 5;
  }

  const pills = [];
  for (let i = 0; i < props.processes.length; i++) {
    const p = props.processes[i];
    const progress = formatProcessProgress(p, props.maxLine);

    let threadLabel = `P${p.id}`;
    if (p.label) {
      threadLabel = p.label;
    }

    pills.push(
      <span
        key={p.id}
        className={`indicator-pill thread-slot-${p.id % slotMod}`}
        data-thread-id={p.id}
        style={{ color: p.color }}
      >
        {threadLabel}: {progress}
      </span>
    );
  }

  function renderCodeLines(codeList, roleFilter) {
    const rows = [];
    for (let i = 0; i < codeList.length; i++) {
      const codeLine = codeList[i];

      const onThisLine = [];
      for (let j = 0; j < props.processes.length; j++) {
        const proc = props.processes[j];
        let roleMatches = true;
        if (roleFilter !== null && roleFilter !== undefined) {
          roleMatches = proc.role === roleFilter;
        }
        if (roleMatches && proc.line === codeLine.line && proc.line <= props.maxLine && proc.status !== 'completed') {
          onThisLine.push(proc);
        }
      }

      let lineStyle = {};
      let numStyle = {};
      let activeClass = '';
      if (onThisLine.length > 0) {
        const first = onThisLine[0];
        activeClass = ` active active-thread-${first.id % slotMod}`;
        const highlight = getCodeLineHighlight(first.color);
        lineStyle = highlight.lineStyle;
        numStyle = highlight.numStyle;
      }

      rows.push(
        <div key={codeLine.line} className={`code-line${activeClass}`} style={lineStyle}>
          <span className="line-num" style={numStyle}>{codeLine.line}</span>
          <span className="line-text">{codeLine.text}</span>
        </div>
      );
    }
    return rows;
  }

  let body;
  if (props.secondaryCode) {
    let leftRole = 'producer';
    if (props.primaryRole) {
      leftRole = props.primaryRole;
    }
    let rightRole = 'consumer';
    if (props.secondaryRole) {
      rightRole = props.secondaryRole;
    }
    body = (
      <div className="code-dual-grid">
        <div className="code-column">
          <div className="code-col-label">{props.primaryLabel}</div>
          {renderCodeLines(props.code, leftRole)}
        </div>
        <div className="code-column">
          <div className="code-col-label">{props.secondaryLabel}</div>
          {renderCodeLines(props.secondaryCode, rightRole)}
        </div>
      </div>
    );
  } else {
    let contentClass = 'code-content';
    if (props.code.length > 5) {
      contentClass = 'code-content compact';
    }
    body = <div className={contentClass}>{renderCodeLines(props.code, null)}</div>;
  }

  return (
    <div className="code-viewer-panel">
      <header className="code-viewer-header">
        <span className="code-title">{props.title}</span>
        <div className="code-thread-status">{pills}</div>
      </header>

      {body}
    </div>
  );
}
