# Composition Patterns Skill

1. **Modular Components:** Keep every component under 200 lines each. Extract focused subcomponents cleanly into `src/components/`.
2. **Strict Server vs. Client Separation:** Keep `src/app/layout.tsx` and route shells as Server Components wherever possible. Place `"use client"` only on interactive leaf nodes.
3. **No Raw Fetch Loops in `useEffect`:** Never run raw `fetch()` inside `useEffect` without strict dependency guards and `AbortController` cleanup signals.
