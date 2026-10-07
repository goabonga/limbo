# LIMBO

A WebGL homage to the monochrome puzzle-platformer LIMBO.

## Features

- WebGL2 renderer with no dependency: black silhouettes fading into fog,
  blurred parallax forest layers for depth of field, and an old film
  post-process (vignette, grain, flicker, dust and scratches).
- Procedural, deterministic scenery.

## Run

The game is plain ES modules and must be served over HTTP:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000> in a browser supporting WebGL2.
