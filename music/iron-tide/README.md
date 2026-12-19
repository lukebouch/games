# Undertow

Iron Tide's score is in D minor, in 12/8 at 96 dotted quarters per minute.
Each eight-bar phrase lasts 20 seconds, so every match length lands on a cadence.

Use the Python environment and orchestral sample downloads in [Paintball's setup](../paintball/README.md).
This score only uses the sampled instruments, so you can skip MuseScore and tinysoundfont.
Run the following from this directory with ffmpeg on the path.

```sh
../paintball/v/bin/python undertow.py
cp out/{signal,undertow,swell,victory,draw}.mp3 ../../web/games/iron-tide/songs/
```

Listen to a one-minute match in `out/preview.mp3`. Only the five game files go in git.
The two loops share 0.2 seconds of padding on either side of 80 seconds of music.
Keep those times in sync with `web/games/iron-tide/recordings.ts`.
