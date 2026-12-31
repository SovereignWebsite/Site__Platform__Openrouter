#!/usr/bin/env node
/* release.mjs: the versions of the API, as folders that are never edited after they are published. After tools/release.py of api.send.sgit.ai, by cl-1.send.dev.
 *   node tools/release.mjs cut v0.1.0    writes site/api/v0/v0.1/v0.1.0/manifest.json (SHA-256 of each file), site/api/latest/ and site/api/releases.json
 * A version may have folders. Before a release: npm test
 * latest/ has no copies: each file is one line that hands on the module of the newest version, so that a page never mixes two. tests/gate.test.mjs checks all of it. */
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs'
export const API = new URL('../site/api/', import.meta.url), sha = b => createHash('sha256').update(b).digest('hex')
/** The folder of a version: v0.1.0 is in v0/v0.1/v0.1.0 (Dinis Cruz, 31 December 2026). */
export const at = v => { const [a, b] = v.split('.'); return `${a}/${a}.${b}/${v}` }
const inside = (d, r) => readdirSync(new URL(d, API)).filter(x => r.test(x))
export const versions = () => inside('', /^v\d+$/).flatMap(a => inside(`${a}/`, /^v\d+\.\d+$/).flatMap(b => inside(`${a}/${b}/`, /^v\d+\.\d+\.\d+$/))).sort((a, b) => { const [x, y] = [a, b].map(v => v.slice(1).split('.').map(Number)); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2] })
export const filesOf = v => readdirSync(new URL(`${v === 'latest' ? v : at(v)}/`, API), { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => `${e.parentPath}/${e.name}`.slice(fileURLToPath(new URL(`${v === 'latest' ? v : at(v)}/`, API)).length).replace(/^\//, '')).filter(f => f !== 'manifest.json').sort()
export function manifest(v, date) { return { release: v, date, note: 'Never edited after publishing: a change is the next version.', entries: Object.fromEntries(filesOf(v).map(f => { const b = readFileSync(new URL(`${at(v)}/${f}`, API)); return [f, { bytes: b.length, sha256: sha(b) }] })) } }
/** What latest/ must be, for the newest version: { file: text }. */
export function latest() {
    const v = versions()[0], m = JSON.parse(readFileSync(new URL(`${at(v)}/manifest.json`, API))), out = { 'manifest.json': JSON.stringify({ latest: true, base: `/api/${at(v)}/`, ...m }, null, 2) + '\n' }
    for (const f of filesOf(v).filter(f => f.endsWith('.mjs'))) { const t = readFileSync(new URL(`${at(v)}/${f}`, API), 'utf8'); if (/^export default\b/m.test(t)) throw new Error(`${f}: a default export cannot be handed on`); out[f] = `/* ${f}, the newest version: now ${v}. A page that touches a key uses the address of one version. */\n${/^export\b/m.test(t) ? 'export * from' : 'import'} '/api/${at(v)}/${f}'\n` }
    return out
}
export const list = () => JSON.stringify({ current: versions()[0], releases: versions().map(v => ({ release: v, base: `/api/${at(v)}/` })) }, null, 2) + '\n'
/** Writes latest/, with its folders, and releases.json. */
export function publish() { for (const [f, t] of Object.entries(latest())) { const to = new URL(`latest/${f}`, API); mkdirSync(new URL('./', to), { recursive: true }); writeFileSync(to, t) } writeFileSync(new URL('releases.json', API), list()) }
if (process.argv[1] === new URL(import.meta.url).pathname) {
    const [, , what, v] = process.argv; if (what !== 'cut' || !versions().includes(v)) { console.error('node tools/release.mjs cut v0.1.0'); process.exit(1) }
    const file = new URL(`${at(v)}/manifest.json`, API); if (existsSync(file) && !process.argv.includes('--again')) { console.error(`${v} is cut already. A change is the next version. (--again: only before it was ever published)`); process.exit(1) }
    writeFileSync(file, JSON.stringify(manifest(v, new Date().toISOString().slice(0, 10)), null, 2) + '\n'); rmSync(new URL('latest/', API), { recursive: true, force: true }); mkdirSync(new URL('latest/', API)); publish(); console.log(`cut ${v}`)
}
