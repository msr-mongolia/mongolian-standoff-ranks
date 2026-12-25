# MSR Awards 2026 ceremony

A separate page at `/awards/`. It does not load, or change, any code of the main site.

- `config.js`: award order and the confirmed nominee lists. Winners are never stored in this repository. Nominees are presented from the lowest map-adjusted score to the highest (`adjust` in stats.js holds the formula); the last one takes the trophy.
- `stats.js`: the figures shown for each award, supplied by MSR.
- `data.json`: season statistics (MSL Major S2 and SPS). Rebuild with `node scripts/export_awards_data.cjs`, which runs the live site's own profile calculation.
- `src/cutouts.js`: optional flat figures from licensed pictures. A page that holds the pictures in `models/cutouts/` sets `cutouts` in its config; without it the 3D characters are used. The pictures are not kept in this repository.
- `src/` and `build.mjs`: source and build. `app/` is the built output that the page loads.
- `models/trophies.glb`: made for MSR in Blender. `models/agents`: fifteen characters built from the Microsoft Rocketbox avatars (MIT licence, see models/LICENSE-rocketbox.txt), refitted with mixed gear and a gold finish. `agents-lite` is the phone version. `motion.json` holds their stances, walk and celebrations. `guns.glb`: three prop guns made for MSR in Blender, held through the arm poses in `motion.json`. Flags are drawn in `src/cloth.js`; Team of the Year flags use the team logos from `stats.js`.
- Supabase: `msr_awards_nominees`, `msr_awards_stats`, `msr_awards_state`, `msr_awards_revealed` are public to read. `msr_awards_winners` is readable by the ADMIN role only.

Addresses: `/awards/` public, `/awards/?obs` clean 1920x1080 output for an OBS browser source, `/awards/?admin` director controls.
Keys: right and left arrows, `f` full screen, `h` hide the controls.
