import { illustrationPalette as p } from "./palette.js";

// Original SVG compositions interpreting the approved Open Space grammar.
// These are editable filled contours, not embedded or traced raster artwork.

/** Structural paint includes the shared edge needed at theme extremes. */
function WorkPath({ d, shade = false }: { d: string; shade?: boolean }) {
  return <path fill={shade ? p.primaryShade : p.primary} stroke={p.primaryEdge} strokeWidth="1.5" strokeLinejoin="round" d={d} />;
}

function WorkingPlane() {
  return (
    <g data-layer="working-plane">
      <path fill={p.primaryTint} d="M94 49 299 70Q317 74 329 96L361 146 320 257 61 224Z" />
      <path fill={p.paper} d="M94 44 294 65Q310 67 311 84L314 114Q316 136 343 143L359 148 320 254 60 221Z" />
      <WorkPath d="M300 68Q321 78 335 105L359 148Q350 136 329 131Q310 127 312 104L311 85Q310 73 300 68Z" />
    </g>
  );
}

export function FirstProjectArtwork() {
  return (
    <>
      <WorkingPlane />
      <g data-layer="giving-hand">
        <path fill={p.skin} d="M50 225 71 199Q83 185 87 165L94 143Q98 133 111 126L135 113Q145 109 158 111L185 114 190 126 159 137Q155 156 145 172L123 203 91 245Z" />
        <path fill={p.complement} d="M176 100Q193 122 222 118L266 107 291 186 205 208Z" />
        <path fill={p.complementShade} d="M176 100Q177 123 194 143L205 208 197 151Q205 133 191 124Z" />
        <path fill={p.skin} d="M144 128 179 125 177 144 142 153Z" />
        <path fill={p.skinLight} d="M114 183Q133 169 147 151L166 132Q177 121 188 124Q199 129 189 143L167 174Q154 196 134 207L94 245 72 224Z" />
        <WorkPath shade d="M17 248 62 210Q69 204 79 209Q107 220 116 248L82 285H17Z" />
      </g>
    </>
  );
}

function SharedPlane() {
  return (
    <g data-layer="shared-working-plane">
      <path fill={p.primaryTint} d="M64 105 156 131 195 73 293 39Q299 82 328 96L354 204 202 254 146 267 53 231Z" />
      <path fill={p.paper} d="M64 101 154 126 191 69 292 35Q296 77 324 91L350 199 199 249 146 263 53 226Z" />
      <path fill={p.paperShade} d="M154 126 191 69 199 249 146 263Z" />
      <WorkPath d="M77 125 140 143 151 228 68 207Z" />
      <WorkPath d="M209 93 277 69 294 108 210 137Z" />
      <WorkPath d="M212 151 306 119 328 179 214 220Z" />
      <path fill={p.primaryTint} d="M292 35Q319 62 324 91Q304 79 297 62Z" />
    </g>
  );
}

function LeftOpeningHand() {
  return (
    <g data-layer="left-opening-hand">
      <path fill={p.skin} d="M20 226 37 202Q42 196 44 180L46 164Q48 151 61 141L68 136 65 157 61 173Q73 163 78 160Q88 154 89 163Q88 173 78 184L72 204 57 226 47 248Z" />
      <path fill={p.complement} d="M12 225 29 214Q35 210 40 214Q56 220 63 235L39 283H12Z" />
    </g>
  );
}

function RightOpeningHand() {
  return (
    <g data-layer="right-opening-hand">
      <path fill={p.skinLight} d="M387 33 363 45Q351 56 338 59L316 62Q307 63 299 71L289 81Q284 88 290 91Q295 94 303 91L320 84 309 98Q306 105 313 108Q319 111 326 106L345 96Q357 93 369 84L388 77Z" />
      <path fill={p.paper} d="M371 18H390V85L381 89Q370 81 361 58L356 39Z" />
    </g>
  );
}

export function TeamArtwork() {
  return (
    <>
      <SharedPlane />
      <LeftOpeningHand />
      <RightOpeningHand />
    </>
  );
}

export function WelcomeArtwork() {
  return (
    <>
      <SharedPlane />
      <LeftOpeningHand />
      <RightOpeningHand />
      <g data-layer="first-contribution">
        <path fill={p.complement} d="M234 152Q245 159 258 153L285 144 302 189 251 207Z" />
        <path fill={p.complementShade} d="M234 152Q237 165 246 169L251 207 243 175Z" />
      </g>
    </>
  );
}

export function ArtifactsArtwork() {
  return (
    <>
      <g data-layer="receiving-folio">
        <WorkPath shade d="M58 99 264 124Q278 126 281 139L307 263 61 236Z" />
        <path fill={p.primaryTint} d="M71 109 263 134 294 251 72 226Z" />
        <path fill={p.paperShade} d="M94 87 262 103 249 222 82 205Z" />
        <path fill={p.paper} d="M129 66 276 76Q286 78 287 91L290 110Q293 126 315 130L295 230 112 205Z" />
        <path fill={p.primaryTint} d="M278 78Q300 94 315 130Q290 124 289 108L287 92Q286 82 278 78Z" />
        <WorkPath d="M66 151Q115 176 173 172L291 164 307 263 61 236Z" />
        <WorkPath shade d="M66 151Q85 162 111 168L98 169Q78 165 65 159Z" />
      </g>
      <g data-layer="gathering-hand">
        <path fill={p.skin} d="M341 31 316 49Q310 53 298 54L270 53Q257 53 252 60L242 75Q238 82 244 85Q249 87 256 82L266 71 282 72 286 83 307 81 343 64Z" />
        <path fill={p.skinLight} d="M341 31 355 58 331 78Q319 88 303 88L279 91Q268 94 263 89Q258 83 267 78L288 68 300 59Q318 55 341 31Z" />
        <path fill={p.complement} d="M352 13H386V57L357 72Q344 66 333 46L327 35Z" />
      </g>
    </>
  );
}
