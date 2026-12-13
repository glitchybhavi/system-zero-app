import React, { useState } from 'react';
import { useTheme } from '../../../context/ThemeContext';
import { ProcessSandboxProvider, useProcessSandbox } from './state/ProcessSandboxContext';
import ProcessSandboxHeader from './components/ProcessSandboxHeader';
import ProcessSpawner from './components/ProcessSpawner';
import CpuCoreVisualizer from './components/CpuCoreVisualizer';
import PcbGrid from './components/PcbGrid';
import ReadyQueueView from './components/ReadyQueueView';
import WaitQueueView from './components/WaitQueueView';
import './ProcessSandbox.css';

function ProcessSandboxContent() {
  const { theme } = useTheme();
  const { state } = useProcessSandbox();
  const [mobileTab, setMobileTab] = useState('pcb');

  const pcbCount = state.processes.length;
  const readyCount = state.readyQueue.length;
  const queueLimit = state.settings.readyQueueLimit;
  const waitCount = state.waitQueue.length;

  const mobileTabs = [
    { id: 'pcb', label: 'PCBs', badge: String(pcbCount) },
    { id: 'queues', label: 'Queues', badge: waitCount > 0 ? `${readyCount}/${queueLimit} · ${waitCount}` : `${readyCount}/${queueLimit}` },
    { id: 'spawn', label: 'Spawn', badge: '+' },
    { id: 'all', label: 'All', badge: 'Full' },
  ];

  return (
    <div className={`process-sandbox-root ${theme || 'dark'}`}>
      {/* Global Simulation Header & Hardware Controls */}
      <ProcessSandboxHeader />

      {/* Main CPU & Process Scheduler View */}
      <main className="sandbox-main-view">
        <div className="sandbox-scheduler-layout" data-mobile-tab={mobileTab}>
          {/* Mobile/Tablet Workspace Switcher (hidden on desktop > 1080px) */}
          <div className="sandbox-mobile-tabs" role="tablist" aria-label="Sandbox workspace views">
            {mobileTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mobileTab === tab.id}
                className={`sandbox-mobile-tab-btn ${mobileTab === tab.id ? 'is-active' : ''}`}
                onClick={() => setMobileTab(tab.id)}
              >
                <span>{tab.label}</span>
                {tab.badge && <span className="sandbox-mobile-tab-badge font-mono">{tab.badge}</span>}
              </button>
            ))}
          </div>

          {/* Left Column: Spawning and Queues */}
          <section className="sandbox-col-left" aria-label="Process Spawner and Queue Views">
            <div className="sandbox-slot sandbox-slot-spawner">
              <ProcessSpawner />
            </div>
            <div className="sandbox-slot sandbox-slot-ready">
              <ReadyQueueView />
            </div>
            <div className="sandbox-slot sandbox-slot-wait">
              <WaitQueueView />
            </div>
          </section>

          {/* Right Column: Active CPU Core & Process Table */}
          <section className="sandbox-col-right" aria-label="Hardware CPU Core and PCB Table">
            <div className="sandbox-slot sandbox-slot-cpu">
              <CpuCoreVisualizer />
            </div>
            <div className="sandbox-slot sandbox-slot-pcb">
              <PcbGrid />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default function ProcessSandbox() {
  return (
    <ProcessSandboxProvider>
      <ProcessSandboxContent />
    </ProcessSandboxProvider>
  );
}
