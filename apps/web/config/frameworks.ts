/**
 * 10 Prominent Product Management Frameworks.
 *
 * Source attribution citations credit the creators or popularizers.
 * Prodily teaches and applies these mental models in its curriculum.
 * These frameworks are established industry models and are not proprietary to Prodily.
 */

export interface FrameworkCitation {
  author: string
  source: string
  year?: string
  url?: string
}

export interface FrameworkWorkedExample {
  scenario: string
  application: string
  outcome: string
}

export interface RelatedLessonRef {
  slug: string
  title: string
  lessonNumber: number
}

export interface FrameworkDetail {
  slug: string
  title: string
  summary: string
  whenToUse: string
  workedExample: FrameworkWorkedExample
  citation: FrameworkCitation
  relatedLessons: RelatedLessonRef[]
  updatedAt: string
}

export const FRAMEWORK_DETAILS: FrameworkDetail[] = [
  {
    slug: 'rice',
    title: 'RICE Prioritization Framework',
    summary:
      'Ranks product ideas by four numbers: Reach, Impact, Confidence and Effort. Multiply the first three, divide by Effort, and compare the scores. It does not decide for you, but it shows what each person is assuming.',
    whenToUse:
      'Use RICE when you have a list of ideas, everyone has a favourite, and you need one way to compare them.',
    workedExample: {
      scenario:
        'Deciding whether to build automatic address lookup at checkout for an online shop.',
      application:
        'Reach is 6,000 checkouts a month. Impact is 2, for high. Confidence is 80%, because funnel data backs it. Effort is 2 person-months. (6,000 × 2 × 0.8) ÷ 2 = 4,800.',
      outcome:
        'The score is 4,800. On its own it means little. Next to the scores of your other ideas, it shows which one to argue for.',
    },
    citation: {
      author: 'Sean McBride',
      source: 'RICE: Simple prioritization for product managers, Intercom',
      year: '2016',
      url: 'https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/',
    },
    relatedLessons: [
      {
        slug: 'lesson-029',
        title: 'Prioritization Fundamentals',
        lessonNumber: 29,
      },
    ],
    updatedAt: '2026-11-15',
  },
  {
    slug: 'moscow',
    title: 'MoSCoW Prioritization',
    summary:
      'Sorts the work for a release into four groups: Must have, Should have, Could have, and Won\'t have this time. Everyone agrees up front on what can be dropped if time runs short.',
    whenToUse:
      'Use MoSCoW when the date is fixed and the scope is not, such as a first version or a release that keeps growing.',
    workedExample: {
      scenario:
        'Choosing what goes into the first version of a shared document editor.',
      application:
        'Must have: Real-time text sync, document autosave, and workspace authentication. Should have: Commenting threads and version history. Could have: Custom workspace branding and export to PDF. Won\'t have this time: Offline mode and third-party plugin integrations.',
      outcome:
        'The team builds the Must haves first. If the date gets tight, everyone already knows what to drop.',
    },
    citation: {
      author: 'Dai Clegg',
      source: 'Dynamic Systems Development Method (DSDM) Consortium',
      year: '1994',
    },
    relatedLessons: [
      {
        slug: 'lesson-029',
        title: 'Prioritization Fundamentals',
        lessonNumber: 29,
      },
    ],
    updatedAt: '2026-11-15',
  },
  {
    slug: 'kano-model',
    title: 'Kano Model',
    summary:
      'Groups features by how people feel when they are there and when they are missing. Some are expected, some get better the more you add, some are a pleasant surprise, and some nobody notices.',
    whenToUse:
      'Use the Kano Model when your backlog is full of small improvements and you are not sure the basics are good enough.',
    workedExample: {
      scenario:
        'Deciding where to spend effort on a mobile banking app.',
      application:
        'Fingerprint login and instant transaction updates are Must-be: people leave without them. Spending charts are Performance: the more accurate they are, the happier people get. Help with cancelling subscriptions is Attractive: nobody expects it.',
      outcome:
        'The team skips cosmetic settings nobody notices, fixes the basics first, then adds help with cancelling subscriptions as the surprise.',
    },
    citation: {
      author: 'Professor Noriaki Kano',
      source: 'Attractive Quality and Must-Be Quality, Tokyo University of Science',
      year: '1984',
    },
    relatedLessons: [
      {
        slug: 'lesson-029',
        title: 'Prioritization Fundamentals',
        lessonNumber: 29,
      },
      {
        slug: 'lesson-019',
        title: 'Opportunity Identification',
        lessonNumber: 19,
      },
    ],
    updatedAt: '2026-11-15',
  },
  {
    slug: 'jobs-to-be-done',
    title: 'Jobs to Be Done (JTBD)',
    summary:
      'People do not buy a product for its features. They hire it to make progress in a particular situation. The framework looks at three sides of that job: what they need to get done, how they want to feel, and how they want to be seen.',
    whenToUse:
      'Use Jobs to Be Done when people work around your product, or when you want to know what they would use if it did not exist.',
    workedExample: {
      scenario:
        'Finding out why remote team leads start using a written standup tool.',
      application:
        'Functional job: know what teammates finished yesterday without a long meeting. Emotional job: feel sure the project is on track without checking on everyone. Social job: be seen as a lead who trusts the team.',
      outcome:
        'The team drops its video recording idea and builds a short email summary, because the leads want to stop worrying, not to watch more updates.',
    },
    citation: {
      author: 'Clayton M. Christensen, Bob Moesta, and Anthony Ulwick',
      source: 'The Innovator\'s Solution and Outcome-Driven Innovation, Harvard Business School',
      year: '2003',
    },
    relatedLessons: [
      {
        slug: 'lesson-006',
        title: 'Jobs To Be Done',
        lessonNumber: 6,
      },
      {
        slug: 'lesson-018',
        title: 'Customer Segmentation',
        lessonNumber: 18,
      },
    ],
    updatedAt: '2026-11-15',
  },
  {
    slug: 'north-star-metric',
    title: 'North Star Metric Framework',
    summary:
      'One number that shows how much value customers get from the product. Under it sit a few input metrics that teams can move directly, such as how many people use it, how deeply and how often.',
    whenToUse:
      'Use a North Star Metric when teams pull in different directions, or when the number everyone celebrates, such as page views, says nothing about value.',
    workedExample: {
      scenario:
        'Choosing the main metric for a shared whiteboard product.',
      application:
        'North Star Metric: "Weekly Collaborating Workspaces" (workspaces where 2+ members edit in the same week). Inputs: new workspaces created, templates used per board, days active per person each week, and the share of invited people who join.',
      outcome:
        'Each team owns one input it can change, and nobody reports sign-ups as success on their own.',
    },
    citation: {
      author: 'Sean Ellis',
      source: 'Popularized by Sean Ellis and the Amplitude North Star Playbook',
      year: '2017',
      url: 'https://amplitude.com/north-star',
    },
    relatedLessons: [
      {
        slug: 'lesson-042',
        title: 'North Star Metrics & Metric Trees',
        lessonNumber: 42,
      },
      {
        slug: 'lesson-041',
        title: 'Product Metrics Fundamentals',
        lessonNumber: 41,
      },
    ],
    updatedAt: '2026-11-15',
  },
  {
    slug: 'heart-framework',
    title: 'Google HEART Framework',
    summary:
      'Measures user experience in five parts: Happiness, Engagement, Adoption, Retention and Task success. For each part you pick, write the goal, then the signal that shows it, then the metric.',
    whenToUse:
      'Use HEART when you redesign an important flow, or when design and engineering disagree about whether it got better.',
    workedExample: {
      scenario:
        'Checking whether an analytics dashboard builder is easy to use.',
      application:
        'Goal: people can build a chart without help. Signal: they finish one without going back or opening the help pages. Metrics: more than 88% finish (Task success), and they rate it above 4.4 out of 5 (Happiness).',
      outcome:
        'The team learns that people spent a long time on the page because drag and drop confused them, not because they enjoyed it. They simplify it.',
    },
    citation: {
      author: 'Kerry Rodden, Hilary Hutchinson, and Xin Fu',
      source: 'Measuring the User Experience on a Large Scale: User-Centered Metrics for Web Applications, Google / ACM CHI',
      year: '2010',
    },
    relatedLessons: [
      {
        slug: 'lesson-041',
        title: 'Product Metrics Fundamentals',
        lessonNumber: 41,
      },
      {
        slug: 'lesson-044',
        title: 'Cohort & Retention Analysis',
        lessonNumber: 44,
      },
    ],
    updatedAt: '2026-11-15',
  },
  {
    slug: 'aarrr-pirate-metrics',
    title: 'AARRR Pirate Metrics',
    summary:
      'Splits a product\'s growth into five steps: Acquisition (people find you), Activation (they get value the first time), Retention (they come back), Referral (they bring others) and Revenue (they pay).',
    whenToUse:
      'Use AARRR when growth has slowed and you need to find the step where most people leave.',
    workedExample: {
      scenario:
        'Finding where people drop out of a developer tool.',
      application:
        'Acquisition: 12,000 downloads a month. Activation: 2,400 run a first successful command within a day (20%). Retention: 960 of those are still active after 30 days (40%). Referral: 190 invite someone. Revenue: 110 companies move to a paid plan.',
      outcome:
        'The biggest loss is between download and first successful command, so the team makes installing it one line.',
    },
    citation: {
      author: 'Dave McClure',
      source: 'Startup Metrics for Pirates: AARRR!, 500 Startups',
      year: '2007',
    },
    relatedLessons: [
      {
        slug: 'lesson-043',
        title: 'Funnel Analysis',
        lessonNumber: 43,
      },
      {
        slug: 'lesson-004',
        title: 'Product Lifecycle',
        lessonNumber: 4,
      },
    ],
    updatedAt: '2026-11-15',
  },
  {
    slug: 'opportunity-solution-tree',
    title: 'Opportunity Solution Tree',
    summary:
      'A map with your goal at the top, the customer problems that affect it below, then possible solutions, then the tests that would prove them. It stops a team jumping from a goal straight to a feature.',
    whenToUse:
      'Use an Opportunity Solution Tree when you talk to customers often and need to turn what you hear into a few ideas worth testing.',
    workedExample: {
      scenario:
        'Getting more people to finish lessons on an online course.',
      application:
        'Goal: raise 30-day lesson completion from 22% to 35%. Problems people describe: "I forget to come back when I am interrupted" and "Lessons are too dense on my phone". Ideas for the first problem: a daily streak or an email reminder. Test: send the reminder to 500 students and compare.',
      outcome:
        'The test shows whether a simple reminder is enough before the team spends weeks on anything bigger.',
    },
    citation: {
      author: 'Teresa Torres',
      source: 'Continuous Discovery Habits: Discover Products that Create Customer Value and Business Value, Product Talk',
      year: '2021',
      url: 'https://www.producttalk.org/opportunity-solution-tree/',
    },
    relatedLessons: [
      {
        slug: 'lesson-020',
        title: 'Product Discovery Process',
        lessonNumber: 20,
      },
      {
        slug: 'lesson-019',
        title: 'Opportunity Identification',
        lessonNumber: 19,
      },
    ],
    updatedAt: '2026-11-15',
  },
  {
    slug: 'desirability-feasibility-viability',
    title: 'Desirability, Feasibility, Viability (DFV)',
    summary:
      'Three questions to ask of any idea. Do people want it? Can we build and run it? Does it work for the business? A good idea needs a yes to all three.',
    whenToUse:
      'Use DFV before you write a detailed spec, while it is still cheap to change your mind.',
    workedExample: {
      scenario:
        'Deciding whether to build automatic contract review for legal teams.',
      application:
        'Desirability: 15 paralegals say manual review takes them about 14 hours a week. Feasibility: a prototype reads 94% of clauses correctly and fast enough. Viability: customers would pay $120 a month, and running it costs about $18 per user.',
      outcome:
        'All three answers look good, so the team agrees to build a small first version.',
    },
    citation: {
      author: 'IDEO and Tim Brown',
      source: 'Change by Design: How Design Thinking Transforms Organizations and Inspires Innovation, HarperBusiness',
      year: '2009',
      url: 'https://www.ideo.com',
    },
    relatedLessons: [
      {
        slug: 'lesson-001',
        title: 'What is Product Management?',
        lessonNumber: 1,
      },
      {
        slug: 'lesson-003',
        title: 'Product Thinking',
        lessonNumber: 3,
      },
    ],
    updatedAt: '2026-11-15',
  },
  {
    slug: 'okrs',
    title: 'Objectives and Key Results (OKRs)',
    summary:
      'Pairs one Objective, which says where you want to go, with three to five Key Results, which are numbers that show you got there. Key Results measure what changed, not which tasks were done.',
    whenToUse:
      'Use OKRs when you plan a quarter and want teams to agree on the result while choosing for themselves how to reach it.',
    workedExample: {
      scenario:
        'Setting one quarter\'s goals for a team that works on onboarding.',
      application:
        'Objective: new learners get going in their first hour. Key Result 1: first-day lesson completion goes from 28% to 45%. Key Result 2: the share of new learners who need support goes from 12% to under 4%. Key Result 3: they rate onboarding 4.6 out of 5.',
      outcome:
        'The team can try a tour, a template or better hints. What counts is whether the numbers move.',
    },
    citation: {
      author: 'Andy Grove and John Doerr',
      source: 'High Output Management (Andy Grove, Intel) and Measure What Matters (John Doerr, Penguin)',
      year: '1983 / 2018',
    },
    relatedLessons: [
      {
        slug: 'lesson-010',
        title: 'Product Strategy Basics',
        lessonNumber: 10,
      },
      {
        slug: 'lesson-002',
        title: 'Product vs. Project',
        lessonNumber: 2,
      },
    ],
    updatedAt: '2026-11-15',
  },
]

export function getFrameworkBySlug(slug: string): FrameworkDetail | undefined {
  return FRAMEWORK_DETAILS.find((fw) => fw.slug === slug)
}

export function getAllFrameworkSlugs(): string[] {
  return FRAMEWORK_DETAILS.map((fw) => fw.slug)
}
