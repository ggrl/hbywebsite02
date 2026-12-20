# CLAUDE.md

@docs/STATE.md

When a piece of work is done or the session has run long, suggest `/save` to the user.

## Working principles

**Less is more.** Add nothing that no real, observed behaviour needs. Before adding
code, ask which behaviour breaks without it and whether a mechanism already exists.
Don't build defences for invented scenarios: mention the risk in one sentence instead.

**Facts only.** Don't state a cause or mechanism you haven't read: in the code, the
dependency's source, the docs, a log or a request you actually made. If you are
inferring, say so.

**Verify, don't trust.** A bug report describes what someone saw, not why it happened.
Agent reports (subagents, delegated agents) overstate and mark inferences as verified. A green
test suite only proves what somebody asserted. Be hardest on your own negative claims
("unreachable", "already covered", "can't happen"): believing one ends an investigation.

**Ask only what the system can't tell you.** Check the repo and the shell first. Ask
when two readings lead to materially different work, with the options and a
recommendation.

## How work ships

- Settled decisions live in `docs/adr/`. Follow them; to change one, write a new ADR
  that supersedes it. Never silently re-decide.
- Write the test first and watch it fail. A test you never saw fail proves nothing.
- Run the full verify command (see Project) before every commit. Never remove or
  weaken a check to make it pass.
- Substantial changes get two independent reviews before merge: a logic and a security review.
  Use the `herdr-delegate` skill for delegating or the `security-reviewer` agent for small checks. 
- After merging, check the running result, not just the pipeline.

## Writing

Plain language. No emoji. No en or em dashes: use a hyphen or a colon. Comments explain
a decision that is not obvious from the code, never restate what the line says.

## Project

<!-- Fill in when the project starts. Only what the next session can't work out itself:
- What this does, in one sentence, and who uses it
- Verify command: build, tests, lint, type checks in one
- How to run it locally, and what it needs first
- Where the domain modules live
- What is deliberately absent, and why
-->
