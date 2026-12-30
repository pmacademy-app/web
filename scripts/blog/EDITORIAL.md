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

## Being found
Search engines and AI assistants pick pages the same way: the page is about the question, and it answers it better than the others.
- One post answers one question. Its main search phrase, as people type it, goes in `seoTitle` (near the start), `title`, the first 100 words and one `##` heading. Use it naturally and do not repeat it to fill space.
- Answer the other wordings and follow-up questions inside the same post. A separate page for each wording is against Google's spam policy.
- State facts plainly with the number, price or date in the same sentence, so the sentence still works when quoted alone. Hedge only where the source does.
- Many readers are in India. Use rupees and situations they know (campus hiring, UPI, an app they use) when it does not change the answer.

## Truth
- State a fact about the outside world only if a source you opened says it. Link that source where you state it, and list it in `sources`.
- Prefer the original: the company's own page, the framework's author, a published survey. Avoid content farms. Use the source's real title, not one you made up.
- Dates, salaries, fees, programme names and eligibility change. Give the source and say when it was checked. If you cannot confirm one, leave it out and tell the reader where to look.
- Never invent statistics, quotes, testimonials, learner counts, user stories or personal experience. Never write "I" or claim someone tested something.
- Keep a source's limits. If it says "may", "in 2025" or "for US applicants", so do you. A thing that is possible is not a thing that is promised.
- Credit frameworks to their authors. Paraphrase sources; do not copy sentences.
- About Prodily, say only this: it is a free product management course with 90 lessons in 9 modules, quizzes, flashcards, frameworks, a glossary, capstones and a public portfolio page. When a post compares courses, state plainly that Prodily is ours.

## Shape
- `title`: 90 characters at most. `seoTitle`: 60 at most, aim for 50, because the site adds " | Prodily". `description`: 100 to 160, aim for 140. Count them.
- `answer`: 40 to 60 words that fully answer the title on their own. Search engines and AI assistants quote this.
- `body`: Markdown, 1,000 to 2,200 words. Aim for 1,500. Start with a `##` heading or a short paragraph, never a `#` heading. Do not repeat the answer.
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
- Write about the subject, not about the article. Cut lines that announce what is coming or that something matters, and make the point instead.
- Vary the rhythm. Avoid runs of three-part sentences, "not X but Y" contrasts, stacked hedges (may, often, typically), and list items that are all the same length.
- Do not start several paragraphs the same way, and do not end sections with a question like "Why does this matter?"
- No filler openings ("In today's fast-paced world"), no hype, no emoji, no exclamation marks.
- British or Indian spelling is fine; be consistent within a post.
