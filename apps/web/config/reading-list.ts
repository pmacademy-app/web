/**
 * The public reading list (/reading-list): the books, articles and guides behind the lessons.
 *
 * Collected from the "Additional Resources" block of all 90 lessons, with duplicates merged.
 * Vague citations there ("public writing by...") are replaced by one real source, or left out.
 * Only add a `url` that you have opened. A book without one links to an Open Library search.
 */

export interface ReadingItem {
  title: string
  author: string
  kind: 'book' | 'article' | 'guide'
  /** What it is good for, in one sentence. */
  note: string
  /** Global lesson numbers (1 to 90) that use it. The first one decides its module. */
  lessons: [number, ...number[]]
  /** Free to read online. */
  url?: string
}

export const READING_LIST: ReadingItem[] = [
  // Module 1
  { title: 'Inspired', author: 'Marty Cagan', kind: 'book', note: 'How strong product teams find and build products people want.', lessons: [1, 2, 3, 4, 5, 8, 9, 19, 21, 31, 37, 60, 90] },
  { title: 'Escaping the Build Trap', author: 'Melissa Perri', kind: 'book', note: 'Why teams end up measuring features shipped, and how to focus on outcomes.', lessons: [1, 2, 3, 5, 16, 29, 35, 40, 47] },
  { title: 'Spotify Engineering Culture, part 1', author: 'Spotify Engineering', kind: 'article', note: 'How Spotify described its small, independent teams in 2014.', lessons: [1], url: 'https://engineering.atspotify.com/2014/03/spotify-engineering-culture-part-1' },
  { title: 'Crossing the Chasm', author: 'Geoffrey Moore', kind: 'book', note: 'The gap between early adopters and the mainstream market, and how to cross it.', lessons: [4, 7, 49, 72, 73, 74] },
  { title: 'Competing Against Luck', author: 'Clayton Christensen, Taddy Hall, Karen Dillon and David S. Duncan', kind: 'book', note: 'Jobs to be Done explained by the people who made it widely known.', lessons: [6, 18] },
  { title: 'Jobs to be Done', author: 'Bob Moesta and Chris Spiek', kind: 'guide', note: 'The home of the switch interview and the forces that move people to a new product.', lessons: [6, 12], url: 'https://jobstobedone.org/' },
  { title: 'What Customers Want', author: 'Tony Ulwick', kind: 'book', note: 'A more structured, outcome-based version of Jobs to be Done.', lessons: [6, 19] },
  { title: 'Value Proposition Design', author: 'Alexander Osterwalder, Yves Pigneur and others', kind: 'book', note: 'A canvas for matching what you offer to what customers need.', lessons: [7] },
  { title: 'Obviously Awesome', author: 'April Dunford', kind: 'book', note: 'A step by step method for positioning a product.', lessons: [7, 49] },
  { title: 'The Lean Startup', author: 'Eric Ries', kind: 'book', note: 'Build, measure, learn, and the idea of a minimum viable product.', lessons: [8, 21, 31, 77] },
  { title: 'Continuous Discovery Habits', author: 'Teresa Torres', kind: 'book', note: 'A weekly routine for talking to customers and choosing what to build.', lessons: [8, 16, 17, 19, 20, 47] },
  { title: 'Strategize', author: 'Roman Pichler', kind: 'book', note: 'Product strategy and roadmaps, with templates.', lessons: [9, 10] },
  { title: '2016 Letter to Shareholders', author: 'Jeff Bezos', kind: 'article', note: 'Staying customer focused and deciding quickly in a large company.', lessons: [9], url: 'https://www.aboutamazon.com/news/company-news/2016-letter-to-shareholders' },
  { title: 'Good Strategy Bad Strategy', author: 'Richard Rumelt', kind: 'book', note: 'How to tell a real strategy from a list of goals.', lessons: [10, 71, 80] },

  // Module 2
  { title: 'Just Enough Research', author: 'Erika Hall', kind: 'book', note: 'A short guide to doing useful research with little time or money.', lessons: [11, 13] },
  { title: 'Interviewing Users', author: 'Steve Portigal', kind: 'book', note: 'How to plan, run and learn from user interviews.', lessons: [11, 12] },
  { title: 'Thinking, Fast and Slow', author: 'Daniel Kahneman', kind: 'book', note: 'The mental shortcuts that mislead users, and product managers too.', lessons: [11, 89] },
  { title: 'The Mom Test', author: 'Rob Fitzpatrick', kind: 'book', note: 'How to ask questions so that people do not just tell you what you want to hear.', lessons: [12] },
  { title: 'The Ultimate Question 2.0', author: 'Fred Reichheld', kind: 'book', note: 'Net Promoter Score, from the person who created it.', lessons: [13] },
  { title: 'The Inmates Are Running the Asylum', author: 'Alan Cooper', kind: 'book', note: 'The book that brought personas into software design.', lessons: [14] },
  { title: 'Practical Empathy', author: 'Indi Young', kind: 'book', note: 'Listening for how people think, beyond what they ask for.', lessons: [14] },
  { title: 'The User Is Always Right', author: 'Steve Mulder and Ziv Yaar', kind: 'book', note: 'Building personas from research and data.', lessons: [14] },
  { title: 'Mapping Experiences', author: 'Jim Kalbach', kind: 'book', note: 'Journey maps, service blueprints and other ways to draw an experience.', lessons: [15] },
  { title: 'Journey Mapping 101', author: 'Nielsen Norman Group', kind: 'article', note: 'The parts of a journey map and when to make one.', lessons: [15], url: 'https://www.nngroup.com/articles/journey-mapping-101/' },
  { title: 'Designing for the Digital Age', author: 'Kim Goodwin', kind: 'book', note: 'A full reference on goal-directed design, from research to detail.', lessons: [15] },
  { title: 'Product Discovery', author: 'Marty Cagan', kind: 'article', note: 'Why finding the right product is separate work from building it.', lessons: [16], url: 'https://www.svpg.com/product-discovery/' },
  { title: 'Discovery: Problem vs. Solution', author: 'Silicon Valley Product Group', kind: 'article', note: 'How much time to spend on the problem and how much on the solution.', lessons: [17], url: 'https://www.svpg.com/discovery-problem-vs-solution/' },
  { title: 'The Discipline of Market Leaders', author: 'Michael Treacy and Fred Wiersema', kind: 'book', note: 'Three ways companies win: operations, product or customer closeness.', lessons: [18] },
  { title: 'Rethinking the Sales Force', author: 'Neil Rackham and John De Vincentis', kind: 'book', note: 'How different buyers see value, and how to sell to each.', lessons: [18] },
  { title: 'User Story Mapping', author: 'Jeff Patton', kind: 'book', note: 'Seeing the whole product before slicing it into releases.', lessons: [20] },
  { title: 'Opportunity Solution Trees', author: 'Teresa Torres', kind: 'article', note: 'How to connect an outcome to opportunities, solutions and tests.', lessons: [20], url: 'https://www.producttalk.org/opportunity-solution-trees/' },

  // Module 3
  { title: 'Making Sense of MVP', author: 'Henrik Kniberg', kind: 'article', note: 'The skateboard to car drawing, explained by the person who drew it.', lessons: [21], url: 'https://blog.crisp.se/2016/01/25/henrikkniberg/making-sense-of-mvp' },
  { title: 'Revisiting the Product Spec', author: 'Silicon Valley Product Group', kind: 'article', note: 'What is wrong with long specifications, and what to use instead.', lessons: [22], url: 'https://www.svpg.com/revisiting-the-product-spec/' },
  { title: 'Design Docs at Google', author: 'Malte Ubl', kind: 'article', note: 'What goes into a design doc, and when it is not worth writing one.', lessons: [22], url: 'https://www.industrialempathy.com/posts/design-docs-at-google/' },
  { title: 'The Making of a Manager', author: 'Julie Zhuo', kind: 'book', note: 'A practical guide to the first years of leading people.', lessons: [22, 55] },
  { title: 'INVEST in Good Stories, and SMART Tasks', author: 'Bill Wake', kind: 'article', note: 'The original article behind the INVEST checklist.', lessons: [23], url: 'https://xp123.com/invest-in-good-stories-and-smart-tasks/' },
  { title: 'Guide to Splitting User Stories', author: 'Humanizing Work', kind: 'guide', note: 'Patterns for breaking a large story into small useful ones.', lessons: [23], url: 'https://www.humanizingwork.com/the-humanizing-work-guide-to-splitting-user-stories/' },
  { title: 'User Stories Applied', author: 'Mike Cohn', kind: 'book', note: 'The standard book on writing and planning with user stories.', lessons: [23, 24, 34] },
  { title: 'Introducing BDD', author: 'Dan North', kind: 'article', note: 'Where the Given, When, Then format comes from.', lessons: [24], url: 'https://dannorth.net/blog/introducing-bdd/' },
  { title: 'Specification by Example', author: 'Gojko Adzic', kind: 'book', note: 'Using concrete examples so the team agrees on what done means.', lessons: [24] },
  { title: 'Sketching User Experiences', author: 'Bill Buxton', kind: 'book', note: 'Why rough sketches lead to better ideas than polished ones.', lessons: [25] },
  { title: 'Sprint', author: 'Jake Knapp', kind: 'book', note: 'A five-day plan for testing a big idea with a prototype.', lessons: [25, 30, 38] },
  { title: 'Shape Up', author: 'Ryan Singer, Basecamp', kind: 'book', note: 'How Basecamp shapes work before building it. Free to read online.', lessons: [25], url: 'https://basecamp.com/shapeup' },
  { title: 'Thinking Aloud: The #1 Usability Tool', author: 'Jakob Nielsen', kind: 'article', note: 'How to run the simplest and most useful kind of usability test.', lessons: [26], url: 'https://www.nngroup.com/articles/thinking-aloud-the-1-usability-tool/' },
  { title: 'Why You Only Need to Test with 5 Users', author: 'Jakob Nielsen', kind: 'article', note: 'The case for several small tests over one large one.', lessons: [26], url: 'https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/' },
  { title: 'Prototyping: A Practitioner’s Guide', author: 'Todd Zaki Warfel', kind: 'book', note: 'Choosing the right kind of prototype for the question you have.', lessons: [26] },
  { title: 'Rocket Surgery Made Easy', author: 'Steve Krug', kind: 'book', note: 'A do-it-yourself guide to usability testing once a month.', lessons: [26] },
  { title: 'The Design of Everyday Things', author: 'Don Norman', kind: 'book', note: 'Why some objects explain themselves and others confuse us.', lessons: [27, 38] },
  { title: 'Don’t Make Me Think', author: 'Steve Krug', kind: 'book', note: 'A short, clear introduction to web usability.', lessons: [27] },
  { title: '100 Things Every Designer Needs to Know About People', author: 'Susan Weinschenk', kind: 'book', note: 'Psychology findings in short chapters, each with a design lesson.', lessons: [27] },
  { title: 'Information Architecture for the Web and Beyond', author: 'Louis Rosenfeld, Peter Morville and Jorge Arango', kind: 'book', note: 'Organizing, labelling and navigation in depth.', lessons: [28] },
  { title: 'Card Sorting', author: 'Donna Spencer', kind: 'book', note: 'How to find categories that make sense to users.', lessons: [28] },
  { title: 'How to Make Sense of Any Mess', author: 'Abby Covert', kind: 'book', note: 'Information architecture for beginners.', lessons: [28] },
  { title: 'RICE: Simple Prioritization for Product Managers', author: 'Intercom', kind: 'article', note: 'The original article on the RICE score, with a worked example.', lessons: [29], url: 'https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers' },
  { title: 'Software Requirements', author: 'Karl Wiegers', kind: 'book', note: 'A thorough reference on gathering and managing requirements.', lessons: [29] },
  { title: 'Change by Design', author: 'Tim Brown', kind: 'book', note: 'Design thinking from the former head of IDEO.', lessons: [30] },
  { title: 'Design Thinking Bootleg', author: 'Stanford d.school', kind: 'guide', note: 'A free card deck of methods for each stage of design thinking.', lessons: [30, 17], url: 'https://dschool.stanford.edu/tools/design-thinking-bootleg' },

  // Module 4
  { title: 'Manifesto for Agile Software Development', author: 'Kent Beck and others', kind: 'article', note: 'The original page. It takes a minute to read.', lessons: [31], url: 'https://agilemanifesto.org/' },
  { title: 'The Scrum Guide', author: 'Ken Schwaber and Jeff Sutherland', kind: 'guide', note: 'The official definition of Scrum.', lessons: [32], url: 'https://scrumguides.org/scrum-guide.html' },
  { title: 'Essential Scrum', author: 'Kenneth Rubin', kind: 'book', note: 'A full, illustrated explanation of Scrum in practice.', lessons: [32] },
  { title: 'Scrum: The Art of Doing Twice the Work in Half the Time', author: 'Jeff Sutherland', kind: 'book', note: 'The story of Scrum from one of its creators.', lessons: [32, 34] },
  { title: 'Kanban', author: 'David J. Anderson', kind: 'book', note: 'Limiting work in progress and improving step by step.', lessons: [33] },
  { title: 'The Principles of Product Development Flow', author: 'Donald G. Reinertsen', kind: 'book', note: 'The economics of queues, batch size and delay. Advanced.', lessons: [33] },
  { title: 'This Is Lean', author: 'Niklas Modig and Pär Åhlström', kind: 'book', note: 'Why keeping everyone busy can make work slower.', lessons: [33] },
  { title: 'Agile Estimating and Planning', author: 'Mike Cohn', kind: 'book', note: 'Story points, velocity and release planning.', lessons: [34] },
  { title: 'Product Roadmaps Relaunched', author: 'C. Todd Lombardo, Bruce McCarthy, Evan Ryan and Michael Connors', kind: 'book', note: 'Roadmaps built around themes and outcomes.', lessons: [35] },
  { title: 'What Is a Now-Next-Later Roadmap?', author: 'Janna Bastow, ProdPad', kind: 'article', note: 'The format explained by the person who invented it.', lessons: [35], url: 'https://www.prodpad.com/blog/invented-now-next-later-roadmap/' },
  { title: 'Accelerate', author: 'Nicole Forsgren, Jez Humble and Gene Kim', kind: 'book', note: 'Research on what makes software teams deliver well.', lessons: [36, 39, 68, 69] },
  { title: 'Continuous Delivery', author: 'Jez Humble and David Farley', kind: 'book', note: 'How to make releases small, safe and routine.', lessons: [36] },
  { title: 'Feature Toggles', author: 'Pete Hodgson', kind: 'article', note: 'The kinds of feature flags and the cost of each.', lessons: [36], url: 'https://martinfowler.com/articles/feature-toggles.html' },
  { title: 'Team Topologies', author: 'Matthew Skelton and Manuel Pais', kind: 'book', note: 'Four team types and how they should work together.', lessons: [37, 55, 69, 78, 88] },
  { title: 'The Manager’s Path', author: 'Camille Fournier', kind: 'book', note: 'Each step of an engineering career, useful for working with engineers.', lessons: [37, 56] },
  { title: 'The Double Diamond', author: 'Design Council', kind: 'guide', note: 'The original description of the discover, define, develop, deliver model.', lessons: [38], url: 'https://www.designcouncil.org.uk/resources/the-double-diamond/' },
  { title: 'Technical Debt Quadrant', author: 'Martin Fowler', kind: 'article', note: 'Four kinds of technical debt, from careless to deliberate.', lessons: [39], url: 'https://martinfowler.com/bliki/TechnicalDebtQuadrant.html' },
  { title: 'Working Effectively with Legacy Code', author: 'Michael Feathers', kind: 'book', note: 'How engineers change old code safely.', lessons: [39] },
  { title: 'Product Operations', author: 'Melissa Perri and Denise Tilles', kind: 'book', note: 'What product operations does and when a company needs it.', lessons: [40] },

  // Module 5
  { title: 'Lean Analytics', author: 'Alistair Croll and Benjamin Yoskovitz', kind: 'book', note: 'Which metric matters at each stage of a business.', lessons: [41, 42, 43, 44] },
  { title: 'Trustworthy Online Controlled Experiments', author: 'Ron Kohavi, Diane Tang and Ya Xu', kind: 'book', note: 'The standard book on A/B testing.', lessons: [41, 43, 45, 64] },
  { title: 'North Star Playbook', author: 'John Cutler and Amplitude', kind: 'guide', note: 'How to choose a north star metric with your team.', lessons: [42], url: 'https://amplitude.com/books/north-star' },
  { title: 'What Is Good Retention', author: 'Lenny Rachitsky', kind: 'article', note: 'Retention benchmarks by type of product.', lessons: [44], url: 'https://www.lennysnewsletter.com/p/what-is-good-retention-issue-29' },
  { title: 'Hooked', author: 'Nir Eyal', kind: 'book', note: 'The trigger, action, reward and investment loop in habit-forming products.', lessons: [44, 46] },
  { title: 'How Not To Run an A/B Test', author: 'Evan Miller', kind: 'article', note: 'Why stopping a test early gives false results.', lessons: [45], url: 'https://www.evanmiller.org/how-not-to-run-an-ab-test.html' },
  { title: 'Stakeholder Analysis', author: 'Mind Tools', kind: 'article', note: 'How to use the power and interest grid.', lessons: [47], url: 'https://www.mindtools.com/aol0rms/stakeholder-analysis/' },
  { title: 'Monetizing Innovation', author: 'Madhavan Ramanujam and Georg Tacke', kind: 'book', note: 'Why pricing should be settled before the product is built.', lessons: [48, 74, 79] },
  { title: 'Pricing Strategy', author: 'Tim J. Smith', kind: 'book', note: 'A textbook on price levels, discounts and price structures.', lessons: [48] },
  { title: 'The Sales Acceleration Formula', author: 'Mark Roberge', kind: 'book', note: 'How HubSpot built its sales team using data.', lessons: [49] },
  { title: 'Product-Led Growth', author: 'Wes Bush', kind: 'book', note: 'How free trials and free plans can replace a sales team.', lessons: [50] },
  { title: 'Traction', author: 'Gabriel Weinberg and Justin Mares', kind: 'book', note: 'Nineteen channels for finding customers and how to test them.', lessons: [50] },

  // Module 6
  { title: 'The Pyramid Principle', author: 'Barbara Minto', kind: 'book', note: 'Start with the answer, then group the reasons under it.', lessons: [51] },
  { title: '2017 Letter to Shareholders', author: 'Jeff Bezos', kind: 'article', note: 'High standards, and why Amazon writes memos in place of slides.', lessons: [51], url: 'https://www.aboutamazon.com/news/company-news/2017-letter-to-shareholders' },
  { title: 'Made to Stick', author: 'Chip Heath and Dan Heath', kind: 'book', note: 'Why some ideas are remembered and most are not.', lessons: [51, 52] },
  { title: 'Building a StoryBrand', author: 'Donald Miller', kind: 'book', note: 'A story framework with the customer as the hero.', lessons: [52] },
  { title: 'Getting to Yes', author: 'Roger Fisher and William Ury', kind: 'book', note: 'Negotiating on interests, not positions.', lessons: [53, 79] },
  { title: 'Influence Without Authority', author: 'Allan R. Cohen and David L. Bradford', kind: 'book', note: 'Getting help from people who do not report to you.', lessons: [53] },
  { title: 'Never Split the Difference', author: 'Chris Voss and Tahl Raz', kind: 'book', note: 'Negotiation methods from a former FBI hostage negotiator.', lessons: [53, 79] },
  { title: 'Managing Up', author: 'Mary Abbajay', kind: 'book', note: 'How to work well with different kinds of managers.', lessons: [54] },
  { title: 'Managing Oneself', author: 'Peter Drucker', kind: 'book', note: 'A short classic on knowing your strengths and how you work.', lessons: [54] },
  { title: 'The First 90 Days', author: 'Michael Watkins', kind: 'book', note: 'A plan for starting well in a new role.', lessons: [54] },
  { title: 'High Output Management', author: 'Andrew Grove', kind: 'book', note: 'Management as a way to raise the output of a whole team.', lessons: [55] },
  { title: 'Cracking the PM Career', author: 'Jackie Bavaro and Gayle Laakmann McDowell', kind: 'book', note: 'The skills expected at each level of product management.', lessons: [56] },
  { title: 'Weapons of Math Destruction', author: 'Cathy O’Neil', kind: 'book', note: 'How unchecked models can harm people at scale.', lessons: [57, 58, 67, 81, 85] },
  { title: 'Ethics of Big Data', author: 'Kord Davis and Doug Patterson', kind: 'book', note: 'Questions to ask before using customer data.', lessons: [57] },
  { title: 'Human Compatible', author: 'Stuart Russell', kind: 'book', note: 'The problem of keeping AI systems aligned with what people want.', lessons: [58, 84] },
  { title: 'Define Success Criteria and Build Evaluations', author: 'Anthropic', kind: 'guide', note: 'How to test an AI feature with clear criteria and an evaluation set.', lessons: [58], url: 'https://platform.claude.com/docs/en/test-and-evaluate/develop-tests' },
  { title: 'The Culture Map', author: 'Erin Meyer', kind: 'book', note: 'How communication and trust differ between countries.', lessons: [59, 86] },
  { title: 'Global UX', author: 'Whitney Quesenbery and Daniel Szuc', kind: 'book', note: 'Designing and researching for people in many countries.', lessons: [59] },
  { title: 'Principles', author: 'Ray Dalio', kind: 'book', note: 'Writing down how you make decisions so you can improve them.', lessons: [60] },

  // Module 7
  { title: 'Matchmakers', author: 'David Evans and Richard Schmalensee', kind: 'book', note: 'The economics of businesses that connect two groups.', lessons: [61, 63] },
  { title: 'The Business of Platforms', author: 'Michael Cusumano, Annabelle Gawer and David Yoffie', kind: 'book', note: 'Why some platforms win and many fail.', lessons: [61, 70] },
  { title: 'Platform Revolution', author: 'Geoffrey Parker, Marshall Van Alstyne and Sangeet Paul Choudary', kind: 'book', note: 'How networked markets work and how to start one.', lessons: [61, 63, 70, 75] },
  { title: 'Continuous API Management', author: 'Mehdi Medjaoui, Erik Wilde, Ronnie Mitra and Mike Amundsen', kind: 'book', note: 'Running APIs as products over their whole life.', lessons: [62, 68] },
  { title: 'API Design Guide', author: 'Google Cloud', kind: 'guide', note: 'The rules Google uses for its own APIs.', lessons: [62], url: 'https://docs.cloud.google.com/apis/design' },
  { title: 'Designing Web APIs', author: 'Brenda Jin, Saurabh Sahni and Amir Shevat', kind: 'book', note: 'Building APIs that developers enjoy using.', lessons: [62] },
  { title: 'The Cold Start Problem', author: 'Andrew Chen', kind: 'book', note: 'How network products get their first users.', lessons: [63] },
  { title: 'Measure What Matters', author: 'John Doerr', kind: 'book', note: 'OKRs, with stories from the companies that use them.', lessons: [64] },
  { title: 'Data Science for Business', author: 'Foster Provost and Tom Fawcett', kind: 'book', note: 'What a non-specialist needs to know about data science.', lessons: [64, 65] },
  { title: 'Designing Machine Learning Systems', author: 'Chip Huyen', kind: 'book', note: 'Taking a model from idea to production.', lessons: [65] },
  { title: 'Prediction Machines', author: 'Ajay Agrawal, Joshua Gans and Avi Goldfarb', kind: 'book', note: 'AI seen as cheaper prediction, and what that changes.', lessons: [65] },
  { title: 'Recommender Systems: The Textbook', author: 'Charu Aggarwal', kind: 'book', note: 'The full theory of recommendation. Advanced.', lessons: [66] },
  { title: 'Practical Recommender Systems', author: 'Kim Falk', kind: 'book', note: 'A hands-on introduction to building recommendations.', lessons: [66] },
  { title: 'The Filter Bubble', author: 'Eli Pariser', kind: 'book', note: 'What personalization hides from us.', lessons: [66] },
  { title: 'Custodians of the Internet', author: 'Tarleton Gillespie', kind: 'book', note: 'How platforms decide what may be posted.', lessons: [67] },
  { title: 'Behind the Screen', author: 'Sarah T. Roberts', kind: 'book', note: 'The people who do content moderation, and its cost to them.', lessons: [67] },
  { title: 'Release It!', author: 'Michael T. Nygard', kind: 'book', note: 'Why systems fail in production and how to prevent it.', lessons: [68] },
  { title: 'What Is Platform Engineering?', author: 'Platform Engineering', kind: 'article', note: 'The purpose of an internal developer platform.', lessons: [69], url: 'https://platformengineering.org/blog/what-is-platform-engineering' },
  { title: 'Platform Engineering on Kubernetes', author: 'Mauricio Salatino', kind: 'book', note: 'A technical guide to building an internal platform.', lessons: [69] },
  { title: 'Thinking in Systems', author: 'Donella Meadows', kind: 'book', note: 'Feedback loops and why fixes often have side effects.', lessons: [70, 90] },

  // Module 8
  { title: 'Playing to Win', author: 'A.G. Lafley and Roger Martin', kind: 'book', note: 'Strategy as five linked choices, with examples from P&G.', lessons: [71, 80] },
  { title: 'The Alchemy of Growth', author: 'Mehrdad Baghai, Stephen Coley and David White', kind: 'book', note: 'Where the three horizons model comes from.', lessons: [71, 77] },
  { title: 'The SaaS Sales Method', author: 'Jacco van der Kooij and Fernando Pizarro', kind: 'book', note: 'How sales works when revenue repeats every month.', lessons: [72, 74] },
  { title: 'The New Strategic Selling', author: 'Robert Miller and Stephen Heiman', kind: 'book', note: 'Finding who really decides in a large sale.', lessons: [73] },
  { title: 'The Challenger Sale', author: 'Matthew Dixon and Brent Adamson', kind: 'book', note: 'Research on what the best business salespeople do.', lessons: [73] },
  { title: '7 Powers', author: 'Hamilton Helmer', kind: 'book', note: 'Seven sources of lasting advantage.', lessons: [75, 80] },
  { title: 'Competitive Strategy', author: 'Michael Porter', kind: 'book', note: 'The original book on the five forces.', lessons: [75] },
  { title: 'HBR’s 10 Must Reads on Mergers and Acquisitions', author: 'Harvard Business Review', kind: 'book', note: 'Selected articles on buying and joining companies.', lessons: [76] },
  { title: 'The Synergy Trap', author: 'Mark Sirower', kind: 'book', note: 'Why many acquisitions lose money for the buyer.', lessons: [76] },
  { title: 'The Corporate Startup', author: 'Tendayi Viki, Dan Toma and Esther Gons', kind: 'book', note: 'Running new products inside an established company.', lessons: [77] },
  { title: 'The Innovator’s Dilemma', author: 'Clayton Christensen', kind: 'book', note: 'Why well-run companies miss disruptive change.', lessons: [78, 90] },
  { title: 'Wardley Maps', author: 'Simon Wardley', kind: 'book', note: 'Mapping a value chain to see where a market is moving. Free to read online.', lessons: [78], url: 'https://learnwardleymapping.com/book/' },

  // Module 9
  { title: 'The Alignment Problem', author: 'Brian Christian', kind: 'book', note: 'How machine learning goes wrong, told through real cases.', lessons: [81, 84, 85, 89] },
  { title: 'General Data Protection Regulation', author: 'European Union', kind: 'guide', note: 'The full GDPR text, split into articles that are easy to browse.', lessons: [82], url: 'https://gdpr-info.eu/' },
  { title: 'The Privacy Engineer’s Manifesto', author: 'Michelle Finneran Dennedy, Jonathan Fox and Thomas Finneran', kind: 'book', note: 'Turning privacy rules into product requirements.', lessons: [82] },
  { title: 'The Hardware Startup', author: 'Renee DiResta, Brady Forrest and Ryan Vinyard', kind: 'book', note: 'From prototype to manufacturing and shipping.', lessons: [83] },
  { title: 'Zero to Maker', author: 'David Lang', kind: 'book', note: 'Learning to build physical things from nothing.', lessons: [83] },
  { title: 'Product Design and Development', author: 'Karl Ulrich and Steven Eppinger', kind: 'book', note: 'The standard textbook for physical products.', lessons: [83] },
  { title: 'Model System Cards', author: 'Anthropic', kind: 'guide', note: 'Published safety tests and limits for each Claude model.', lessons: [84], url: 'https://www.anthropic.com/system-cards' },
  { title: 'AI Fairness 360', author: 'IBM and contributors', kind: 'guide', note: 'Open source tools for finding bias in data and models.', lessons: [85], url: 'https://github.com/Trusted-AI/AIF360' },
  { title: 'The Global Findex Database', author: 'World Bank', kind: 'guide', note: 'How people around the world save, borrow and pay.', lessons: [86], url: 'https://www.worldbank.org/en/publication/globalfindex' },
  { title: 'Site Reliability Engineering', author: 'Betsy Beyer, Chris Jones, Jennifer Petoff and Niall Richard Murphy', kind: 'book', note: 'How Google runs its systems. Free to read online.', lessons: [87], url: 'https://sre.google/books/' },
  { title: 'A Collection of Postmortems', author: 'Dan Luu and contributors', kind: 'guide', note: 'Public incident reports from many companies.', lessons: [87], url: 'https://github.com/danluu/post-mortems' },
  { title: 'The Checklist Manifesto', author: 'Atul Gawande', kind: 'book', note: 'How simple checklists prevent serious mistakes.', lessons: [87] },
  { title: 'An Elegant Puzzle', author: 'Will Larson', kind: 'book', note: 'Growing and organizing engineering teams.', lessons: [88] },
  { title: 'Empowered', author: 'Marty Cagan and Chris Jones', kind: 'book', note: 'What leaders must do so product teams can solve problems on their own.', lessons: [20, 88, 89] },
]

export const READING_KIND_LABELS: Record<ReadingItem['kind'], string> = {
  book: 'Book',
  article: 'Article',
  guide: 'Guide',
}

/** The free page, or an Open Library search for a book. */
export function readingHref(item: ReadingItem): string {
  return item.url ?? `https://openlibrary.org/search?${new URLSearchParams({ q: `${item.title} ${item.author.split(/,| and /)[0]}` })}`
}

/** The items whose first lesson is in the given module (1 to 9, ten lessons each). */
export function readingForModule(moduleNumber: number): ReadingItem[] {
  return READING_LIST.filter((item) => Math.ceil(item.lessons[0] / 10) === moduleNumber)
}
