# MorphPlayerSite

Static website for the three MorphPlayer apps (DaanishSuhood/MorphPlayer, MorphPlayerTV, MorphPlayerMobile), hosted
on Netlify from `public/`. Plain HTML, CSS and JavaScript: no build step, no frameworks, no web fonts, no analytics.

## Decisions to keep

- Download buttons resolve the latest release in the browser (`api.github.com/repos/<owner>/<repo>/releases/latest`,
  cached in sessionStorage for 30 minutes) and match assets by the regex in `data-asset`. Their `href` is the release
  page, so they still work without scripts. Never hard-code version numbers or asset names on the page.
- The CSP in `netlify.toml` is strict: no inline scripts or `style` attributes in HTML (JS setting `element.style` is
  fine), and `connect-src` only allows `api.github.com`. Add to it deliberately if something new is needed.
- Colours mirror the apps' themes and accents (`look.js`: TV/mobile `screen`/`raised`/`text`/`textDim`, the same 3:1
  `readable` rule). `look.js` loads in `<head>` so a saved choice applies before the page draws; `styles.css` has Dark
  and Light defaults for when scripts are off.
- The look follows Apple's product pages: a thin see-through header, a big centred hero, one full-width section per
  app with large screenshots, a grid of tiles in different sizes, and `.reveal` blocks that fade up on scroll
  (`app.js` adds the `js` class, so nothing stays hidden if it doesn't run; reduced motion turns it off).
- The hero is 3D (`hero3d.js`, three.js): a modern laptop (keycaps, speaker grilles, ports, webcam), TV (thin
  bezel, two blade feet) and phone (punch-hole camera, side buttons), unbranded (nothing that looks like a real
  product), with real screenshots as their screens. `public/vendor/three.min.js` holds only the parts it uses: add a
  name to `tools/three/entry.js`, then `npm install` and `npm run build` there. The site still has no build step; the
  bundle is committed. `img/hero-still.webp` is a render of the same scene, shown without
  scripts or WebGL, or if the 3D hasn't loaded in 5 seconds: run `python -I tools/make_hero_still.py` after changing
  the scene or its screenshots.
- The hero's camera is placed by measurement, not by hand: `fit()` projects the devices' outer shapes in every
  position the motion can reach and backs off until they stay inside the picture. After changing the scene, its
  motion (`MAX_YAW`, `MAX_PITCH`, `MAX_SPREAD`, kept in step with the tool) or the stage's shape, run
  `python -I tools/make_hero_still.py --check`, which renders those positions at the stage's shapes and fails if a
  device reaches an edge.
- Clicking a device (a `Raycaster` hit) focuses it: it turns to face forward, the others fade, and the camera sits
  square in front of its screen (along the screen's normal), so it is seen straight on. The device is placed in the
  space the summary leaves with a lens shift (`projectionMatrix` elements 8 and 9), not by turning the camera, which
  would show it at an angle. `fitFocus()` measures the distance the way `fit()` does. Seen square on, metal mirrors
  the bright panels of `RoomEnvironment` and flares white, so the device in focus keeps half its reflection
  (`FOCUS_DIM`; each device's materials hold their own `envMap`, as `envMapIntensity` ignores `scene.environment`).
  Hovering dims the other screens and names the device; a line under the scene says devices can be clicked. The
  summary is styled like the apps' sections below (eyebrow, title, tagline, buttons; no card); its text repeats the
  page's own sections, and its version is what app.js saved in sessionStorage (no extra request). Click or tap
  outside, "All devices", Esc or scrolling away goes back. Taps work too (the hint says "Tap"; hover names are
  mouse only); on phones the summary sits at the stage's foot and in the space below it, where the formats and
  note fade out, so the page never moves, and `fitFocus()` keeps the device above it. The still and `--check` never see any of it.
- Screenshots in `public/img/` are real: the apps (TV and phone release APKs, desktop 1.2.1 source) playing clips of Blender's *Sintel* (CC BY 3.0,
  credited in the footer) and sample music files with made-up tags. TV and phone came from the emulators (phone in
  demo mode for a 9:41 status bar; software decoding and frequent keyframes in the clips, or the emulator shows grey
  frames). Desktop came from PrintWindow plus a temporary hook in MorphPlayer that seeks, pauses, saves LibVLC's
  snapshot and renders the overlay with RenderTargetBitmap (PrintWindow can't see the video surface), using a
  throwaway state file. The hook was never committed. Text in a screenshot must be something the app really shows.
- The cursor (`cursor.js`) is an accent dot and a trailing ring, for a mouse only (`hover: hover` and `pointer:
  fine`, and `pointerType` is checked so touch on a laptop gets the system cursor back). The system cursor is hidden
  only after the first mouse move, so there's never a moment with no cursor. Over solid accent buttons it takes
  `--on-accent`, or it would vanish.
- Text must match what the apps do: check the app's README before describing a feature.

## Checking

`python -m http.server 8765 --directory public`, then headless Edge (`msedge --headless=new --enable-unsafe-swiftshader
--screenshot`; add `--force-prefers-reduced-motion` to see the settled hero, since headless screenshots catch fades
half-done). Headless Edge won't go narrower than about 500 px: to see phone width, screenshot a local page that holds the site in a
390 px iframe. `--blink-settings=preferredColorScheme=1` shows the Light default.

## Style

Plain, short sentences that explain why, as in the apps' READMEs. British spelling of "licence" and "colour".
