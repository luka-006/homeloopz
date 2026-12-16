# Slower versions of the three style ads

Luka, 16 Dec: "Oke bolje ali je sporije, ovo je prebrzo" (better, but it should be slower).

- Every product shot and every offer now holds 2 beats: about 1.0 s in A and B, about 1.09 s in C. Before, product shots held 1 beat (0.5 to 0.55 s).
- Redundant shots were dropped so each video stays under 15 s.
  - A: dropped "Around the room", "Top band", "On the floor" and "Start easy".
  - B: dropped "Around the room", "Ten minutes", "On the floor" and "All in one bag".
  - C: dropped the same four as B, plus "Start easy", because its beat is slower.
- Motion inside shots is gentler. Entrances are eased settles with no spring overshoot, finished in 0.45 s. Push-ins are about half as strong. The band stretch is slower and swings out and back once. The fast wobble is gone. Style C captions slide in over 0.35 s.
- Cuts are still hard cuts on every 2nd beat.
- The style B end card is cream instead of yellow, so the yellow band reads. Nothing else in the look changed.
- Script: `python3 ads/src/styles_slow.py all`, then verify with `python3 -c "import sys; sys.path.insert(0,'ads/src'); import styles_slow, styles_verify as V; V.main()"`.
- The earlier style videos in `ads/videos-styles/` are unchanged.
