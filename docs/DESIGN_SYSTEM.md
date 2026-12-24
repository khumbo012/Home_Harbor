# Mobile design contract
Use Branding/Brand-board and Branding/App-icon as visual references. Obtain approved exportable lighthouse artwork before shipping. Preserve forest green actions, ivory canvas, white cards, sea-glass confirmations and labeled amber/red exceptions. Verify palette contrast before adopting sampled values.

|Pattern|Reuse or extend|Interaction contract|
|---|---|---|
|Navigation|app-shell.tsx|Today, Properties, Repairs, Tasks, More. Move Docs and Settings under More. Keep sidebar, account routes and capability links. Restore scroll and filters on back.|
|Headers and brief|home-harbor-ui.tsx PageHeader, cards and badges|Compact add and bell controls. One decision count and direct next action. Show clear state only after complete load.|
|Lists|Shared search, filter chips, property and unit selectors|Counts derive from matching data. Reset incompatible unit on property change. Distinguish empty from filtered-out.|
|Forms|operation-sheet.tsx and ui primitives|Explicit labels, typed dates, optional unknowns, cancel and discard confirmation. Disable duplicate submit. Focus first invalid field.|
|Records|Document and equipment rows, RepairTimeline|Private preview only after authorization. Text status, chronological evidence, accessible file actions.|
|Feedback|Shared loading, empty, toast and error components|role=status for confirmed updates, role=alert for failures. Keep entered values. Retry checks receipt first.|
|Capacity|Shared usage meter and limit sheet|Label verified numerator, limit and units. No simulated usage. Return to interrupted form after confirmation.|

Use src/styles/theme.css via index.css. Semantic background, card, foreground, muted and border utilities plus --hh-primary, success, warning and urgent families. System typography with zero tracking. 8px spacing increments, 4px compact alignment, 12px control corners. No nested cards. Use Lucide and accessible primitives.

Test 320px, 393px, landscape and desktop. Wrap long addresses, use min-w-0 and safe insets. Targets ≥44px, primary controls 48–56px, iPhone inputs ≥16px. Text contrast ≥4.5:1 or 3:1 for large type. Preserve zoom, keyboard reach, visible focus and reduced motion. Use 150–220ms transitions without layout animation. Validate native keyboard separately. Never ship device frames, sample photos, timestamps, prices presented as paid status or mock-only annotations.
