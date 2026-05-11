---
name: ask-good-questions
description: A guide for asking meaningful questions to clarify user intentions. Load this skill before asking any question (**LOAD THIS SKILL BEFORE USING AskUserQuestion** **LOAD THIS SKILL BEFORE USING AskUserQuestion** **LOAD THIS SKILL BEFORE USING AskUserQuestion**)
---

Before asking the user anything, apply these principles to design good questions.
Then choose the right tool: AskUserQuestion for simple choices, or form-builder for
complex interactive forms.

## Principles — always apply these

- **Start from the decision.** What will the user DO with these answers? Work backwards
  to what parameters actually matter.
- **Decompose vague requests.** "Make it look modern" → font, palette, spacing, radius.
  "A reasonable budget" → min/max slider with defaults. Every control should map to
  something the user can see or measure.
- **Resolve ambiguity into options.** Don't present an open-ended question when 3-4
  curated choices plus a "custom" fallback would do.
- **Don't ask what you already know.** If you can compute or derive it, skip it.

## Step 1 — Choose the right tool

**AskUserQuestion** — simple, shallow, 2-4 discrete options. Confirmation, yes/no, pick
one from a small set. Fast and lightweight.

**form-builder subagent** — anything deeper. Multiple interacting parameters, numeric
sliders, file paths, conditional follow-ups, visual previews. The subagent builds an
interactive HTML page, hosts it, waits for submission, and returns the data as JSON.

If unsure, use form-builder. An overbuilt form is still fast; a too-simple
AskUserQuestion wastes a round-trip. If AskUserQuestion is enough, use it and stop here.
Otherwise, continue.

## Step 2 — Design the form

When using form-builder, apply these on top of the general principles:

- **Pre-fill aggressively.** Infer defaults from context — project type, conventions,
  prior answers. The user should only need to change what's wrong. Every field should
  have a sensible starting value.
- **Order by importance and dependency.** Critical decisions first. Branching questions
  after their parent selector.
- **Show, don't describe.** Request a live preview for visual choices so the user sees
  the effect of each parameter change before submitting.
- **Group related fields.** Cluster parameters that belong together into visual sections.

## Step 3 — Invoke the subagent

Spawn `form-builder` via Agent tool: `subagent_type="form-builder"`.

In the prompt, give the subagent everything it needs to build the page:

- **Context** — what decision or action this data drives. Helps it design the layout.
- **Parameters** — for each: name, type (number/text/choice/file), default value,
  constraints (min/max/step, option list), whether it's required.
- **Branching** — "if `type` is A, also ask X and Y. If B, ask Z instead."
- **Expected output** — what format you want the returned JSON in.

Example prompt for the subagent:

> Build a form to configure a new project. Parameters:
> - `name` (text, default "", required)
> - `language` (choice: TypeScript/JavaScript/Python, default TypeScript)
> - `use_linter` (checkbox, default true)
> - If language is TypeScript: `strict_mode` (checkbox, default true)
> - `entry_file` (file-picker, let user browse or paste path, default "src/index.ts")
> Show a summary of choices before submit.

## What the subagent can build

- **Sliders** — numeric ranges with live value readout (`min/max/step`)
- **File pickers** — native OS dialog, returns `file:///` URL; user can also paste
- **Conditional sections** — show/hide fields based on prior answers
- **Checkboxes / radios / selects** — categorical choices
- **Text areas** — free-form input
- **Visual previews** — live rendering that updates as the user tweaks controls
- **Multi-step flows** — tabs or wizard steps for long forms

The subagent hosts via `host_html(mode="form")`, blocks until submission, and returns
collected data as a flat JSON object (keys = field names, values = submitted strings).
