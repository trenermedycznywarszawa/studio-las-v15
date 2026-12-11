# Studio Las Product

**Authority update 2026-09-07: SUBORDINATE.** The [Master Spec 1.1](../STUDIO_LAS_OS_MASTER_SPEC.md) is the main product and implementation document under Constitution. Product contracts elaborate it; detailed security, provenance and publication rules remain authoritative in their scope. Older references to a design heuristic are read under the binding Owner Decision on philosophy and per-release delivery channel in the Master Spec.

This folder defines the Studio Las product layer.

It does not describe screens, features, database tables, or app behavior.

It describes the Studio Las Method: the private trainer-led method for helping a person recover functional capacity, trust in the body, and long-term independence.

Design heuristic:

> Paper guides the morning.  
> Trainer gives meaning.  
> App records the signal.  
> Report shows the pattern.

This heuristic protects the trainer-led method; it does not require paper for every client or task. Home guidance may use paper, the app, or a deliberate hybrid. The trainer remains accountable for meaning and publication.

## External research and visual references

See the [benchmark library](../benchmarks/README.md), [MOS Health / LonVit adaptation notes](../benchmarks/01_FUNCTIONAL_ADAPTATION_MOS_LONVIT.md), and [future Design reference library](../benchmarks/02_DESIGN_REFERENCE_LIBRARY.md). They are subordinate research references, not Product contracts. They do not authorize new scope or replace the trainer-led method, Master Spec, or Architecture/PRD gates.

## Reading order

1. `00_PRODUCT_MODEL.md` — what the product is and what it is not.
2. `01_CLIENT_JOURNEY.md` — the real human journey, not app UX.
3. `02_STUDIO_LAS_METHOD.md` — how the method works and how decisions are made.
4. `03_COACHING_SYSTEM.md` — the trainer-led operating cycle.
5. `04_MEASUREMENT_SYSTEM.md` — what is measured, why, when, and what is intentionally not measured.
6. `05_REPORT_SYSTEM.md` — how reports turn process history into the next decision.
7. `06_HOME_GUIDANCE_SYSTEM.md` — how the trainer selects paper, app, or hybrid guidance without creating duplicate truth or engagement pressure.
8. `07_INQUIRY_TO_PHONE_DECISION_SYSTEM.md` — how an inquiry becomes a trainer-owned phone decision without automatic qualification.
9. `08_FULL_INTAKE_AND_PWD_PREPARATION_SYSTEM.md` — how the adaptive full intake becomes a traceable trainer brief and explicit PWD-readiness decision.
10. `09_PWD_WORKSPACE_AND_DECISION_CONVERSATION_SYSTEM.md` — how PWD evidence becomes Damian's explicit decision and calm client conversation without diagnosis or sales pressure.
11. `10_TWELVE_WEEK_GUIDANCE_AND_ADAPTATION_LOOP.md` — the Stage 5 product decision brief for one authoritative twelve-week guidance, signal, adaptation, and report-ready loop.
12. `STAGE_3_SOURCE_ARTIFACT_MANIFEST.md` — controlled-source filenames, SHA-256 verification, archive evidence, and bounded access procedure.

## Boundary

Studio Las OS supports this product layer.

Studio Las OS is not the product.

If an app feature conflicts with this folder, the product layer wins.

## Decision hierarchy

All future decisions must follow this hierarchy:

1. Constitution
2. Product
3. Architecture
4. PRD
5. Implementation
6. Code

A lower layer must never redefine a higher layer.

If implementation conflicts with Product, Product wins.

If Product conflicts with Constitution, Constitution wins.

## Relationship to Constitution

The Product layer is subordinate to `docs/constitution/README.md`.

The Product layer defines the Studio Las Method.

The Constitution defines the non-negotiable boundaries that the method and OS must preserve.
