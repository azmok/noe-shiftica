# Journal / A.03b.4 — Crystal droplet

[WebGL 2 prototype](gpt-liquid-a03b4.html) · [Dark](gpt-a03b4-dark.mp4) · [Light](gpt-a03b4-light.mp4) · [Reference vs rendering](gpt-a03b4-review.png)

[Dark target](gpt-reference-dark.png) · [Light target](gpt-reference-light.png)

The reference stills guide materials only. The original A.03b.3 timeline, silhouette, spring and peel paths stay in place. The WebGL entry pass adds a layered wet edge, softbox reflection, shallow contact shadow, focused light, magnified text, three moving air inclusions and cobalt pigment using the existing dye atlas. The pass blends out by 2.17 seconds. At 1.12 seconds the rendered cap is smaller and has finer pigment than the still target.

Open the HTML locally with WebGL 2. Use ↻ 膨張 to loop 0–2.11 s. Water thickness defaults to 100%. Each film includes 4.50 s of animation plus viewing handles for a 6 s total, exported at 60 fps. Raster comparisons at 390 × 844 matched A.03b.3 at 2700, 3750, 4020 and 4500 ms. This isolated canvas demo uses mock articles. Test real devices, viewport coverage and live routing separately before launch.