# Crumple Zone's music

Makes `web/games/crumple-zone/songs`, with paintball's sampler (`../paintball`). Not part of the game or its build.

1. Set up `../paintball` as its README says, including `dl/`.
2. `../paintball/v/bin/python scrap_heap.py`, or another. It leaves the two layers (the match, and the last stretch on top), the ending and a preview in `out/`, and prints the loop's length, which `web/games/crumple-zone/music.ts` has to match to the sample.

`derby.py` adds the band's instruments and the two-layer `finish`.
