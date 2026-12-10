# DESIGN — GL!TCH Society

Source of truth for the visual system. Tokens live in `src/index.css` (CSS variables, HSL) and `tailwind.config.ts`.

## Direction
A developer collective's site that reads like a terminal session, not a SaaS template: pixel type for headings, a squared techno sans for reading text, monospace only where it is code (labels, buttons, terminal windows), square corners, hard edges, no blurred glows.

## Colors (HSL variables in `src/index.css`)
| Token | Value | Use |
|---|---|---|
| `--background` | `#000000` | page background; `.bg-grid` adds a 32 px minor grid, a 128 px major grid and a 384 px tile of near-transparent binary/hex fragments (no gradients, scrolls with the page) |
| `--foreground` | `#EBEBEB` | main text |
| `--primary` | `#FF6A38` (15 100% 61%) | brand orange: highlights, buttons, prompts, borders on hover |
| `--card` / `--secondary` | `#0F0F0F` / `#1A1A1A` | panels, window bars |
| `--muted-foreground` | `#A6A6A6` | secondary text |
| `--border` | `#333333` | panel borders |
| `--neon-pink` / `--neon-green` | `#FF29B8` / `#3BFF14` | only inside terminal windows (event box, ethics, nerd mode) |

## Typography
- **Display**: Departure Mono (pixel monospace, OFL, self-hosted in `public/fonts/departure-mono/`). Only one weight: headings use it at weight 400 with `font-synthesis: none`, so `font-bold` never fakes a bold.
- **Text**: Chakra Petch 400/500/600/700 (`@fontsource/chakra-petch`), a squared, proportional sans for body copy and paragraphs. Monospace body text was rejected (26/11) as unreadable and "too AI".
- **Code**: IBM Plex Mono 400/500/600/700 (`@fontsource/ibm-plex-mono`), only via `font-mono`: badges, buttons, dividers, terminal windows.
- Tailwind: `font-display` = Departure Mono, `font-sans` = Chakra Petch, `font-mono` = IBM Plex Mono.
- Hero subtitle and description are capped at `max-w-2xl` to keep lines under ~80 characters.

## Shape
- Radius 0 everywhere (`rounded`, `rounded-sm` … `rounded-3xl` resolve to 0). `rounded-full` stays only for window dots.
- Borders 1 px; dashed borders for secondary panels.
- Buttons: square, hard offset shadow (`4px 4px 0`), on hover they move up-left and the shadow grows.
- Header: logo left, two compact buttons right (`CtaLink size="sm"`): "Contattaci" (secondary, mailto) and "Entra nella community" (primary, Telegram). Below `md` the labels shorten to "Contatti"/"Community"; below `sm` the icons are hidden so both fit at 360 px.

## Components
- `Badge`: `[ label ]` tag in orange, square.
- `SectionDivider`: an ASCII rule (`// ----`), not a plain line.
- Hero: pixel headline with the `glitch-text` jump on the highlighted word and a blinking block cursor.
- Nerd mode (`components/nerd/`): hidden full-screen terminal, the old ASCII mockup turned into an easter egg. Opens with the Konami code, typing `nerd`, the backtick key, `#nerd` or a tap on the hero's blinking cursor. Window: black, 1 px neon-green border, IBM Plex Mono 13/14 px, prompt `ospite@gl!tch:~$` in neon green, commands in orange with a dotted underline (clickable), quick-command chips at the bottom for phones. ASCII banner (system mono) from `sm` up, Departure Mono wordmark below. `glitch` and `matrix` are the only effects and are replaced by text under reduced motion.
- Event details (`#dettagli`, inside the event box under the four info panels): dashed neon-green top rule, prompt line `gl!tch@society:~$ cat dettagli.txt`, Departure Mono heading, intro in foreground at `max-w-3xl`, two columns from `lg` (topics with `?>` pink-prompt questions; ethics and audience), then a pink-bordered guest callout (`> Ospite speciale:`) anchored on the right by a `48 px` square split-CTA fusing Sarah Connor's 8-bit portrait (`48×48`, `#080808` well, `[image-rendering:pixelated]`) on the left compartment with the `Parla con Sarah →` action on the right compartment, unified by a `1 px` `#FF29B8` frame and hard offset magenta shadow (only the label compartment inverts to solid `#FF29B8` on hover so the portrait stays crisp). No entrance motion of its own.
- Partners (`sections/PartnersSection.tsx`, content in `content/partners.ts`): after Community. One square `bg-card` panel per partner, the whole panel is a link (new tab): partner logo recoloured to `#EBEBEB` (files in `public/partners/`, per-logo height to balance optical weight), city with an orange map pin, one-line description, domain in orange mono with an external-link icon. Hover: orange border and the hard `4px 4px 0` offset shadow of the buttons. Two columns from `md`, stacked below. Nerd mode has a matching `partner` command and `vai partner`.
- Motion: only the hero entrance, the glitch jump and the cursor; all respect `prefers-reduced-motion`.

- Sarah page (`/sarah`, `pages/Sarah.tsx`, content in `content/sarah.ts`): dedicated event-guest page for the December 12 pub talk. Asymmetric 12-column desktop split (`lg:grid-cols-12`, left 4-column editorial dossier + right 8-column live Cora embed terminal framed in 1 px `#FF29B8` with dark chrome bar and `ONLINE` indicator); below `lg` (mobile/tablet), the inline iframe is replaced by a primary `.btn-hard` CTA (`Parla con Sarah`) directly under the 8-bit portrait (`public/sarah-avatar.png`, `image-rendering: pixelated`) and intro, opening the live Cora embed (`?header=0` on the framed `<iframe>` so the embed suppresses its own duplicate agent header/name while the desktop full-screen link keeps the standalone header) in a full-screen dialog (`fixed inset-0 z-50`) with a dark top bar (mini 8-bit portrait, `ONLINE` status, `44×44` square `X` close button) while keeping the iframe mounted after first open to preserve the session. While resolving channel mode (`loading`) and until the embedded iframe fires `load`, the dark `#080808` terminal well shows a centered square three-dot `bg-primary` indicator (0 px radius, `motion-reduce:animate-none`) with `Caricamento della chat…` in `font-mono` so the chat box never sits blank. Includes 3 copyable `?>` starter prompts and a compact event summary card linking back to `/#dettagli`; body copy, prompts, prompt buttons, and event details in the left editorial dossier use `font-semibold` (Chakra Petch / IBM Plex Mono 600, full `#EBEBEB` foreground) paired with `font-bold` (700) on the prompts heading, `?>` markers, and event details link for crisp readability on pure black and `#0F0F0F` cards.
- Sarah live stage-only channel (`components/SarahLiveQueueChat.tsx`): when Regia enables `AUTO-SYNC: ON`, `/sarah` switches automatically (via `GET /api/sarah-live/public/status`) from the Cora Embed iframe to the `LIVE PALCO` queue inside the same 1 px `#FF29B8` terminal frame (desktop and fullscreen mobile modal). Visitors submit questions straight to Regia (`POST /api/sarah-live/public/question`) with a mandatory `Nome *` field (inline `#FF29B8` validation and HTTP `400` enforcement) and no AI chat replies; each delivered message shows a solid square `#FF6A38` (`bg-primary`) checkmark badge (`✓` in `#000000`, 0 px radius) beside the timestamp. Turning `AUTO-SYNC` off restores the standard Cora Embed chat automatically.
- Sarah live Regia transcript lifecycle (`src/sarah-live/components/RegiaPanel.tsx`): the `TRASCRIZIONE · CORA` control card at the bottom of column 3 pairs a two-click inline `Reset` → `Svuota?` control in the header bar (matching the `#FF29B8` destructive pattern of `CHAT PUBBLICO · /sarah`, wiping the current live transcript without overwriting archived files) with a full-width `#FF6A38` two-click `SALVA E NUOVA TRASCRIZIONE` → `CONFERMA: SALVA E NUOVA?` action (archiving the current `.md`/`.json` transcript to Cora artifacts and rotating to a collision-free new session file, or rotating in one click as `NUOVA TRASCRIZIONE` when empty) alongside `SALVA SU CORA` (`#3BFF14`) and `.MD` export.
- Sarah live conduct banner & permanent audience ban (`components/SarahLiveQueueChat.tsx`, `pages/Sarah.tsx`, `src/sarah-live/components/RegiaPanel.tsx`):
  - In `LIVE PALCO` mode, directly under the stage-queue info line inside the `#0F0F0F` top strip, a compact `#0A0A0A` conduct banner with a `2px` left `#FF6A38` accent border and `[!]` mono marker reminds visitors in a friendly pub-talk tone to stay polite and avoid spam or risk a permanent ban from Regia (0 px radius, `Chakra Petch` 500/600 copy, visible immediately on desktop and inside the fullscreen mobile live modal).
  - Each visitor receives a persistent client `visitorId` (stored in `localStorage` and mirrored in a first-party cookie) sent with status polls and question submissions. If Regia bans the visitor, the live form is replaced immediately by a `1px` `#FF29B8`-framed permanent lockout notice inside the `#080808` terminal well (and on the mobile `/sarah` CTA slot) with no rejoin or retry action; `POST /api/sarah-live/public/question` enforces HTTP `403` (`banned: true`) permanently.
  - In Regia (`CHAT PUBBLICO · /sarah`), each audience question card exposes a two-click destructive `Banna` → `Conferma ban?` action (`#FF29B8` confirm fill) beside dismiss (`×`), permanently banning the visitor, removing all their queued messages, and clearing any highlighted Stage projection or pending Blink tied to them. A compact collapsible `Utenti bannati (N)` strip below the queue header logs permanent bans (name, source, time, `Definitivo`) with no unban or re-admit control.
