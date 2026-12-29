# The BenchSift kingfisher

The blue and copper clockwork kingfisher from the BenchSift films is the project's mascot. In French, it is *le martin-pêcheur de BenchSift*. The sieve remains the logo, including on the medallion on each wing.

<img src="../public/mascot/kingfisher-perched.webp" alt="The BenchSift kingfisher with one eye turned towards the reader" width="216" height="216">

The important features are the long dark bill with a gold tip, a round glass eye inside brass rings, the blue enamel crest, the ivory throat, the copper breast plates and the five-part sieve on each shoulder. The eye leads a turn, the head follows and the small feathers settle last. Keep the proportions and the mechanical joints of the original model when making a new pose. Photograph the other shoulder to change direction. Mirroring the picture reverses the mark.

## On the website

[BenchSiftMascot](../components/benchsift-mascot.tsx) starts with a transparent
poster. The small web edition contains poses of the original mechanical model.
No visitor needs a 3D renderer, a GitHub account or an access token.

| Pose | Where it appears | Image |
| --- | --- | --- |
| `flight` | [Home](../components/home-hero.tsx) when the illustrated player is hidden | [In flight](../public/mascot/kingfisher-flight.webp) |
| `perched` | [Sidebar and mobile sheet](../components/site-header.tsx) | [At rest](../public/mascot/kingfisher-perched.webp) |
| `watching` | [Comparator](../components/compare/compare-workspace.tsx) when the illustrated player is hidden | [Watching](../public/mascot/kingfisher-watching.webp) |

The bird follows the pointer while visible. Activate the button with a click,
a tap, Enter or Space to hear the call. The eyes and beak rest when the
visitor prefers reduced motion. The bird has no effect on a score or selection.
On the home page it acknowledges a change of ranking. With the New Year theme,
each note sends one [star](../lib/record-light.ts) from its bill to the space
above its head. All three follow the recording and disappear when it stops.
The bird stays on the turntable when the sidebar has room for the artwork.
It responds there to the same actions as the title portraits. In the comparator the bird
looks towards the new card and lifts a wing when the second model arrives.
Removing a card or copying a link gets a short, silent response.

## The record player

The sidebar and mobile sheet share one [player](../components/mascot-player.tsx) across all pages.
On phones and tablets the record icon in the top bar opens the sheet.
Use the record or its play button to play and pause.
Select A or B to turn the record over. Changing sides during playback starts
the other instrumental. The bird's own button still plays its call.
The [speaker button](../components/mascot-volume.tsx) opens a vertical slider
for both music and calls. The mute button restores the previous level when
pressed again. The browser saves changes locally under `benchsift_volume`
when leaving the document. Escape returns focus to the speaker button.

| Side | Music | Duration | Tempo | Platter | First contact |
| --- | --- | --- | --- | --- | --- |
| A | Needle & Wing | 1:01.2 | 133⅓ bpm | 33⅓ rpm | 4.950 s |
| B | Borrowed Light | 1:15 | 96 bpm | 45 rpm | 7.500 s |

Press Play to hear the switch, the motor and the lift. The bird presses the
key with its foot. It opens both mandibles around the small grip on the arm,
lifts the arm clear of the rest and guides the diamond to the outer groove.
The first note sounds as the diamond touches the record. The two sides use the
same performances and cue times as the films, with the sounds of the room
and the turntable in place of the website demonstration.

Both sides open on a single note of an electric autoharp. A finger sweeps
the touch strip before the drums come in. On A a nylon guitar answers the
chords in half time. The arm moves to the inner groove during a pause
between two notes of the same phrase. On B an electric guitar holds a C
sharp as the platter slows. It picks up the same note when the motor restarts.
The low rumble and the occasional click are part of each recording. A mark
on the record passes under the stylus once per turn. Lifting the arm or
stopping the record cuts the surface noise. The browser plays the finished
mix and reads the two meter traces from the matching position map.

Drag the [record](../lib/record-groove.ts) in either direction once it loads.
One full turn moves A by 1.8 seconds and B by 1⅓ seconds. The label follows
the hand while the pickup previews the groove. Releasing the record makes
one seek and resumes only if it was playing. Tab from Play to the record.
Arrow keys move one beat. Page Up or Page Down move one bar. Home and End
go to the ends. Enter and Space play or pause. The slider announces fractions
of a second so consecutive beats have different spoken positions. On A,
pausing or seeking reveals a shortcut to 28.35 seconds, two beats before
the bird presses Next. Both shortcuts wait for a click or a key press.

The [call](../lib/kingfisher-call.ts) can run on any page. The player loads
the [drawing code](../lib/record-painter.ts) and its map together when the
first visible animation needs them. It shares the drawing between visible
views. The portrait receives the record pose with each exposure and reuses it when
the listener moves the pointer during a pause.

There is no audio source on page load. [Turntable playback](../lib/turntable.ts)
fetches only the requested recording. Both canvases use the same media time
for the [pickup](../lib/record-pickup.ts), the [bird](../lib/kingfisher.ts)
and the two 24 Hz meter traces. The listening pose and label follow those
traces. On a slow connection the paired pose waits for both photos to
decode. A film can set `initialSide` and `cueSeconds` for a still preview.
That preview loads the artwork alone. If a listener pauses before the track
metadata arrives, the slider and the first keyboard step still use the
selected cue. Handling the record, singing, catching the star and the fireworks
use 30 frames per second. The sheet contains 77 distinct exposures
of the arm, six steps of the foot and five views of each of the two switches
on the A side. The motion map reuses five exposures
at the ends of moves. The two sides share the same outward sweep. The tube
turns around a fixed pivot and the grip and diamond travel together. The
front cap covers the edge of the bill. A pause or seek preserves the contact.
At each landing a small reflection appears on the lacquer under the diamond.
On the last groove the same scratch lifts the diamond twice, one turn
apart. Each 79 ms stroke uses part of the existing return lift. The bird
stops nodding, listens for the repeat and leans towards the pickup.
The same illustration sets the visibility of both drawings, including when
only the bottom edge of the player remains on screen. Off screen, both
drawings stay frozen until the observer restores them together. A pause and
seek in one gesture show the requested position even before decoding resumes.
Selecting another side resets the arm.
Meter readings, projections and the timing of the bird's calls are computed
when the record is pressed. Playback needs neither WebGL nor an analyser.

The [motion cues](../lib/record-motion.ts) are on film time. On A the foot
starts the motor at 0.45 seconds. The spring under the toe and the two
lowest steps share the projected height of the moving key. Only the coil
between the ankle and the knee takes up the difference between photographs.
The closed bill presses the separate Next
key at 29.25 seconds, following its stroke as the cap sinks and springs back.
The arm lifts at 29.7 and the band resumes at 32.4. The foot presses the
pedal again at 55.8 and the spring returns the arm at 55.83 seconds.
The three notes at 58.5, 58.753 and 59.16 seconds light three grooves on
the sleeve. The bird’s own call lights the same grooves when tapped.

On B, three lights leave the bill as the bird sings in the film at 15.73,
15.983 and 16.39 seconds. The record coasts to a stop at 35.625 seconds. The [spark](../lib/record-spark.ts) leaves the spindle at 33.75,
reaches the bill at 37.5 and takes off at 39.375. The band starts again at
40.625 seconds as the spark reaches the ring on the sleeve. The light
rests in the same gap as the handle. On release it travels along the bill
before turning upwards. The light follows the gold ring in front of the
planet, then rises just clear of its far edge to stay visible. The bird
catches the spark again at 44.803 and 51.509 seconds. Between the two throws
a drum in the sleeve counts down from five to midnight (47.5 to 52.5).
Its seven faces and brass bezel fit beside the labels on the same sheet.

A last spark comes down on the wing at 63.75 seconds. It moves with the
long blue feather for one beat, clears the crest and reaches the printed
ring at 65 seconds. The eye follows it to the sleeve. The two canvases
split the trail in their overlap, so a jump straight to the throw gives
the same position as continuous playback.
The closed bill taps the key at 72.5 seconds. With motion enabled the link
below side B takes you to the downbeat at 32.5 seconds, two beats before
the spark appears.

After the first call, side A gives a hint about the sleeve. Changing sides
with the record stopped draws the bird’s gaze towards the new cover.
When you choose B and let the bird sing, the [sleeve](../lib/record-sleeve.ts)
lights up with the 1,202 stars of the New Year film. On the record the same
display starts at 66.25 seconds. The portrait waits out the star's flight.
The four inks share the turntable map and are drawn once, on demand.
Choosing reduced motion keeps the original printed jacket.

The two jackets, the motion sheet and the position map each use their
own file digest from [the export](mascot-export.json) in the image or map
URL. The browser can keep an unchanged cover when the mechanism changes.
The player checks the sheet height against the position map before drawing.
If they disagree, the photograph and the music remain available. While a
plate decodes, the player wakes on readiness instead of repainting a hidden
canvas.

At first play the browser requests one file for the selected side. The
indexed AAC recording in an M4A container keeps the notes on the right
gesture after a seek. Browsers without AAC use a constant-rate MP3 of
the same mix. Each file stays below one megabyte. The bird's short call
uses its own MP3.

The [audio handler](../server/mascot-audio.ts) serves the five recordings
on `/mascot/play/:file`. Only paths in the export record are accepted. Support
for a single HTTP byte range lets a browser start at the requested bar
even on the first play. The ordinary static route serves the original files.

[The common frame scheduler](../lib/season-stage.ts) stops when the
interaction ends. The picture stops drawing when it leaves the viewport.
Music continues through scrolling, closing the sheet and in-app navigation.
Hiding the tab pauses playback. A full reload or a change of language opens
a new document with the player stopped. Reduced motion keeps the music and
call available without moving the scene.

## Web export

The [production repository](https://github.com/The0px/benchsift-kingfisher)
is private. It holds the model, its joints, the original call and the editable
artwork. The [export record](mascot-export.json) gives the SHA-256 digest and
size of every file. An imported export uses `revision` for the reviewed
commit. Until a new pressing is committed, `baseRevision` identifies the
private commit it was made from. In that case the hashes describe the
locally reviewed files. The next sync replaces this marker with the
revision containing the new web assets.

Check the website's copy from the project root without a network connection.

```sh
bun scripts/mascot.mjs --check
```

Only maintainers with access need the production checkout. Keep it outside
this tree. With a reviewed revision checked out in the sibling directory,
import only its committed web files and check the result.

```sh
gh repo clone The0px/benchsift-kingfisher ../benchsift-kingfisher
bun scripts/mascot.mjs --sync ../benchsift-kingfisher
bun scripts/mascot.mjs --check
```

Skip the clone if the checkout already exists. The import reads local Git
objects and never fetches credentials. Review the export record and files
together. Neither the build nor the browser runs the importer.

## Rights

Keep [the web licence](../public/mascot/LICENSE.txt) with the exported files.
The application code, including the interaction, remains under the [MIT
licence](../LICENSE). The kingfisher images, poses and recordings have their
own terms. Keep all production masters in the private repository.
