# Resemblance screening (computed, not legal clearance)

Silhouette overlap (intersection over union) after cropping each mark to its ink and scaling to 64 x 64.
1.0 is identical, 0 is no overlap. This is a coarse screen for shape similarity. It ignores colour, meaning,
market and the legal tests for likelihood of confusion, and it cannot replace a professional search.

Archetypes are generic shapes drawn for this test. Third-party favicons were collected from public sites for
research, read locally, and are not stored in this repository.

Two scores per pair. **Silhouette** compares the whole filled shape, so any round mark scores high against any
other. **Feature** compares only the ink outside the circle inscribed in each mark's bounding square: the tail,
corner or stone that turns a ring into a Q, which is where a speech-bubble or pin reading comes from.

| Kind | Reference | Silhouette #171 | Silhouette refined | Feature #171 | Feature refined |
| --- | --- | ---: | ---: | ---: | ---: |
| archetype | speech bubble ring | 0.926 | 0.817 | 0.646 | 0.549 |
| archetype | ring with diagonal tail (generic Q) | 0.844 | 0.841 | 0.499 | 0.670 |
| third-party favicon | quora.com | 0.820 | 0.744 | 0.756 | 0.566 |
| third-party favicon | quizlet.com | 0.790 | 0.713 | 0.426 | 0.175 |
| archetype | rounded-square ring | 0.761 | 0.700 | 0.353 | 0.268 |
| third-party favicon | csod.com | 0.733 | 0.759 | 0.313 | 0.660 |
| third-party favicon | quip.com | 0.704 | 0.639 | 0.736 | 0.335 |
| third-party favicon | qonto.com | 0.667 | 0.597 | 0.361 | 0.243 |
| third-party favicon | qover.com | 0.660 | 0.674 | 0.423 | 0.291 |
| third-party favicon | questrade.com | 0.538 | 0.566 | 0.275 | 0.145 |
| archetype | map pin | 0.460 | 0.500 | 0.066 | 0.120 |
| third-party favicon | quantexa.com | 0.459 | 0.469 | 0.283 | 0.182 |
| third-party favicon | qred.com | 0.370 | 0.398 | 0.156 | 0.090 |
| third-party favicon | onequince.com | 0.351 | 0.354 | 0.084 | 0.147 |
| third-party favicon | quartr.com | 0.310 | 0.342 | 0.178 | 0.212 |
| third-party favicon | quickbooks.intuit.com | 0.296 | 0.331 | 0.021 | 0.038 |
| third-party favicon | qualtrics.com | 0.289 | 0.299 | 0.112 | 0.198 |
| third-party favicon | qwant.com | 0.244 | 0.288 | 0.054 | 0.084 |
| third-party favicon | quidd.co | 0.220 | 0.234 | 0.102 | 0.117 |
| third-party favicon | q-park.com | 0.146 | 0.151 | 0.062 | 0.111 |
| third-party favicon | qobuz.com | 0.073 | 0.078 | 0.043 | 0.000 |

Highest feature overlap, #171: 0.756 (quora.com).

Highest feature overlap, refined: 0.670 (ring with diagonal tail (generic Q)).
