# After the Rain

## Playable version

![Chrome capture of the Three.js homepage](playable.png)

Run `npm run dev` and open `/`. Select **Enter shrine**. Walk with WASD, hold Shift to run, drag to look, or double-click for mouse look. Press E near a stop or M for the guide. On touch screens move with the left stick and drag the scene to turn. Visit `/#home` for the classic portfolio or `/play/` for the Godot version.

The implementation follows the free-walking direction requested after the original proposal. The scene is in [world.ts](../../src/components/shrine/world.ts), with the interface and input in [shrine.tsx](../../src/components/shrine/shrine.tsx). See [asset credits](../../public/shrine/credits.txt). The design below records the earlier concept and proposed features, including some that are absent from this build.

### Sound and time of day

The speaker button mutes the whole visit, including puzzles and the contact bell. Open **Guide** to adjust volume, hold a time of day, or resume the eight-minute cycle. Audio starts with a user gesture. [Sound](../../src/components/shrine/sound.ts) synthesizes the soundscape in Web Audio. Wind and foliage share a gust envelope. Bird phrases give way to crickets, water pans toward the pond, and the footstep mix and stride vary by surface and speed. Walking into a wall creates no extra steps.

![Night lighting along the Senbon Torii route](night.png)

Three rendering techniques informed [the atmosphere system](../../src/components/shrine/atmosphere.ts).

- [Michael Abrash on Quake’s light maps](https://www.phatcode.net/res/224/files/html/ch68/68-03.html) describes computing lighting ahead of time. The shrine builds one 512 × 1024 texture during setup. Its channels hold contact shade, lantern spill and canopy variation. This approximation projects down from above, so objects at different heights share a sample. The shader fades ground lighting with height.
- [GTA time-cycle tables](https://www.grandtheftwiki.com/TimeCyc_Definition) inspired interpolation between a handful of color palettes. Sky, fog, ambient and direct lighting change continuously. The shadow projection stays fixed to avoid a new shadow render every frame. The celestial disc is decorative.
- [GPU Gems 2 on foliage](https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-1-toward-photorealism-virtual-botany) describes moving vegetation in a vertex shader. Local vertex height anchors the base of each frond. Reduced motion disables this sway.

The puddle reuses its previous reflection for up to 350 ms with a stationary camera. While moving, the reflection updates at up to 30 Hz. A changed projection invalidates it immediately. Distant trunks have fewer sides and no end caps.

#### Performance check

Two production builds ran in the same headless Chrome session at 1120 × 681. After entering the shrine and waiting four seconds, the test held W for six seconds. The baseline averaged 59.84 FPS and the updated build averaged 60.00 FPS. Estimated submitted triangles per frame dropped from 579,218 to 451,553. Draw calls averaged 154 before and 157 after. Counts include reflection passes. These are single-run measurements on one machine near the display refresh limit. They do not measure available GPU headroom or predict performance on phones.

### Exploring the grounds

The [official Fushimi Inari Taisha map](https://inari.jp/en/map/) and its landmark photographs informed this interpretation of the lower grounds in Kyoto. The architecture is built with original procedural geometry. The route follows the Rōmon, Honden, [Senbon Torii](https://inari.jp/en/map/spot_07/) and [Okusha Hōhaisho](https://inari.jp/en/map/spot_08/). Distances, building proportions, forest loop and portfolio stops are adapted for the game. The full mountain and summit are outside the playable area.

**Enter shrine** eases the camera forward for 2.1 seconds and fades in the controls. Reduced motion skips the camera travel. Walk through the tower gate and turn right at the main hall. The paired tunnels each have 51 gates and climb to the upper courtyard. From there head left across the courtyard and return down the lantern trail to the pond. The guide includes six shortcuts for this route. [Grounds](../../src/components/shrine/grounds.ts) defines the terrain, paths, viewpoints and shrine geometry.

![Paired torii paths](senbon.png)

![Upper worship hall](okusha.png)

![Pond and pavilion](pond.png)

### Play the portfolio

- Inspect a hanging project plaque or press E near the rack. Use keys 1–6 or tap the raised tiles. Each of six challenges earns a seal. Case study opens the full project scroll without requiring a win.
- Approach the numbered lanterns to discover nine roles from internship to Staff Engineer. Use the arrows to move between lanterns. Turn the scroll for achievements and tools.
- Press C or tap the camera to take a photograph. The gallery keeps the latest 12 snapshots in memory for this visit. Save print downloads a JPEG. The gallery uses the configured photo feed and falls back to ten sized images from [Madusha’s deployed photography feed](https://madushalakruwan.com/api/photos) in `public/shrine/prints`.
- Read the journal by the entrance, ring the contact bell or visit the main hall for the biography, skills and education.
- Light every lantern, earn all six seals and take a photograph to awaken the fireflies. Progress resets when the game unmounts.

[Exhibits](../../src/components/shrine/exhibits.ts) manages the world objects, reading camera and gallery. [Challenges](../../src/components/shrine/challenges.ts) runs the plaque games. The guide and input prompts use the DOM. Text and photographs in the exhibits use Three.js textures.

## Original proposal

A portfolio for Madusha Lakruwan, Staff Engineer in Colombo. One short walk through a cedar forest leads to a collection of work. The visitor can take the walk or go straight to a project.

![Arrival concept with Madusha’s name in the shadow of a cedar, opposite a gate framing a lantern](arrival.png)

*Art direction target. Both proposed views are generated concept frames. Their type should be live HTML in production.*

## What changes from the current garden

![Existing Godot export in Chrome after dismissing the welcome panel](current.png)

The current gate is strong enough to keep. Look through it, though, and the eye lands on gravel. The camera points down 34° and shows the boundaries of the play area. The outline shader gives fence slats, paving, tree edges and the gate similar emphasis. After the welcome panel closes, the HUD tells me how to move and what to collect. I still need to find Madusha’s work.

Keep the gate, cat, water and pleasure of discovery. Lower the camera to human height, raise the ground beyond the gate, and let the brightest point be a lantern at the destination. Give the gate an actual job as the entrance to Selected work. Leave the stamp hunt and character controls available in the existing game at `/play/`.

Use a fictional mountain shrine for the architecture. Express the requested sense of Zen through stillness, space and the pace of interaction. Keep the place specific to Madusha by putting his engineering and photography into its details.

## Browser projects worth studying

| Reference | Observation | Design decision |
| --- | --- | --- |
| [Bruno Simon’s world](https://www.bruno-simon.com/) | Driving ties the whole world together. The site also offers a map and distinct controls for touch, keyboard and gamepad. | Use one repeated action, choosing a destination. Give every destination a plain link as well. Free driving makes sense for Bruno’s playground. Here it would interrupt the quiet. |
| [Daiki Fujita’s portfolio](https://tympanus.net/codrops/2026/12/09/daiki-fujita-portfolio-2026/) | Awake and Dream let visitors experience the same work with very different levels of involvement. | Serve the same project URLs to a recruiter skimming on a phone and a visitor exploring the shrine. Skip the initial mode selection. |
| [Brice Deguigne’s simulation](https://tympanus.net/codrops/2026/11/25/brice-deguigne-3d-portfolio/) | He baked static illumination in Blender and reduced the resolution of a view-dependent reflection, freezing it on phones. | Bake the lantern spill into the stairs. Spend live shading on the puddle directly below it. Compare a reflected render against a distorted texture on the actual camera path. |
| [Dan Greenheck’s EZ-Tree forest](https://tympanus.net/codrops/2025/01/27/fractals-to-forests-creating-realistic-3d-trees-with-three-js/) | Wind moves foliage in the vertex shader and grass density varies by distance. | Hand-place the foreground cedar and ferns. Repeat cheaper trunks into the fog. Let one passing breeze move nearby leaves in sequence. |

## The first two views

**Arrival.** Show the name, role, location and Selected work on first paint. The camera starts 1.5 m above wet stone, with a roughly 35 mm full-frame equivalent lens. The near trunk fills the left third. Frame the distant lantern inside the gate and leave a strip of water across the bottom. Slight pointer movement shifts the near leaves more than the steps. Limit travel to about 6 cm and keep the type still.

A drop falls from a leaf, breaks the lantern reflection and disappears. Occasionally the cat turns an ear. No looping camera drift. Sound starts off. If enabled, use canopy drips, distant water and a single wooden knock when a plaque settles.

**Through the gate.** Clicking the gate, activating Selected work or following its keyboard link opens the same selection. Start showing the project title immediately. A short forward move lets the near gatepost wipe across the image, hiding a cut to the veranda. Settle within 1.1 seconds. If the next scene is late, cut to a still with the project links already usable. Never queue input behind the animation.

![Selected work concept, with three illustrated wooden plaques on the veranda](work.png)

**The veranda.** One plaque swings slightly when selected. Its drawing supplies the transition to the case study. Keep titles and controls in the DOM, with matching hit areas over the wood. Previous and Next cycle through the three works. View project opens the existing page. Back restores the selected plaque and focus. All projects exposes the full six-item collection.

| Plaque | Selected copy | Transition into the case study |
| --- | --- | --- |
| [The Pekoe Trail](../../src/data/projects.json) | Offline navigation for Sri Lanka’s tea country. | A fine trail line runs through the hills and becomes the route on an offline map. |
| Swingzen | Real-time golf swing analysis. | The ink arc becomes a swing trace over a sequence of frames. |
| QatarEnergy Privilege Program | A loyalty platform for QatarEnergy. | The repeating motif resolves into a grid of benefits. |

This is a proposed editorial trio from the five featured entries. Keep the source flags intact. The first case study should explain what happens when a hiker loses signal, using the existing material on offline maps, caching and sync. Verify project imagery before production. The local paths under `/images/projects/` in the data have no matching directory in this checkout. Use original diagrams where screenshots are unavailable.

## The rest of the site

- **About** opens a reading panel overlooking the veranda. Lead with current role and team leadership, followed by experience and skills from `src/data/cv.json`.
- **Photography** looks across the pond. A reflection clears to reveal one of Madusha’s own photos, then opens `/photography`. Display photographs at their original aspect ratio and color.
- **Writing** opens `/blog` directly. Use the same type scale and paper color on article pages.
- **Contact** always opens the existing contact section with email and LinkedIn immediately available. A visitor should never have to guess which object to click to get in touch.
- **Garden** returns to the arrival position. Let visitors linger there. The cat can stretch in response to a tap, with no prize or progress count.

## Visual rules

| Element | Direction |
| --- | --- |
| Palette | Cedar shadow `#09191C`, mist `#51798B`, moss `#586638`, worn vermilion `#AD4129`, lantern `#FFB862`, type `#F5EDDD`. Reserve orange light for the destination and its reflection. |
| Surface | Put chipped lacquer at exposed corners, moss on upward faces, and dark wet seams between stair stones. Bevel the gate and step edges so they catch light. Preserve large quiet shapes behind text. |
| Type | Try Newsreader Medium for names and project titles, with the site’s sans for controls. Desktop name 88–112 px, mobile 48–60 px, body 18 px. Use a local shadow gradient to keep normal text contrast at least 4.5 to 1 through motion. |
| Portrait | Author a second camera. Gate centered above, cat near the middle, name and link over dark foreground below. Collapse navigation to Menu, keep Contact visible. On the veranda put plaques above the project copy. Test 390 × 844 and 360 × 740. |
| Access | Provide visible focus, 44 px targets, and native links. Escape closes overlays. Reduced motion uses instant cuts and still foliage. No scroll interception, mandatory audio or hover-only actions. |

## Build the smallest convincing version

1. **Block out both compositions.** In Blender, build the staircase, gate, trees, landing and plaque rack at real scale. Compare untextured desktop and phone captures. The lantern, cat and gate must read as distinct silhouettes at thumbnail size. Check the old GLBs against the close camera before committing to reuse.
2. **Finish one path.** Build arrival → Selected work → The Pekoe Trail → Back in a separate Next.js preview route. Use Three.js for a single canvas behind server-rendered links. Keep the current homepage and Godot export intact while evaluating it. The Godot export already ships about 9.6 MiB of compressed WASM plus 2.9 MiB of pack data. This is a reason to test a smaller scene, not a diagnosis of visual quality.
3. **Measure before expanding.** Target a text-free still under 300 KB and at most 4 MB of additional compressed transfer for the first interactive view. Load the veranda after arrival. Use compressed textures, instanced vegetation and baked occlusion. Test a cold load on mobile Safari and midrange Android Chrome. Aim for 30 fps on phone and 60 on desktop. Drop reflection updates first, then resolution, then fall back to the still if needed. These are budgets to validate.
4. **Review with visitors.** At 1440 × 900 and portrait size, can a new visitor identify Madusha’s role and open a case study in two actions without instructions? Can they email him with WebGL disabled? Does the camera cut feel continuous? Record a short capture and compare it with the frames above before adding the pond or more interactions.
