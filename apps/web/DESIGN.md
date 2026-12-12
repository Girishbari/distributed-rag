---
name: distributed-rag
description: Ask questions about your own documents and see the page and quote behind every answer.
colors:
  rubric: "#c23a2a"
  paper: "#f3eee3"
  paper-deep: "#ebe4d6"
  ink: "#1a1a1a"
  slate: "#6b6b6b"
  ash: "#b7b7b7"
  rule-soft: "#cfc7b7"
typography:
  display:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "clamp(2.4rem, 6vw, 3.6rem)"
    fontWeight: 400
    lineHeight: 1.02
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "clamp(1.75rem, 2.8vw, 2.6rem)"
    fontWeight: 300
    lineHeight: 1.12
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "1.15rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0.28em"
  body:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "1.08rem"
    fontWeight: 400
    lineHeight: 1.6
    fontFeature: "tnum"
  note:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "0.88rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "0.68rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.2em"
rounded:
  none: "0px"
spacing:
  hairline: "1px"
  xs: "0.4rem"
  sm: "0.75rem"
  md: "1.25rem"
  lg: "2rem"
  xl: "2.75rem"
components:
  button-ruled:
    backgroundColor: "transparent"
    textColor: "{colors.rubric}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0.7em 1.2em"
  button-ruled-hover:
    backgroundColor: "{colors.rubric}"
    textColor: "{colors.paper}"
  button-primary:
    backgroundColor: "{colors.rubric}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0.7em 1.2em"
  button-primary-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    padding: "0"
  input-ruled:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0.7em 0.9em"
  rail-key:
    backgroundColor: "transparent"
    textColor: "{colors.rubric}"
    padding: "0.15em 0.3em"
  rail-key-active:
    backgroundColor: "{colors.rubric}"
    textColor: "{colors.paper}"
  source-note-active:
    backgroundColor: "{colors.paper-deep}"
---

# Design System: distributed-rag

## Overview

**Creative North Star: "The Reference Edition"**

The interface is a printed critical edition, not a chat. Each answer is set text; its sources are the apparatus. A narrow centre rail of vermilion keys binds each claim in the answer to a margin note that quotes the document, version and page. Every surface is bone paper, iron-black ink and one rubric red, ruled with 1px hairlines and nothing else: no fills for grouping, no rounded corners, no shadows.

Density is that of a well-set book page: a short reading measure (62ch), generous vertical rhythm between entries, and small tracked uppercase labels carrying all the bookkeeping (statuses, versions, page numbers, counts). One serif, Source Serif 4 with optical sizing, does everything from the sign-in title to the margin quotes; hierarchy comes from size, weight and tracking, never from a second family.

Motion is damped and functional. Bindings draw in when an answer arrives, notes are ruled in from the left, progress steps are struck through as they complete. All of it is removed under reduced motion. The chat-bubble RAG layout is rejected outright.

**Key Characteristics:**
- Bone paper, iron ink, one rubric vermilion.
- One serif family, optically sized, tabular figures everywhere.
- 1px hairline rules as the only structure; square corners throughout.
- Answer, key rail, margin note: a three-column edition grid on wide screens.
- Tracked uppercase apparatus labels for all metadata.

## Colors

A near-monochrome paper-and-ink palette with a single rubricator's red that is spent only where it carries meaning.

### Primary
- **Rubric Vermilion** (rubric): citation keys, rail detents and bindings, list indices, primary and ruled actions, focus outlines, caret and selection, and every failure state (failed status, error copy, strike-through colour). Nothing decorative.

### Neutral
- **Bone Paper** (paper): the page. Every surface, including the sticky composer, sits on it; text on rubric fills uses it.
- **Deep Bone** (paper-deep): the only tonal shift, used solely as the highlight wash on an active or targeted source note.
- **Iron Ink** (ink): all text and the structural hairlines (masthead, library edge, composer top, input stroke). Also the hover fill of the primary button.
- **Slate** (slate): secondary text: ledes, metadata, placeholders, completed steps, "source deleted".
- **Ash** (ash): disabled controls and the scrollbar thumb.
- **Soft Rule** (rule-soft): the lighter hairline between list items, between entries, around the key rail, and the unfilled track of a progress rule.

### Named Rules
**The Rubricator's Rule.** Vermilion marks keys, actions and failure. If a red element is neither something to follow, something to press, nor something that went wrong, it should be ink.

**The Two Rules Rule.** Structure uses exactly two hairline weights of colour: Iron Ink for frame edges (masthead, sidebar, composer, inputs) and Soft Rule for divisions inside a column. Never a filled panel to separate content.

## Typography

**Display Font:** Source Serif 4 (with Georgia, serif)
**Body Font:** Source Serif 4 (with Georgia, serif)
**Label Font:** Source Serif 4, tracked uppercase

**Character:** A single text serif with an optical-size axis, so the large light question headings and the small apparatus labels are drawn from the same voice at the right cut. Tabular figures are on globally so page numbers, counts and versions align.

### Hierarchy
- **Display** (400, clamp(2.4rem, 6vw, 3.6rem), 1.02): the product name on the title (sign-in) page only.
- **Headline** (300, clamp(1.75rem, 2.8vw, 2.6rem), 1.12): each entry's question, balanced, capped at 28ch. The first-run heading uses the same role at 400 weight, slightly smaller.
- **Title** (400, 1.15rem, tracked 0.28em, uppercase): the masthead wordmark beside the crosshair.
- **Body** (400, 1.08rem, 1.6): answer text, set to a 62ch measure. Root text is 17px at 1.55.
- **Note** (400, 0.88rem, 1.5): source notes in the right margin; the quote itself is italic.
- **Label** (400, 0.68rem, tracked 0.2em, uppercase, 1.4): apparatus: statuses, versions, page references, counts, field labels and all button text.

### Named Rules
**The One Voice Rule.** One family, Source Serif 4, for every role. Hierarchy is size, weight, italic and tracking.

**The Apparatus Rule.** Metadata about a thing (status, version, page, count, action) is set as a tracked uppercase label; content itself (names, answers, quotes) is never set that way.

## Layout

Wide screens use a two-column workspace: a fixed library margin (17.5rem) and a reading column, under a full-width masthead ruled off below. Each entry inside the reading column is a three-track edition grid: the answer at up to the 62ch measure, a 3rem key rail, then a 14 to 20rem margin of source notes, with 1.5rem gutters. The question heading spans all three tracks. Entries are separated by 2.75rem above and below a soft rule. The composer is sticky at the foot of the reading column, ruled off above in ink, its form capped at the measure plus 24rem.

At 1100px and below the workspace stacks: the library becomes a collapsible drawer ("Open" / "Close" in rubric), the masthead tightens, and each entry collapses to a 2.25rem rail beside a single text column with the notes below the answer. Curved bindings are hidden at this width. The sign-in page is a single centred block, max 26rem.

Spacing rhythm in use: 0.4rem inside fields, 0.75rem between inline controls, 1.25rem between library sections, 2rem column padding, 2.75rem between entries.

The build lands slightly wider than the direction contract's pixel plan (library 17.5rem at a 17px root, rail 3rem); the build's values are the record.

## Elevation & Depth

Completely flat. There are no shadows anywhere and no layered surfaces. Depth and grouping come from hairline rules, and the only tonal change is Deep Bone washing an active source note. The sticky composer separates itself with an ink rule and an opaque paper fill, not a shadow.

### Named Rules
**The Flat Page Rule.** No box-shadow, no blur, no raised cards. If something needs to stand apart, rule it off.

## Shapes

Square everywhere (0 radius). The recurring geometry is typographic and drafting: 1px hairlines; a crosshair (circle on a cross, 18px) as the mark of the product in the masthead and on the title rule; square detents (5px at rail ends, 7px as progress and empty markers); bracket ticks (0.5rem hairline stubs) closing the top and bottom of each source note's left rule; and thin vermilion curves binding rail keys to their notes. Failure and completion are shown by a rubric strike-through.

## Components

### Buttons
Ruled and quiet, labelled in apparatus type.
- **Shape:** square (0px), 1px stroke.
- **Ruled (default):** transparent with a rubric stroke and rubric label, padded 0.7em 1.2em; fills rubric with paper text on hover. Used for "Add a document".
- **Primary:** rubric fill with paper text; hovers to ink fill and ink stroke. Used for "Ask", "Sign in", "Create account".
- **Text button:** no box; a transparent 1px underline that turns to current colour on hover. Used for "Sign out", "New version", "Delete", mode switches.
- **Focus:** 1px rubric outline offset 3px, globally.
- **Disabled:** ash stroke and text, transparent fill.
- Colour and background transitions run 180ms on the damped curve.

### Inputs / Fields
- **Style:** transparent field, 1px ink stroke, square, padded 0.7em 0.9em; slate placeholder; rubric caret.
- **Focus:** the stroke turns rubric; no glow.
- **Labels:** apparatus type above the field, 0.4rem gap.
- **Error:** a rubric sentence below the form, never a red field fill.

### Library list
A keyed register, not cards. Each document is a two-column row (2rem rubric index "01", "02" then name and metadata) between soft rules. Metadata is an apparatus line; a failed document's name is struck through in rubric with the reason below in rubric; a deleting row drops to 40% opacity. Processing shows a 1px progress rule: soft track, rubric fill scaling from the left over 400ms.

### Navigation (masthead)
Crosshair plus tracked uppercase wordmark on the left; account email (slate) and a text-button "Sign out" on the right; 1px ink rule beneath.

### Key Rail (signature)
The spine of the edition. A narrow column between soft rules, capped top and bottom by 5px rubric detents. Each citation key ("A", "B") is rubric text aligned to its claim; on hover or focus it inverts to a rubric block, highlights its superscript in the answer, its binding curve (45% to full opacity) and its note. A "not found" answer gets an empty detent (a hollow square struck through) instead of keys.

### Source Note (signature)
A margin note with a 1px rubric left rule closed by short bracket ticks top and bottom, 1rem inset. First line is the apparatus reference (rubric key, document, version, page); then the verbatim quote in italic; then optional caveats in apparatus type (rubric for chart-sourced, slate for older versions). Highlighted or URL-targeted notes wash to Deep Bone. On arrival, notes are revealed left to right (520ms) and bindings draw in (700ms).

### Progress Steps
An apparatus list of steps, each led by a 7px rubric detent; the live step's detent pulses, completed steps go slate with a rubric strike-through.

## Do's and Don'ts

### Do:
- **Do** keep every surface on Bone Paper and separate content with 1px rules: ink for frame edges, Soft Rule within columns.
- **Do** spend Rubric Vermilion only on keys, actions, focus and failure.
- **Do** set all metadata and button labels as tracked uppercase apparatus (0.68rem, 0.2em tracking).
- **Do** give every cited claim a rail key, a binding and a margin note quoting document, version and page.
- **Do** treat "not found" as a full entry: plain answer text, an empty detent on the rail, and a "No source" note.
- **Do** use the damped curve (cubic-bezier(0.22, 1, 0.36, 1)) for transitions and honour reduced motion.

### Don't:
- **Don't** use chat bubbles, avatars or left/right message alignment; entries are set text.
- **Don't** round any corner or add any shadow.
- **Don't** introduce a second typeface; vary size, weight, italic and tracking instead.
- **Don't** use filled panels or tinted cards to group content.
- **Don't** use vermilion for decoration or emphasis that is not a key, action or failure.
