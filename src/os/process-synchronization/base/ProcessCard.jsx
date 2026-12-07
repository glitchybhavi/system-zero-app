import { getProcessCardClass, getProcessStatusText, getProcessPillAppearance } from './utils';

export default function ProcessCard(props) {
  let isTerminated = false;
  if (props.isExiting || props.process.status === 'terminated') {
    isTerminated = true;
  }

  let slotMod = 4;
  if (
    props.mode === 'mutex' ||
    props.mode === 'semaphore' ||
    props.mode === 'producer-consumer' ||
    props.mode === 'readers-writers'
  ) {
    slotMod = 5;
  }
  const threadSlot = props.process.id % slotMod;
  let cardClass = `process-card thread-slot-${threadSlot} ${getProcessCardClass(props.process.status)}`;
  if (isTerminated) {
    if (props.process.wasReleasing) {
      cardClass = `process-card thread-slot-${threadSlot} card-exiting-release`;
    } else {
      cardClass = cardClass + ' card-exiting';
    }
  }

  let statusText = getProcessStatusText(
    props.process.status,
    props.process.spins,
    props.queuePos,
    props.process.blockedOn
  );
  if (isTerminated) {
    statusText = 'Terminated';
  }

  let effectiveStatus = props.process.status;
  if (isTerminated) {
    effectiveStatus = 'terminated';
  }
  const { pillClass, pillStyle } = getProcessPillAppearance(effectiveStatus, props.mode);

  let cardTag = `P${props.process.id}`;
  if (props.process.label) {
    cardTag = props.process.label;
  }

  let registerLabel = '';
  if (props.mode === 'producer-consumer') {
    let itemText = '--';
    if (props.process.item !== null && props.process.item !== undefined) {
      itemText = `#${props.process.item}`;
    }
    registerLabel = `Item: ${itemText}`;
  } else {
    let localText = '--';
    if (props.process.local !== null) {
      localText = `₹${props.process.local}`;
    }
    registerLabel = `Local: ${localText}`;
  }

  let tip = '';
  if (!isTerminated && props.process.status !== 'completed') {
    tip = `Process ${cardTag} (Line ${props.process.line})`;
  }

  return (
    <div className={cardClass} style={{ top: props.top }} title={tip} data-thread-id={props.process.id}>
      <div className={`card-id-tag thread-slot-${threadSlot}`} style={{ color: props.process.color }}>
        {cardTag}
      </div>

      <div className="card-info-group">
        <span className="card-register-val">{registerLabel}</span>
        <span className={pillClass} style={pillStyle}>{statusText}</span>
      </div>
    </div>
  );
}
