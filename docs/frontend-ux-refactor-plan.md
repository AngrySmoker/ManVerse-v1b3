# Frontend UX Refactor and Experience Plan

Date: 2026-02-20
Owner: Frontend
Scope: `app/` (React + Vite UI layer for web and desktop shell)

## 0. Phase 0 execution status (in progress)

Completed in current implementation batch:
- Route-level lazy loading enabled for major pages in `app/App.tsx` with `Suspense` fallback.
- Bundle strategy improved with Vite manual chunks in `app/vite.config.ts`.
- Motion foundation created in `app/lib/motion.ts` and wired into key components (`PageTransition`, `SeriesCard`, shell filter panel).
- Reduced-motion baseline added in `app/index.css` and respected by app-level transitions.
- Accessibility baseline improved for shell and filter dropdown menus (ARIA + escape behavior).
- Theme foundation extended with a new `Liquid Glass` theme in `app/lib/theme.tsx` and `app/index.css`.
- Type safety baseline improved:
  - `allowJs` disabled in `app/tsconfig.json`
  - shell route payloads narrowed in `app/lib/navigation.ts` and `app/hooks/useAppNavigation.ts`
  - provider source narrowing fixed in `app/lib/api.ts`
  - removed explicit `any` usage in `app/lib/anilist.ts`, core pages, and shell-related components
- Test harness scaffolding added:
  - unit/component: `vitest` config + initial tests
  - e2e: `playwright` config + smoke test
- Shell decomposition started in production code:
  - `AppShell`, `TopNav`, `TopNavPrimary`, `TopNavActions`, `GlobalSearchBar`, `MobileNavMenu`
  - `TopNavMobileActions`
  - `UpdateBanners`
  - `AppGlobalModals`
  - `AppMainContent`
  - navigation controller extracted to `useAppNavigation`
  - route parsing/storage helpers extracted to `app/lib/navigation.ts`
  - app shell runtime controllers extracted to hooks:
    - `useDesktopUpdates`
    - `useAppChromeLayout`
    - `useRedirectGuard`
    - `useAuthBootstrap`
    - `useAniListSession`
    - `useAppMenus`
    - `useAuthActions`
  - `app/App.tsx` reduced to ~655 lines from the previous ~2k+ controller size
- Shell choreography and visual system upgraded:
  - shared shell motion utilities (`getShellSectionMotion`, `getFilterRailMotion`, `getFloatingButtonMotion`)
  - glass-surface primitives and ambient background effects in `app/index.css`
  - shell controls/menus migrated to motion-aware glass styles
- Theme system expanded with curated packs:
  - `Ocean Depths`, `Tech Innovation`, `Modern Minimalist`, `Midnight Galaxy`
- First page modular split started:
  - details page formatting/provider helper utilities extracted to `app/pages/details/helpers.ts`
  - home page constants/types/utils extracted to `app/pages/home/*`
- GSAP choreography baseline shipped:
  - `gsap` + `@gsap/react` integrated
  - shared GSAP tokens in `app/lib/gsap.ts`
  - reusable hooks in `app/hooks/useGsapReveal.ts` and `app/hooks/useGsapCardHover.ts`
  - GSAP wiring applied to search shell, cards, and home section reveals
- Accessibility primitives extended for shell menus:
  - keyboard menu navigation + focus helpers in `app/lib/menu-navigation.ts`
  - desktop/mobile account menus, search source menu, theme menu, and mobile nav now support escape + arrow/home/end navigation
  - notifications panel now has dialog semantics and keyboard close support
- Radix migration started for shell controls:
  - `ThemeMenu` and `SearchSourceMenu` now use `@radix-ui/react-dropdown-menu`
  - shell menus keep glass styling and now rely on Radix focus + dismiss primitives
- Additional page modular splits:
  - settings section config extracted to `app/pages/settings/config.ts`
  - details reconcile types extracted to `app/pages/details/types.ts`
  - details provider-search utilities extracted to `app/pages/details/provider-search.ts`
  - details chapter/progress utilities extracted to `app/pages/details/chapter-utils.ts`
- Validation status:
  - `pnpm --filter ./app typecheck` passing
  - `pnpm --filter ./app test` passing
  - `pnpm --filter ./app build` passing
  - `pnpm --filter ./app test:e2e` passing
- Build footprint now chunked for smoother UX delivery:
  - no chunk-size warning
  - largest chunks currently: `vendor-react` ~168 kB, `index` ~208 kB, `vendor-motion` ~114 kB, `vendor-gsap` ~70 kB, `vendor-ui` ~54 kB (pre-gzip)

Remaining for full Phase 0 completion:
- Continue Radix migration for remaining custom shell menus/popovers/dialogs (profile/login/notifications and mobile nav patterns).
- Continue modular splits for `app/pages/Details.tsx` and `app/pages/Settings.tsx` (Home split now in progress).

## 1. Baseline audit (current state)

### Architecture and maintainability
- The app shell remains an orchestration layer: `app/App.tsx` is now 655 lines (down from ~2k+) and still coordinates routing, auth, and shell state.
- The largest screens are also monoliths:
  - `app/pages/Details.tsx` 3099 lines
  - `app/pages/Settings.tsx` 2541 lines
  - `app/pages/Home.tsx` 1384 lines
  - `app/pages/Reader.tsx` 1318 lines
- Routing is hand-rolled with `window.history` state instead of a typed router.
- UI state is split across many local `useState` calls and duplicated menu/action rendering paths.

### Type safety
- `app/tsconfig.json` has `allowJs: false`.
- Explicit `any` usage in `app/` was removed (only incidental comment text remains).

### Performance and delivery
- Production build now uses route-level lazy chunks and vendor splitting (`react`, `motion`, `gsap`).
- Latest build does not emit Vite chunk-size warnings.

### UX and motion consistency
- Motion exists (`framer-motion`), but usage is ad hoc (no centralized motion tokens, no shared choreography system).
- Loading and empty states are inconsistent across pages/components.
- Theming uses CSS variables and custom overrides, but many components still hardcode specific colors/classes.
- No reduced-motion strategy is implemented.

### Accessibility and interaction quality
- Menus and popovers are mostly custom div/button constructs without robust ARIA patterns.
- Keyboard and focus treatment is inconsistent.
- Header interaction shows layout overlap at medium widths under some states (observed in local run while filters are open).

### Quality and testing
- Frontend test harness is active:
  - unit/component tests via `vitest`
  - e2e smoke via `playwright`

## 2. Product direction

Target outcome: a premium, modern reading UX with smooth and creative motion, strong visual identity, and predictable interaction patterns across mobile + desktop.

Principles:
- Keep navigation and reading interactions fast and obvious.
- Motion should guide, not distract.
- Theme system should be token-first and scalable.
- Avoid visual/framework fragmentation by standardizing primitives.

## 3. Framework and library strategy

## 3.1 Keep vs change
- Keep: React + Vite + Tailwind.
- Add:
  - `@tanstack/react-router` for typed route architecture and route-level code splitting.
  - `@tanstack/react-query` for data fetching/cache/loading state consistency.
  - `gsap` (+ `@gsap/react`) for premium timeline/scroll motion where Framer Motion is less expressive.
  - `radix-ui` primitives (directly or via `shadcn/ui`) for accessible menus/popovers/dialogs.
  - `class-variance-authority` + `tailwind-merge` for scalable component variants.
- Keep Framer Motion for component-level enter/exit and micro transitions.

## 3.2 UI kit decision
- Recommended baseline: `shadcn/ui` + custom styling.
- Use third-party component libraries selectively:
  - Do not mix `flowbite`, `aceternity`, and `shadcn` broadly in the same surfaces.
  - Extract visual ideas, but ship one coherent component system.

Reason:
- Consistency, maintainability, and predictable accessibility behavior are more important than speed from mixed kits.

## 4. Motion architecture (GSAP + Framer)

Define a two-layer system:

- Layer A (Framer Motion): component and route transitions
  - cards, popovers, tab/content swaps, modal enter/exit
- Layer B (GSAP): timeline-driven experiential motion
  - hero sequences
  - scroll-linked reveals/parallax
  - staged loading narratives
  - complex shared transitions where timeline control matters

Rules:
- Centralize timing/easing in motion tokens.
- Support `prefers-reduced-motion`.
- Avoid competing animation engines on the same element/property at the same time.

Suggested motion tokens:
- Durations: `120`, `180`, `240`, `320`, `500`, `800` ms
- Easing families: `standard`, `emphasized`, `spring-soft`, `spring-snappy`

## 5. Theme system upgrade (theme-factory style)

Current theme implementation is a strong base. Refactor it into a formal token pipeline:

- Core tokens: raw palette values
- Semantic tokens: `bg.canvas`, `bg.surface`, `text.primary`, `accent.brand`, etc.
- Component tokens: card, input, chip, nav, modal, reader chrome
- Motion tokens: durations/easing by intent

Theme packs to ship first:
- `Ocean Depths` (calm premium dark)
- `Tech Innovation` (high contrast modern)
- `Modern Minimalist` (light neutral)
- `Midnight Galaxy` (cinematic dark)

Also include one signature pack:
- `Liquid Glass` (iOS-inspired translucency with restrained blur and bright edge highlights)

## 6. UX refactor plan by area

### 6.1 App shell and navigation
- Split `App.tsx` into:
  - `AppShell`
  - `TopNav`
  - `GlobalSearchBar`
  - `UserMenu`
  - `ThemeMenu`
  - `NotificationBell`
  - `MobileNavSheet`
- Replace hand-rolled route parsing/history with typed routes.
- Make nav/search/filter layout responsive without overlap collisions.

### 6.2 Search and discovery
- Convert search into a command-bar-like experience:
  - debounced input with explicit progress and provider status timeline
  - keyboard shortcuts (`/` focus, `esc` clear/close)
  - improved empty/loading states
- Use a unified filter panel component with consistent dropdown behavior and accessibility.

### 6.3 Details page
- Break `Details.tsx` into submodules:
  - hero/header
  - provider picker
  - chapter list
  - info tab
  - recommendations
  - mapping/remap dialogs
- Add animated chapter row virtualization for very large chapter lists.

### 6.4 Reader
- Keep current strong reader fundamentals, but improve:
  - chapter switch transitions
  - progress feedback animations
  - settings sheet ergonomics on mobile
  - clearer prefetch indicators

### 6.5 Loading and feedback system
- Build one loading framework:
  - skeleton presets per surface (card/list/detail/reader)
  - progress pulses and staged loader text
  - global toast style cleanup and motion standardization

## 7. Implementation phases

### Phase 0: Foundations (1 sprint)
- Add router, query layer, strict TS baseline for `app/`.
- Create design tokens (`colors`, `radius`, `spacing`, `motion`).
- Add accessibility + reduced-motion baseline.
- Add test harness (`vitest`, `@testing-library/react`, `playwright`).

### Phase 1: App shell decomposition (1 sprint)
- Split `App.tsx` into shell components.
- Migrate menus/popovers/dialogs to Radix-based primitives.
- Implement responsive header fix and route-level code splitting.

### Phase 2: Discovery/search experience (1 sprint)
- Rebuild global search bar and filter panel.
- Introduce provider status timeline and polished loading states.
- Add keyboard-first interactions and command shortcuts.

### Phase 3: Details and chapter system (1-2 sprints)
- Modularize details page.
- Upgrade chapter list interaction and provider mapping UX.
- Apply motion system presets and consistent loading behavior.

### Phase 4: Reader premium polish (1 sprint)
- Add GSAP-enhanced transitions where beneficial.
- Refine mobile controls and chapter overlay.
- Add robust performance guards for low-end devices.

### Phase 5: Theme-factory rollout (1 sprint)
- Ship 4 curated theme packs + Liquid Glass.
- Persist per-user theme/motion preferences.
- Add theme preview gallery and import/export format.

## 8. Success metrics

- UX quality:
  - Reduce nav/search interaction friction (measured by task completion and click depth in usability sessions)
  - Eliminate layout overlap regressions on key breakpoints
- Performance:
  - Reduce initial JS chunk from ~704 kB to < 450 kB before gzip
  - Keep animation frame drops below 5% on mid-tier hardware during common interactions
- Reliability:
  - > 80% unit/component coverage on new UI modules
  - Core e2e flows passing: search, details open, chapter switch, login modal, theme change
- Accessibility:
  - Keyboard-complete navigation on top-level shell and menus
  - Reduced-motion mode covers major transitions

## 9. Risks and mitigations

- Risk: Refactor scope is too large and blocks releases.
  - Mitigation: ship by vertical slices with feature flags and route-by-route migration.
- Risk: Mixing GSAP and Framer causes animation conflicts.
  - Mitigation: ownership rules per component and a shared animation utility layer.
- Risk: UI kit churn causes inconsistency.
  - Mitigation: standardize on one primitive layer and enforce component contracts.

## 10. Immediate execution backlog (first PRs)

1. Add architecture scaffolding:
   - router + query setup
   - lazy route splitting
   - `ui/` primitives foundation
2. Extract `TopNav` and `GlobalSearchBar` from `App.tsx`.
3. Introduce motion token file and reduced-motion support.
4. Add unified loading components and replace first 3 surfaces.
5. Add frontend test pipeline and initial smoke e2e.
