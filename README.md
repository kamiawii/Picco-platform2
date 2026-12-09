# PICCO

PICCO is a social platform built with Next.js, React, TypeScript and Neon PostgreSQL. It is being prepared for a closed beta.

## Current implementation

- Responsive PICCO home feed and mobile navigation.
- Registration, login, logout and cookie-based sessions.
- Personal, creator and business account types.
- Database-backed posts, likes, comments, polls and saved posts.
- Image, video, audio and document uploads through Vercel Blob.
- Stories with a 24-hour lifetime and view tracking.
- Short-form video posts with a 600-second maximum duration enforced by the application API.
- Profiles, profile editing, follows, private-account follow requests and blocking.
- Notifications for supported social actions.
- One-to-one and group conversations, messages, attachments, reactions, read state and expiring messages.
- Search for supported people and content categories.
- BBC RSS news aggregation.
- Privacy settings, reporting endpoints and account deletion with a 30-day grace period.
- Scheduled cleanup for expired stories, messages, sessions and deletion requests.
- Web app manifest and PICCO app icon.

Feature availability is not uniform across every surface. Some workflows still need fuller UI, automated tests and operational review before beta.

## Known launch gaps

PICCO is **not yet ready for unrestricted public launch**. Remaining work includes:

- Email verification and password reset.
- Admin moderation dashboard and documented report-review/appeal procedures.
- Real voice/video calling and live streaming; messaging is implemented, but calls are not.
- Push notifications and robust real-time delivery.
- User data export and complete account/data lifecycle review, including media-blob cleanup.
- Stronger video validation and media processing beyond client-provided metadata.
- Android installability polish, including standard 192px and 512px PNG app icons and offline/service-worker behavior.
- Full end-to-end, accessibility, privacy and security testing.
- Final legal review of privacy notice, terms, retention policy, age policy and support contact details.

A successful build or deployment does not prove every feature is complete or ready for public use.

## Technology

- Next.js App Router and React
- TypeScript
- Neon PostgreSQL with the Neon serverless driver
- Drizzle ORM and SQL migrations
- Vercel deployment and Vercel Blob media storage
- GitHub Actions for dependency audit, type checking and production build verification

## Environment variables

Configure secrets in deployment settings. Never commit real credentials.

Required:
- `DATABASE_URL`: Neon PostgreSQL connection string.

Configured for deployment operations:
- `BLOB_READ_WRITE_TOKEN`: Vercel Blob access token.
- `CRON_SECRET`: protects the scheduled cleanup endpoint.

See `.env.example` for the database variable format. Never paste secret values into issues or chat.

## Database setup

The project runs its idempotent SQL migration script during production builds through `prebuild`. Use a separate development database for local work; do not point local experiments at production.

```bash
npm install
npm run typecheck
npm run build
npm run dev
```

The production build runs the migration script first when `DATABASE_URL` is present.

## Scheduled cleanup

The Vercel cron configuration calls `/api/cron/delete-accounts` daily. Keep the endpoint protected by `CRON_SECRET` and confirm cron execution logs in Vercel before relying on automatic cleanup.

## Verification and release process

1. Make changes on GitHub.
2. Wait for GitHub Actions: dependency installation, production dependency audit, TypeScript checks and production build.
3. Confirm the matching commit has a READY Vercel deployment.
4. Check critical live routes and runtime logs.
5. Complete the closed-beta test plan, including account, privacy, upload, moderation and deletion scenarios.
6. Review provider usage limits and costs before inviting users.

Production URL: https://picco-platform2.vercel.app

GitHub repository: https://github.com/kamiawii/Picco-platform2
