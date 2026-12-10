# Open Illustration

Editable illustration families from Command Space, with source artwork, provenance and a reusable creation skill.

| Style | Artwork |
| --- | --- |
| [Command Space Ink](styles/command-space-ink/README.md) | 20 transparent SVG scenes and their 20 PNG masters |
| [Command Space Filled](styles/command-space-filled/README.md) | Four archived color compositions and their editable React source |

Download individual assets from the style catalogs or install the package at this revision.

```sh
npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/0bd9c46857e0454b9a35a3f8941d368b778333a1
```

For the web, serve the chosen SVG at a local URL and use an empty alt attribute for decorative artwork. Use the PNG master when an email client needs a raster image. Embed the SVG inline to inherit the host's ink color.

The [illustration skill](skills/command-space-illustrations/SKILL.md) covers story selection, image generation, vector tracing and acceptance. Run `npm test` to check artwork and provenance. See [contributing](CONTRIBUTING.md) for adding a style or animated artwork.

Open Illustration supplies artwork to [Open Design System](https://github.com/phil8-li/open-design-system). Interface glyphs live in [Open Icon Library](https://github.com/phil8-li/open-icon-library).

[MIT license](LICENSE). The Command Space name and marks identify the source project.

## React and interface studies

[Interface studies](styles/interface-studies/README.md) contains the banner-in-context illustration. The `./react` export includes Command Space's ink renderer, frame, size selection and micro-spots. Serve the SVGs together at a same-origin URL and pass that URL as `assetBase`.

```tsx
import { Illustration } from "@phil8-li/open-illustration/react"

<Illustration name="welcome" assetBase="/illustrations" />
```

Import `LegacyIllustration` from `@phil8-li/open-illustration/react/filled` for the four editable color compositions. Set `--workspace-theme-color` on a parent and pass a local `texture` recipe when needed.

## Specimen sheet

Run `python3 -m http.server 8095 --bind 127.0.0.1` from the repository root and open the [illustration specimen sheet](http://localhost:8095/).
