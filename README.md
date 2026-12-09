# PICCO

PICCO is a social platform prototype built with Next.js, React and TypeScript.

## Current milestone

This first commit establishes the responsive home/feed interface and local interaction prototypes:
- PICCO-branded responsive layout
- Top News feature and Stories row
- Feed cards, search filtering and like toggles
- Local post composer (posts exist only in browser memory)
- Mobile navigation

## Important status

This is **not yet a production social network**. Authentication, persistent database writes, real media uploads, messaging, notifications, moderation, reporting, account deletion and privacy enforcement are not implemented yet. The sample feed includes illustrative demo content.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Next milestones

1. Database schema and migrations (Neon PostgreSQL + Drizzle).
2. Authentication, sessions and account recovery.
3. Persistent profiles, posts, comments, likes and follows.
4. Secure image/video upload and processing.
5. Messaging, notifications and privacy controls.
6. Moderation, blocking, reporting, appeals and account deletion.
7. Automated tests, security review and closed beta.
