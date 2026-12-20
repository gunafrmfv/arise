# Synthetic Scenario: 400-Article Help Center Redesign

> *Synthetic scenario created from scratch for practice exercises. All products, metrics, roles, and quotes are invented placeholders.*

## Context
An example B2B software product maintains a **400-article help center** with a **30% search-exit rate** (visitors search, view zero or one article, and leave without resolving their task). The current navigation mirrors internal departments rather than user jobs.

## Current Organization-Driven Structure (Illustrative)
| Current Top-Level Section | Article Count | Notes |
| --- | --- | --- |
| Platform Engineering | 85 | Mixes API notes, outage notices, and basic troubleshooting |
| Billing Operations | 55 | Combines invoice rules, plan limits, and account closure steps |
| Customer Onboarding | 70 | Contains overlapping getting-started guides for two product generations |
| Security & Legal | 45 | Written for reviewers; hard for everyday members to scan |
| Feature Releases | 90 | Chronological change logs never merged back into core guides |
| Admin Console | 55 | Buries common member tasks alongside rare organization settings |
| **Total** | **400** | |

## Observed Failure Patterns (Synthetic)
- **Vocabulary mismatch:** Users search everyday verbs (for example, "add person" or "pause plan") while titles use internal feature labels.
- **Duplicate coverage:** Older and newer guides share near-identical titles with no clear retirement markers.
- **Role confusion:** Routine member tasks sit inside admin-only or engineering-only sections.
- **Dead-end search:** Roughly one-third of failed queries return zero results or outdated release notes instead of canonical guides.

## Task
1. Audit the core structural failures in the current 400-article layout.
2. Propose a **task-driven taxonomy** and top-level **navigation model**, explicitly justifying depth versus breadth.
3. Write a **tree-test plan** (tasks, success criteria, participant profile, and failure triggers) capable of revealing whether your new structure fails.

## Acceptance Criteria
- Structure is driven by user tasks, not internal org chart.
- Hierarchy depth is explicitly justified against breadth.
- The tree-test plan would genuinely catch mislabeled or misplaced content.
