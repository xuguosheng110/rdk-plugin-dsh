import test from 'node:test'
import { live } from './live-test.mjs'
import assert from 'node:assert/strict'
import { readFileSync as read, existsSync } from 'node:fs'

import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { Stdio } from '../lib/stdio.mjs'
const json = (file) => JSON.parse(read(file, 'utf8'))
const core = json('CORE.json')
const remote = 'https://rdk.d-robotics.cc/mcp'
const skills = ['connect', 'dev', 'flash', 'first-run']
const exp = [
  'discover_devices',
  'serial_exec',
  'wifi_configure',
  'flash_list_targets',
  'flash_write_image',
  'ssh_connect',
  'ssh_exec',
  'sync_files',
  'port_forward',
  'device_metrics',
  'first_run',
].map((x) => 'rdk_' + x)
const kb = [
  'get_status',
  'list_manuals',
  'list_toc',
  'search_docs',
  'get_page',
  'search_skills',
  'get_skill',
]
const entry = resolve(core.entry)
const endpoint = remote
test('Pinned byte-for-byte core and notices', () => {
  assert.equal(core.version, json('package.json').version)
  assert.equal(core.commit, 'abbe16a40b1f9e6bae07c3a058d18ea95e18d9e2')
  assert.equal(core.sha256, 'ee2a9e8ed0d52440ba8775c38b06d2694563cff736f9eb919e3bed26dd291dd0')
  for (const [file, source, expected] of [
    [entry, core.source, core.sha256],
    ['THIRD_PARTY_NOTICES.md', 'THIRD_PARTY_NOTICES.md', core.noticesSha256],
  ]) {
    const data = read(file)
    assert.equal(createHash('sha256').update(data).digest('hex'), expected)
    const sibling = resolve('../rdk-hardware-mcp', source)
    if (existsSync(sibling)) assert(data.equals(read(sibling)))
  }
})
test('License, safety documentation and four workflows', () => {
  assert.match(read('LICENSE', 'utf8'), /MIT License/)
  for (const file of ['README.md', 'SECURITY.md', 'scripts/sync-core.mjs'])
    assert(read(file).length > 100)
  for (const s of skills) {
    const dir = 'skills/rdk-' + s
    const main = read(dir + '/SKILL.md', 'utf8')
    assert(main.startsWith('---\nname: rdk-' + s + '\ndescription: '))
  }
})
test('Configured stdio initialize, eleven tools, read-only call and system disk rejection', async () => {
  const client = new Stdio(entry, 12000)
  try {
    const info = await client.start()
    assert.equal(info.serverInfo.name, 'rdk-hardware-mcp')
    assert.equal(info.serverInfo.version, core.version)
    assert.equal(info.protocolVersion, '2025-03-26')
    const { tools } = await client.request('tools/list', {})
    assert.deepEqual(tools.map((t) => t.name).sort(), exp.sort())
    assert.deepEqual(
      (await client.call('rdk_discover_devices', { channels: ['profiles'] })).structuredContent,
      { profiles: [] },
    )
    const r = await client.call('rdk_flash_write_image', {
      target_disk:
        process.platform === 'darwin' ? '/dev/disk0' : process.platform === 'win32' ? 'C:' : '/',
      image_url_or_path: 'never-open',
      sha256: '0'.repeat(64),
      dry_run: true,
    })
    assert.equal(r.structuredContent.code, 'ERR_SYSTEM_DISK_BLOCKED')
  } finally {
    await client.dispose()
  }
  assert.equal(client.child.exitCode, 0)
})
test('Live knowledge HTTP v0.4.1 and seven read-only tools', (t) => live(t, async () => {
  const { knowledge } = await import(pathToFileURL(entry))
  const k = await knowledge((_, opts) => fetch(endpoint, opts))
  assert.equal(k.info.serverInfo.version, '0.4.1')
  assert.deepEqual(k.tools.map((t) => t.name).sort(), kb.sort())
  const result = await k.get_status()
  assert.equal((result.structuredContent ?? JSON.parse(result.content[0].text)).version, '0.4.1')
}))
