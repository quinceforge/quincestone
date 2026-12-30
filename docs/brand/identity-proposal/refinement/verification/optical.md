# Optical screening (computed)

Rasterised with resvg (the #171 renderer) on a transparent background, Forest ink. Coverage is the alpha channel.

- **Parts at 50%**: connected ink regions at a 0.5 coverage threshold. Two means the stone (or #171 tip) reads as a separate element from the ring.
- **Counter coverage**: mean ink in the central 2 x 2 device pixels. 0 is a clean, open counter.
- **Grey edge share**: share of inked pixels that are partial (0.15 to 0.85). Lower is crisper.
- **Parts after squint**: parts remaining after a Gaussian blur of 0.6 device px per DPR, a stand-in for viewing distance and soft displays.

| Drawing | CSS px | DPR | Parts at 50% | Counter coverage | Grey edge share | Parts after squint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 171-master | 16 | 1 | 2 | 0.0 | 0.4 | 1 |
| 171-master | 16 | 2 | 2 | 0.0 | 0.21 | 1 |
| 171-master | 20 | 1 | 2 | 0.0 | 0.25 | 2 |
| 171-master | 24 | 1 | 2 | 0.0 | 0.25 | 2 |
| 171-master | 32 | 1 | 2 | 0.0 | 0.21 | 2 |
| 171-micro | 16 | 1 | 2 | 0.0 | 0.41 | 2 |
| 171-micro | 16 | 2 | 2 | 0.0 | 0.22 | 2 |
| 171-micro | 20 | 1 | 2 | 0.0 | 0.26 | 2 |
| 171-micro | 24 | 1 | 2 | 0.0 | 0.27 | 2 |
| 171-micro | 32 | 1 | 2 | 0.0 | 0.22 | 2 |
| set-master | 16 | 1 | 1 | 0.02 | 0.41 | 1 |
| set-master | 16 | 2 | 2 | 0.0 | 0.26 | 1 |
| set-master | 20 | 1 | 1 | 0.0 | 0.28 | 1 |
| set-master | 24 | 1 | 2 | 0.0 | 0.33 | 2 |
| set-master | 32 | 1 | 2 | 0.0 | 0.26 | 2 |
| set-micro | 16 | 1 | 2 | 0.02 | 0.44 | 2 |
| set-micro | 16 | 2 | 2 | 0.0 | 0.28 | 2 |
| set-micro | 20 | 1 | 2 | 0.0 | 0.3 | 2 |
| set-micro | 24 | 1 | 2 | 0.0 | 0.34 | 2 |
| set-micro | 32 | 1 | 2 | 0.0 | 0.28 | 2 |
| set-px16 | 16 | 1 | 2 | 0.0 | 0.26 | 2 |
| set-px16 | 16 | 2 | 2 | 0.0 | 0.14 | 2 |
| set-px16 | 20 | 1 | 2 | 0.0 | 0.29 | 2 |
| set-px16 | 24 | 1 | 2 | 0.0 | 0.24 | 2 |
| set-px16 | 32 | 1 | 2 | 0.0 | 0.14 | 2 |
