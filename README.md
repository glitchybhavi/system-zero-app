<div align="center">

# SYSTEM_ZERO

**Watch a computer think—from silicon logic gates to concurrent operating system kernels, live in your browser.**

An interactive, zero-setup Computer Organization and Operating Systems simulator built with React 19, Vite, Redux Toolkit, and Three.js.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=flat-square&logo=vercel)](https://system-zero-app.vercel.app/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-2.13-764ABC?style=flat-square&logo=redux&logoColor=white)](https://redux-toolkit.js.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-000000?style=flat-square&logo=threedotjs)](https://threejs.org/)
[![Vitest](https://img.shields.io/badge/Tests-35_Passing-22C55E?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev/)

[Live Demo](https://system-zero-app.vercel.app/) · [Why System Zero](#why-system-zero) · [Curriculum Modules](#curriculum-modules) · [Architecture](#engineering--architecture) · [REST API](#rest-api-reference) · [Quick Start](#developer-quick-start) · [Testing](#automated-testing)

</div>

---

**Live Demo:** https://system-zero-app.vercel.app/

---

## Why System Zero?

Core systems subjects—**Computer Organization** and **Operating Systems**—are fundamentally dynamic. Instruction fetch-decode-execute cycles, cache misses, virtual page translations, CPU scheduling queues, race conditions, semaphores, and disk head sweeps happen continuously in time, yet students usually encounter them only as static diagrams on textbook pages.

**System Zero** replaces static abstractions with a live, browser-native systems laboratory:

- **Zero Installation**: Runs directly in any modern browser on desktop, tablet, or mobile—no virtual machines, compilers, or local toolchains required.
- **Driven by Real State, Not Canned Videos**: Every register edit, thread step, semaphore permit, memory access, and disk queue drives an actual underlying simulation engine in real time.
- **Built for Both Classroom Demos and Self-Study**: Combines guided theory hubs, interactive 3D hardware models, step-by-step code visualizers, and diagnostic quizzes in one unified platform.

---

## Curriculum at a Glance

| Phase | Module | Route | Key Capabilities |
| :--- | :--- | :--- | :--- |
| **Landing** | Interactive Showcase | `/` | 3D Hero scene, scroll-driven hardware/OS visualizers, curriculum deck, live IDE preview |
| **01 · COA** | Digital Logic & Basic Computer Structure | `/simulation` | 3D motherboard boot sequence, registers, program counter tunnel, and interactive 3D ALU |
| **01 · COA** | ISA & CPU Design | `/arch/isa/*` | 16-bit instruction format builder, fetch-decode-execute cycle, control unit decoder, datapath, 3D CPU chip |
| **01 · COA** | Memory Organization & Hierarchy | `/arch/memory/*` | L1/L2/RAM Effective Access Time (EAT) lab, cache mapping, virtual paging, dynamic allocation, 3D RAM |
| **02 · OS** | Process Management & Scheduling | `/learn/process-management/*` | Theory hub, live Process State & CPU Scheduler Sandbox, server-graded OS quiz + external CS trivia |
| **02 · OS** | Process Synchronization | `/os/sync/*` | REST-backed Theory Hub + 6 concurrency simulators (Race Condition through Readers–Writers) + mobile landscape engine |
| **02 · OS** | Storage & Disk Scheduling | `/os/disk/*` | 3D disk platter, live seek trajectory chart, and 6-algorithm benchmark (FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK) |

---

## Curriculum Modules

### Phase 01: Computer Organization

#### 1. Digital Logic & Basic Computer Structure (`/simulation`)
*Source: `src/bootSystem/`*

Brings hardware startup to life using real-time Three.js WebGL scenes:
- **Motherboard & Power Sequence (`MotherboardHook.jsx`)**: Visualizes power routing and system initialization.
- **3D Registers & Program Counter (`CpuRegisters.jsx`)**: Interactive 3D register bank demonstrating instruction flow.
- **3D ALU Playground (`CpuAlu.jsx`)**: Experiment with arithmetic and logic operations inside a 3D processor core.
- **Viewport-Aware WebGL (`threePerf.js`)**: Automatically pauses offscreen animation loops via `IntersectionObserver` and adapts rendering quality for mobile GPUs.

#### 2. Instruction Set Architecture & CPU Design (`/arch/isa/*`)
*Source: `src/arch/isa/` · Redux slice: `isa`*

A four-part interactive processor workbench paired with a 3D CPU model (`IsaCpuChip3D.jsx`):
- **Instruction Format (`/arch/isa/format`)**: Construct binary/hex instructions with validated 12-bit address fields and latch instructions directly into state.
- **Instruction Cycle (`/arch/isa/cycle`)**: Step visually through Fetch, Decode, and Execute stages.
- **Control Unit (`/arch/isa/control`)**: Interactive hardware decoder schematic mapping opcodes to control lines.
- **Datapath (`/arch/isa/datapath`)**: Trace data flow across internal buses, ALU, registers, and memory.

#### 3. Memory Organization & Hierarchy (`/arch/memory/*`)
*Source: `src/arch/memory/` · Redux slice: `memory` · Engine: `memoryEngine.js`*

Explores how modern systems bridge the CPU–memory speed gap alongside a 3D RAM visualizer (`MemoryRam3D.jsx`):
- **Memory Hierarchy (`/arch/memory/hierarchy`)**: Real-time Effective Access Time (EAT) and speedup calculator across L1, optional L2, and Main RAM, with REST-fetched tier specs and search filtering.
- **Cache Mapping (`/arch/memory/cache`)**: Visualizes cache line placement, lookups, hits, and misses.
- **Virtual Paging (`/arch/memory/paging`)**: Demonstrates page table translation and 8-bit page offsets (`0x00–0xFF`).
- **Memory Allocation (`/arch/memory/allocation`)**: Simulates dynamic block allocation across a 256 KB RAM space.

---

### Phase 02: Operating Systems

#### 4. Process Management & CPU Scheduling (`/learn/process-management/*`)
*Source: `src/os/process-management/` · Redux slice: `processManagement`*

Split into three lazy-loaded experiences backed by `schedulerEngine` and `ProgressContext`:
- **Theory Hub**: Structured guide to process concepts, PCBs, state diagrams, and scheduling policies.
- **Process Sandbox**: Create custom processes with controlled form validation, watch live state transitions (New, Ready, Running, Waiting, Terminated), and run CPU scheduling algorithms interactively.
- **Diagnostic Knowledge Quiz**: Topic-filtered quizzes graded server-side via `POST /api/quiz`, plus live Computer Science trivia fetched and normalized from Open Trivia DB.

#### 5. Process Synchronization (`/os/sync/*`)
*Source: `src/os/process-synchronization/` · Redux slices: `config`, `raceCondition` · Context: `SyncUIContext`*

A full concurrency lab pairing a REST-driven Theory Hub with six interactive, step-by-step simulators:
- **Theory Hub (`/os/sync`)**: Loads structured topics from `GET /api/sync-topics` with `AbortController` cleanup, module-level in-memory caching for zero-flicker repeat visits, `useMemo`-cached search filtering, pagination, hash-aware deep linking, and a scroll-shrinking sticky header with mobile touch hysteresis.
- **Race Condition (`/os/sync/race-condition`)**: Redux-managed simulator demonstrating how interleaving non-atomic `LOAD → ADD → STORE` operations causes Lost Updates and vault balance drift.
- **Peterson's Solution (`/os/sync/peterson`)**: Two-process software mutual exclusion (`flag[]`, `turn`) demonstrating busy-waiting, mutual exclusion, and bounded waiting.
- **Mutex Locks (`/os/sync/mutex`)**: Scales dynamically to 2–5 threads with lock ownership tracking and a live `wastedSpins` metric highlighting spinlock CPU waste.
- **Counting Semaphores (`/os/sync/semaphore`)**: Configurable permit counter (`S`) with a FIFO blocked wait queue, contrasting blocking `sleep`/`wakeup` against busy-waiting.
- **Producer–Consumer (`/os/sync/producer-consumer`)**: Circular bounded buffer (2–4 slots) synchronized with `empty`, `full`, and `mutex` semaphores and side-by-side dual-column code highlighting.
- **Readers–Writers (`/os/sync/readers-writers`)**: First Readers–Writers problem (`read_count` + `rw_mutex`), allowing concurrent readers while enforcing exclusive writer access.
- **Unified Simulator Controls**: Manual per-thread stepping, variable-speed Auto playback (`0.5x–2x`) with Pause/Resume/Stop/Reset, live `CodeViewer` line highlighting, guided narration, and an adaptive validated `SimulationConfigModal` synced across simulators via Redux `configVersion` and `extraReducers`.

#### 6. Storage & Disk Scheduling (`/os/disk/*`)
*Source: `src/storage/disk/` · Redux slice: `disk` · Engine: `diskAlgorithms.js`*

Benchmarks disk head movement across cylinders `0–199` for **FCFS, SSTF, SCAN, C-SCAN, LOOK, and C-LOOK**:
- **3D Platter (`/os/disk/platter`)**: Animated 3D disk platter chassis (`DiskPlatter3D.jsx`) mirroring live head position.
- **Seek Trajectory (`/os/disk/trajectory`)**: Visual seek-path plot and cumulative distance breakdown (`DiskSeekChart.jsx`).
- **Benchmark Controls (`/os/disk/benchmark`)**: Validated request queue input (`DiskControlsCard.jsx`) for comparing total seek distance across algorithms.

---

## Engineering & Architecture

System Zero is engineered with production frontend patterns rather than monolithic page scripts:

- **Route-Based Lazy Loading**: All top-level modules are code-split via `React.lazy()` and `<Suspense>` in `src/App.jsx`, producing isolated JS/CSS chunks per route so initial page load stays fast even on mobile networks.
- **Three-Tier State Strategy**:
  - **Redux Toolkit (`src/store/store.js`)**: Six domain slices (`config`, `raceCondition`, `isa`, `memory`, `disk`, `processManagement`) with Immer immutable updates and `extraReducers` cross-slice synchronization.
  - **React Context API**: Scoped providers (`ThemeContext`, `AuthContext`, `SyncUIContext`, `ProgressContext`) for theme, auth sessions, modals, drawers, and `localStorage`-persisted preferences without prop drilling.
  - **Local State + Refs**: High-frequency simulator animations and tracked `timeoutsRef` cleanups keep global renders lean and prevent memory leaks on unmount.
- **Responsive Engineering Across All Viewports**:
  - Supports ultrawide/4K displays (`1921px–3200px+`), laptops, tablets (`900px`), and phones down to `360px` using fluid `clamp()` sizing, `100svh`, and `env(safe-area-inset-*)` spacing.
  - Global `Navbar` transitions from a desktop hover mega-menu (`>= 1024px`) to a `createPortal` slide-out drawer with body scroll locking.
  - **Mobile Landscape Simulator Shell (`CompactSimLayout.jsx` + `useCompactLandscape.js`)**: Prompts portrait phone users to rotate, then uses `ResizeObserver` to proportionally `scale()` fixed-coordinate arenas (`980px` logical stage), complete with swipeable drawers protected by a `32px` OS edge-gesture guard, haptic feedback, and native Fullscreen Focus Mode.
  - **Mobile Three.js Optimization (`threeResize.js`, `threePerf.js`)**: Dynamically widens camera FOV in portrait aspect ratios, caps `devicePixelRatio` to `1.5`, disables heavy glass transmission passes on mobile, and suspends `requestAnimationFrame` when canvases scroll out of view.
- **Accessibility & Theming**:
  - Zero-FOUC inline theme bootstrap script in `index.html` (`dark` / `light`).
  - Global Accessibility Controls modal (`PMAccessibilityToolbar`) supporting text scaling, high contrast, grayscale, and link highlighting, alongside `@media (prefers-reduced-motion: reduce)`.
  - Client-side Authentication (`AuthContext`, `LoginPage`, `AuthModal`) supporting demo accounts, registration validation, and `localStorage` vs. `sessionStorage` ("Remember Me") persistence.

---

## REST API Reference

API endpoints work identically in local development (via custom Vite middleware in `vite.config.js`) and in production (as Vercel serverless functions under `api/`):

| Method & Endpoint | Query / Body Parameters | Behavior |
| :--- | :--- | :--- |
| `GET /api/sync-topics` | `?q=<text>`, `?page=<n>&limit=<n>`, `?topic=<id>` | Returns Process Synchronization theory metadata and topics with server-side search, pagination, or single-topic lookup (`404` if not found). |
| `GET /api/quiz` | `?topic=<name>` | Returns OS diagnostic quiz questions (optionally filtered by topic) with `X-Total-Count` header. |
| `POST /api/quiz` | `{ answers: { [id]: optionId }, questionIds?: string[] }` | Validates completeness (`400` with `missingIds` if incomplete) and grades submissions server-side (`200` with `score`, `total`, `isPassed`). |
| `External` Open Trivia DB | `fetchExternalCsTrivia({ amount })` | Fetches and normalizes live Computer Science multiple-choice trivia in `src/services/api.js`. |

---

## Project Structure

```text
system-zero-app/
├── api/                                # Vercel serverless REST handlers
│   ├── _lib/dataStore.js               # Shared JSON file loader & response helpers
│   ├── quiz.js                         # GET/POST /api/quiz handler
│   └── sync-topics.js                  # GET /api/sync-topics handler
├── public/                             # Static assets & structured JSON datasets
├── src/
│   ├── __tests__/                      # Global Auth, Accessibility & 404 tests
│   ├── arch/
│   │   ├── isa/                        # ISA & CPU Design module + Redux slice + tests
│   │   └── memory/                     # Memory Hierarchy module + engine + slice + tests
│   ├── auth/                           # Login page, AuthModal, UserMenu, AuthToast
│   ├── bootSystem/                     # 3D CPU/ALU/Registers boot module + threePerf.js
│   ├── context/                        # Global ThemeContext & AuthContext
│   ├── landingPage/                    # 3D Hero, scroll visualizers, Navbar, Footer, threeResize.js
│   ├── notFound/                       # 404 fallback route
│   ├── os/
│   │   ├── process-management/         # Theory, CPU Scheduler Sandbox, Quiz, A11y Toolbar
│   │   └── process-synchronization/    # Hub, 6 Simulators, CompactSimLayout, Redux, Tests
│   ├── services/                       # REST API client (api.js) & API test suite
│   ├── shared/                         # ModuleBottomNav & ModuleResponsive.css
│   ├── storage/disk/                   # Disk Scheduling engine, 3D Platter, Charts, Tests
│   ├── store/store.js                  # Root Redux Toolkit store (6 slices)
│   ├── App.jsx                         # Lazy-loaded routing & global providers
│   └── main.jsx                        # Application entry point
├── .env.example                        # Optional API endpoint override variables
├── index.html                          # HTML shell + zero-FOUC theme bootstrap
├── vercel.json                         # Vercel SPA rewrites & serverless file bundling
├── vite.config.js                      # Vite build config + local /api middleware
└── vitest.config.js                    # Vitest + jsdom configuration
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & Build** | React 19, Vite 8, React Router v7 |
| **State Management** | Redux Toolkit (`@reduxjs/toolkit`, `react-redux`), React Context API |
| **3D & Motion** | Three.js (WebGL), Framer Motion, Lenis Smooth Scroll |
| **Styling & Icons** | Tailwind CSS 3, Modular Scoped CSS + Custom Properties, Lucide React |
| **API & Hosting** | Vercel Serverless Functions, Custom Vite Dev Middleware |
| **Testing & Linting** | Vitest, React Testing Library, `@testing-library/jest-dom`, jsdom, ESLint |

---

## Developer Quick Start

### Prerequisites
- Node.js 18+ and npm

### 1. Clone and Install
```bash
git clone https://github.com/glitchybhavi/system-zero-app.git
cd system-zero-app
npm install
```

### 2. Optional Environment Configuration
The app works out of the box using the built-in `/api/*` endpoints. To point to custom endpoints (such as a local `json-server`), copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
```env
VITE_PROCESS_SYNC_OVERVIEW_API_URL=/api/sync-topics
VITE_QUIZ_API_URL=/api/quiz
```

### 3. Run Locally
```bash
npm run dev
```
Open `http://localhost:5173`.

To test responsive layouts and mobile landscape mode on a physical phone over your local Wi-Fi network:
```bash
npm run dev -- --host
```

### 4. Build, Preview & Lint
```bash
npm run build      # Production bundle via Vite
npm run preview    # Preview production build locally (includes /api middleware)
npm run lint       # Run ESLint across the codebase
```

---

## Automated Testing

Run the full test suite with:
```bash
npm test
```

The repository includes **10 Vitest suites (35 passing tests)** using **React Testing Library** and **jsdom**:

| Area | Test Suite | Coverage |
| :--- | :--- | :--- |
| **Process Synchronization** | `src/os/process-synchronization/__tests__/processSync.test.jsx` | Redux lost-update interleaving, `applyConfig` + `resetSim`, `SimulationConfigModal` validation & Redux/Context integration |
| **REST API Layer** | `src/services/__tests__/restApi.test.js` | `GET /api/sync-topics` search/pagination/404, `GET/POST /api/quiz` filtering & grading, Open Trivia DB normalization |
| **ISA & CPU** | `src/arch/isa/__tests__/isaSlice.test.jsx` | Redux ISA state + 12-bit hex address form validation |
| **Memory Hierarchy** | `src/arch/memory/__tests__/memoryEngine.test.js`, `MemoryHierarchyUI.test.jsx` | EAT/cache/paging calculations + REST fetch, loading, search & retry UI states |
| **Process Management** | `src/os/process-management/__tests__/schedulerEngine.test.js`, `ProcessSpawnerAndQuiz.test.jsx`, `PMAccessibilityToolbar.test.jsx` | CPU scheduling engine, spawner form validation, quiz flow, and accessibility controls |
| **Disk Scheduling** | `src/storage/disk/__tests__/diskAlgorithms.test.jsx` | Seek distance algorithms + cylinder queue bounds validation |
| **Global Auth & UI** | `src/__tests__/AuthAndGlobalUI.test.jsx` | Login/Register validation, `sessionStorage` vs. `localStorage`, global Accessibility modal, and 404 fallback |

---

## Deployment

System Zero is configured for zero-config deployment on **Vercel** via `vercel.json`:
- Static assets build with `npm run build` (`dist/`).
- `api/*.js` deploys automatically as serverless functions with `public/*.json` bundled via `includeFiles`.
- All non-API routes rewrite to `/index.html` to support client-side React Router navigation.
