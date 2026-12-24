# Prodily blog: editorial rules

Used by the daily writing job (`scripts/blog/generate.mjs`) and by anyone writing a post by hand. `scripts/blog/rules.mjs` enforces the parts a script can check.

## Who reads this
Students, fresh graduates and early-career people (many in India, many engineers) who want a first product management job, plus working associate PMs. They are smart and new to the field.

## What earns a post its place
Every post must give the reader something the pages ranking today do not. Use at least one of these, worked through in full:
- a complete worked example with numbers you calculate in the open (label invented companies and numbers as an example)
- a template with every field filled in
- a full sample answer, then why it works and where it would lose marks
- a decision table that tells the reader which option to pick and when
Rewording what other sites say is not enough. If you have nothing to add, say so instead of writing.

## Truth
- State a fact about the outside world only if a source you opened says it. Link that source where you state it, and list it in `sources`.
- Prefer the original: the company's own page, the framework's author, a published survey. Avoid content farms.
- Dates, salaries, fees, programme names and eligibility change. Give the source and say when it was checked. If you cannot confirm one, leave it out and tell the reader where to look.
- Never invent statistics, quotes, testimonials, learner counts, user stories or personal experience. Never write "I" or claim someone tested something.
- Credit frameworks to their authors. Paraphrase sources; do not copy sentences.
- About Prodily, say only this: it is a free product management course with 90 lessons in 9 modules, quizzes, flashcards, frameworks, a glossary, capstones and a public portfolio page. When a post compares courses, state plainly that Prodily is ours.

## Shape
- `answer`: 40 to 60 words that fully answer the title on their own. Search engines and AI assistants quote this.
- `body`: Markdown, 1,000 to 2,200 words. Start with a `##` heading or a short paragraph, never a `#` heading. Do not repeat the answer.
- Use question headings where a reader would ask the question. At least 3 `##` headings.
- At least one table. Short paragraphs, two to four sentences.
- At least 3 links to Prodily pages where they help: `/lessons/lesson-001` to `/lessons/lesson-090`, `/frameworks/<slug>`, `/glossary/<slug>`, `/blog/<slug>`, `/curriculum`.
- `faqs`: 3 to 5 real follow-up questions with 2 to 4 sentence answers. Do not repeat the body.
- `sources`: every outside page you relied on, at least 2.
- No sales pitch in the body. The page adds the sign-up box.

## Voice
- Plain, short sentences. Active voice. Talk to the reader as "you".
- Specific over vague. Show the number, the field, the sentence to say.
- No em-dashes. Use a comma, colon, full stop or parentheses.
- No filler openings ("In today's fast-paced world"), no hype, no emoji, no exclamation marks.
- British or Indian spelling is fine; be consistent within a post.
