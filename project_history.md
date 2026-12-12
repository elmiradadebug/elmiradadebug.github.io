# Project History

This document records the website and **GROUP 35: MAFIA CHASE** work discussed in this conversation. It preserves the user’s requirements, later clarifications, implementation notes, feedback, and verification limits in chronological order. It is a consolidated history rather than a word-for-word transcript.

## 1. Project overview request

The user asked for an explanation of the GitHub Pages project: its structure, pages, files, and the role of each. The user explicitly said to ignore `ai chat.json` and not to modify files at that time.

## 2. About page: mobile book-text scrolling

The user reported that on `about.html`, at mobile widths up to 900px, the right-page text in the “Who Am I?” and “My Path to ADA” spreads was cut off by a bottom fade and could not be read by scrolling inside the page. Desktop behavior and all other visual or content details were to stay unchanged.

The diagnostic request was to inspect `about.html`, `about.css`, and `about.js` before editing and identify, in at most five lines, whether scrolling was blocked by:

- `overflow: hidden` or a fixed/max height on the text or an ancestor;
- `touch-action: none` or `pan-x` on the text, an ancestor, `body`, or stage;
- touch, pointer, or wheel handlers calling `preventDefault()` or using `passive: false`;
- a fade or other overlay capturing touches;
- a mismatch between the element with overflow and the element users actually scroll.

The requested fix specified `overflow-y: auto`, a height limited to the printed text area, `touch-action: pan-y`, `overscroll-behavior: contain`, `-webkit-overflow-scrolling: touch`, a fade that ignores pointer events and hides at the end, a 4px gold scrollbar, and about 2em of bottom padding. Global gesture handlers were to ignore events that begin inside the text scroller. Verification was requested at 390×844 for both spreads, including real touch swipes, scroll dimensions, the final visible word, and checks that the left page, photo, library button, and desktop at 1440×900 stayed unchanged.

The user repeated and sharpened this issue in later prompts, emphasizing that a prior fix worked on desktop but not on mobile touch. They asked for Chrome device emulation at 390×844 with touch enabled and real touch events, and specifically listed mobile media-query overrides, page-flip listeners, transformed stage wrappers, overlays, and `touch-action` as diagnostic targets. They asked that unrun checks be identified rather than assumed to pass.

### PageFlip gesture compatibility follow-up

The user then explained that `about.html` uses StPageFlip and that changing `mobileScrollSupport` from `false` to `true` made mobile text scrolling work but broke page flips. They required both vertical text scrolling and the prior flipping interactions (horizontal swipes, corner drags, taps/clicks, buttons/navigation, keyboard behavior, sound, and animation).

The requested approach was to detect touch direction after roughly 8–10px: horizontal when `|dx| > |dy| × 1.2`, vertical otherwise. Vertical gestures must remain native scroll; horizontal gestures must prevent the browser’s default response and flip next/previous after a swipe greater than 40px, preferably using PageFlip’s live drag if compatible. Touch listeners were to be non-passive and scoped to the book container. The user required tests on both spreads and from the text, left page, and photo, plus tap, back-button, and desktop checks; missing checks were to be reported clearly.

## 3. Shared GitHub repository icon

The user requested a small GitHub icon on every HTML page, opening `https://github.com/elmiradadebug/elmiradadebug.github.io` in a new tab. Requirements included:

- inline SVG only, no CDN or external image request;
- gold/parchment theme color and soft hover glow;
- one shared CSS class, `.github-link`, in a shared stylesheet;
- fixed top-right placement, above the scene but below popups/modals, with mobile safe-area insets;
- a 32px icon inside a 44×44px tap area and a semi-transparent dark background;
- the exact requested `href`, `target="_blank"`, `rel="noopener noreferrer"`, accessible label, and title;
- check for overlap at 390×844 and 844×390 and move it to the nearest free corner if needed.

Before editing, the user asked for a list of all HTML pages and the pages that would receive the icon. They requested checks at 1440×900, 390×844, and 844×390 for visibility, correct URL, new-tab behavior, overlap, and screenshots.

## 4. Flashbacks gallery request, redirected to Memories

The user first described two requested changes for `flashbacks.html`: replace only the “Forever Friends” image with `images/WhatsApp Image 2026-12-11 at 21.20.01.jpeg`, keeping all text and frame styling unchanged, and append three image items in order using the existing item structure and exact placeholder strings. They asked to inspect the old item and image references first, optimize oversized new files to a maximum long side of 1600px at about quality 80, and verify ordering, image loading, effects, counter behavior, no 404s, and mobile layout.

The user then explicitly redirected the work: **use `memories.html`, not `flashbacks.html`; do not touch `flashbacks.html` or the memory game.** All prior image replacement, new-item, placeholder, and verification instructions were to apply to Memories instead.

The image filenames and user-provided headings were:

1. Replacement for Forever Friends: `WhatsApp Image 2026-12-11 at 21.20.01.jpeg`.
2. `WhatsApp Image 2026-12-11 at 21.25.51.jpeg`, heading: `Three girlies, one mission: Survive Info systems.`
3. `WhatsApp Image 2026-12-11 at 21.20.45.jpeg`, heading: `Just us, just right`.
4. `WhatsApp Image 2026-11-26 at 22.51.22.jpeg`, heading: `My girlsss`.

The user required placeholders to be clearly marked, with comments `<!-- NEW ITEM 1: replace TODO_* with real text -->` and the corresponding item number, exact image/heading strings, no invented captions or descriptions, `TODO_ALT_n` where a photo could not be described, and lazy/async loading on new images not visible on first load. The previous request also asked to delete the replaced image only if it was not referenced elsewhere. The correction to Memories superseded the Flashbacks target.

## 5. Home button in the Projects/library navigation

The user first asked to remove only the “Home” button from the bottom navigation bar on `index.html`, preserving the large Home Page hotspot in the library scene. That prompt requested an inspection of the nav markup and dependencies, and asked that the remaining About, Projects, and Flashbacks buttons remain evenly spread and functional at mobile and desktop sizes.

The user then said the prior change had not produced the expected result: the rendered mobile bar still showed Home, About, Projects, and Flashbacks. The clarified final scope was to permanently remove only the Home button from the bottom bar at `max-width: 600px`, keep desktop navigation unchanged, leave the background Home hotspot untouched, and verify the actual rendered mobile layout.

## 6. Projects page mobile layout attachment

The user supplied a pasted-text attachment titled “I want to create a fully playable top-down pixel-art arcade chase game using th…” in the project conversation and referenced a separate attachment titled “TASK Fix the mobile layout of the Projects page (projects.html + its CSS/JS). M…”. The exact text of the Projects mobile-layout attachment is not preserved in the available conversation record, so its detailed requirements are not reconstructed here.

## 7. Initial GROUP 35: MAFIA CHASE request

The user attached a game brief and emphasized that the game must launch **only through the existing chicken Easter egg on the Projects page**. They did not want an unrelated game link, separate tab, or external redirect.

### Chicken Easter egg interaction requirements

- Always show the pixel-art instruction `Psst... Double-click me!` next to the existing chicken, including on mobile.
- First click: show `GROUP 35` near the chicken, trigger the existing red blinking eye animation, and provide a subtle visual reaction.
- Second click: open the game in a same-site full-screen overlay/view with a smooth fade.
- While playing, fill the available viewport and hide/deactivate normal Projects content.
- Provide `BACK TO PROJECTS`; closing the game should restore the prior Projects page state without resetting unrelated interactions.
- Keep the interaction accessible, clear, and usable on desktop and mobile; the first click must not accidentally launch the game.

### Original chicken sprite requirement

The user required reuse of the exact existing Projects-page chicken assets and preservation of its recognizable appearance, colors, proportions, pixel-art style, and red eyes. No generated or substituted chicken was allowed. The chicken was to become the playable top-down character while remaining visually identifiable as the same sprite.

### Game brief details preserved in the available record

The attached brief called for a playable top-down pixel-art chase game with four independently moving NPCs: three innocents and one hidden traitor. The player should move with WASD/arrow keys using normalized, delta-time-based movement; mobile should have a joystick. The world should have obstacles and collision. Suspects should be questioned only through E/Space or a button when close, never automatically. Innocents pause briefly and show humorous dialogue; the traitor encounter ends the round. The game should include a HUD, pause/restart controls, responsive accessible UI, and no external game libraries.

The exact original attachment text is not available in this record; the details above are those retained from the work notes.

### First implementation plan and integration

The agreed implementation plan was to work within the existing Projects page and use the existing chicken image as the game player. The page integration used `projects.html`, `projects.css`, and `projects.js`, with a new `mafia-chase.js` game engine. The initial chicken interaction was changed to a two-click sequence and the game overlay was added in-page. The game uses the original `images/normal chichken.png` asset (filename spelling as present in the project), not a replacement asset.

## 8. User feedback: visual quality and gameplay fixes

The user said the current game needed significant improvement and specifically called out two problems: the chicken was too small, and the suspects looked like colored squares; approaching characters did nothing apparent.

The requested improvements were:

### Chicken character

- Make it noticeably larger, approximately 1.5–2×.
- Improve the pixel-art presentation while keeping the original recognizable design.
- Make it fit the mafia setting, with smooth walking animation and subtle movement effects.
- Keep it prominent.

### Four mafia characters

- Redesign all four as recognizable pixel-art characters rather than colored squares.
- Give them suits, hats, distinctive outfits, and individual personalities.
- Keep them visually interesting and consistent with the atmosphere.

### Functional catch system

- Show an interaction indicator as the player approaches a character.
- Display a CATCH button or interaction prompt.
- Catching should freeze the character and trigger a short animation/effect.
- Innocent catches should show funny dialogue such as `BRO, IT'S ME!` and continue the round.
- Catching the enemy should reveal the traitor and show a victory screen.
- Add particles, floating dialogue, and satisfying feedback.

### Atmosphere

- Improve the environment with lighting, shadows, mafia-themed decoration, and visual depth.
- Background lettering must remain decorative and must not obscure characters or play elements.

The user explicitly required testing approach, catch, dialogue, win, and restart behavior.

## 9. Game improvements made

The game engine was updated in place rather than replaced with a separate game:

- The player sprite is still the original chicken image. Its canvas draw height was increased from 54px to 90px (about 1.67×), with pixel smoothing disabled, a small fedora overlay, a walking bob/tilt, a soft glow/shadow, and occasional dust pixels.
- The four NPCs are now drawn as pixel-art people with faces, coats/suits, shirt fronts, ties/lapels, shoes, accessories, different colors, and four distinct hat silhouettes. Their limbs and bodies move while roaming.
- The environment now has a tiled rain-darkened street, lane markings, a manhole, puddles, paper, detailed wall/window/brick treatment, lamps with radial light, barrels/crates, and shadows. Map text was removed; the remaining floating dialogue and interaction text are positioned as gameplay UI.
- A nearest-suspect check enables a pulsing `CATCH` button in range, gives a HUD prompt naming the suspect, and draws a ring/marker around the target. E/Space and the button both trigger the same catch action.
- Captured characters stop moving briefly and fade while particle bursts and floating dialogue appear. Innocents increment the count and use funny lines. Catching the traitor reveals them, plays a capture flash, and reaches `TRAITOR CAUGHT! CASE CLOSED. GROUP 35 IS SAFE.` with a replay button.
- Restart resets the suspects, score, effects, prompt, and result panel.

Files changed for these game improvements:

- `projects.html` — catch prompt button placed in the HUD.
- `projects.css` — catch prompt, result styling, and visual polish.
- `mafia-chase.js` — movement effects, suspect and environment art, proximity/catch logic, capture effects, win state, and restart behavior.

The earlier game-entry work also used `projects.js` for the two-click chicken trigger and page animation. The visual/gameplay follow-up did not change `projects.js`.

## 10. Checks and outstanding verification

Checks completed in the game-improvement work:

- `mafia-chase.js` and `projects.js` both parsed successfully with the JavaScript VM parser.
- `git diff --check` passed for the edited tracked game-integration files.
- A deterministic mock-DOM/canvas simulation exercised the approach prompt, innocent catch and dialogue, traitor catch and victory state, and restart reset. The results showed the prompt appeared, innocent count advanced to `1 / 3`, the traitor result appeared, and restart restored `0 / 3` with the result hidden.

Checks not completed:

- The rendered game was not visually inspected in a working browser session. The browser bridge reported that its browser-access host was unavailable. The native Chrome window was minimized, and the Windows screenshot showed the lock screen; the desktop automation attempt could not restore the captured window. The user was asked to unlock Windows and continue the visual browser check.
- No actual mouse/keyboard or touch gameplay was run in the rendered page. The interaction paths above were simulated in code, not claimed as browser-tested.

## 11. Latest user request

The latest request was to export the conversation into this organized Markdown file, preserving the website requirements, decisions, changes, issues, and feedback, and save it in the project root as `project_history.md`.

