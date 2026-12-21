# UI guidelines

These rules are generated from this system's design choices (direction **calm**,
palette **Ocean**); they hold for every screen. Tokens are referred to by name; their values
live in `tokens.css`.

## Colour

- Every colour is a semantic token: surfaces (`--color-bg`, `--color-surface`,
  `--color-surface-subtle`), text (`--color-fg`, `--color-fg-muted`, `--color-fg-faint`), the brand
  (`--color-primary`, with `--color-on-primary` on it), borders and the status roles. A literal
  colour in a screen breaks dark mode, which swaps only the tokens.
- Status is a role, never a hue: success, warning, danger and info each come as a strong colour, a
  text colour and a soft fill (`--color-danger`, `--color-danger-text`, `--color-danger-soft`).
  Status text goes on its own soft fill, the pairing that is contrast-checked.
- Light and dark are both supported: `tokens.css` follows the system setting and
  `[data-theme="light"]` / `[data-theme="dark"]` pin one. Test a screen in both.
- Five more themes are available beside light and dark, pinned with `data-theme`: `sepia` (warm, low glare, for long reading sessions), `mint` (cool and fresh, a green brand colour), `midnight` (deep-navy dark, softer than dark for evening use), `contrast` (black text on white with strong borders) and `contrast-dark` (white text on black with strong borders), the last two for people who need more separation. Light stays the default and a screen never hard-codes a theme, because the person or the platform picks it; they swap the same semantic tokens, so no screen needs theme-specific rules.
- `midnight` and `contrast-dark` are dark-family: they also swap the status, accent and chart colours to their dark values, so test a new screen in one dark-family and one light-family theme. In `mint` the brand colour is green, so status stays a role told apart by its text and `.badge`, never by hue alone.
- Accent colours (`--color-accent-teal`, `--color-accent-rose`, `--color-accent-indigo`, each with a `-text` and `-soft` form) add variety to categories, labels and avatars through `.badge-teal`, `.badge-rose`, `.badge-indigo`, `.avatar-*` and `.card-accent-*`. They carry no status meaning, so never use one for success, warning, danger or info.
- Charts use `--color-viz-1` to `--color-viz-6` in order, with `--color-on-viz-n` for a label on a
  series; a sixth series is the limit, beyond it group the rest as "Other".

## Typography

- Headings use Inter, body copy Inter, code and ids JetBrains Mono (`--font-family-heading`,
  `--font-family-body`, `--font-family-mono`). The fonts are vendored under `fonts/`; until the
  files are added the declared fallback stack renders.
- Sizes come from the eight-step scale `--font-size-xs` to `--font-size-4xl`: page titles
  `--font-size-3xl`, section headings `--font-size-2xl` or `--font-size-xl`, body `--font-size-md`,
  captions `--font-size-sm`. Skip no more than one step between a title and the text under it.
- Weights are `--font-weight-regular` for text, `--font-weight-medium` for labels and
  `--font-weight-heading` for headings; line height is `--line-height-normal` for text and
  `--line-height-tight` for headings.

## Icons

The icon set is **Outline** (Lucide-style, round caps. The default), drawn at 20px with a 2px stroke: sizes come from `--icon-size-sm`, `--icon-size-md` and `--icon-size-lg`, never a literal.

- Draw an icon with `<svg class="icon"><use href="#i-name"/></svg>` from the sprite in `icons.svg`; it takes the colour of the text around it, so an icon is never given a colour of its own.
- The starter glyphs are `home`, `kanban`, `check`, `cal`, `user`, `users`, `bell`, `search`, `sliders`, `plus`, `filter`, `flag`, `clock`, `tag`, `msg`, `trash`. A screen that needs another asks for a design-system change; it does not draw one-off icons or use emoji.
- An icon-only control (`.btn-icon`) carries an `aria-label` and a tooltip, and only a conventional glyph (search, plus, close, settings) stands without a visible label.
- A decorative icon next to text is `aria-hidden`; a status is never shown by an icon alone, it is paired with text or a `.badge`.
- Licence: Glyph geometry authored for bnts-arc. Style follows Lucide (ISC); no Lucide paths are copied.

## Layout kit

- The shell is **sidebar app shell** (left navigation, header, content); `app-shell.html` is the
  frame and a screen designs only the content inside it. A screen never restyles the shell.
- A screen picks one page template from `layout-templates.html` (this system's default is
  **dashboard grid**: stat cards over a main chart and a side panel), chooses its columns and states, and stays inside
  it. A needed new template is a design-system change, reviewed once.
- Widths and rhythm come from tokens: `.container` follows `--container-sm` to `--container-xl`,
  the page edge is `--page-gutter`, vertical sections sit `--section-gap` apart and related items
  `--density-gap`. Content never grows past `--container-xl`.
- Spacing uses `--space-1` to `--space-10` only. Breakpoints are `--breakpoint-sm` to
  `--breakpoint-xl` (documented values: a media query cannot read a custom property); the shell
  collapses its navigation below 820px behind a menu button.
- Compose pages from the page kit (`.page`, `.page-header`, `.toolbar`, `.page-body`) and the
  layout helpers (`.stack`, `.cluster`, `.grid`, `.split`); do not write a screen's own flex or
  grid rules where one of these does the job.

## Density

- The density is **comfortable** (36 px controls, 44 px rows): controls take `--control-height-md`, table and list rows take `--density-row-height`, cards and panels pad with `--density-padding` and sit `--density-gap` apart. Pick sizes (`.btn-sm`, `.btn-lg`) for hierarchy, never to fix a layout, so the density stays one decision.

## Motion

- Motion is **subtle**: transitions use `--motion-duration-fast`, `--motion-duration-base` or `--motion-duration-slow` with `--motion-easing-standard`, and only on colour, shadow and position. Every animation is switched off under `prefers-reduced-motion`, so none carries information on its own.

## Accessibility

- Text and its background meet WCAG AA in both modes (4.5:1 for text, 3:1 for graphics and the
  focus ring): the pairs above are checked when the system is generated, so use a token pair as
  named and do not tint text or surfaces by hand.
- Focus is always visible: `:focus-visible` draws a ring of `--focus-ring-width` in
  `--color-primary`; do not remove it. A touch target is at least `--control-height-md` tall
  except in dense tables, where the whole row is the target.
- Information never rests on colour alone: a status pairs its colour with text or an icon, and an
  error message sits next to the field that caused it (`.field-error`).

## Content voice

- Plain, reassuring sentences. Say what happened and what to do next; no exclamation marks.
- Sentence case for headings, buttons and labels. A button says the action ("Save changes",
  "Create board"), never "OK" or "Submit"; a destructive one names what goes ("Delete 3 items").
- An empty state says what belongs here and offers the one action that fills it; an error says
  what went wrong in the person's terms and what to try, and never blames them.

<!-- arc:additions (everything below this line is kept on regeneration) -->

## Navigation and sections

The main navigation is the sidebar in `app-shell.html`, in this order; a screen belongs to exactly one section and sets `aria-current="page"` on it.

- **Overview** (`home`): the dashboard grid, a read-only summary of work across boards, so it is the landing page after sign-in.
- **Boards** (`kanban`): the list of boards and each board's columns and cards, because boards are the product's main object.
- **My tasks** (`check`): every task assigned to the signed-in person across boards, so they never have to open each board to find their work.
- **Settings** (`sliders`): account, workspace and team settings, kept last because it is used least.
- Below 820px the sidebar hides behind a menu button (`menu` glyph, drawn in the shell's own sprite) in the header, so content gets the full width on phones.
- The header holds only global actions: Search (`search`), Alerts (`bell`) and the person's avatar. A section never adds its own item there, so the header stays the same on every screen.
- Add no fifth section without a design-system change; a new area goes inside Boards or Settings as a tab in the `.toolbar`, so the sidebar stays short.
- The shell supplies the page's one `<h1>` (the product name, `.app-title`, in the header), so an empty shell still has a level-one heading for assistive technology. A screen's visible title (the `.page-title` heading, `--font-size-3xl`) is an `<h2>` first inside `<main class="app-content">`, so the page never has two level-one headings.
- Nav labels are the section names above, in sentence case, because they are also the page titles (`--font-size-3xl`).

## Imagery and illustration

- The product is data-first: screens carry no photography, because a photo competes with the board and chart colours for attention.
- Illustration is limited to empty states and sign-in. Use one flat, single-hue line illustration drawn in `--color-primary` on `--color-primary-soft`, at most 160px tall, so it reads as calm and never as a status.
- Illustrations are decorative with `alt=""`; the `.empty-state` heading and action carry the meaning, so a screen reader loses nothing.
- Avatars use the `.avatar` class: 1:1, cropped with `object-fit: cover`, because faces vary in framing. Sizes are `--control-height-sm` in lists and cards and `--control-height-md` in headers and detail views.
- An avatar with no photo shows the person's initials on `--color-primary-soft`, never a stock silhouette, so a missing photo is not mistaken for a missing person.
- A stack of assignees shows at most three avatars then a "+N" count, because more overflow a card padded with `--density-padding`.
- User-supplied images keep their ratio inside a fixed box: 16:9 for board covers and attachment previews, 1:1 for avatars and logos, with `--radius-card` corners, so the grid never shifts as images load.
- While an image loads or is missing, hold its box with `--color-surface-subtle`; show no broken-image icon, because it reads as an error.
- Charts are the product's main imagery: colour them with `--color-viz-1` to `--color-viz-6` and add a text legend, because colour alone is not enough.

## Brand wording

- The shell's placeholder name "Product" is replaced by the real product name once it is chosen, and that one name is used everywhere, because a variant reads as a second product.
- Use the product's own nouns: **board** (not project), **card** for an item on a board, **task** for a card assigned to a person, **column** for a stage; one word per idea keeps labels predictable.
- Say "assign" and "assigned to you", not "delegate"; say "due" with a date, not "deadline", because it is shorter.
- Card status names are sentence case: "To do", "In progress", "In review", "Done". They map to `.badge` roles (`badge-info`, `badge-primary`, `badge-warning`, `badge-success`) and never to a custom colour, because status is a role.
- Dates are relative within a week ("Due tomorrow", "Overdue by 2 days") and absolute after that ("12 Dec"), because near dates need urgency and far ones precision. Overdue pairs `--color-danger-text` on `--color-danger-soft` with the words.
- Task keys such as `TASK-142` are set in `--font-family-mono`, because people copy and compare them.

## Product voice

- The tone is calm and capable, like a colleague who has already tidied up: "3 tasks are due this week", not "You're behind!"; urgency is stated, never dramatised.
- Address the person as "you"; the product says "we" only for faults on its side ("We couldn't save this board"), so blame never lands on the person.
- Confirmations are one short past-tense line ("Board created", "Task moved to Done") in a toast, because the change is visible and needs no fuss.
- Empty states per section: Overview "Nothing to show yet. Create a board to start tracking work." with **Create board**; Boards "No boards yet. Boards group the tasks your team works on." with **Create board**; My tasks "You have no tasks assigned. Tasks assigned to you appear here." with **Browse boards**.
- A destructive confirmation names the object and the effect ("Delete board 'Launch plan'? Its 24 cards will be removed.") and its button repeats the verb ("Delete board"), so the choice is unambiguous.
