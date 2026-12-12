# Paintball's music

Makes `games/paintball/songs`. Not part of the game or its build.

1. `python3 -m venv v && v/bin/pip install numpy scipy soundfile numba && v/bin/pip install --no-deps tinysoundfont` (and ffmpeg). On Python 3.9, tinysoundfont needs `from __future__ import annotations` atop its files, and its `__init__.py` cut down to `from .synth import Synth, SoundFontException`.
2. For Above the Clouds or Crosstown, run `v/bin/python above_the_clouds.py` or `v/bin/python crosstown.py` and skip to the output instructions below. Each synthesizes everything and needs neither tinysoundfont nor the sample downloads. For the orchestral songs, put into `dl/`: `VCSL.json` and `VSCO-2-CE.json` from `https://api.github.com/repos/sgossner/<name>/git/trees/HEAD?recursive=1`, and [MuseScore_General.sf2](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) as `ms.sf2`. Then `v/bin/python get.py` (3 GB).
3. Run `v/bin/python warpath.py` or another orchestral song.

Copy the four numbered MP3s and the ending from `out/` to `games/paintball/songs/`. Leave the preview in `out/`. The renderer prints the loop's length, which `games/paintball/music.ts` has to match to the sample.

`eng.py` is the sampler and effects, `kit.py` and `song.py` the instruments, `stems.py` the orchestral loop setup. `render.py` mixes and encodes all songs. Keep its preview bands in sync with `layersFor` in `games/paintball/music.ts`.

For the extra parts on Warpath, Iron Gate, Covert and Last Stand, run `v/bin/python hooks.py` and copy the four `*-hook.mp3` files from `out/` to `games/paintball/songs/`. They use synthesis only. The Python previews cover the four numbered layers. Use the player below to hear the hooks in context.

For a listening preview of a shipped song, run `node preview.mjs crosstown` here with ffmpeg on the path. Replace `crosstown` with any song name. The script simulates a three-minute match with the game's tension and layer curves and saves an adaptive MP3 and a self-contained HTML player with layer meters in `out/`.
