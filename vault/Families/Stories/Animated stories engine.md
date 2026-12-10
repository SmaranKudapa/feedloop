---
type: family
family: "story"
tags: [family, engine]
---
# Animated stories engine

The engine behind Guru Tales (`worker/src/render/story/`, family `story` in `worker/src/families.ts`). Facts about what it draws, not taste: each channel's taste lives in its Channel instructions.

## Characters (rig.ts, acting.ts)
- Every character is a jointed puppet built from its saved design: three-quarter turn (yaw), arms with shoulder and elbow angles and five-fingered hands in 11 shapes (relaxed, open, fist, point, grip, palm, flat, count 1-3, mudra), legs placed by foot positions, a face with eyes that look at a target, brows, 4-frame blinks and lip-sync from the narration's loudness. Thick ink outlines.
- A beat gives each character a held POSE (stand, hips, namaste, bless, point, raise, fight, bow_draw, cross, meditate, kneel, fly, carry, explain, hold_up, mourn, think, chest, arms_out, lie) and up to 3 timed ACTS that land on a word of the narration (point, gesture, count, bless, fist, reach, offer, nod, shake_head, turn_to, turn_away, bow, namaste, gasp, laugh, cry, roar, strike, shoot, throw, block, raise_weapon, look_up, look_down, kneel_down, stand_up, jump, fall, recoil, hand_on_heart, think, wave, tremble, clap). A strike winds up and hits in one frame; acts land 0-3 frames before their word.
- Characters walk to new marks (feet planted, bob, arm swing), turn to whoever they talk to, breathe and shift their weight. Event sources perform the event (an archer shoots the arrow), targets recoil, speakers gesture if the plan gave them nothing.
- Hands that touch the body (namaste, hips, heart, chin, face, crossed arms) are placed with IK, so they really meet it in any turn or build. When the far hand crosses over the body (a hand on the chest, a two-handed grip, a reach across), its forearm and hand are drawn in front of the body; only the upper arm stays behind (Smaran, Dec 9: forearms disappearing behind the body).
- Namaste (also kneeling and bowing): both palms pressed together, fingers up, in front of the chest; the far elbow tucks back behind the body and any held weapon is put away while the hands are joined.
- Archery: the bow arm points straight at the target, the drawing hand pulls the string back to the jaw with the elbow high and back, the arrow is nocked along the string; on the release the string snaps forward and the hand flies open.
- Four-armed gods keep two hands on each side of the body: the raised near hand goes up and back, the raised far hand up and forward.
- act step: ONE stride (the body travels one step, the camera follows), so "one step" in the narration is one step on screen, never a walk.
- event torrent: a river pours from the sky onto someone's head (Ganga into Shiva's hair), or (from) a gentle stream flows out of their hair, arcing down to the earth.
- Animals and vehicles are library props with moving parts (legs swaying in alternate phase); a beat prop with move left/right walks or gallops across the shot. A crowd with march up rises into the sky one by one.
- Seated or kneeling people are framed where their face really is (close and medium shots).
- Powers: act regrow cuts a head off a many-headed demon (it spins away and falls) and a new head grows from the neck in a flash of light.
- Items belong to a HAND (the weapon hand is the right hand) and never jump between hands; when a gesture needs a hand that holds a weapon, the gesture moves to the free hand instead.
- Hair, crown and the hair behind the head move with the head in one transform, and the arms move with the chest (no gaps when bowing or nodding). Vanaras have an outlined oval muzzle around the mouth.
- Seated poses sit on the ground; flying tips the body almost horizontal, one fist leading. A pose carried over from the previous beat blends into the new one only inside the same shot, never out of a flight or a fall (no take-off replayed in mid-air, no flying for a split second after a cut).
- OBJECTS (objects.ts, Smaran, Dec 9: "make sure a character is actually holding that object"): a character can hold several things (right hand, left hand, or one big thing in both hands, like a boulder). Acts with an object move it: grab (from a prop, even the sun), lift, eat (it flies into the mouth, shrinking), give (to another character, who catches it), drop, throw (to a character: it hits with a flash and they recoil; to a place: an arc, a splash in water, then it floats). A hand item that was thrown or given away is no longer in the hand. Held weapons turn with the forearm; a drawn bow faces its target with the arrow nocked and the string pulled.
- Speed: flying (about 3200 units a second, the camera riding along), leaps (a crouch, then a take-off), runs (fast strides, pumping fists) and dives are fast, with afterimages and streaks. In a held wide shot with others a leap is a high, quick arc so it reads. cross_left / cross_right walk people across the whole beat. Someone struck while flying or floating plunges out of the sky.

## Camera (stage.ts, engine.ts)
- A perspective stage: characters stand at a depth (front, mid, back, far); further back = smaller, higher, hazed, spread wider.
- One shot per beat: establish, wide, two, medium, close, extreme, low, high, push_in, pull_out, reveal (a crane from the feet up), track. Close, extreme, medium and low shots show only the focus. The first shot punches in fast from black. Holds push in slowly; impacts kick the frame for ~7 frames; similar shots glide, others cut; new scenes cross-fade.
- Screen direction: once a character has a side of the screen it keeps it (a beat that breaks this is mirrored), entrances and exits happen on the character's own side, and people at the same depth stay a body's width apart.
- Close shots blur the background (depth of field). A falling focus pulls the camera down to the ground.
- Facing is intentional: a speaker faces whoever they talk to, everyone else faces the nearest person across the screen (in a battle: the enemy).
- Nobody turns for no reason (Smaran, Dec 9): a character with nothing to react to in a beat (doesn't speak, isn't spoken to, doesn't act, move or take part in the event) keeps the facing from the last beat of the scene. A facing direction is a far-away point, so a giant stride, leap or flight never overtakes it and turns the character round mid-move (Vishnu's steps used to). Bless is a raised palm held close in front of the shoulder, forearm upright, elbow tucked in. A far hand brought to something in front of the chest (a pot held in both hands, a hand on the heart) is foreshortened and its elbow hangs low, never out like a wing.
- Series parts (Smaran, Dec 9): every part opens with "Day N of <series>" (e.g. "Day 1 of Explaining every verse of Hanuman Chalisa"); the same words are the title and the small label at the top. A part only publishes when every earlier part is live; one that fails to post stays queued and retries.
- Ranged fights (an arrow or discus between two people) put them far apart; the camera holds on the archer, rides along with the arrow and lands on the target as it hits. The arrow lands on the word where the target recoils or falls (up to about 2 s), and a fall is followed down to the ground.
- A leap on its own (no flying move) springs up and away, and the camera picks the leaper up in the air and flies with him (never a jump that just floats, never an empty sky).
- Fast camera whips get directional motion blur (not while the camera rides with a flyer, who must stay sharp).
- flyover: the camera flies forward over the scene (a dolly in depth), for armies, crossings and grand places. Props someone grabs or eats stay in the wide shots.

## Sets and crowds (sets.ts, crowd.ts)
- Every scene is built from objects standing in perspective and tinted by distance: palace (arched jali windows with light shafts, garlands, receding pillar rows, swinging lamps, a red runner; the throne on a dais under a royal umbrella), forest and ashram (bands of trees, bushes, a path, huts with smoking roofs, the sacred fire, tulsi, sun shafts, birds), battlefield (chariots with flags, fires and smoke columns, banners, arrows in the ground), Lanka (golden towers across the sea, the city wall and gate with torches, palms), ocean (rolling waves, a moving shoreline, rocks, palms), Kailash and mountains (peak ranges, cloud banks, pines, rocks), temple (glowing sanctum, pillar rows, swinging bells, rows of diyas, incense), river (ghat steps, a sailing boat, far temples, floating diyas at night), village (huts, a well, a cow, a path), heaven (cloud banks and golden palaces), cave (receding rock walls, a torch, glowing crystals), underworld (lava pools, fires, peaks), sky (cloud layers).
- Drifting particles per scene: leaves, petals, snow, embers, dust in the light, fireflies, sea spray.
- Geography: a shore scene says where the water is (left or right: a shoreline runs to the horizon with the sea on that side and the land on the other, people stand on the land and throw toward the water; back: the sea ahead). A scene can carry a causeway ("bridge": stone blocks with a carved word, like the Ram Setu). It always runs from the land into the sea: out toward the water side when the water is on a side, straight ahead to the horizon when the sea is ahead. People face where their action goes (a throw into the sea faces the water; a lone figure on a shore looks out to sea), and flyers and leapers face the way they travel.
- Crowds far behind the cast, each figure moving: vanaras, soldiers, rakshasas, sages, devotees, villagers, devas, Kaurava and Pandava armies; left and right groups for the two sides of a battle. Battlefield scenes always have one. A crowd can march (left, right, away, toward), or walk in a long column along a road or bridge ("path").

## Story library (library.ts, migration 0011 `story_assets`)
- Anything a story needs that the engine doesn't have is designed by the ideator as DATA in `custom.newAssets` and saved for the channel, so later videos reuse it by key (Smaran, Dec 9: "make it and add it to the resources so it could be reused later"):
  - items: weapons and held objects from vector shapes (gripped at the hand, right or left hand)
  - props: objects on the ground or in the sky, from vector shapes (they can sway, spin, bob, flicker)
  - scenes: new places: sky/ground style, backdrop (hills, peaks, sea, forest, clouds, city), floor, an optional palace wall, particles, and up to 48 objects placed in perspective (built-in trees, huts, pillars, peaks, chariots, flags, shrines... or library props)
  - moods: new colour palettes; poses: new held poses (arm angles or hands placed on the body); acts: new keyframed animations that land on a word; crowds: a base crowd with its own colours and weapon
- New characters are saved the same way (story_characters). Keys never shadow built-in ones; a key already in the library is reused, not replaced.
- The library is listed to the ideator (and the reviser) every time; a post copies the assets it uses into `custom.assets`, so a re-render always looks the same.

## Grand moments
light_column (a god arrives in a column of light), cosmic (a galaxy swirls behind a cosmic form), god rays behind glowing characters, glowing arrows and discus, clashes, lightning, blessing light, fire; a mood colour grade and vignette on every frame.

## Text
Title during the first beat, a series label in series parts, at most one card per beat, karaoke subtitles of the narration (on unless the channel turns them off).
