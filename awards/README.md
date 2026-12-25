# MSR Awards 2026 ceremony

A separate page at `/awards/`. It does not load, or change, any code of the main site.

- `config.js`: award order, the confirmed nominee lists, the posters on the screens and the last registered roster of each nominated team. Winners are never stored in this repository.
- `stats.js`: the figures shown for each award, supplied by MSR. `adjust` holds the map-adjusted score. The presenter meets the nominees from the lowest score to the highest; the public page keeps the alphabet until the result is out.
- `data.json`: season statistics (MSL Major S2 and SPS). Rebuild with `node scripts/export_awards_data.cjs`, which runs the live site's own profile calculation.
- `src/`: source. `arena.js` stadium, `table.js` trophy table and nameplates, `led.js` screens, `letters.js` 3D lettering and clock, `film.js` opening film, `hero.js` entrances, winner walk and team finale, `stage.js` light, camera and characters, `main.js` the order of the show, `store.js` what survives a reload, `presenter.js` the control panel. Build with `build.mjs`; `app/` is the built output that the page loads.
- `models/trophies.glb`: made for MSR in Blender, `trophies-lite.glb` the lighter copy. `models/agents`: fifteen characters built from the Microsoft Rocketbox avatars (MIT licence, see models/LICENSE-rocketbox.txt), refitted with mixed gear and a gold finish. `agents-lite` is used from a distance and on phones. `motion.json` holds their stances, walks, gun moves and the trophy lift. `guns.glb`: three prop guns made for MSR.
- `posters/`: the MSR nominee posters, reduced for the screens. `fonts/league-gothic-3d.json`: letter outlines of League Gothic (OFL).
- Player cards show a picture from `models/cutouts/` only when the page sets `cutouts` in its config. Those pictures are licensed and are not kept in this repository.
- Supabase: `msr_awards_nominees`, `msr_awards_stats`, `msr_awards_state`, `msr_awards_revealed` are public to read. `msr_awards_winners` is readable by the ADMIN role only. `supabase/sql/msr_awards_show_clock.sql` must be run before the page goes live.

Addresses: `/awards/` public, `/awards/?obs` clean output for an OBS browser source, `/awards/?view` clean picture for a second window, `/awards/?admin` presenter panel (MSR admin account). `quality=full` or `quality=laptop` fixes the picture quality.
Keys: arrows, space, Page Up and Page Down move the show, `f` full screen, `m` sound, `h` hide the controls. A winner can only be announced from the presenter panel, after choosing and confirming.
