# Share card fonts

The Share card (`docs/design.md` §13.72, D95) is drawn on the server with `next/og`,
which needs the font files themselves. These are the site's own display and mono
faces (`docs/design.md` §3), as TrueType files from Google Fonts:

| File | Font | Licence |
|---|---|---|
| `BebasNeue-Regular.ttf` | Bebas Neue 400 | SIL Open Font License 1.1 (<https://openfontlicense.org>) |
| `CaveatBrush-Regular.ttf` | Caveat Brush 400, for Darkroom's card (§13.93) | SIL Open Font License 1.1 (<https://openfontlicense.org>) |
| `JetBrainsMono-Medium.ttf` | JetBrains Mono 500 | SIL Open Font License 1.1 (<https://openfontlicense.org>) |

The grain drawn over every card is `public/og/grain.png`, made by
`scripts/make-grain.mjs`.
