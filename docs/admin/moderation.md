# Content Moderation & Quality Review — Operating Guide

**Location:** `/admin/moderation`  
**Workspace:** Operations $\rightarrow$ Moderation  
**Audience:** Administrators & Content Reviewers  

---

## 1. Purpose

The Moderation Workspace is the centralized review center for all learner-submitted content across Prodily: student testimonials, product feedback, module capstone deliverables, and public portfolio verifications.

---

## 2. Access & Permissions

- **Path:** Navigate to `/admin/moderation` from the sidebar.
- **Permissions:** Admin role required (`users.is_admin = true`; there is no email allowlist).

---

## 3. Moderation Tabs & Operational Procedures

### A. Testimonials Moderation (`?tab=testimonials`)
Review student reviews submitted upon completing courses or milestones:
1. Open the **Testimonials** tab.
2. Review learner quotes, star ratings (1–5), author names, and avatar photos.
3. **Approve / Publish:** Click **[ Publish ]** (or **Approve**). The testimonial status transitions to `published` and immediately appears on the public landing page.
4. **Reject / Archive:** Click **[ Reject ]**. The status transitions to `rejected` and is excluded from marketing sections.

### B. Product Feedback Review (`?tab=feedback`)
Inspect qualitative student feedback, bug reports, and suggestions:
1. Open the **Product Feedback** tab.
2. Filter feedback by category (`curriculum`, `platform`, `feature_request`, `general`).
3. Read student commentary and user metadata to identify product improvements.

### C. Capstone Deliverables Review (`?tab=capstones`)
Review student case study deliverables produced at the end of curriculum modules:
1. Open the **Capstones** tab.
2. Inspect the submitted deliverable text, module context, word count, and candidate retrospective.
3. Score each requirement, write the feedback, then choose **Approve**, **Ask for changes** or **Reject**.
4. **Visibility is the learner's choice.** Approving keeps a public capstone public and a private one private; it never publishes one. Asking for changes or rejecting takes a public capstone down. The learner then sends a new version and chooses again whether it is public.
5. **Email the learner** is on for every review. Switch it off to save the review without an email; the learner still gets the in-app note. One review sends at most one email.

### D. Portfolio Verification Queue (`?tab=portfolios`)
Despite its name, this tab grants/revokes **PM Fellow** designation (`is_fellow`), not the separate "Portfolio Verification" feature documented at [`docs/admin/portfolio-verification.md`](portfolio-verification.md). See [`docs/admin/fellow-designation.md`](fellow-designation.md) for full procedures on this queue.

### E. Fellow Requests Queue (`?tab=fellow-requests`)
A second, newer path to the same `is_fellow` designation: learners who reach full portfolio readiness can submit a request from Settings, which lands here for admin approval/rejection (rather than an admin having to browse every public portfolio). *Full procedures in [`docs/admin/fellow-designation.md`](fellow-designation.md).*

---

## 4. System Effects

- **Marketing Page Sync:** Published testimonials feed the homepage `PublishedTestimonialsSection` (`components/marketing/sections/published-testimonials.tsx`) and `/reviews`. The homepage section renders only once at least three approved rows exist, and it refreshes on the page cache window (hourly at most), not instantly. The older `testimonials.tsx` carousel section was deleted.
- **Portfolio Showcase:** A capstone the learner made public can be pinned as a featured case study on their public portfolio.
- **Fellow Requests:** Approving/rejecting a request also sends the learner an in-app notification (the legacy Portfolio Verification queue does not).
- **Audit Logging:** All moderation decisions (approve, publish, reject, toggle) are permanently recorded in `public.admin_audit_logs`.
