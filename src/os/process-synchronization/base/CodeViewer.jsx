import { getCodeLineHighlight } from './utils';

export default function CodeViewer(props) {
  const slotMod = props.mode === 'mutex' || props.mode === 'semaphore' ? 5 : 4;

  const pills = [];
  for (let i = 0; i < props.processes.length; i++) {
    const p = props.processes[i];

    let progress = `Line ${p.line}`;
    if (p.status === 'waiting') {
      progress = `Line ${p.line} (Wait)`;
    } else if (p.status === 'spinning') {
      progress = `Line ${p.line} (Spin)`;
    } else if (p.status === 'sleeping') {
      progress = `Line ${p.line} (Sleep)`;
    } else if (p.status === 'waking') {
      progress = `Line ${p.line} (Wake)`;
    } else if (p.status === 'completed' || p.line > props.maxLine) {
      progress = 'Done';
    }

    pills.push(
      <span
        key={p.id}
        className={`indicator-pill thread-slot-${p.id % slotMod}`}
        data-thread-id={p.id}
        style={{ color: p.color }}
      >
        P{p.id}: {progress}
      </span>
    );
  }

  const lines = [];
  for (let i = 0; i < props.code.length; i++) {
    const codeLine = props.code[i];

    const onThisLine = [];
    for (let j = 0; j < props.processes.length; j++) {
      const proc = props.processes[j];
      if (proc.line === codeLine.line && proc.line <= props.maxLine && proc.status !== 'completed') {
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

    lines.push(
      <div key={codeLine.line} className={`code-line${activeClass}`} style={lineStyle}>
        <span className="line-num" style={numStyle}>{codeLine.line}</span>
        <span className="line-text">{codeLine.text}</span>
      </div>
    );
  }

  const contentClass = props.code.length > 5 ? 'code-content compact' : 'code-content';

  return (
    <div className="code-viewer-panel">
      <header className="code-viewer-header">
        <span className="code-title">{props.title}</span>
        <div className="code-thread-status">{pills}</div>
      </header>

      <div className={contentClass}>{lines}</div>
    </div>
  );
}
