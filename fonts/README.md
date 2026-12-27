# Fonts

The sources of the site's type. They are not served as they are: after each build, `src/integrations/fonts.ts` cuts from them the WOFF2 subsets each page needs (see `TECHNICAL_DECISIONS.md`, "Fonts"). `npm run dev` serves them whole, at `/__fonts/`.

All four are variable fonts under the SIL Open Font License 1.1; each folder holds its licence. They come from the Google Fonts repository, [google/fonts](https://github.com/google/fonts) at commit `d50d12f162efc7bde4ce60f64b03949c56c9f317`, renamed only:

| File | Upstream | SHA-256 |
| --- | --- | --- |
| `inter/Inter.ttf` | `ofl/inter/Inter[opsz,wght].ttf` | `29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031` |
| `inter/Inter-Italic.ttf` | `ofl/inter/Inter-Italic[opsz,wght].ttf` | `acd98e64795781b2058f07b18475e0ecee2a0fe2b42a49e2f9e37d0d6bf66ce6` |
| `noto-sans-sc/NotoSansSC.ttf` | `ofl/notosanssc/NotoSansSC[wght].ttf` | `a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da` |
| `geist-mono/GeistMono.ttf` | `ofl/geistmono/GeistMono[wght].ttf` | `d00e590b8eb3a59acc329b2d044fd143ae935090b7da33199ebee27cc7de8196` |
| `eb-garamond/EBGaramond.ttf` | `ofl/ebgaramond/EBGaramond[wght].ttf` | `ef9512f92f6d579e5dc75af59a5a4b1b8b47d2eda89e00b954d44520e5369027` |

They are kept as TrueType, not WOFF2: the build reads which characters each covers with HarfBuzz, which does not read WOFF2.

The subsets keep the fonts' family names, their copyright notice and their licence's description and URL (name IDs 0, 13 and 14). Noto Sans SC's licence reserves the name "Source", which the subsets do not use; the others reserve none.

To update a font, replace its file with the new upstream version, update the table, and check the pages: a different version may cover other characters, which the build reports.
