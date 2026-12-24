# Home Harbor Design and Engineering Rules

## Product Priorities
- Serve small self-managing rental owners. Lead with today's exceptions and next actions, not analytics or marketing.
- Preserve routes, real data, forms, APIs, and existing business rules. Never replace live data with demonstration records.
- Keep repair automation paused unless the owner explicitly approves reactivation.

## Component Architecture
- Use React/TypeScript and Tailwind v4. Tokens live in `src/styles/theme.css` and are loaded through `src/styles/index.css`.
- Reuse `src/app/components/home-harbor-ui.tsx` for Button, PageHeader, badges, cards, empty/loading states, search/filter controls, and toast feedback.
- Use `src/app/components/app-shell.tsx` for desktop sidebar and mobile navigation. Do not introduce another navigation system.
- Use `src/app/components/ui/` for existing accessible primitives and `lucide-react` for icons.
- Keep repair views in `src/app/repairs/`; view-model hooks own screen state and repositories own API calls. Backend validation, authorization, booking decisions, and timers remain authoritative.

## Tokens and Layout
- Use `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, and `border-border` for neutral surfaces.
- Use `--hh-primary` for actions, `--hh-success*` for completed states, `--hh-warning*` for attention, and `--hh-urgent*` for urgency/errors. Always include text labels, not color alone.
- Do not add raw color utilities or inline hex colors to feature components. Add a semantic token only for a reusable meaning.
- Use the existing 8px spacing scale (`--hh-space-1` through `--hh-space-4`); 4px is allowed for compact internal alignment.
- Use existing radius/shadow tokens; inputs and buttons default to 12px radius. Do not add oversized cards or cards nested inside cards.
- System font stack, fixed type scale, zero letter spacing. Inputs must be at least 16px on iPhone to avoid focus zoom.
- Use fluid widths, `min-w-0` in flex/grid children, and wrapping text. No horizontal page overflow at 320px.
- Respect top/bottom and landscape safe-area insets. Mobile controls need 44px minimum targets; input/primary-action height is 48-56px.
- Keyboard-open forms must remain scrollable with the focused input and submit action reachable. Do not disable browser zoom.

## Accessible Behavior
- Every field has an explicit accessible label; place interactive password controls outside its label.
- Preserve input on failure. Distinguish `role="alert"` errors from `role="status"` success. Clear obsolete feedback when changing modes.
- Provide visible keyboard focus, disabled/loading states, and prevent duplicate submissions.
- Use 150-220ms purposeful transitions and honor reduced-motion preferences. Do not animate layout dimensions or add decorative motion.
- Check normal text contrast at 4.5:1 and large text at 3:1. Primary action text is white on the accessible primary token.

## Security and Data Boundaries
- Never expose secret/service-role/provider keys through Vite variables, logs, frontend code, or documentation.
- Clear account-specific state on sign-out and replace all portfolio fields from the current account's successful cloud load; missing fields must be empty, not cached or demo data.
- Do not authorize by client state or editable user metadata. Use backend user identity, ownership checks, RLS, and scoped capability links.
- Validate real request bytes and server-side file constraints; client validation is only for user experience.
- Do not cache repair capability links, authenticated API responses, or personal data in service-worker caches.

## Figma Workflow (When Connected)
- Fetch exact-node design context and screenshot before implementation; fetch metadata first if context is too large.
- Map Figma components and variables to the components/tokens above. Treat generated code as a visual reference, not a replacement architecture.
- Use supplied assets, preserve attribution, and do not add another icon library. Compare implemented screens with the approved reference.
- Figma was unavailable during rule creation; these rules reflect verified repository conventions, not a reviewed Figma file.

## Verification
- Run production build and focused regression tests after changes.
- For UI changes, use Playwright at 320px, 393px, landscape, and desktop; inspect screenshots, focus order, errors, and overflow.
- Browser emulation does not verify native notch/keyboard behavior. Sync iOS assets and separately check the simulator/device.
- Use test-only API fixtures, never live messaging, calls, or dispatch to verify UI flows.
