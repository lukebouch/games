# Hung Out to Dry's music

Makes `web/games/hung-out-to-dry/songs`. Not part of the game or its build.

1. `python3 -m venv v && v/bin/pip install numpy scipy soundfile numba && v/bin/pip install --no-deps tinysoundfont` (and ffmpeg). On Python 3.9, tinysoundfont needs the changes in `../paintball/README.md`.
2. Put [MuseScore_General.sf2](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) into `dl/` as `ms.sf2`, or say where it is with `DL`.
3. `v/bin/python westerly.py`, `shirt_tails.py` or `windfall.py`, about 15 seconds each, or only some of it: `v/bin/python westerly.py lap home`. Copy the MP3s from `out/` to the game's `songs/`.

Each song is a file that says its tune, its chords and who plays what. `band.py` is how a note, a phrase and a hit are played, on top of `../paintball/eng.py`.

- **`<name>-1` to `-4`** loop together, for 80 seconds: the evening, light feet, the tune, all sail. How much is heard goes by `sound/tension.ts`.
- **`-ready`** is the three-second countdown, a chord a second.
- **`-lap`** is the last 20 seconds: the tune once more, a step up and quicker, in eighteen bars. It lands on the downbeat of
- **`-home`**, when somebody has won, or **`-sigh`**, when nobody has.

A bar of either loop is 1.25 seconds and its parts are sixteen bars long, so a part is 20 seconds, and in a match of any whole number of minutes the last lap comes in where a part ends. Keep to that, or change `BEAT` and `match.ts`. A song's root and a chord for each bar are in `music.ts`, as the game's sounds are tuned to them.
