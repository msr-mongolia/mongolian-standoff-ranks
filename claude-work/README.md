# claude-work — Claude Code-ын ажлын хавтас

Энэ хавтас сайтад (msrmongolia.com) гарахгүй: `.github/workflows/pages.yml` deploy хийхээс өмнө устгадаг.

| Хавтас | Юу | Яаж ажиллуулах |
|---|---|---|
| `office/` | MSR 3D оффис (three.js, 8 агент). Чат, тайлан, SQL нь зөвхөн claude.ai artifact дотор ажиллана | `python -m http.server` → `office/index.html` |
| `scl-teaser/` | SCL Championship 12 сек teaser (Remotion, 1080×1920, 30fps) | `npm i` → `npx remotion studio` эсвэл `npx remotion render SclTeaser out/scl-teaser.mp4` |
| `posters/` | Free agent poster 2 ноорог + үүсгэх скрипт | `python mk.py` (Inter фонт хэрэгтэй) |

Агентууд: `.claude/agents/` (msr-team, msr-roster, msr-results, msr-cleanup, msr-tournament, msr-poster, msr-deploy, msr-bugfix).
Supabase project: gqepygqtgosvpfirahgd. Push: `git fetch origin main && git rebase origin/main && git push origin HEAD:main`, өмнө нь `python scripts/check.py`.

Хэрэглэгчийн шууд зөвшөөрөлгүйгээр хийхгүй: ростер/Game ID өөрчлөх, Discord @everyone пост, ticket/суваг устгах, force push.
