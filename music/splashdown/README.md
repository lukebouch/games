# Splashdown's instruments

The island's music is written in `web/games/splashdown/sound/` and played in the browser, as it changes with where a player is. This makes the recorded instruments it is played on: `web/games/splashdown/sound/bank/*.mp3`, one file to an instrument with its notes end to end, and `bank.ts`, which says where each note is. Not part of the game or its build.

1. `python3 -m venv v && v/bin/pip install numpy scipy soundfile numba && v/bin/pip install --no-deps tinysoundfont` (and ffmpeg). On Python 3.9, tinysoundfont needs the changes in `../paintball/README.md`.
2. Put into `dl/`: `VCSL.json` and `VSCO-2-CE.json` from `https://api.github.com/repos/sgossner/<name>/git/trees/HEAD?recursive=1`, and [MuseScore_General.sf2](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) as `ms.sf2`. Then `python3 get.py`.
3. `v/bin/python bank.py`, or `v/bin/python bank.py banjo harp` for only those. `DL` says where the samples are, if not in `dl/`.

To hear the music, run `node scripts/splashdown-sound.ts` in `web/`: a page with every district and moment on it, and a map to walk about on. `node scripts/splashdown-sound.ts files` writes them as .wav files and says how loud each is.

**A new instrument** is a line in `bank.py`. **A new place** is a line in `REGIONS` (`regions.ts`), and its own music a name in `DISTRICTS` and a theme in `themes.ts`. **A new moment** is a piece in `moments.ts`, played while anything calls `want('its name', 0 to 1)` each frame.
