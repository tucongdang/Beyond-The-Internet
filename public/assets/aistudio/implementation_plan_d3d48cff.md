# BTI 2027 Comprehensive System Optimization Plan

A comprehensive architectural and performance overhaul for the **Beyond The Internet 2027 (BTI 2027)** live competition platform—eliminating $O(N^2)$ Firebase sync bottlenecks, isolating React render trees, streamlining Admin-to-Stage coordination, hardening Mobile Arena responsiveness, and resolving TypeScript build errors for zero-jank auditorium execution.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> All core optimization priorities below were confirmed during Phase 1 alignment. Please review the remaining architectural default before approving execution.

- **Confirmed Decision 1 — Full-System Optimization Scope**: Optimize across all five pillars simultaneously: overall architecture/UX, Admin & Stage coordination flows, TypeScript & codebase stability, Mobile Arena rendering smoothness, and Firebase Realtime sync speed.
- **Confirmed Decision 2 — Comprehensive Refactoring Depth**: Streamline both underlying state/sync architecture and UI processing flows rather than applying surface patches.
- **Confirmed Decision 3 — Live Auditorium Priority**: Minimize synchronization overhead and eliminate redundant UI re-renders during high-concurrency live rounds.
- **Open Architectural Default — Role-Scoped Data Streaming vs. Full Audience Sync**:
  - *Recommended Default*: Audience devices subscribe only to active match state, personal responses/predictions, and lightweight question aggregates during live play—loading full historical logs only on demand—while Admin and Stage Projector views retain full real-time telemetry via incremental delta updates.
  - *Impact*: Cuts per-user Firestore reads and mobile main-thread JSON serialization by over 90% in a crowded auditorium without reducing any live Stage or Admin analytics fidelity.

---

### 1. Overview & Core Concept

- **What It Does**: Transforms BTI 2027 from a monolithic root-driven sync architecture into a role-scoped, delta-synchronized, render-isolated live quiz engine capable of sustaining hundreds of simultaneous mobile participants alongside instantaneous Stage Projector and Admin Console transitions.
- **Target Audience / Persona**:
  - **Live Auditorium Audience (Mobile Arena)**: Needs sub-100ms input acknowledgement, zero frame drops while dragging/typing or adjusting Confidence Multipliers, and minimal battery/network drain over congested hall Wi-Fi or 4G/5G.
  - **Technical Operators & Stage Coordinators (Admin Console & Projector)**: Needs deterministic match-state transitions (`STANDBY` → `ACTIVE` → `LOCKED` → `REVEAL`), instantaneous Stage previewing, and lag-free live scoring/leaderboard updates without UI freeze during answer bursts.
- **Key Value**: Eliminates main-thread serialization stalls, prevents cascading root re-renders on high-frequency countdown/response ticks, cuts initial mobile JS payload via modular code splitting, and restores clean TypeScript type-checking (`tsc --noEmit` passing cleanly).

---

### 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Mobile Arena Join & Play Flow**: Participant scans QR or opens the app → enters streamlined Cyber-Academic landing/waiting view → receives instant active question skeleton transition → locks answer + Confidence Multiplier (`1.0x–3.0x`) with optimistic local confirmation → sees crisp reveal state and updated personal tally without waiting on full-hall response rebuilds.
  2. **Admin-to-Stage Live Coordination Flow**: Operator signs in through a single unified session controller → opens the Live Match Control Workspace where match transport (`Next`, `Activate`, `Lock`, `Reveal`), live answer distribution, and Stage Projector preview sit in the primary focal plane → switches seamlessly to on-demand Analytics, Question Bank, Emergency Poll History, or Logs tabs that load asynchronously without slowing live transport controls.
  3. **Background & Weak-Network Resilience Flow**: When a participant switches apps or experiences hall Wi-Fi drops, non-critical polling (`presence`, ping telemetry) pauses automatically when hidden, while submissions queue reliably into background sync and flush cleanly on reconnect.

- **Visual Identity & Theme (Cyber-Academic BTI 2027)**:
  - *Aesthetic Direction*: High-contrast, precision Cyber-Academic arena interface—authoritative stage telemetry for operators and distraction-free tactile execution on mobile.
  - *Color Palette & Mood*: Anchored on Deep Void Obsidian (`--background: #0D0420`), Cyber Violet Surface (`--card: #190839`), and Electric Rose-Quartz Accent (`--primary / --accent: #F7CAC9`), supported by semantic Emerald (`#10B981`), Amber (`#F59E0B`), and Crimson (`#EF4444`) state indicators for match phases and validation. All legacy `2026` copy defaults are normalized to `BTI 2027`.
  - *Typography & Hierarchy*: Configured display/body families (`SVN-Gilroy` / `NEXON Lv1 Gothic`) paired with `font-mono tabular-nums` across every countdown clock, live answer counter, latency gauge, rank delta, and Confidence Multiplier readout so rapidly changing numbers never shift layout horizontally.
  - *Component Styling & Layout*: Strict sharp geometry (`rounded-[2px]` / `rounded-[4px]`), crisp `1px` architectural borders, `44×44px` minimum mobile touch targets, sticky bottom action bars capped under `15%` viewport height, and an Admin workspace grid reserving primary horizontal real estate for live question transport and stage preview.

- **Interactive Feedback & Motion**:
  - **Compositor-Only Motion**: High-frequency countdown urgency cues, Confidence Multiplier shimmer/nudge confirmations, and question entrance transitions use GPU-composited `transform` and `opacity` only, with automatic throttling under Battery Saver mode or `prefers-reduced-motion`.
  - **Zero-Layout-Shift Transitions**: Question switches display matched skeleton geometry (`AudienceQuestionSkeleton`) so buttons never jump under a participant's thumb during live transitions.
  - **Resilient Error & Offline Feedback**: Error boundaries recover cleanly per view without crashing the whole session, and offline/sync status surfaces as a compact non-blocking banner rather than modal interruptions.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Role-Scoped Firestore Listeners & Incremental Delta Merging**
  - *Chosen Approach*: Split realtime subscriptions by active role. Audience clients listen to `game_state/current`, personal notifications, and **user-scoped / active-question queries**, while Admin and Projector views process `responses`, `contestant_predictions`, and `champion_votes` using incremental `docChanges()` updates rather than rebuilding full in-memory maps on every snapshot.
  - *Why*: Eliminates $O(N^2)$ client work and redundant reads when hundreds of audience members answer simultaneously, keeping mobile CPUs cool and Firestore quotas protected.
  - *Alternatives Considered*: Retaining global whole-collection listeners on every device with client-side throttling. Passed over because network bandwidth and initial payload download still scale poorly in a crowded hall.

- **Decision 2 — Idle/Debounced Local Persistence Instead of Synchronous Hot-Path Serialization**
  - *Chosen Approach*: Replace immediate synchronous `localStorage` JSON stringification inside every snapshot callback with coalesced `1500ms` debounced / `requestIdleCallback` persistence, while keeping optimistic in-memory updates and critical submission backup queues immediate.
  - *Why*: `JSON.stringify` on thousands of cached responses blocks the JavaScript main thread for tens of milliseconds per tap on mid-range mobile devices, causing audible/visual scroll and slider stutter.
  - *Alternatives Considered*: Moving all runtime caches to IndexedDB exclusively. Passed over because synchronous fallback keys remain valuable for instant cold-boot hydration when combined with debounced background flushes.

- **Decision 3 — Render Isolation & Aggressive Code Splitting**
  - *Chosen Approach*: Decouple high-frequency state streams (`presence`, `countdown`, `currentResponses`, `allResponses`) from the root shell via targeted subscriptions/selectors, memoize version-keyed leaderboard/scoring computations, lazy-load the Stage Projector preview inside Admin as well as secondary Admin tabs and modals, and remove obsolete backup component files.
  - *Why*: Prevents unrelated navigation bars, drawers, and inactive views from re-rendering every second or on every audience tap, and shrinks initial mobile bundle download.
  - *Alternatives Considered*: Leaving monolithic root props with shallow `React.memo` wrappers. Passed over because new object references from snapshot rebuilds still invalidate shallow memoization unless state slices and collection references are stabilized.

- **Decision 4 — Unified Admin Session & TypeScript Strictness Restoration**
  - *Chosen Approach*: Install matching React 19 type definitions, strongly type error boundary and timer references (`ReturnType<typeof setTimeout>`), consolidate duplicated Admin auth/inactivity timeout logic into one session controller, and enforce structured Firestore permission-error reporting + startup server connection verification.
  - *Why*: Ensures `tsc --noEmit` passes cleanly before every deployment, prevents silent stale-timer leaks or split-brain Admin logouts, and guarantees diagnostic clarity if Firestore security rules reject an operation.
  - *Alternatives Considered*: Suppressing TypeScript errors with `@ts-ignore` or loose compiler flags. Passed over because masked type drift creates runtime fragility during live competition operations.

---

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        REALTIME SYNC & PERSISTENCE LAYER                   │
│  ┌──────────────────────┐   ┌───────────────────────┐   ┌───────────────┐  │
│  │ Startup Server Check │   │ Role-Scoped Listeners │   │ Offline Queue │  │
│  │ (getDocFromServer)   │   │ • game_state/current  │   │ & Background  │  │
│  └──────────┬───────────┘   │ • docChanges() deltas │   │ Sync Replay   │  │
│             │               └───────────┬───────────┘   └───────┬───────┘  │
│             └───────────────────────────┼───────────────────────┘          │
│                                         ▼                                  │
│                  ┌─────────────────────────────────────────────┐           │
│                  │   Coalesced Memory Store + Versioned Cache  │           │
│                  │   • Debounced / Idle Local Persistence      │           │
│                  │   • Structured Firestore Error Telemetry    │           │
│                  └──────────┬───────────────────┬──────────────┘           │
└─────────────────────────────┼───────────────────┼──────────────────────────┘
                              │                   │
          ┌───────────────────▼───┐           ┌───▼───────────────────────┐
          │   MOBILE ARENA SHELL  │           │  ADMIN & STAGE WORKSPACE  │
          │  (Lazy Role Bundle)   │           │    (Lazy Role Bundle)     │
          │ ┌───────────────────┐ │           │ ┌───────────────────────┐ │
          │ │ Isolated Slices:  │ │           │ │ Unified Session Guard │ │
          │ │ • Match State     │ │           │ │ & Inactivity Controller│ │
          │ │ • Local Timer     │ │           │ └───────────┬───────────┘ │
          │ │ • Own Submission  │ │           │             ▼             │
          │ └─────────┬─────────┘ │           │ ┌───────────────────────┐ │
          │           ▼           │           │ │ Primary Live Console  │ │
          │ ┌───────────────────┐ │           │ │ • Transport & Tally   │ │
          │ │ GPU-Only Motion & │ │           │ │ • Lazy Stage Preview  │ │
          │ │ Tab-Hidden Pause  │ │           │ └───────────┬───────────┘ │
          │ └───────────────────┘ │           │             ▼             │
          └───────────────────────┘           │ ┌───────────────────────┐ │
                                              │ │ Lazy Secondary Panels │ │
                                              │ │ • Analytics / Charts  │ │
                                              │ │ • Bank / Logs / Polls │ │
                                              │ └───────────────────────┘ │
                                              └───────────────────────────┘
```

- **Data Model & State**:
  - **Match Transport State (`game_state/current`)**: Authoritative stage clock (`server_start_time`, `time_limit`, `status`), active `question_id`, staking/voting locks, and normalized BTI 2027 defaults. Broadcasts only when match metadata changes, without triggering response listener cascades unless `question_id` transitions.
  - **Versioned Response & Prediction Maps**: Maintained incrementally via Firestore `docChanges()`. Each write mutates only the affected `[questionId][uid]` slot and increments a lightweight monotonic revision token so derived scoring (`calculateLeaderboard`, `calculateTeamScores`, `calculateUserTrends`, `calculateSurvivalStats`) recomputes at most once per dirty batch.
  - **Unified Admin Session State**: Single source of truth for operator token, role permissions, and idle lock countdown—removing duplicate listeners and interval timers across parent and portal layers.

- **Interactive Component & State Mapping**:
  - **Audience Answer & Confidence Multiplier Interaction**: Selecting an option or sliding `1.0x–3.0x` updates local component state immediately with GPU-composited feedback (`transform`/`opacity`), writes optimistically to the user's scoped cache slot, and persists to Firestore / offline replay queue without triggering hall-wide recalculations on the client.
  - **Admin Match Transport & Stage Preview**: Pressing `Activate`, `Lock`, `Reveal`, or `Next Question` invokes coalesced state updates (`updateGameState`), triggers a single stage sync pulse, and updates an asynchronously loaded Projector preview container without blocking operator buttons on heavy chart or export bundles.
  - **Secondary Modals & Analytics Tabs**: Question Bank editing, CSV/image exports, Audit Logs, and Recharts telemetry mount inside `Suspense` boundaries only when opened, keeping memory footprint flat during live competition transport.
  - **Visibility & Error Recovery**: `document.visibilityState` pauses non-essential timers (`presence` heartbeats, ping probes) when backgrounded and reconciles immediately upon returning to foreground; view-level error boundaries catch rendering faults with one-tap recovery.

- **Key Sequences & Operational Safeguards**:
  - **Startup Sequence**: Verify Firestore server connectivity (`getDocFromServer`), hydrate cached state synchronously from storage once on boot, attach role-appropriate realtime listeners, and validate active Admin session expiry if in Operator mode.
  - **Firestore Error & Security Contract**: Wrap Firestore reads, queries, writes, and snapshot error callbacks with structured `OperationType` metadata so permission errors surface exact collection paths and auth context immediately without silently failing.
  - **Build & Type Verification Gate**: Restore complete React 19 type definitions, eliminate legacy/backup files and untyped timers, and verify zero errors across both TypeScript (`tsc --noEmit`) and production bundle output (`npm run build`).
