import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import test from "node:test"
import { findIllustrations, illustrationGuide } from "@phil8-li/open-illustration/catalog"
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

test("state matrix: capability_gap vs existing_convention (seed 20261225)", () => {
  assert.equal(matrix.length, 45)
  assert.equal(matrix.filter(row => row.classification === "capability_gap").length, 18)
  for (const { query, outcome } of shuffled(matrix)) {
    const { context, targetWidth, text } = query
    if (outcome === "unknown context") {
      assert.throws(() => findIllustrations(query), new RegExp(`Unknown context "${context}"`))
    } else if (outcome === "no scenes") {
      assert.deepEqual(findIllustrations(query), [], JSON.stringify(query))
    } else {
      const matches = findIllustrations(query)
      assert.deepEqual(matches.map(m => m.name), targetWidth === 64
        ? ["add-note-micro", "first-project-micro"]
        : ["artifacts", "team", "context", "first-project", "chats"])
      for (const { name, reasons } of matches) {
        assert.ok(illustrationGuide[name].contexts.includes("empty"))
        if (text) assert.ok(reasons.includes(`does not match the word "${text}"`))
      }
    }
  }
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
  // unverified: whether the browser refetches a failed external SVG on remount.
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
