import { useState } from 'react';
import { useSelector } from 'react-redux';
import Balance from './Balance';
import { INCREMENT_VALUE } from './utils';

export default function CriticalSectionZone(props) {
  const [classicFont, setClassicFont] = useState(false);
  const reduxBalance = useSelector((state) => state.raceCondition?.balance);
  const reduxExpected = useSelector((state) => state.raceCondition?.expectedBalance);
  const reduxInc = useSelector((state) => state.config?.incrementValue ?? state.raceCondition?.incrementValue);

  let sharedBalance = props.sharedBalance;
  if (sharedBalance === undefined) {
    sharedBalance = reduxBalance;
  }

  let expectedBalance = props.expectedBalance;
  if (expectedBalance === undefined) {
    expectedBalance = reduxExpected;
  }

  let incVal = INCREMENT_VALUE;
  if (props.incrementValue !== undefined) {
    incVal = props.incrementValue;
  } else if (reduxInc !== undefined) {
    incVal = reduxInc;
  }

  const hasDynamicBays = Array.isArray(props.bays);
  const bayList = hasDynamicBays
    ? props.bays
    : [
        { label: 'Bay 0', packet: props.busPacket0 },
        { label: 'Bay 1', packet: props.busPacket1 },
      ];

  const sockets = [];
  const conduits = [];
  for (let i = 0; i < bayList.length; i++) {
    const bay = bayList[i];

    const socketClass = hasDynamicBays ? 'docking-socket' : `docking-socket socket-bay-${i}`;
    const conduitClass = hasDynamicBays ? 'bus-conduit-wrapper' : `bus-conduit-wrapper conduit-bay-${i}`;
    const dynamicStyle = hasDynamicBays ? { top: bay.top } : undefined;

    sockets.push(
      <div key={`bay-${i}`} className={socketClass} style={dynamicStyle}>
        <span className="socket-bay-name">{bay.label}</span>
      </div>
    );

    let token = null;
    if (bay.packet && bay.packet.type !== null) {
      let packetText = '';
      if (props.mode === 'producer-consumer') {
        packetText = `#${bay.packet.value}`;
      } else {
        let packetVal = incVal;
        if (bay.packet.value !== null && bay.packet.value !== undefined) {
          packetVal = bay.packet.value;
        }
        packetText = `₹${packetVal}`;
      }
      token = (
        <div key={bay.packet.id} className={`currency-token flow-${bay.packet.type}`}>
          <span className="currency-pill">{packetText}</span>
        </div>
      );
    }

    conduits.push(
      <div key={`conduit-${i}`} className={conduitClass} style={dynamicStyle}>
        <div className="bus-conduit">{token}</div>
      </div>
    );
  }

  let zoneClass = 'critical-section-zone';
  if (
    props.mode === 'mutex' ||
    props.mode === 'semaphore' ||
    props.mode === 'producer-consumer' ||
    props.mode === 'readers-writers'
  ) {
    zoneClass = zoneClass + ` mutex-zone tracks-${bayList.length}`;
  }
  if (props.alarmActive) {
    zoneClass = zoneClass + ' vault-alarm-active';
  }

  let vaultClass = 'shared-vault-memory';
  if (props.vaultPulse) {
    vaultClass = vaultClass + ' pulse-update';
  }
  if (props.alarmActive) {
    vaultClass = vaultClass + ' vault-alarm-flash';
  }

  let lostStat = null;
  if (props.drift > 0) {
    lostStat = <span className="drift-stat">Lost: -₹{props.drift}</span>;
  }

  let memoryCard;
  if (props.mode === 'producer-consumer') {
    let bufferSlots = [];
    if (Array.isArray(props.buffer)) {
      bufferSlots = props.buffer;
    }
    const slotRows = [];
    let filledCount = 0;
    for (let i = 0; i < bufferSlots.length; i++) {
      const slot = bufferSlots[i];
      let rowClass = 'buffer-slot-row is-empty';
      let slotText = 'Empty';
      if (slot !== null && slot !== undefined) {
        rowClass = 'buffer-slot-row is-filled';
        slotText = `Item #${slot.id}`;
        filledCount += 1;
      }
      let inTag = null;
      if (i === props.inIdx) {
        inTag = <span className="buffer-ptr-tag ptr-in">IN</span>;
      }
      let outTag = null;
      if (i === props.outIdx) {
        outTag = <span className="buffer-ptr-tag ptr-out">OUT</span>;
      }
      slotRows.push(
        <div key={`buf-slot-${i}`} className={rowClass}>
          <span className="buffer-slot-idx">[{i}]</span>
          <span className="buffer-slot-val">{slotText}</span>
          <span className="buffer-slot-ptrs">
            {inTag}
            {outTag}
          </span>
        </div>
      );
    }
      memoryCard = (
        <div className={vaultClass + ' buffer-memory-card'}>
          <header className="vault-title-label">Bounded Buffer</header>
          <div className="buffer-slots-list">{slotRows}</div>
          <footer className="vault-audit-stats">
            <span className="expected-stat">Count: {filledCount} / {bufferSlots.length}</span>
          </footer>
        </div>
      );
    } else {
    memoryCard = (
      <div className={vaultClass}>
        <header className="vault-title-label">Shared Vault</header>
        <Balance value={sharedBalance} />
        <span className="vault-variable-tag">Balance</span>

        <footer className="vault-audit-stats">
          <span className="expected-stat">Expected: ₹{expectedBalance}</span>
          {lostStat}
        </footer>
      </div>
    );
  }

  return (
    <section className={zoneClass}>
      <div className="cs-bays-column">
        {sockets}
      </div>

      <div className="cs-connectors-column">
        {conduits}
      </div>

      {memoryCard}

      <footer
        className={`cs-underneath-title ${classicFont ? 'classic-font' : ''}`}
        onClick={() => setClassicFont((prev) => !prev)}
      >
        Critical Section
      </footer>
    </section>
  );
}
