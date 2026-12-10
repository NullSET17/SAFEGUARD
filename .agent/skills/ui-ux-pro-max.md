# UI/UX Pro Max Skill

1. **Reference-Driven Ingestion:** When Person C pastes a Magic UI, v0, Aceternity, or React Bits link/CLI/code, treat it as the visual source of truth, place components cleanly in `src/components/`, sync dark/light polarity in `layout.tsx` and `globals.css`, and register custom Tailwind v4 `@keyframes` inside `@theme` in `globals.css`. If no reference is pasted, default cleanly to shadcn/ui semantic tokens with one high-contrast primary accent.
2. **Strict 60-30-10 Color & Contrast:** 60% dominant canvas with chosen texture, 30% elevated Bento surfaces with crisp `1px–2px` borders, 10% single focal accent; minimum `14px` (`text-sm`) readable body text.
3. **Desktop Workstation Ergonomics (`md:` / `lg:`):** 12-column split workspace (`lg:col-span-5` inputs left, `lg:col-span-7` outputs right inside `max-w-7xl` above the fold), compact desktop control density (`md:min-h-9 md:text-sm`), `Ctrl/Cmd + Enter` submit & `Esc` reset shortcuts with `<kbd>` badges, and crisp pointer hover transitions.
4. **Mobile-First Ergonomics (`< 768px`):** Minimum `44px x 44px` (`min-h-11 min-w-11`) touch targets with `gap-2` spacing, `text-base md:text-sm` (`16px` mobile) inputs to prevent browser auto-zoom, `min-h-dvh` viewport height, `ResponsiveContainer` on charts, and `min-w-0` + `break-words` to prevent horizontal scrolling down to `375px`.
5. **Zero Broken Links & 4 Mandatory UI States:** Open directly into the core utility (`<= 8`-word headline) with zero dead `#` nav links or non-functional buttons; display `font-mono` live execution telemetry (latency/confidence); use `recharts` ONLY for genuine numerical metrics; and implement:
   - (1) **Empty state** with 3 clickable demo chips from `mock-data.ts`,
   - (2) **Layout-matched Skeleton loading** with step pills (no bare spinners),
   - (3) **Populated state** with one-click copy + `sonner` toast, and
   - (4) **Non-blocking `sonner` Error toast** with retry trigger plus automatic offline/network-drop fallback support.
