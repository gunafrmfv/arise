# Synthetic Scenario: Low Signup Completion (34%)

> *Synthetic scenario created from scratch for practice exercises. All products, metrics, roles, and quotes are invented placeholders.*

## Context
An example web-based project scheduling app completes signup for only **34%** of visitors who begin the registration flow. Leadership wants an experiment program rather than a blind rewrite.

## Illustrative Registration Funnel
| Step | Visitors Remaining | Step Completion | Observed Signal |
| --- | --- | --- | --- |
| Step 1: Click "Start free" | 100% | — | High initial intent from product overview pages |
| Step 2: Account credentials | 76% | 76% | Password rules shown only after submit fails |
| Step 3: Email verification | 54% | 71% | Noticeable drop on mobile browsers switching apps |
| Step 4: Team profile & role | 41% | 76% | Asks for team size, industry, and billing preference up front |
| Step 5: Create first schedule | 34% | 83% | Users abandon when prompted to invite teammates immediately |

## Supporting Qualitative Notes (Synthetic)
- Session recordings suggest users hesitate on Step 4 when asked for billing preferences during a free trial.
- Support logs mention verification links expiring or landing in secondary mail tabs on mobile.
- Several solo evaluators exit on Step 5 because they have no teammates ready to invite yet.
- Visitors who skip teammate invites and finish setup report clearer first-session understanding.

## Task
Design a sequenced **experiment plan** with **3 experiments**. For each experiment, define:
1. The diagnosed cause your hypothesis traces back to.
2. The proposed change, control, and primary metric.
3. Pre-committed **success (scale)**, **inconclusive**, and **failure (kill)** thresholds.
4. The concrete next step after each outcome.

## Acceptance Criteria
- Every hypothesis traces directly to diagnosed scenario evidence, not guesses.
- Success and failure thresholds are pre-committed before running the test.
- The plan clearly specifies what happens after each possible outcome.
