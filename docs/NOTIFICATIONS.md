# Notifications (Prodily)

Code lives in `apps/web/`. Email delivery is in [`EMAIL_SYSTEM.md`](EMAIL_SYSTEM.md). Broadcasts and announcements are written by an admin in the admin console.

## 1. Data

- `in_app_notifications`: the in-app messages.
- `user_notification_preferences`: the learner's channel choices.
- `notification_events` and `email_delivery_events`: delivery history.
- Idempotency keys stop the same notification being sent twice.

## 2. Notification center

The bell in the top bar (`components/notifications/NotificationBell.tsx`) opens `NotificationCenterDrawer.tsx`, a dialog that fits small screens. `/notifications` only redirects to `/dashboard`.

- Items are grouped as Today, Yesterday, This Week and Earlier.
- Opening it marks the shown items as read.
- API: `GET` and `PATCH /api/notifications`, under the learner's own token.

Achievement celebrations use `GET /api/notifications/celebrations`.

## 3. Announcements

`components/layout/SystemAnnouncementBanner.tsx` shows rows from `system_announcements` (`GET /api/announcements/active`). A dismissal is saved in local storage and through `/api/announcements/[id]/dismiss`.

## 4. Scheduled delivery

`/api/cron/process-broadcasts` sends due email and in-app broadcasts and publishes due announcements. See [`CRON_AND_SCHEDULING.md`](CRON_AND_SCHEDULING.md).

The `IN_APP_NOTIFICATIONS_ENABLED` flag is stored in `system_settings.feature_flags` (on by default).
