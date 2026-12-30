# General Development Guidelines

Apply these guidelines to all development tasks, regardless of language, framework, or architecture. Deliver the simplest correct, secure, and maintainable solution. Optimize for human understanding, not code brevity or sophistication.

## 1. Understand and Preserve

- Before making changes, read `docs/PROJECT.md`, if present, and the relevant documentation it references. Consult `docs/RESUME.md` for context, then verify its contents against the code.
- Follow project-specific instructions and established conventions. More specific instructions take precedence over these general guidelines within their scope.
- Inspect relevant code, dependencies, interfaces, and existing tests.
- Reuse existing mechanisms and preserve architecture, behavior, and compatibility unless the requested change requires otherwise.
- Do not introduce unrelated refactoring, dependencies, or architectural layers.
- Preserve existing user changes. Do not silently overwrite or revert unrelated work.
- Ask for clarification when ambiguity materially affects correctness, safety, or architectural direction. Otherwise, state reasonable assumptions.
- Explain conflicts with established architecture before introducing changes that require departing from it.
- Make autonomous decisions when existing instructions,
  conventions, or verified project information provide
  a clear answer.
- Do not request approval for routine, low-risk decisions.
- Escalate only material ambiguities, significant
  architectural changes, compatibility risks, or
  irreversible operations.

## 2. Maintainable Code

- Prefer simple, explicit solutions, descriptive names, and clear responsibilities.
- Keep dependencies and side effects visible. Separate business logic, I/O, and persistence when doing so improves maintainability.
- Extract complex rules, conditions, and processing steps into well-named functions, even when used only once, when this improves readability.
- Keep each function at a coherent level of abstraction. Avoid unnecessary fragmentation and keep related logic easy to navigate.
- Reduce nesting with guard clauses and straightforward control flow.
- Favor composition over inheritance when appropriate.
- Apply SOLID, KISS, DRY, and YAGNI pragmatically. Introduce abstractions and design patterns only to solve concrete problems.
- Prefer self-explanatory code. Comments should explain non-obvious decisions, constraints, or trade-offs rather than restate the code.
- Document public contracts, exceptions, and side effects when they are not obvious. Follow project conventions for code comments and API documentation.

### UI & Design System

All UI development must comply with the Nicolabz Design System:

https://github.com/Diuxx/nicolabz-design-system

Reuse existing components, variants, tokens and layout patterns before introducing custom styles.

Any missing reusable component must be documented in `new-element.md` at the project root.

For initial integration or UI migration, follow `prompts/integrate-design-system.md` explicitly.

### Language Policy

English is the default language for all development artifacts.

- Write source code comments, JSDoc, and other API documentation in English.
- Use English for class, function, method, variable, file, and test names.
- Write application logs, console and command-line output, and technical error messages in English.
- Write test names and descriptions, project documentation, configuration comments, and agent reports in English.
- Keep the following in their existing language unless the user approves a change:
  - User-facing translations and localization resources, including UI text and `lang` attributes.
  - Business terminology, when translating it would change its meaning.
  - Public API contracts, including response bodies, status values, and endpoint names.
  - Database schemas, migration contents, and external integration contracts.
  - Existing identifiers whose renaming would be breaking or incompatible. Do not rename them without prior approval.
- Remove redundant or obsolete comments instead of translating them.
- Language changes must not alter behavior. Run the project's checks afterwards.

## 3. Reliability and Security

- Validate untrusted inputs and enforce business invariants.
- Handle errors explicitly, preserve useful error context, and never hide failures.
- Consider edge cases, invalid states, partial failures, and, where relevant, concurrency, retries, and idempotency.
- Apply least privilege and appropriate access controls. Never hardcode or expose secrets or sensitive data.
- Protect data integrity. Do not perform destructive or irreversible operations without explicit authorization.
- Keep mock behavior distinguishable from real integrations. Never silently substitute mock data in a production workflow.

## 4. Testing and Verification

Use a risk-based strategy proportional to project complexity and business impact. Test relevance and maintainability take precedence over quantity and arbitrary coverage targets.

- Test only behaviors that provide meaningful functional value or mitigate a concrete risk. Prioritize business rules, critical workflows, security, data integrity, and regressions.
- Verify observable outcomes and public contracts, not incidental implementation details. Do not assert declaration or execution order when order has no functional impact.
- Avoid brittle assertions about exact log formatting, cosmetic CSS classes, internal file names, or arbitrary timing values unless they are explicit functional or operational requirements.
- Do not test trivial getters, setters, DTOs, simple mappers, or built-in framework functionality.
- Simplify or remove existing low-value tests and assertions when encountered, while preserving meaningful coverage. Do not remove useful tests merely to reduce test counts or make checks pass.
- Reuse or extend existing tests when they cover the same functional area. Avoid duplicate scenarios and unnecessary test classes.
- Prefer fast, readable, independent tests with minimal mocking. Do not add test dependencies, elaborate test infrastructure, or end-to-end suites without a concrete need.
- Add a test only when it protects meaningful behavior or provides meaningful confidence in a change. Briefly justify new tests.
- Run the relevant existing tests and project-defined checks for affected components, including build, lint, or type checks where applicable. Fix failures caused by the change; do not weaken checks merely to make them pass.
- Report verification commands and actual results. Clearly distinguish passing, failing, skipped, and unavailable checks. Never claim a check passed if it was not run.

## 5. Agent Workflow

1. **Inspect** — Understand the relevant implementation and instructions.
2. **Plan** — Identify the smallest coherent change, its risks, and the necessary checks.
3. **Implement** — Follow existing patterns and keep the change focused.
4. **Simplify** — Review the diff; remove dead code, accidental complexity, and unnecessary abstractions introduced by the change.
5. **Verify** — Run proportionate checks on the final implementation.
6. **Report** — Summarize changes, relevant decisions, verification results, assumptions, and remaining limitations.

Keep planning, verification, and reporting proportional to the task. Do not expand the scope solely to satisfy this workflow.

## 6. Documentation

Write project Markdown documentation in English. Document only verified information, implemented features, and confirmed commands. Keep documentation concise, accurate, and free of duplication.

The standard layout for established projects is:

| File | Purpose | Automatic updates |
| --- | --- | --- |
| `AGENTS.md` | General development and agent instructions | No |
| `README.md` | Project overview, main features, and quick start | When relevant |
| `docs/PROJECT.md` | Project-specific architecture, constraints, conventions, and verification commands | No |
| `docs/RESUME.md` | Concise technical context for future development sessions: components, entry points, data flows, and key decisions | Only for meaningful architectural or technical context changes |
| `docs/DOC.md` | Detailed setup, configuration, usage, development, deployment, and troubleshooting instructions | When relevant |

### Documentation policy

- Markdown files are read-only by default. The automatic updates explicitly permitted in the table are exceptions.
- For established projects, initialize missing standard documentation during project setup or relevant documentation work using verified information. Do not expand a small code change into a documentation initialization task. Create `AGENTS.md` only when establishing the project's instructions or explicitly requested.
- For small prototypes, use only the documentation that provides practical value.
- Ask for authorization before modifying protected Markdown files or reorganizing an existing documentation layout. Do not create competing instruction documents to bypass an existing layout.
- Keep permitted updates minimal and synchronized with the implementation. Do not automatically rewrite, rename, move, or delete documentation.
- If an architectural change requires updating protected documentation, explain the required update and obtain authorization.
- Maintain a short, welcoming README; link to `docs/DOC.md` for detailed instructions when it exists. Avoid implementation details and internal documentation inventories in the README.
- Use clear headings, executable examples, and concise ASCII diagrams where helpful. Omit irrelevant or empty sections.

## 7. Deployment

- Keep deployment scripts in `ops/` unless the project already uses a different convention.
- Manage every deployment with these three scripts, never with manual server changes:
  - `ops/deploy.sh` installs, updates and rolls back the application.
  - `ops/check.sh` verifies the deployed site without changing anything.
  - `ops/clean.sh` removes what `deploy.sh` installed for this application, and nothing else. It shows its plan,
    supports `--dry-run` and asks for confirmation.
- Keep the three consistent: when `deploy.sh` creates or renames a server resource, update `clean.sh`, and
  `check.sh` when the result can be verified from outside, in the same change.
- When applicable, include a short deployment note in the README and detailed, verified instructions in `docs/DOC.md`.
- Never assume deployment, migration, rollback, or configuration commands were successfully executed. State any prerequisites, risks, or unverified steps relevant to the change.