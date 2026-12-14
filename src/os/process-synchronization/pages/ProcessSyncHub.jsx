import "../styles/ProcessSyncHub.css";
import { Fragment, useState, useEffect, useMemo } from "react";
import { useLocation, Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Search,
  X,
  Layers,
  Cpu,
  AlertTriangle,
  ShieldCheck,
  Zap,
  RefreshCw,
  Lock,
  Activity,
  Workflow,
  Timer,
} from "lucide-react";
import CustomDropDown from "../base/CustomDropDown";
import { fetchProcessSyncOverview } from "../../../services/api";

const ICONS = {
  Layers,
  Cpu,
  AlertTriangle,
  ShieldCheck,
  Zap,
  RefreshCw,
  Lock,
  Activity,
  Workflow,
  Timer,
};

const DEFAULT_PAGE = {
  documentTitle: "System Zero | Process Synchronization Hub",
  title: "",
  subtitle: "",
  searchPlaceholder: "Search topic...",
  topicsPerPageLabel: "Topics per page:",
  launchButton: {
    label: "Launch Simulator",
    to: "/os/sync/race-condition",
  },
};

const PER_PAGE_OPTIONS = [
  { value: "all", label: "Show All" },
  { value: "2", label: "2 Topics / Page" },
  { value: "4", label: "4 Topics / Page" },
];

// Memoized in-memory cache so revisiting Process Sync Hub is instant without repeat API calls
let cachedOverviewData = null;

function parseOverviewData(data) {
  // Supports both { page, topics } JSON object and a direct topics array from json-server
  if (Array.isArray(data)) {
    return { pageMeta: DEFAULT_PAGE, topics: data };
  }
  const pageMeta = data.page
    ? {
        ...DEFAULT_PAGE,
        ...data.page,
        launchButton: data.page.launchButton || DEFAULT_PAGE.launchButton,
      }
    : DEFAULT_PAGE;
  return {
    pageMeta,
    topics: Array.isArray(data.topics) ? data.topics : [],
  };
}

function renderRichText(content) {
  if (typeof content === "string") {
    return content;
  }
  if (!Array.isArray(content)) {
    return null;
  }

  return content.map((part, idx) => {
    if (typeof part === "string") {
      return <Fragment key={idx}>{part}</Fragment>;
    }
    if (part.strong) {
      return <strong key={idx}>{part.strong}</strong>;
    }
    if (part.em) {
      return <em key={idx}>{part.em}</em>;
    }
    if (part.code) {
      return <code key={idx}>{part.code}</code>;
    }
    if (part.highlight) {
      return (
        <span key={idx} className="gradient-text-highlight">
          {part.highlight}
        </span>
      );
    }
    return null;
  });
}

function renderTopicSection(topic) {
  return (
    <section key={topic.id} id={topic.id} className="theory-section">
      <div className="theory-card-header-bar">
        <div className="theory-card-title-row">
          <span className="theory-card-pill">{topic.pill}</span>
          <h2 className="theory-card-title">{topic.title}</h2>
        </div>
        <p className="theory-card-lead">{renderRichText(topic.lead)}</p>
      </div>

      <div className="theory-subcard-grid">
        {topic.subcards.map((sub, idx) => {
          const IconComponent = ICONS[sub.icon];
          return (
            <div key={idx} className={`theory-subcard ${sub.accent}`}>
              <div className="theory-subcard-header">
                <div className="theory-subcard-icon">
                  {IconComponent && <IconComponent size={18} />}
                </div>
                <span className="theory-subcard-label">{sub.label}</span>
              </div>
              <p className="theory-subcard-body">{renderRichText(sub.body)}</p>
            </div>
          );
        })}
      </div>

      {topic.action && (
        <div className="theory-action-box">
          <Link to={topic.action.to} className="theory-visualize-btn">
            {topic.action.label} <ArrowRight size={16} />
          </Link>
        </div>
      )}

      {topic.conclusion && (
        <div className="theory-conclusion">
          <strong>{topic.conclusion.label}</strong>{" "}
          {renderRichText(topic.conclusion.text)}
        </div>
      )}
    </section>
  );
}

export default function ProcessSyncHub() {
  const location = useLocation();
  const [topics, setTopics] = useState(() => cachedOverviewData?.topics || []);
  const [pageMeta, setPageMeta] = useState(
    () => cachedOverviewData?.pageMeta || DEFAULT_PAGE
  );
  const [loading, setLoading] = useState(() => !cachedOverviewData);
  const [error, setError] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  const [search, setSearch] = useState("");
  const [perPage, setPerPage] = useState("all");
  const [page, setPage] = useState(1);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isCompact, setIsCompact] = useState(() => window.innerWidth <= 900);

  useEffect(() => {
    // Use cached data immediately on repeat visits; refetch only if cache is empty or user clicked Retry
    if (cachedOverviewData && reloadCount === 0) {
      return;
    }

    const controller = new AbortController();

    async function loadOverviewData() {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchProcessSyncOverview({
          signal: controller.signal,
        });
        const parsed = parseOverviewData(data);
        cachedOverviewData = parsed;
        setPageMeta(parsed.pageMeta);
        setTopics(parsed.topics);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError("Failed to load overview topics. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadOverviewData();
    return () => controller.abort();
  }, [reloadCount]);

  useEffect(() => {
    document.title = pageMeta.documentTitle || DEFAULT_PAGE.documentTitle;

    return () => {
      document.title =
        "System Zero | Interactive Computer Architecture and OS Simulator";
    };
  }, [pageMeta.documentTitle]);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY || document.documentElement.scrollTop || 0;
        if (window.innerWidth <= 900) {
          // Hysteresis prevents layout bounce when collapsing the subtitle on touch scroll
          setScrollProgress((prev) => {
            if (y > 60) return 1;
            if (y < 15) return 0;
            return prev;
          });
        } else {
          const maxScroll = 120;
          const progress = Math.min(1, Math.max(0, y / maxScroll));
          setScrollProgress(progress);
        }
        ticking = false;
      });
    };

    const handleResize = () => {
      setIsCompact(window.innerWidth <= 900);
      handleScroll();
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);
    handleScroll();
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  function handleSearchChange(event) {
    setSearch(event.target.value);
    setPage(1);
  }

  function handleClearSearch() {
    setSearch("");
    setPage(1);
  }

  function goToPage(newPage) {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const filteredTopics = useMemo(() => {
    const query = search.toLowerCase();
    return topics.filter((topic) => {
      const matchesHeading = topic.heading.toLowerCase().includes(query);
      const matchesTitle = topic.title.toLowerCase().includes(query);
      const matchesIndex = topic.index.toLowerCase().includes(query);
      return matchesHeading || matchesTitle || matchesIndex;
    });
  }, [topics, search]);

  let pageSize = filteredTopics.length;
  if (perPage === "2") {
    pageSize = 2;
  } else if (perPage === "4") {
    pageSize = 4;
  }
  if (pageSize === 0) {
    pageSize = 1;
  }

  const totalPages = Math.ceil(filteredTopics.length / pageSize);
  const startIndex = (page - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const visibleTopics = filteredTopics.slice(startIndex, endIndex);

  useEffect(() => {
    if (location.hash !== "" && topics.length > 0) {
      const sectionId = location.hash.slice(1);
      const foundIndex = filteredTopics.findIndex((t) => t.id === sectionId);

      if (foundIndex !== -1 && perPage !== "all") {
        const targetPage = Math.floor(foundIndex / pageSize) + 1;
        if (targetPage !== page) {
          setPage(targetPage);
          return;
        }
      }

      const element = document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }, [location.hash, location.key, page, perPage, pageSize, topics, search]);

  const pageButtons = [];
  for (let i = 1; i <= totalPages; i++) {
    const btnClass =
      i === page
        ? "theory-page-btn theory-page-num active"
        : "theory-page-btn theory-page-num";
    pageButtons.push(
      <button
        key={i}
        type="button"
        className={btnClass}
        onClick={() => goToPage(i)}
      >
        {i}
      </button>
    );
  }

  let sectionsContent = visibleTopics.map(renderTopicSection);
  if (loading) {
    sectionsContent = (
      <div className="theory-empty-state">Loading overview topics...</div>
    );
  } else if (error) {
    sectionsContent = (
      <div className="theory-empty-state">
        <p>{error}</p>
        <button
          type="button"
          className="theory-page-btn"
          style={{ marginTop: "0.75rem" }}
          onClick={() => setReloadCount((c) => c + 1)}
        >
          Retry
        </button>
      </div>
    );
  } else if (visibleTopics.length === 0) {
    sectionsContent = (
      <div className="theory-empty-state">
        {search.trim()
          ? `No topics found matching "${search}".`
          : "No overview topics available."}
      </div>
    );
  }

  let paginationComponent = null;
  if (totalPages > 1) {
    paginationComponent = (
      <div className="theory-pagination">
        <span className="theory-page-info">
          Page {page} of {totalPages} ({filteredTopics.length} topics)
        </span>
        <div className="theory-page-buttons">
          <button
            type="button"
            className="theory-page-btn"
            disabled={page === 1}
            onClick={() => goToPage(page - 1)}
          >
            Previous
          </button>
          {pageButtons}
          <span className="theory-page-mobile-status">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="theory-page-btn"
            disabled={page === totalPages}
            onClick={() => goToPage(page + 1)}
          >
            Next
          </button>
        </div>
      </div>
    );
  }

  const titleScale = 1 - scrollProgress * 0.18;
  const titleTranslateY = -scrollProgress * 2;
  const subtitleOpacity = Math.max(0, 1 - scrollProgress * 1.5);
  const subtitleMaxHeight =
    scrollProgress === 0
      ? "none"
      : `${Math.round((1 - scrollProgress) * 100)}px`;
  const subtitleTranslateY = -scrollProgress * 6;
  const headerPaddingBottom = `${Math.round(14 - scrollProgress * 14)}px`;
  const headerMarginBottom = `${Math.round(14 - scrollProgress * 14)}px`;
  const stickyGap = `${Math.round(16 - scrollProgress * 8)}px`;
  const stickyPaddingTop = `${Math.round(18 - scrollProgress * 8)}px`;
  const stickyPaddingBottom = `${Math.round(22 - scrollProgress * 6)}px`;

  const stickyHeaderStyle = isCompact
    ? undefined
    : {
        paddingTop: stickyPaddingTop,
        paddingBottom: stickyPaddingBottom,
        gap: stickyGap,
      };

  const articleHeaderStyle = isCompact
    ? undefined
    : {
        paddingBottom: headerPaddingBottom,
        marginBottom: headerMarginBottom,
      };

  const titleStyle = isCompact
    ? undefined
    : {
        transform: `scale(${titleScale}) translateY(${titleTranslateY}px)`,
      };

  const subtitleStyle = isCompact
    ? undefined
    : {
        opacity: subtitleOpacity,
        maxHeight: subtitleMaxHeight,
        transform: `translateY(${subtitleTranslateY}px)`,
        pointerEvents: scrollProgress > 0.8 ? "none" : "auto",
      };

  return (
    <div className="theory-page-container psync-hub">
      <article className="theory-article">
        <div
          className={`theory-sticky-header ${scrollProgress > 0.05 ? "is-stuck" : ""}`}
          style={stickyHeaderStyle}
        >
          <header className="theory-article-header" style={articleHeaderStyle}>
            <h1 style={titleStyle}>{pageMeta.title}</h1>
            <p className="theory-subtitle" style={subtitleStyle}>
              {pageMeta.subtitle}
            </p>
          </header>

          <div className="theory-toolbar">
            <div className="theory-search-wrapper">
              <Search size={16} className="theory-search-icon" />
              <input
                type="text"
                className="theory-search-input"
                placeholder={pageMeta.searchPlaceholder}
                value={search}
                onChange={handleSearchChange}
              />
              {search && (
                <div className="clearSearch">
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    title="Clear search"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
            <div className="theory-filter-group">
              <label htmlFor="topics-per-page">
                {pageMeta.topicsPerPageLabel}
              </label>
              <CustomDropDown
                value={perPage}
                onChange={(val) => {
                  setPerPage(val);
                  setPage(1);
                }}
                options={PER_PAGE_OPTIONS}
              />
            </div>
          </div>
        </div>

        {pageMeta.launchButton && (
          <Link
            to={pageMeta.launchButton.to}
            className="theory-launch-sim-btn"
          >
            <span>{pageMeta.launchButton.label}</span>
            <ArrowRight size={16} />
          </Link>
        )}

        {sectionsContent}

        {!loading && !error && visibleTopics.some((t) => t.id === "conclusion") && (
          <nav className="theory-module-nav" aria-label="Module navigation">
            <Link to="/learn/process-management" className="theory-module-btn theory-module-btn-prev">
              <ArrowLeft size={18} className="theory-module-btn-icon" />
              <span className="theory-module-btn-text">
                <span className="theory-module-btn-kicker">Previous Module</span>
                <span className="theory-module-btn-title">Process Management</span>
              </span>
            </Link>

            <Link to="/os/disk" className="theory-module-btn theory-module-btn-next">
              <span className="theory-module-btn-text">
                <span className="theory-module-btn-kicker">Next Module</span>
                <span className="theory-module-btn-title">Disk Scheduling</span>
              </span>
              <ArrowRight size={18} className="theory-module-btn-icon" />
            </Link>
          </nav>
        )}

        {paginationComponent}
      </article>
    </div>
  );
}
