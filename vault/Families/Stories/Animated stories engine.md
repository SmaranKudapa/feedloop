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
- A gesturing hand passes its weapon to the free hand.

## Camera (stage.ts, engine.ts)
- A perspective stage: characters stand at a depth (front, mid, back, far); further back = smaller, higher, hazed, spread wider.
- One shot per beat: establish, wide, two, medium, close, extreme, ots (the listener as a dark blurred silhouette in the foreground), low, high, push_in, pull_out, reveal (a crane from the feet up), track. Holds push in slowly; impacts kick the frame for ~7 frames; similar shots glide, others cut; new scenes cross-fade.
- Close shots blur the background (depth of field). A falling focus pulls the camera down to the ground.

## Grand moments
light_column (a god arrives in a column of light), cosmic (a galaxy swirls behind a cosmic form), god rays behind glowing characters, glowing arrows and discus, clashes, lightning, blessing light, fire; a mood colour grade and vignette on every frame.

## Text
Title during the first beat, a series label in series parts, at most one card per beat, captions only if the channel turns them on.
