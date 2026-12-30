import { live } from '../scripts/live-test.mjs'
import { register } from 'node:module'
import { readFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ChildProcess } from 'node:child_process'
const real = process.env.RDK_REAL_DSH === '1'
if (!real) register('./peers.mjs', import.meta.url)
const plugin = await import('../lib/index.js')
const pkg = JSON.parse(readFileSync('package.json'))
const patch = readFileSync(pkg.dsh.bundle.patch, 'utf8')
test('Cordis patch, peer declarations, defaults and exports', async () => {
  assert.equal(plugin.name, 'dsh-plugin-rdk')
  assert.deepEqual(plugin.inject, ['tools', 'systemPrompt'])
  assert.equal(pkg.name, plugin.name)
  assert.equal(pkg.exports['.'], './lib/index.js')
  assert.equal(pkg.exports['./cordis.patch.yml'], pkg.dsh.bundle.patch)
  assert.deepEqual(
    Object.keys(pkg.peerDependencies).sort(),
    ['cordis', 'dsh-system-prompt', 'dsh-tools', 'schemastery'].map((n) => '@deepseek-ai/' + n),
  )
  assert.match(patch, /^- insert:\s+- id: dsh-plugin-rdk\s+name: dsh-plugin-rdk\s*$/)
  if (real) {
    const parsed = (await import('yaml')).parse(patch)
    assert.equal(parsed[0].insert[0].name, plugin.name)
    assert((await import('@deepseek-ai/dsh-system-prompt')).SystemPrompt)
  }
  const defaults = plugin.Config({})
  assert.equal(defaults.allowFlash, false)
  assert.equal(defaults.knowledgeUrl, 'https://rdk.d-robotics.cc/mcp')
  assert.equal(defaults.commandTimeoutMs, 90000)
})
async function load(config) {
  const calls = new Map(),
    sections = []
  const tools = {
    register(t) {
      assert(!calls.has(t.name))
      calls.set(t.name, t)
    },
  }
  const systemPrompt = {
    section(s) {
      sections.push(s)
    },
  }
  let dispose
  if (real) {
    const { Context } = await import('@deepseek-ai/cordis')
    const ctx = new Context()
    ctx.provide('tools', tools)
    ctx.provide('systemPrompt', systemPrompt)
    const fiber = ctx.plugin(plugin, config)
    for (let i = 0; i < 80 && !sections.length; i++) await wait(25)
    dispose = () => fiber.dispose()
  } else
    plugin.apply(
      {
        tools,
        systemPrompt,
        on(event, fn) {
          assert.equal(event, 'dispose')
          dispose = fn
        },
      },
      config,
    )
  assert.equal(calls.size, 18)
  assert.equal([...calls.keys()].filter((n) => n.startsWith('rdk_kb_')).length, 7)
  assert.match(sections[0].text(), /二次确认/)
  const run = async (name, args = {}) => JSON.parse((await calls.get(name).execute(args, {})).text)
  return { run, dispose }
}
test(
  (real ? 'Real Cordis + defineTool' : 'Injected peers') +
    ' registers 11+7, injects guidance and enforces flash policy',
  async () => {
    const service = await load({})
    try {
      assert.equal(
        (
          await service.run('rdk_flash_write_image', {
            target_disk: '/',
            sha256: '0'.repeat(64),
            image_url_or_path: 'unopened',
            dry_run: true,
          })
        ).code,
        'ERR_HIGH_RISK_BLOCKED',
      )
    } finally {
      await service.dispose()
    }
  },
)
test('Lazy stdio, system disk and clean dispose', async (t) => {
  const children = []
  const start = ChildProcess.prototype.spawn
  t.mock.method(ChildProcess.prototype, 'spawn', function (options) {
    children.push(this)
    return start.call(this, options)
  })
  const service = await load({ allowFlash: true })
  try {
    assert.equal(children.length, 0)
    assert.deepEqual(await service.run('rdk_discover_devices', { channels: ['profiles'] }), {
      profiles: [],
    })
    const result = await service.run('rdk_flash_write_image', {
      image_url_or_path: 'unopened',
      sha256: '0'.repeat(64),
      target_disk: process.platform === 'darwin' ? '/dev/disk0' : '/',
      dry_run: true,
    })
    assert.equal(result.code, 'ERR_SYSTEM_DISK_BLOCKED')
    assert.equal(children.length, 1)
  } finally {
    await service.dispose()
  }
  for (let i = 0; i < 80 && children[0]?.exitCode === null; i++) await wait(50)
  assert.equal(children[0].exitCode, 0)
  await assert.rejects(service.run('rdk_discover_devices', { channels: [] }), /disposed/)
})

test('Configured knowledge URL and live get_status', (t) => live(t, async () => {
  const original = globalThis.fetch
  const endpoint = 'https://rdk.d-robotics.cc/mcp?client=rdk'
  let requests = 0
  globalThis.fetch = (url, init) => {
    assert.equal(String(url), endpoint)
    requests++
    return original(url, init)
  }
  const service = await load({ knowledgeUrl: endpoint })
  try {
    assert.equal((await service.run('rdk_kb_get_status')).version, '0.4.1')
    assert(requests >= 4)
  } finally {
    globalThis.fetch = original
    await service.dispose()
  }
}))
