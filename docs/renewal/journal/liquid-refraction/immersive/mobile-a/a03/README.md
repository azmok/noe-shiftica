# Journal · Liquid Refraction / A.03

Portrait motion study · 2026-12-21 · ChatGPT

[Compare A.02 (left) and A.03 (right)](gpt-a02-a03.mp4) · [Dark](gpt-a03-dark.mp4) · [Light](gpt-a03-light.mp4) · [WebGL 2 study](gpt-liquid-a03.html) · [Dye solver](gpt-dye.cpp)

Download the HTML and open locally in a WebGL 2 browser. Play from the preview, pause, scrub or step to the five marked moments. Change theme, speed or number. The page content is a mock based on the Safari recording. A.02 remains one directory up.

| Phase | State | Evidence |
|---|---|---|
| Mobile art direction | Complete | Separate light and dark plates with dynamic number |
| 4.50 s choreography | Review | Both MP4s include about 0.57 s before and 0.90 s after motion |
| 2D ink advection | Prototype | 144 × 216 grid, 80 solver steps/s, 90 fields interpolated at playback |
| Live Journal integration | Pending | Bind real article IDs, DOM, scroll, history and next route readiness |
| iOS QA | Pending | Test expanded and collapsed Safari toolbar on device |
| Release | Pending | No production changes |

### Motion notes

- 0.04–1.48 s. Bead grows from the next rule. Angular tension, vertical sag and lens refraction are art-directed approximations.
- The injector starts at 0.42 s of simulation time. Density advects in a projected 2D velocity field. Visible timing depends on the moving lens. Static water and ink plates retain fine detail. This is not a 3D free-surface simulation.
- 2.70 s. Peak readability. Reduce dye strength around the article number.
- 2.94–4.50 s. The trailing edge curls, separates into beads and clears the page. Geometry uses smooth unions of signed distance fields.
- Rebuild the grayscale atlas with the commands in gpt-dye.cpp. Replace the third Base64 WebP in the HTML plates array. All other media are embedded.

### Integration handoff

Keep the existing navigation contract. Do not ship the mock article canvas. Preserve the original page outside the lens until fully covered. Keep the pull bead continuous across commit. Never expose the incoming article below the overlay during viewport changes. Test tags, button borders, headline alignment, next article top position, cancellation, back/forward, slow data, WebGL loss and orientation changes. Measure GPU time on device. Compare recordings at 1× and 0.25× before release.
