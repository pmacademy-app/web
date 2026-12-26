/** What the weekly "what is new" email lists, newest first. Add an entry only for something that is live. */
export const WHATS_NEW: ReadonlyArray<{ date: string; title: string; text: string; path: string; area: 'app' | 'site' }> = [
  {
    date: '2026-12-25',
    title: 'New capstone briefs',
    text: 'All nine capstones have a new brief, built around one made-up company, Kursi, with a data pack to work from.',
    path: '/capstones',
    area: 'app',
  },
  {
    date: '2026-12-25',
    title: 'A blog post every day',
    text: 'There is now a new post on the Prodily blog every day.',
    path: '/blog',
    area: 'site',
  },
]
