import { getProcessCardClass, getProcessStatusText, getProcessPillAppearance } from './utils';

export default function ProcessCard(props) {
  let isTerminated = false;
  if (props.isExiting || props.process.status === 'terminated') {
    isTerminated = true;
  }

  const slotMod = props.mode === 'mutex' || props.mode === 'semaphore' ? 5 : 4;
  const threadSlot = props.process.id % slotMod;
  let cardClass = `process-card thread-slot-${threadSlot} ${getProcessCardClass(props.process.status)}`;
  if (isTerminated) {
    cardClass = props.process.wasReleasing
      ? `process-card thread-slot-${threadSlot} card-exiting-release`
      : cardClass + ' card-exiting';
  }

  let statusText = getProcessStatusText(props.process.status, props.process.spins, props.queuePos);
  if (isTerminated) {
    statusText = 'Terminated';
  }

  const effectiveStatus = isTerminated ? 'terminated' : props.process.status;
  const { pillClass, pillStyle } = getProcessPillAppearance(effectiveStatus, props.mode);

  let localText = '--';
  if (props.process.local !== null) {
    localText = `₹${props.process.local}`;
  }

  let tip = '';
  if (!isTerminated && props.process.status !== 'completed') {
    tip = `Process P${props.process.id} (Line ${props.process.line})`;
  }

  return (
    <div className={cardClass} style={{ top: props.top }} title={tip} data-thread-id={props.process.id}>
      <div className={`card-id-tag thread-slot-${threadSlot}`} style={{ color: props.process.color }}>
        P{props.process.id}
      </div>

      <div className="card-info-group">
        <span className="card-register-val">Local: {localText}</span>
        <span className={pillClass} style={pillStyle}>{statusText}</span>
      </div>
    </div>
  );
}
