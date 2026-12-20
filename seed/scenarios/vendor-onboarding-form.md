# Synthetic Scenario: 40-Field Enterprise Vendor Onboarding Form

> *Synthetic scenario created from scratch for practice exercises. All products, metrics, roles, and quotes are invented placeholders.*

## Context
Below is an unstructured **40-field enterprise vendor onboarding form** currently laid out in raw internal database order. Applicants frequently abandon midway or lose progress when gathering required records across teammates.

## Current Field Dump (Raw Database Order)
1. **F-01** Internal vendor record ID (auto-assigned label shown as editable)
2. **F-02** Legal entity registered name
3. **F-03** Primary bank routing code
4. **F-04** Security questionnaire PDF upload
5. **F-05** Street address line 1
6. **F-06** Tax registration identifier
7. **F-07** Emergency escalation phone number
8. **F-08** Preferred invoice currency code
9. **F-09** Doing-business-as (DBA) trade name
10. **F-10** General liability insurance expiry date
11. **F-11** Primary business contact email
12. **F-12** Bank account holder name
13. **F-13** Entity type classification (corporation, partnership, sole trader, etc.)
14. **F-14** Data processing addendum checkbox
15. **F-15** Billing remittance email address
16. **F-16** Street address line 2
17. **F-17** Bank account number (confirm entry)
18. **F-18** Country of incorporation
19. **F-19** Technical integration contact name
20. **F-20** Signed tax exemption certificate upload
21. **F-21** Postal / ZIP code
22. **F-22** Annual contract value tier selector
23. **F-23** Bank name
24. **F-24** City / locality
25. **F-25** Accounts payable contact phone
26. **F-26** Certificate of insurance PDF upload
27. **F-27** Parent company legal name (if applicable)
28. **F-28** State / province / region
29. **F-29** Primary business contact full name
30. **F-30** Will the vendor process sensitive customer records? (Yes/No)
31. **F-31** Payment terms acknowledgement (for example, net cycle selector)
32. **F-32** Bank account number
33. **F-33** Website URL
34. **F-34** Authorized signatory title
35. **F-35** Technical integration contact email
36. **F-36** Authorized signatory full name
37. **F-37** Primary goods/service category selector
38. **F-38** Sub-processor disclosure text field
39. **F-39** Invoice delivery method (portal / email / EDI)
40. **F-40** Final accuracy attestation checkbox and electronic signature

## Task
Redesign this 40-field flow into a humane, resumable experience:
1. Re-group and sequence all 40 fields according to the **user's mental model** (removing/hiding internal-only fields like `F-01` and applying conditional disclosure where appropriate).
2. Specify **save-and-resume behavior** so progress is never lost (including multi-person handoff for tax/security docs).
3. Define **per-field-type validation timing** (on blur, live formatting, on submit, cross-field checks, and clear inline recovery copy).

## Acceptance Criteria
- Chunking follows the user's mental model, not the database schema.
- Progress is never lost, with a concrete mechanism specified.
- Validation timing is deliberately specified per field type.
