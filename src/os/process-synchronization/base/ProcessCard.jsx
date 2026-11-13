import { getProcessCardClass, getProcessStatusText, HUD_COLORS } from './utils';

export default function ProcessCard(props) {
  let isTerminated = false;
  if (props.isExiting || props.process.status === 'terminated') {
    isTerminated = true;
  }

  const slotMod = props.mode === 'mutex' ? 5 : 4;
  const threadSlot = props.process.id % slotMod;
  let cardClass = `process-card thread-slot-${threadSlot} ${getProcessCardClass(props.process.status)}`;
  if (isTerminated) {
    cardClass = props.process.wasReleasing
      ? `process-card thread-slot-${threadSlot} card-exiting-release`
      : cardClass + ' card-exiting';
  }

  let statusText = getProcessStatusText(props.process.status, props.process.spins);
  if (isTerminated) {
    statusText = 'Terminated';
  }

  let pillClass = 'card-state-pill';
  let pillStyle;
  if (props.process.status === 'idle') {
    pillClass = pillClass + ' idle';
    pillStyle = { color: HUD_COLORS.idle };
  } else if (props.process.status === 'acquiring') {
    pillClass = pillClass + ' acquiring';
    pillStyle = { color: HUD_COLORS.acquiring };
  } else if (props.process.status === 'waiting' || props.process.status === 'busy-waiting' || props.process.status === 'spinning') {
    pillClass = pillClass + ' waiting';
  } else if (props.process.status === 'in-bay') {
    if (props.mode === 'mutex') {
      pillClass = pillClass + ' executing-mutex';
      pillStyle = { color: HUD_COLORS.ok };
    } else {
      pillClass = pillClass + ' executing';
    }
  } else if (props.process.status === 'releasing') {
    pillClass = pillClass + ' releasing';
    pillStyle = { color: HUD_COLORS.releasing };
  } else if (props.process.status === 'completed' || isTerminated) {
    pillClass = pillClass + ' terminated';
  }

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
