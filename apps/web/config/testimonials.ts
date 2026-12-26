/**
 * Public testimonials are off by owner decision (2026-12-25): the published rows were not
 * real learner feedback. While false, the homepage section, /reviews, its footer and sitemap
 * links and GET /api/testimonials show nothing. Learners can still submit a review and
 * admins can still moderate it. Set to true only when every published row is real.
 */
export const PUBLIC_TESTIMONIALS_ENABLED: boolean = false
