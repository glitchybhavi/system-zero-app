import { Link } from 'react-router-dom';
import './styles/Footer.css';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-top-section">
        <div className="footer-project-container">
          <h2 className="footer-project-statement">Execute the theory.</h2>
          <p className="footer-project-desc">
            Bridging the intuition gap in computer science education.
          </p>
        </div>

        <div className="footer-nav-grid">
          <div className="footer-nav-col">
            <h5>Modules</h5>
            <Link to="/simulation">Digital Logic &amp; CPU</Link>
            <Link to="/arch/isa">ISA &amp; CPU Design</Link>
            <Link to="/arch/memory">Memory Hierarchy</Link>
            <Link to="/learn/process-management">Process Management</Link>
            <Link to="/os/sync">Process Synchronization</Link>
            <Link to="/os/disk">Disk Scheduling</Link>
          </div>
          <div className="footer-nav-col">
            <h5>Project</h5>
            <Link to="/learn/process-management/sandbox">Interactive Sandbox</Link>
            <a href="https://github.com/glitchybhavi/system-zero-app#readme" target="_blank" rel="noopener noreferrer">Documentation</a>
            <a href="https://github.com/glitchybhavi/system-zero-app.git" target="_blank" rel="noopener noreferrer">GitHub</a>
          </div>
        </div>
      </div>

      {/* Middle Section (Overlapping Watermark Typography) */}
      <div className="footer-middle-section">
        <h1>System Zero</h1>
      </div>

      {/* Bottom Section */}
      <div className="footer-bottom-section">
        <div className="footer-logo">
          © 2026 System Zero
        </div>
        <div className="footer-bottom-links">
          <Link to="/simulation">Boot Simulator</Link>
          <Link to="/arch/isa">ISA Lab</Link>
          <Link to="/os/disk">Disk Lab</Link>
          <a href="https://github.com/glitchybhavi/system-zero-app.git" target="_blank" rel="noopener noreferrer">Source Code</a>
        </div>
      </div>
    </footer>
  );
}
