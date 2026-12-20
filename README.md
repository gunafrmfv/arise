# ARISE

ARISE is a local-first, single-user web application for tracking a structured product design learning progression. Built with Next.js, Prisma, and SQLite, it combines curriculum tracking, client engagement management, markdown notes, an XP and rank ledger, and optional AI-assisted design reviews.

> **Local Single-User Use Only:** ARISE has no user accounts, login, or access controls, and stores its data in a local SQLite database with local file uploads. It is intended for personal, local use only and is **not suitable for public or multi-user deployment**.

## Features

- **Status Dashboard:** Displays current level, XP progress, six-stat radar chart, daily streak, monthly grace days, active client engagement or rank-up prompts, today's quest, an optional side quest, and notifications.
- **Curriculum (World Map, Arcs & Quests):** Tracks arcs, episodes, lore, theory checklists with notes, study examples, reflections, self-marked knowledge checks, quests, boss battles, and rank-up evaluations.
- **Design Reviews:** Supports self-marking for eligible quests, or submitting rationale notes, up to 8 images/PDFs, and an optional Figma link for structured AI feedback.
- **Gates (Client Engagements):** Tracks real client work alongside the curriculum (pausing inactivity penalties while open), with optional AI breakdown into session-sized objectives, closing summaries, and artifact extraction.
- **Shadow Army (Artifacts):** Searchable and filterable catalog of reusable design assets linked to quests or Gates.
- **Codex:** Searchable markdown notes and episode reflections with create, edit, and delete support.
- **Achievements & Ledger:** Tracks unlocked achievements, XP event history, a 6-month activity calendar, and total AI review token usage.
- **Settings & Exports:** Configure display name, monthly grace days (5–10), reviewer name, and model choice; check whether external credentials are detected; and download local database backups or JSON exports.

## Prerequisites

- **Node.js:** Exact required version is not specified in the project configuration.
- **Package manager:** `npm` (a lockfile is included).
- **Database:** SQLite (used locally via Prisma).
- **Optional credentials:** Your own Anthropic API credentials and/or Figma access credentials if you want to enable AI reviews, Gate objective breakdown, or Figma link rendering.

## Setup

The repository does not document or automate a single end-to-end bootstrap script. The following steps reflect the scripts and Prisma setup defined in the project:

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Prepare the local database:**
   Apply the Prisma schema and migrations for the local SQLite database (`data/arise.db`), and generate the Prisma client if needed. (No dedicated setup script is included in `package.json`, so exact command ordering has not been verified in this repo.)
3. **Seed curriculum data:**
   ```bash
   npm run seed
   ```
   *(Requires the project's seed script and supporting seed data files.)*
4. **Configure optional integrations:**
   If you plan to use AI reviews, Gate objective breakdown, or Figma link rendering, provide your own Anthropic and/or Figma credentials in your local environment configuration, then restart the app. The core tracking features work without them.
5. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open the local server URL printed in your terminal.

### Available Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production bundle |
| `npm run start` | Start the built Next.js server |
| `npm run lint` | Run linting |
| `npm run seed` | Run the database seed script |

## Optional External Services & Data Sent

You must supply your own credentials to enable the Anthropic and Figma integrations. When used, data is sent directly from your local instance to those services:

- **Anthropic (optional — AI design reviews & Gate breakdown):**
  - *Design reviews:* Sends the quest details (title, type, arc, brief, deliverable, acceptance criteria, attempt number, rubric, reviewer name), any configured standing orders file, your written rationale, uploaded images/PDFs, and PNG renders fetched from a linked Figma file.
  - *Gate objective breakdown:* Sends the engagement name, client name, selected rank, optional deadline, and project description. Avoid using this feature with confidential client information unless permitted by your agreements and Anthropic's policies.
- **Figma (optional — Figma link rendering):**
  - When you include a Figma URL in a review submission, sends your Figma credential along with the file key and optional node ID to request frame metadata and PNG renders (up to 8 frames), then downloads the returned images for review and local storage.
- **Fonts:** The stylesheet imports display and body fonts from Google Fonts when pages load in the browser.

## Local Data

- Application records are stored in a local SQLite database (`data/arise.db`).
- Submitted review files and downloaded Figma renders are saved under `data/submissions/`.
- Backups and JSON exports can be downloaded from the **Settings** page.

## License

No license has been specified for this project.
