// Run with: node --test tests/*.test.js
const test = require("node:test")
const assert = require("node:assert")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")

// PomoModel.js is a QML library; node cannot parse its ".pragma" line.
const Pomo = {}
vm.createContext(Pomo)
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "PomoModel.js"), "utf8")
  .replace(/^\.pragma library$/m, ""), Pomo)

// Arrays made inside the vm have another Array prototype.
const plain = v => JSON.parse(JSON.stringify(v))
const KEYS = ["warnBeforeABreak", "warnBeforeFocus"]

test("warnings are off by default", () => {
  for (const k of KEYS) assert.deepStrictEqual(plain(Pomo.config(null)[k]), [])
})

test("warnings accept an array, a comma-separated string or one number", () => {
  for (const k of KEYS) {
    const read = v => plain(Pomo.config({ [k]: v })[k])
    assert.deepStrictEqual(read([10, 300, 60]), [300, 60, 10])
    assert.deepStrictEqual(read("300, 120,60,10"), [300, 120, 60, 10])
    assert.deepStrictEqual(read(10), [10])
  }
})

test("junk, non-positive values and duplicates are dropped", () => {
  const got = Pomo.config({ warnBeforeABreak: ["x", "", 0, -5, null, 60, "60", 0.4] })
  assert.deepStrictEqual(plain(got.warnBeforeABreak), [60])
})

test("a warning is due only on the tick that crosses it", () => {
  const list = [300, 60]
  assert.strictEqual(Pomo.dueWarning(300400, 299900, list), 300)
  assert.strictEqual(Pomo.dueWarning(299900, 299400, list), 0)
  assert.strictEqual(Pomo.dueWarning(60000, 59500, list), 0) // resumed on the threshold
})

test("a block no longer than the threshold does not warn at its start", () => {
  assert.strictEqual(Pomo.dueWarning(300000, 299500, [300, 600]), 0)
})

test("jumping over several thresholds gives one warning, the nearest", () => {
  assert.strictEqual(Pomo.dueWarning(400000, 30000, [300, 120, 60, 10]), 60)
})

test("time left reads in minutes and seconds", () => {
  assert.strictEqual(Pomo.durationLabel(299600), "5 min")
  assert.strictEqual(Pomo.durationLabel(9800), "10 sec")
  assert.strictEqual(Pomo.durationLabel(89700), "1 min 30 sec")
})

// Installed plugins get a restricted `shell` with barConfig and no shellConfig.
test("settings are found through both the host shell and the plugin facade", () => {
  const entry = { id: "x", dnd: false }
  const bar = { layout: { right: [entry] } }
  for (const shell of [{ shellConfig: { bar } }, { barConfig: bar }])
    assert.strictEqual(Pomo.findEntry(Pomo.shellConfigOf(shell), "x"), entry)
  assert.strictEqual(Pomo.shellConfigOf(null), null)
})
