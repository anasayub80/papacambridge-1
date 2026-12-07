# Product scope and decision register

Status: discovery. The only approved direction is a new independent EdTech project using the reference project's UI philosophy. The following is a candidate product map, not a promised feature set or an approved backlog.

## 1. Product definition (owner to approve)

| Decision | Status / proposed approach |
|---|---|
| Name, identity and accent | PapaCambridge (working project name); final public identity, logo, accent and trademark/affiliation review TBD |
| Audience | TBD: school, university, exam preparation, professional learning, or other |
| Curriculum, subjects and languages | TBD; do not assume any exam board or geography |
| Business model | TBD: direct learner, institution, marketplace or other |
| Age groups and jurisdictions | TBD; determines consent, privacy, safeguarding and accessibility obligations |
| Delivery | Responsive web first proposed; native mobile, offline, live classes subject to evidence and approval |
| Learning model | TBD: self-paced, teacher-led, practice-first, or blended |
| AI | Optional, not a baseline dependency; use-case, safeguards, cost, provider, model policy require approval |
| Monetization and billing | TBD; do not create plans or integrate payments before approval |
| Data residency, legal identity, retention | TBD; approved policies required before live data |

## 2. Candidate product surfaces and roles

| Surface / role | Candidate responsibility | Scope |
|---|---|---|
| Public website | Product explanation, approved catalog, help, legal, authentication entry | Proposed |
| Learner | Personal learning, course content, practice, assessment, progress, settings | Proposed |
| Educator / author | Content drafts, preview/publish, assignments, feedback and scoped roster | Conditional |
| Organization admin | Membership, scoped roles, enrollment, reporting | Conditional on institutional product |
| Platform staff | Support, moderation, audited configuration and operations | Conditional; least privilege |
| Guardian | Linked learner's approved progress only | Conditional; requires safeguarding review |

Role boundaries: a learner sees only entitled content and their own learning records; an educator sees only assigned classes/learners and permitted assessments; organization administrators never see unrelated organizations; support access is purpose-bound and audited. Platform privileges are separately granted and verified. No role grants blanket access to all learner records by default. Anonymous visitors see only explicitly public content. Exact permissions and tenancy model require approval before implementation.

## 3. Candidate vertical slice (recommended first discussion)

A user signs in, discovers an authorized course, opens a lesson, completes a short practice activity, saves progress, returns and resumes. Educator content creation can initially use synthetic local fixtures for prototype review; do not present them as a production CMS. Demonstrate errors, retry, no-enrollment, empty content and accessibility. The first real slice should prove server-side authorization, persisted progress and content visibility, not just screens.

Later slices, only after approval: course authoring/versioning, question banks, timed/graded assessments, assignment and educator feedback, institutional administration, billing, mobile sync/offline, and an AI tutor. Separate MVP, later and excluded features in this file after decisions; do not ship everything in one phase.

## 4. Learning and safety requirements

- Define content rights, ownership and editorial review before publishing. Version published learning materials; record which version a learner attempted. Never invent curriculum alignment, accreditation, success rates or endorsements.
- Define completion vs mastery separately. Document scoring, partial credit, accommodations, grading ownership, appeals, resubmission and answer visibility. The server is authoritative for assessments; preserve saved responses across refresh, prevent duplicate submissions and never send unreleased answer keys to learner clients.
- Minimize personal data, establish consent/age requirements before collection, and prohibit public learner profiles, unreviewed messaging and targeted advertising to minors by default. Define reporting/escalation, moderation and retention before enabling social features. No real learner data in development.
- If AI is approved, document allowed tutoring vs graded assessment assistance; age-appropriate safety, source fidelity, output reporting, escalation to a human, privacy, cost caps and evaluation. Do not send unnecessary student identifiers or unpublished answers to providers. AI must not autonomously make consequential grading, admission or disciplinary decisions.

## 5. Discovery acceptance gate

Owner approves audience, problem statement, MVP and non-goals; roles and learning journey; visual identity direction; data policy and hosting constraints; success metrics and delivery plan. Record decisions here, not as scattered agent assumptions. Until then only reversible, local, synthetic design/prototype work is recommended. No live integrations or release claims.
