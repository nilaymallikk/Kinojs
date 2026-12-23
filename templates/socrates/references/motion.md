# Illustrated motion guide

A covers Cleopatra, B covers Derinkuyu and C covers pyramid logistics. The frame strips use zero-based frames at 30 fps. Divide by 30 for seconds. Measured positions refer to the reference footage. Suggested animation values are starting points for new scenes.

## 1 · The central editing decision

**Decide what the viewer should keep looking at when the next noun arrives.** In A the top of a timeline stays fixed while examples pass underneath. In B a crack remains visible while a bird disappears into it. In C a stone stays on the left while the comparison on the right changes from elephants to an aircraft. That continuity is what makes a dense explanation legible.

Alternate paper diagrams with full-frame illustrated scenes that give the facts human scale. Let a diagram run across several sentences if the relationship keeps developing. B f1201–1725 spends about 17.5 seconds on one evolving section. Cutting to a new stock image every two seconds would lose the logic.

## 2 · Build the surface before the motion

![Source details from portraits, stone, map, circle, ruler and plan](materials.jpg)

Top row shows the portrait crossing a red shape, printed dots on a stone monument, and woven green map material. Below are the irregular cyan trace, solid unit tags and stained architectural sheet. Look at the **different textures inside adjacent objects**. The paper, photo, halftone and ink each have a different edge.

### Stack from back to front

1. Start with a large warm paper scan with real fibers. Allow 25–40% extra area along the intended travel axis. Use muted gray olive for A, biscuit paper for B, weathered brown with cool edges for C. Keep broad areas quiet.
2. Add faint columns of old print, partial rules, fold scars and occasional stains. Try 5–12% Multiply. Crop some columns at the edge. The viewer should notice the printing without reading a second story.
3. Light the center broadly. Darken corners with a feathered oval and let irregular patches interrupt its symmetry. At B f132 the 18-pixel proxy patch near upper center is approximately #CDBDAA by channel median, upper left #857461. At C f1260 the corresponding pair is #C0AC92 and #685F4E. A f45 is grayer, #A59D92 and #7E7E75. A f1125 switches to a much lighter cream. These are composite samples, including texture.
4. Place engravings, cutouts and maps. Give each a small contact shadow. At 1080 × 1920 try 4–9 px offset, 8–18 px softness and 18–30% opacity. Add a darker narrow rim beneath lifted corners. Keep paper cards slightly crooked only where they overlap.
5. Clip a fine dot screen or crosshatch into selected objects. Preserve face detail. Color-match the blacks and highlights across assets before adding grain. Keep the map's weave attached to the map during scale changes.
6. Put route lines below the destination labels, emphasis marks above their targets, and captions above the whole scene. Add restrained screen-space grain, dust and occasional scratches. Place any heavy edge blur below subtitles. Check a phone-size export for shimmering dots.

**Typography.** A uses deep wine display serif, italic lead-ins, gold accents and small white serif captions. B and C use brown old-style display text with small white sans captions and a dark edge or shadow. Blue denotes measurements and connections, red marks rejection or a critical point, olive tape names objects. Try Source Serif 4 with a heavier weight for key words and a clean sans for spoken phrases. For Bengali use Noto Serif Bengali and Noto Sans Bengali as starting points. Reveal whole words or shaped clusters. Keep vowel signs and conjuncts intact. Substitute weight and size for English capitals. At 1080 width try 68–92 px hero type, 44–58 px labels and 39–48 px captions, adjusted for actual glyph height. Keep captions around 75–81% of frame height, usually one or two lines. Leave room below for app controls.

![Focus passes from hammer to wall to text](caption.jpg)

B f311–426 shows how text inherits the scene. The first word belongs beside the hammer. The tool goes soft and exits left. The next line sharpens on the wall. The wall opens while the conclusion remains legible. Animate the text and its supporting surface separately.

## 3 · Why the people seem three-dimensional

The clearest examples use **2.5D staging**. You see overlap, scale, relative travel and shifting sharpness. The available frames do not establish a complete repeating human run cycle. The queen keeps her seated pose, the visitors enter shoulders first, the writers appear in different positions across a set, and the small worker stays braced against the slab. Treat these as four separate techniques.

### A · Raise one complete foreground group

![Queen entrance](rise.jpg)

Template matching on the headdress and face gives the following approximate top positions of the same patch on the 320-high proxy. This tracks a feature inside the cutout, independent of the overall bounding box.

| Frame | 1812 | 1814 | 1818 | 1820 | 1822 | 1824 | 1828 | 1832 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Patch Y | 185 | 153 | 132 | 120 | 110 | 103 | 99 | 96 |
| Offset from destination at 1920 high, px | 534 | 342 | 216 | 144 | 84 | 42 | 18 | 0 |

Start the crown below the frame before these samples. Parent throne, body and jewelry. Ease quickly toward the final position, then barely drift. The pyramid plate is already pale and soft. The birds continue their own travel. The subject needs no bounce. In this part of A, large image updates occur at f1812, 1814, 1817, 1819, 1822, 1824, 1827 and 1829. To imitate this cadence, evaluate that group at 12 poses per second on a 30 fps timeline. Keep the narration continuous. This cadence may come from conversion and varies across the files.

### A · Pass attention from one visitor to the next

![Visitors and focus](depth.jpg)

Start with a sharp rear-facing head near center. Clear the title. Move that visitor toward screen left as another enters from lower right. Soften the first visitor by the time the second reaches reading position. Repeat from the opposite side. Finally soften the whole crowd and sharpen Giza above it. **Each arrival changes the status of the previous layer.** Leaving all three equally sharp makes them look like stickers.

For a 1080-wide remake, separate sky, pyramids, settlement, birds, three people and title. Try 0–3 px blur on the active silhouette, 9–16 px on the previous one and 5–10 px on the distant landscape. Ramp focus over 6–12 frames. Extend art beneath shoulders before moving it. Inspect hair edges against the sky for halos.

### A · Move the camera between two actions

![Column to statue](pan.jpg)

From f2160 the view travels left. The close column and writer move right, exposing the statue and then a kneeling writer on the left. The distant horizon gives the eye a stable reference. The second figure is already posed by the plinth. Build a wide scene before cropping it vertically. Lock each hand to its writing surface. Start with screen travel of 70 px for sky, 200 px for distant buildings, 850 px for the statue group and 1,250 px for the near column over about four seconds at 1080 width. These are suggested distances. Ease both ends together. Put sand shadows under feet, behind the person. Add the subtle colored edge split only to this heightened vignette.

### B · Make the chicken disappear

![Chicken and crack](bird.jpg)

The man changes head angle while his knee stays down. The bird gets narrower as well as smaller. The bright trace draws on, holds, then fades before the disappearance. Make a background wall, black fissure, bird, duplicate wall lip with an irregular mask, observer and floor shadow. Parent the stroke to the bird until it fades. Key the bird toward the crack and reduce width faster than height. Use a second angle or a simple turn for the narrowing silhouette. Let the wall lip progressively cover it. Reduce its floor shadow as it recedes. A uniform opacity fade would leave the wall looking flat.

### C · Keep feet on an incline

![Worker, slab and changing plane](ramp.jpg)

At f978 the ground is nearly level. By f1015 the plane has risen and the view has widened. The worker remains behind the block, with little obvious change of stride. Build the triangle with a fixed right endpoint. Attach the slab base and worker feet to a shared inclined guide. Set each position to a fraction along the line between its two endpoints. Rotate the block to the line angle and keep the hands against its back edge. Pull back with a separate camera. Bring in the heading after the geometry reads.

### If our story needs an actual running character

This is an extension of the look. For a side view, split torso, pelvis, head, upper and lower limbs, feet and loose fabric. Hide joint seams under clothing. For travel toward camera or a turn that exposes a new side, use a rigged 3D body, a ground plane, and a camera matched to the horizon. Render with a transparent background plus a separate contact-shadow pass. Grade and texture both with the scene.

Try a 20-frame two-step run at 30 fps. At f0 land on one foot slightly ahead of the hips, f2 compress, f5 push off, f7–9 flight, f10 land with the other foot. Mirror through f19. Swing opposing arm and leg, delay cloth by two frames, and stabilize the head. Pin each planted foot in world space until toe-off. Match root travel per cycle to two step lengths. For a receding runner, project feet onto the floor and shrink body height in proportion to the distance between feet and horizon. Add an intervening pillar or doorway so the runner passes behind something. Check for skating at quarter speed before applying a stepped cadence.

## 4 · How the next object arrives

![Map opening](map.jpg)

**Make space first.** B starts with a year alone. It resolves by f32, rises around f56, and makes room for an oversized map at f60. The country and red point become clear before the province finishes. Green pixels span the full proxy width at f90, about 172 px at f110, 148 px at f120 and 143 px at f145. The map is still settling while the viewer reads. Anchor the red marker in map coordinates.

![Timeline](timeline.jpg)

**Keep one axis fixed.** In A the upper badge shrinks and rises. The blue ruler opens beneath it. Once the count stops, slide only the lower examples. Parent each cutout, frame, name and flag together. Use a single parent for the moving rail. Keep the upper marker, number and scale outside it.

![Blue measurement](measure.jpg)

**Link the number to the geometry.** C's blue arrow base stays near y173 on the 320-high proxy. Its tip passes y167, 158, 147, 135, 126 and 122 at f255, 270, 280, 290, 300 and 310. That is slow, faster, then slow. Use a single normalized progress control for arrow length, fill mask and count. Round the number for display. Keep the endpoint exact and allow a reading hold.

![Card chain](chain.jpg)

**Let a connector predict the next location.** C f783–977 lasts 6.5 seconds. Crane enlarges and gets crossed out. A line bends toward the truck. A second curve leads to muscle. Then the movement turns upward through ropes and tools. New cards appear approximately around f783, 843, 888, 915 and 948. The gaps tighten from about 2 seconds to roughly 1. Use one oversized board with independent card entrances and a camera that follows the active card. Leave a corner of the previous one visible. Draw paths with a stroke reveal, and rotate the arrowhead to the path tangent. Stop adding marks when the connection is obvious.

![Comparison swap](compare.jpg)

**Replace in place.** C f2190–2430 shows the elephant group fading in together. The heading arrives later. The aircraft rises from below and clears rows as its nose advances. Use a traveling matte synchronized to the nose. Keep the block and equals sign outside the matte. Reserve the headline area until the new comparison is clear.

![Matched diagonal transition](wipe.jpg)

**Match the gesture across time.** A f2346–2382 works because both figures extend the same arm toward the same wall. Align fingertips, shoulder and floor before animating anything. A diagonal matte sweeps from bottom left toward upper right over about 24 frames. Keep the edge fairly crisp. Watch the shoes change before the upper body. A crossfade would briefly double the arm.

## 5 · Assemble our next edit

Write a line-by-line cue sheet with spoken trigger, persistent object, incoming object, motion direction, what loses focus, and final reading hold. Start with the strongest visual comparison. Build the complete board at the final state first. Then hide everything the audience has not learned yet.

| Example production cue at 30 fps | What to animate | What remains |
|---|---|---|
| 0–29 · name the person | Portrait breaks a paper frame, name reveals beneath | Quiet paper |
| 30–59 · name the place | Shift portrait left, reveal a map to the right | Portrait still partially visible |
| 60–104 · describe a journey | Trace one route, advance a marker, count distance | Origin and map |
| 105–134 · give the result | Stop the count, reveal unit and destination | Completed route |
| 135–164 · enter the location | Push into the destination and cut to a matching silhouette | Screen position of destination |
| 165–209 · introduce a witness | Raise a near figure and soften the landscape | Landmark and horizon |
| 210–269 · show a second witness | Track sideways and transfer focus | First figure at the edge |

This nine-second example is a proposed template. Stretch holds to fit our narration. If the voice is Bengali, place the payoff on the word that completes the meaning, even when that comes at the end of a sentence.

**Sound plan for a remake.** Cut to the voice first. Put a short paper friction sound under a moving sheet, a dry tick on a number landing, and a low impact on a major change of scale. Use room tone to join cuts within an illustrated location. Leave quiet space when several labels appear quickly. These are design suggestions. The CSV files measure combined audio level per frame and cannot identify individual effects.

**Final check.** Watch muted at phone size. Point to the subject before and after every move. If the eye must search, keep one object still or simplify the entry. Check hand contact, feet, masks, shadows, final numbers and title holds. Rewatch with sound and remove motion that competes with the spoken payoff. Keep the original art and story specific to our channel.
