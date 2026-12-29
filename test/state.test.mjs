import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import test from "node:test"
import { releasedSet } from "./fixtures/scene-counts.mjs"
import {
  findIllustrations, illustrationGuide, illustrationStates, resolveStateIllustration,
} from "@phil8-li/open-illustration/catalog"
import { renderEmailIllustrationHtml } from "@phil8-li/open-illustration/email"
import { renderIllustrationHtml } from "@phil8-li/open-illustration/html"
import { Illustration } from "@phil8-li/open-illustration/react"

// 0.2 baseline. Context filters; a keyword alone cannot turn an empty result into a failure.
const baseline = [
  ["loading", "capability_gap", "no scenes"],
  ["empty", "existing_convention", "ranks empty scenes"],
  ["offline", "existing_convention", "unknown context"],
  ["error", "capability_gap", "no scenes"],
  ["unknown", "existing_convention", "unknown context"],
]
const matrix = baseline.flatMap(([context, classification, outcome]) =>
  [64, 320, 640].flatMap(targetWidth => ["", "retry", "offline"].map(text =>
    ({ query: { context, targetWidth, text }, classification, outcome }))))

// Exercise all 45 rows in a repeatable order that mixes contexts and sizes.
function shuffled(rows, seed = 20261225) {
  const result = [...rows]
  for (let i = result.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const j = Math.floor(seed / 2 ** 32 * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

test("state matrix: all 18 loading/error cells resolve deterministically and agree with resolveStateIllustration (seed 20261225)", () => {
  assert.equal(matrix.length, 45)
  assert.equal(matrix.filter(row => row.classification === "capability_gap").length, 18)
  let closed = 0
  for (const { query, outcome } of shuffled(matrix)) {
    const { context, targetWidth, text } = query
    if (outcome === "unknown context") {
      assert.throws(() => findIllustrations(query), new RegExp(`Unknown context "${context}"`))
    } else if (outcome === "no scenes") {
      closed++
      const matches = findIllustrations(query)
      const micro = targetWidth === 64
      const widthBonus = targetWidth === 640 ? 0 : 1
      if (context === "loading") {
        const expected = micro ? "loading-micro" : "loading"
        assert.deepEqual(matches.map(m => [m.name, m.score]), [[expected, widthBonus]])
        if (text) assert.ok(matches[0].reasons.includes(`does not match the word "${text}"`))
        assert.equal(resolveStateIllustration("loading", { targetWidth }).name, matches[0].name)
      } else {
        const err = micro ? "load-error-micro" : "load-error"
        const off = micro ? "offline-micro" : "offline"
        const expected = text === "offline"
          ? [[off, widthBonus + 2], [err, widthBonus]]
          : text === "retry"
            ? [[err, widthBonus + 2], [off, widthBonus]]
            : [[err, widthBonus], [off, widthBonus]]
        const released = matches.filter(m => releasedSet.has(m.name))
        assert.deepEqual(released.map(m => [m.name, m.score]), expected)
        const state = text === "offline" ? "offline" : "error"
        assert.equal(resolveStateIllustration(state, { targetWidth }).name, matches[0].name)
      }
    } else {
      const matches = findIllustrations(query)
      const released = matches.filter(m => releasedSet.has(m.name))
      assert.deepEqual(released.map(m => m.name), targetWidth === 64
        ? ["add-note-micro", "first-project-micro"]
        : ["artifacts", "team", "context", "first-project", "chats"])
      for (const { name, reasons } of matches) {
        assert.ok(illustrationGuide[name].contexts.includes("empty"))
        if (text) assert.ok(reasons.includes(`does not match the word "${text}"`))
      }
    }
  }
  assert.equal(closed, 18)
})

test("confirmed_defect: a failed raster can retry the same URL after a transient error", () => {
  const options = { name: "welcome", delivery: "img", retryKey: 0 }
  const first = Illustration(options)
  const instance = new first.type(first.props)
  instance.setState = patch => Object.assign(instance.state, patch)
  const image = instance.render()
  image.props.onError()
  assert.equal(instance.render().props["data-illustration-state"], "error")
  assert.equal(Illustration(options).key, first.key)
  const retry = Illustration({ ...options, retryKey: 1 })
  assert.notEqual(retry.key, first.key, "same key keeps the failed instance mounted")
  const fresh = new retry.type(retry.props).render()
  assert.equal(fresh.type, "img")
  assert.equal(fresh.props.src, image.props.src)
})

test("state names and retry policy resolve all registered states across width tiers without fallback to empty", () => {
  assert.deepEqual(illustrationStates, ["loading", "empty", "offline", "error"])
  const expectedNames = {
    loading: ["loading", "loading-micro"],
    empty: ["empty", null],
    offline: ["offline", "offline-micro"],
    error: ["load-error", "load-error-micro"],
    unknown: [null, null],
  }
  for (const { query: { context, targetWidth } } of shuffled(matrix)) {
    const result = resolveStateIllustration(context, { targetWidth })
    assert.deepEqual(result, {
      state: context,
      name: expectedNames[context][targetWidth === 64 ? 1 : 0],
      retry: !["loading", "empty"].includes(context),
    })
    if (context !== "empty") assert.notEqual(result.name, "empty")
  }
})

test("rounded width boundary at 72.49 vs 72.5 selects micro vs compact art", () => {
  for (const [state, compact, micro] of [
    ["empty", "empty", null], ["loading", "loading", "loading-micro"],
    ["error", "load-error", "load-error-micro"], ["offline", "offline", "offline-micro"],
  ]) {
    for (const targetWidth of shuffled([0.2, 64, 72, 72.49, 72.5, 96, 320, 640, undefined])) {
      const expected = targetWidth < 72.5 ? micro : compact
      assert.deepEqual(resolveStateIllustration(state, { targetWidth }), {
        state, name: expected, retry: state === "error" || state === "offline",
      })
    }
    assert.deepEqual(resolveStateIllustration("unknown"), { state: "unknown", name: null, retry: true })
  }
})

test("unknown states require no coercion; malformed options are errors even for unknown states", () => {
  for (const state of shuffled([null, undefined, "", "constructor", "toString", "__proto__", "Loading",
    "load-error", "welcome", 0, true, Symbol(), ["empty"], Object.create(null), { state: "offline" }])) {
    assert.deepEqual(resolveStateIllustration(state), { state: "unknown", name: null, retry: true })
  }
  for (const options of [null, 1, true, [], "offline"]) {
    assert.throws(() => resolveStateIllustration("error", options), /options must be an object/)
  }
  assert.throws(() => resolveStateIllustration("loading", { text: "retry" }), /Unknown option "text"/)
  assert.throws(() => resolveStateIllustration("offline", { [Symbol()]: true }), /Unknown option/)
  for (const targetWidth of [0, -1, NaN, Infinity, -Infinity, "64", null, false, {}]) {
    assert.throws(() => resolveStateIllustration("unknown", { targetWidth }), RangeError)
  }
})

test("existing_protection: unknown names throw; empty never selects an excluded scene", () => {
  const options = { name: "unknown", assetBase: "https://example.org/art" }
  for (const render of [Illustration, renderIllustrationHtml, renderEmailIllustrationHtml]) {
    assert.throws(() => render(options), /Unknown illustration "unknown"/)
  }
  assert.ok(illustrationGuide.notifications.avoid.includes("empty"))
  const matches = findIllustrations({ context: "empty", text: "notifications" }, { limit: 100 })
  assert.ok(matches.length)
  for (const { name } of matches) assert.ok(!illustrationGuide[name].avoid.includes("empty"))
})

test("existing_protection: renderers load no meaning data and mail is a static PNG table", () => {
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    import { registerHooks } from 'node:module'
    registerHooks({ resolve(id, context, next) {
      if (/ink-(guide|state)/.test(id)) throw Error('Unexpected dependency: ' + id)
      return next(id, context)
    } })
    for (const entry of ['react', 'html', 'email']) await import('@phil8-li/open-illustration/' + entry)
  `], { cwd: new URL("../", import.meta.url) })
  const { html } = renderEmailIllustrationHtml({ name: "welcome", assetBase: "https://example.org/art" })
  assert.match(html, /^<table .*<img src="https:\/\/example\.org\/art\/[^" ]+\.png".*<\/table>$/)
  assert.doesNotMatch(html, /<script|<svg|<picture| on\w+=|javascript:/i)
})
