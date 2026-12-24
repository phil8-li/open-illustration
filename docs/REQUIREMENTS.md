# Product requirements

## User outcome

One message shows the same drawing on a web page and in a mail. The drawing stays clear when the page changes between light and dark without the system.

## Acceptance criteria

| Requirement | Checked by |
| --- | --- |
| Every published picture equals its master, on Node 22, 24 and 26, and no build changes a picture without a named approval | `npm run assets:verify`, `test/assets.test.mjs` |
| A micro scene never fills a large frame, and a full scene never fills a micro frame | `test/catalog.test.mjs` |
| A question about meaning gives a fixed order, or an empty list when nothing fits | `test/guide.test.mjs` |
| Contrast of at least 14:1 with `mask` for every pair of page and system theme | Measured, see [Compatibility](COMPATIBILITY.md#themes) |
| Nothing on the page moves when a picture loads or a scene plays | `npm run test:performance` |
| The page works without the player, and the player leaves the host's picture alone | `test/stage.test.mjs`, `test/lifecycle.test.mjs` |
| No runtime dependency, and React only for the React entries | `test/package.test.mjs` |

The host owns placement, file hosting, text alternatives and old files; [Architecture](ARCHITECTURE.md#who-owns-what) has the full list.
