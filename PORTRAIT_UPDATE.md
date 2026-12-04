# Rayda's new portrait — 3 December 2026

## What changed

- **Rayda's photo** is the one she sent on 3 December (pink headscarf, denim jacket), everywhere her portrait appears. It is her photo as she sent it: cropped, not retouched and not cut out of its background.
- **Two crops of the same photo**, so every frame keeps the size it had:
  - `assets/brand/rayda.jpg` (1179 × 1474, 4:5): the homepage hero and "Qui est Rayda ?" / "من هي رايدا؟" (French and Arabic). These frames have their own height, so a taller crop shows her head and shoulders instead of a close-up of her face.
  - `assets/brand/rayda-carre.jpg` (1179 × 1179, square): the À propos portrait, the Accompagnement picture and the closing band ("Et si tout commençait par une conversation ?"). There the frame's height follows the photo's shape, so a square keeps those sections exactly as tall as before.
- **Code:** `pictureSquare` in `src/guidance-pages.mjs` and `src/guidance-pages-ar.mjs`, and the new file in the asset list of `src/build-guidance.mjs`. The hero's markup is untouched (it still loads `/assets/brand/rayda.jpg`, as the hero test requires).

## Checks

- Every photo frame measured on the built site, French and Arabic, at 1440 and 390 px: the same size as with the old photo (hero 605 × 976, her section 619 × 1134, À propos and closing 605 × 605, phones 390 × 490, 359 × 480 and 390 × 340). No sideways scroll; every image loads.
- Tests: 39 of 40 pass in a fresh clone. Test 7 reads `backups/`, which is not in git, as before.

## Undo

Restore `assets/brand/rayda.jpg` from the commit before this one, delete `assets/brand/rayda-carre.jpg`, and revert the three source files.
