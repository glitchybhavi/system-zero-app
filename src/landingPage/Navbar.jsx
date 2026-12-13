import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Sun,
  Moon,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  TerminalSquare,
  Cpu,
  Layers,
  ArrowRight,
  LogIn,
  Menu,
  X,
  Accessibility
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import UserMenu from "../auth/UserMenu";
import { CURRICULUM_MODULES } from "./curriculumData";
import "./styles/Navbar.css";
import { Link } from "react-router-dom";

const NAV_ICON_SIZE = 18;

const NAV_LINKS = [
  { name: "Curriculum" },
  { name: "Sandbox", href: "/learn/process-management/sandbox" },
];

function getModuleIcon(iconType) {
  return iconType === "layers"
    ? <Layers size={NAV_ICON_SIZE} className="text-primary-accent" />
    : <Cpu size={NAV_ICON_SIZE} className="text-primary-accent" />;
}

export default function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated, openAuthModal } = useAuth();
  const [hoveredNav, setHoveredNav] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerView, setDrawerView] = useState("root");

  const isOpen = Boolean(hoveredNav);

  useEffect(() => {
    function handlePopState() {
      setIsDrawerOpen(false);
      setHoveredNav(null);
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsDrawerOpen(false);
        setHoveredNav(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const desktopMedia = window.matchMedia("(min-width: 1024px)");
    function handleMediaChange(event) {
      if (event.matches) setIsDrawerOpen(false);
    }
    desktopMedia.addEventListener("change", handleMediaChange);
    return () => desktopMedia.removeEventListener("change", handleMediaChange);
  }, []);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isDrawerOpen]);

  function openDrawer() {
    setDrawerView("root");
    setIsDrawerOpen(true);
  }

  function closeDrawer() {
    setIsDrawerOpen(false);
  }

  function openAccessibilityModal() {
    window.dispatchEvent(new Event("toggle-a11y-modal"));
  }

  function handleDesktopEnter(name) {
    if (window.matchMedia("(hover: hover) and (min-width: 1024px)").matches) {
      setHoveredNav(name);
    }
  }

  function handleDesktopFocus(name) {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      setHoveredNav(name);
    }
  }

  function handleNavBlur(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setHoveredNav(null);
    }
  }

  const drawerNode = createPortal(
    <>
      <div
        className={`drawer-scrim ${isDrawerOpen ? "is-open" : ""}`}
        onClick={closeDrawer}
        aria-hidden="true"
      />
      <aside
        id="mobile-nav-drawer"
        role="dialog"
        aria-modal={isDrawerOpen ? "true" : undefined}
        aria-hidden={!isDrawerOpen}
        aria-label="Mobile navigation"
        className={`drawer-panel ${isDrawerOpen ? "is-open" : ""}`}
      >
        <div className="drawer-top">
          {drawerView === "curriculum" ? (
            <button
              type="button"
              className="drawer-back-btn"
              onClick={() => setDrawerView("root")}
            >
              <ChevronLeft size={20} />
              <span>All</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="drawer-close-btn"
            onClick={closeDrawer}
            aria-label="Close navigation menu"
          >
            <X size={22} />
          </button>
        </div>

        <div className="drawer-viewport">
          <div className={`drawer-track ${drawerView === "curriculum" ? "show-sub" : ""}`}>
            <div className="drawer-slide" aria-hidden={drawerView !== "root"}>
              <div className="drawer-main-links">
                <button
                  type="button"
                  className="drawer-nav-row"
                  onClick={() => setDrawerView("curriculum")}
                  tabIndex={drawerView === "root" ? 0 : -1}
                >
                  <span>Curriculum</span>
                  <ChevronRight size={20} className="drawer-row-chevron" />
                </button>

                <Link
                  to="/learn/process-management/sandbox"
                  className="drawer-nav-row"
                  onClick={closeDrawer}
                  tabIndex={drawerView === "root" ? 0 : -1}
                >
                  <span>Sandbox</span>
                </Link>
              </div>

              <div className="drawer-utilities">
                <button
                  type="button"
                  className="drawer-utility-btn"
                  onClick={toggleTheme}
                  tabIndex={drawerView === "root" ? 0 : -1}
                >
                  {theme === "dark" ? <Sun size={NAV_ICON_SIZE} /> : <Moon size={NAV_ICON_SIZE} />}
                  <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                </button>
                <button
                  type="button"
                  className="drawer-utility-btn"
                  onClick={() => {
                    closeDrawer();
                    openAccessibilityModal();
                  }}
                  tabIndex={drawerView === "root" ? 0 : -1}
                >
                  <Accessibility size={NAV_ICON_SIZE} />
                  <span>Accessibility</span>
                </button>
              </div>
            </div>

            <div className="drawer-slide" aria-hidden={drawerView !== "curriculum"}>
              <h3 className="drawer-sub-heading">Curriculum</h3>
              <div className="drawer-modules">
                {CURRICULUM_MODULES.map((mod) => (
                  <div key={mod.title} className="drawer-module-group">
                    <div className="drawer-module-head">
                      {getModuleIcon(mod.iconType)}
                      <h4 className="module-title">{mod.title}</h4>
                    </div>
                    <ul className="drawer-topic-list">
                      {mod.topics.map((topic, i) => (
                        <li key={topic.id || i}>
                          {topic.link ? (
                            <Link
                              to={topic.link}
                              className="drawer-topic-link"
                              onClick={closeDrawer}
                              tabIndex={drawerView === "curriculum" ? 0 : -1}
                            >
                              {topic.title}
                            </Link>
                          ) : (
                            <span className="drawer-topic-disabled">{topic.title}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>,
    document.body
  );

  return (
    <>
      <nav
        className="navbar"
        onMouseLeave={() => setHoveredNav(null)}
        onBlur={handleNavBlur}
      >
        <div className={`navbar-blur-overlay ${isOpen ? "is-open" : ""}`} />
        <div className="navbar-glass-bg" />

        <div className="navbar-container">
          <Link to="/" className="navbar-logo" onClick={closeDrawer}>
            <div className="navbar-logo-icon">
              <TerminalSquare size={NAV_ICON_SIZE} />
            </div>
            <span className="navbar-logo-text">
              SYSTEM<span className="text-primary-accent">_ZERO</span>
            </span>
          </Link>

          <div className="navbar-links">
            {NAV_LINKS.map((link) => (
              <div
                key={link.name}
                className="navbar-item"
                onMouseEnter={() => handleDesktopEnter(link.name)}
                onFocus={() => handleDesktopFocus(link.name)}
              >
                {link.href ? (
                  <Link
                    to={link.href}
                    className={`navbar-link-btn ${hoveredNav === link.name ? "active" : ""}`}
                    onClick={() => setHoveredNav(null)}
                  >
                    {link.name}
                    <ChevronDown size={15} className={`navbar-chevron ${hoveredNav === link.name ? "rotate-180" : ""}`} />
                  </Link>
                ) : (
                  <button
                    type="button"
                    aria-expanded={hoveredNav === link.name}
                    onClick={() => setHoveredNav((prev) => (prev === link.name ? null : link.name))}
                    className={`navbar-link-btn bg-transparent border-0 cursor-pointer ${hoveredNav === link.name ? "active" : ""}`}
                  >
                    {link.name}
                    <ChevronDown size={15} className={`navbar-chevron ${hoveredNav === link.name ? "rotate-180" : ""}`} />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="navbar-controls">
            <button
              type="button"
              onClick={openAccessibilityModal}
              aria-label="Accessibility options"
              title="Accessibility (Alt+A)"
              className="theme-toggle-btn"
            >
              <Accessibility size={NAV_ICON_SIZE} />
            </button>

            <button onClick={toggleTheme} aria-label="Toggle theme" className="theme-toggle-btn">
              {theme === "dark" ? <Sun size={NAV_ICON_SIZE} /> : <Moon size={NAV_ICON_SIZE} />}
            </button>

            {isAuthenticated ? (
              <UserMenu />
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className="nav-auth-btn"
                aria-label="Sign in"
              >
                <LogIn size={15} />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              className="navbar-hamburger"
              aria-expanded={isDrawerOpen}
              aria-controls="mobile-nav-drawer"
              aria-label="Open navigation menu"
              onClick={openDrawer}
            >
              <Menu size={22} />
            </button>
          </div>
        </div>

        <div className={`navbar-dropdown ${isOpen ? "is-open" : ""}`}>
          <div className="navbar-dropdown-inner">
            {hoveredNav === "Curriculum" && (
              <div className="curriculum-grid">
                {CURRICULUM_MODULES.map((mod) => (
                  <div key={mod.title}>
                    <div className="module-header">
                      {getModuleIcon(mod.iconType)}
                      <h4 className="module-title">{mod.title}</h4>
                    </div>
                    <ul className="topic-list">
                      {mod.topics.map((topic, i) => (
                        <li key={topic.id || i}>
                          {topic.link ? (
                            <Link to={topic.link} className="topic-link" onClick={() => setHoveredNav(null)}>
                              <span>{topic.title}</span>
                              <ArrowRight size={16} className="topic-arrow-icon" />
                            </Link>
                          ) : (
                            <div className="topic-disabled">{topic.title}</div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {hoveredNav === "Sandbox" && (
              <div className="sandbox-content">
                <div className="sandbox-glow" />
                <TerminalSquare size={44} className="sandbox-icon text-primary-accent" />
                <h3 className="sandbox-title">Process Management Sandbox</h3>
                <p className="sandbox-status">
                  Interactive CPU scheduler, process states &amp; IPC playground
                </p>
                <Link
                  to="/learn/process-management/sandbox"
                  className="boot-system-btn"
                  onClick={() => setHoveredNav(null)}
                >
                  <span>Launch Interactive Sandbox</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            )}
          </div>
        </div>
      </nav>
      {drawerNode}
    </>
  );
}
