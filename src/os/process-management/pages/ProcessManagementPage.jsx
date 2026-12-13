import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../../../context/ThemeContext';
import ProcessSandbox from '../sandbox/ProcessSandbox';
import './ProcessManagementPage.css';

const PM_PREV_TOPIC = { title: 'Process Management Theory', route: '/learn/process-management' };
const PM_NEXT_TOPIC = { title: 'Process Synchronization', route: '/os/sync' };

export default function ProcessManagementPage() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [toastMessage, setToastMessage] = useState(null);
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };
  const prevTopic = PM_PREV_TOPIC;
  const nextTopic = PM_NEXT_TOPIC;

  return (
    <div className={`pm-page-root ${theme || 'dark'}`}>
      {/* Breadcrumb Navigation */}
      <nav className="pm-breadcrumb" aria-label="Breadcrumb">
        <Link to="/" className="pm-breadcrumb-link">Home</Link>
        <span className="pm-breadcrumb-sep">/</span>
        <Link to="/" className="pm-breadcrumb-link">Curriculum</Link>
        <span className="pm-breadcrumb-sep">/</span>
        <Link to="/learn/process-management" className="pm-breadcrumb-link">Process Management Theory</Link>
        <span className="pm-breadcrumb-sep">/</span>
        <span className="pm-breadcrumb-current">Simulator Sandbox</span>
      </nav>

      {/* Main Sandbox Content */}
      <ProcessSandbox />

      {/* Mobile/Tablet Quick Navigation (matches Final Exam bottom buttons) */}
      <nav className="pm-sandbox-nav-row" aria-label="Process Management navigation">
        <Link to="/learn/process-management" className="pm-sandbox-nav-btn pm-sandbox-back-btn">
          ← Return to Theory Notes
        </Link>
        <Link to="/learn/process-management/quiz" className="pm-sandbox-nav-btn pm-sandbox-exam-btn">
          📝 Open Final Exam (12 Questions) →
        </Link>
      </nav>

      {/* Prev / Next Module Navigation */}
      <nav className="pm-prev-next" aria-label="Module navigation">
        <div className="pm-nav-side">
          {prevTopic ? (
            <div
              onClick={() => {
                if (prevTopic.route) {
                  navigate(prevTopic.route);
                } else {
                  showToast(`🚧 Under Progress: "${prevTopic.title}" is currently under development!`);
                }
              }}
              className="pm-nav-card pm-nav-prev"
              style={{ cursor: 'pointer' }}
            >
              <span className="pm-nav-direction">← Previous</span>
              <span className="pm-nav-title">{prevTopic.title}</span>
            </div>
          ) : (
            <div />
          )}
        </div>
        <div className="pm-nav-side">
          {nextTopic ? (
            <div
              onClick={() => {
                if (nextTopic.route) {
                  navigate(nextTopic.route);
                } else {
                  showToast(`🚧 Under Progress: "${nextTopic.title}" is currently under development!`);
                }
              }}
              className="pm-nav-card pm-nav-next"
              style={{ cursor: 'pointer' }}
            >
              <span className="pm-nav-direction">Next →</span>
              <span className="pm-nav-title">{nextTopic.title}</span>
            </div>
          ) : (
            <div />
          )}
        </div>
      </nav>

      {toastMessage && (
        <div className="pm-toast-banner" role="status">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
