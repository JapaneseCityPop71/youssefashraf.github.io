# Site design

## Idea
Byakuya is restraint, then one release. The hero is his bankai: two rows of tall blades in the dark. Scrolling scatters them into petals. Everything after the hero is quiet and readable.

## Decisions
| Question | Choice | Why |
|---|---|---|
| Hero | Blade corridor on a canvas, scattered by scroll | The one memorable moment. Text is plain HTML on top, so it is readable at once |
| Motion | Only when the page loads, scrolls or the pointer moves. Still otherwise | No battery drain, no distraction. Reduced motion gets a still scene |
| Themes | Night (default) and haori white | Black robe and white captain's coat |
| References | Visual only, plus the name in the bar and a line in the footer | Recruiters should never have to decode a heading |
| Order | Focus, certifications, write-ups, projects, experience, skills, education, contact | Proof before lists |
| Kept as they were | Glass top bar, focus panel | Requested |

## Tokens
Night `#0c0b13`, haori `#f4f5f8`, sakura `#f4a7b4` (`#b03358` on white), scarf silver `#c8ced7`, ink `#eceaf0`.
Display: Shippori Mincho. Text: Zen Kaku Gothic New. Code: system monospace.

## Files
- `index.html` home, with the three newest write-ups; `writeups.html` all of them; `projects.html` forwards to the projects section on the home page
- `css/style.css` tokens, top bar, lists, article pages; `css/home.css` hero, focus panel, certificates
- `js/theme.js` runs in the head so the theme never flashes; `js/main.js` menu, theme button, write-up lists; `js/home.js` section highlighting and certificate viewer; `js/blades.js` hero scene
- Write-up cards: the whole card is the link, tinted red (offensive) or blue (defensive), with a visible button so it reads as clickable without hover
- `posts.json` feeds both write-up lists; `build.py` turns the Obsidian notes in `writeups/_notes/` into pages and updates it (instructions at the top of the file)

There is no build step for hosting. All links are relative, because the site is served from a sub-folder on GitHub Pages.
