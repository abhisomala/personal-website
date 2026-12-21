# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Four audiences, all confirmed as primary, none ranked above the others:
- Recruiters and hiring managers skimming for ML roles, who need credibility signals (employers, numbers, awards) fast.
- Research and grad-admissions reviewers judging research depth and rigor.
- Startup, founder, and collaborator contacts deciding whether to work with or back Abhijit.
- Peers and other engineers who want to see how Abhijit thinks and builds.

## Product Purpose

Personal portfolio for Abhijit Somala, a junior at Cornell University (B.S. ORIE, expected May 2029) who is a founding engineer at a stealth EdTech startup, an ML engineering intern at Rebase Labs, an ML research assistant in Cornell's CoMSAIL Lab, and a builder in Armada. Previously applied ML engineering lead at Virginia Tech's NLP Research Lab and AI data engineering intern at Nomic AI. The site presents nine sheets of work (About, Education, Experience, Skills, OpenSight, Wildfire, Algae Bloom, Awards, Contact) and ends in a way to reach Abhijit. Success means a visitor from any of the four audiences leaves convinced Abhijit ships ML systems, and can contact Abhijit.

## Positioning

The site itself is the proof of craft. Presenting a portfolio as a drafted drawing set, with a working instrument, layered sheets, and engineering-document conventions, is a claim about how carefully Abhijit builds that a plain portfolio template cannot make. The work content (OpenSight, production ML at scale) supports the claim but the artifact leads.

## Operating Context

Visitors arrive from resumes, applications, LinkedIn, and GitHub, usually to evaluate a person quickly and sometimes to read in depth. Evaluation happens on desktop and phone, and some reviewers print. The site is static and hosted on Vercel (repo: github.com/abhisomala, branch main).

## Capabilities and Constraints

- Current implementation: a single self-contained `index.html` (about 82 KB, no build step), fonts from Google Fonts. Includes print styles and a noscript full-content fallback.
- Content sheets and facts are real and in place. Treat factual copy (numbers, dates, claims) as confirmed content that must not be changed or embellished without approval.
- Metric honesty: Algae Bloom reports CV ROC-AUC 0.58-0.69 and nothing higher.
- User stated there are no technical constraints on future work ("we want the best we can possibly make this"). Whether to keep the single-file, no-build structure is therefore undecided, not mandated. Ask before introducing a framework or build step that changes how the site is hosted.
- Content source of truth: Abhijit's Notion "Website" workspace, page "00. Source of Truth" (confirmed 2026-12-19). Never name the stealth EdTech startup anywhere on the site, in the repo, in commits, or in alt text.
- Contact: somala.abhi@gmail.com, github.com/abhisomala, linkedin.com/in/abhijitsomala. Based between Ithaca, NY and Richmond, VA.

## Brand Commitments

- Name: Abhijit Somala, signed "A. Somala" on the drawing title block.
- Writing voice in Abhijit's own content: first person, no filler adjectives, numbers over adjectives, no em dashes, no semicolons, no rhetorical questions.
- Existing identity: "AS" monogram favicon and the sheet numbering scheme AS-100 (cover) through AS-109, with a color per sheet. Binding references beyond these were not stated.

## Evidence on Hand

In the existing page copy:
- OpenSight: top 10 of 2,500+ teams, Google Developer Groups Solution Challenge 2026, North America. Multi-step web task in under 60s. Validated with the Blind Institute of Technology and the Virginia Department for the Blind and Vision Impaired. Repo: github.com/abhisomala/OpenSight_GDGChallenge_2026.
- Virginia Tech NLP Lab: led a 10-person team, 40%+ MAP gain, serving 45k users.
- Stealth EdTech startup: Canvas webhook plus LLM classifier, pipeline latency 900ms to 500ms.
- Nomic AI: embedding visualization and ETL for 250k+ monthly users.
- Wildfire: trained on 100K+ NASA VIIRS and MODIS datapoints.
- STEM+C competition: $1.7M of STEM funding in front of almost 38,000 students.
- Algae Bloom repo: github.com/abhisomala/capstone.

Not on hand: portrait or photography, testimonials, press, project screenshots. Do not fabricate them.

## Product Principles

1. The artifact is the argument. Every design decision should show care in how it is built, not decorate around the content.
2. Numbers over adjectives. Claims appear with their figures and are never inflated.
3. Four audiences, one pass. A recruiter should get credibility in seconds, and a researcher or peer should find real depth when they keep reading.
4. Honest about limits. Modest results are reported as they are.
5. Reachable. The path to contacting Abhijit is always clear.

## Accessibility & Inclusion

No standard was stated. Abhijit's flagship project serves blind and low-vision users, so the site is expected to be keyboard-operable and screen-reader-friendly, and to respect reduced motion. Treat WCAG AA as a working target until Abhijit confirms a formal requirement.
