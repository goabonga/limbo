# LIMBO

A WebGL homage to the monochrome puzzle-platformer LIMBO.

## Features

- WebGL2 renderer with no dependency: black silhouettes fading into fog,
  blurred parallax forest layers for depth of field, and an old film
  post-process (vignette, grain, flicker, dust and scratches).
- Procedural, deterministic scenery.
- Title screen with the boy waking up in the grass, and an ending where
  he finds his sister at the edge of the forest.
- Procedural WebAudio soundscape: wind, low drone, footsteps, landings,
  snapping traps, splashes and the spider's strikes (starts on the first
  key press or click).
- Playable boy with run and jump, who automatically grabs and climbs
  ledges within reach.
- Fluid procedural animation blended between poses: skids when turning
  around, a jump that springs, tucks and reaches for the ground, a climb
  where the hands stay gripped on the edge while the boy hangs, pulls
  himself up and mantles over, knees absorbing landings, flailing during
  long falls, head
  following the motion, and when left alone the boy glances around
  then sits down.
- Crouching and crawling, needed to get under a low rock passage.
- Wooden crates to push, pull and climb on to reach high ledges.
- Bear traps that snap on the boy (or on a crate pushed into them) and
  deadly falls; the body breaks apart in a spray of red blood, the only
  color in the game, and the boy respawns at the last
  checkpoint with the level restored as it was.
- A dark pond crossed on stepping stones: the boy cannot swim and
  drowns if he falls in, air bubbles escaping as he sinks.
- A giant spider hidden above the canopy that stabs a leg where the boy
  is heading: only a boy who keeps moving gets through.
- A pit full of stakes crossed by swinging on a rope: the boy grabs it
  mid-air, pumps with the direction keys and lets go with jump.
- A low tunnel hiding a bear trap that cannot be jumped over: push a
  crate into it to spring it first.

## Controls

| Action | Keyboard                    | Gamepad      |
| ------ | --------------------------- | ------------ |
| Move   | Arrows, WASD (ZQSD on AZERTY) | Stick, D-pad |
| Jump   | Space, Up, W                | A            |
| Crouch | Down, S (hold)              | Stick, D-pad |
| Grab   | Shift, Ctrl, E (hold)       | X, RB, RT    |

## Run

The game is plain ES modules and must be served over HTTP:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000> in a browser supporting WebGL2.
Append `?x=<position>` to the URL to skip the title and start further in
the level.
