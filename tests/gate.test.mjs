// The gate of this address. The key of a person is on one of its pages, so no page here may be looser than that one (cl-1.security.semgrep, 31 December 2026). A failing test stops the deploy. Nothing to install.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, lstatSync, cpSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { API, at, versions, filesOf, manifest, latest, list, sha } from '../tools/release.mjs'
const SITE = new URL('../site/', import.meta.url), read = f => readFileSync(new URL(f, SITE), 'utf8'), files = readdirSync(SITE, { recursive: true }).map(String).filter(f => !lstatSync(new URL(f, SITE)).isDirectory()).sort()
const STILL = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'", ASKS = STILL.replace("img-src 'self'", 'connect-src https://openrouter.ai'), DRAWS = STILL.replace("img-src 'self'", "img-src 'self' blob:; connect-src https://openrouter.ai")
const SCRIPTS = { 'pictures/change/index.html': ['/pictures/change/change.mjs'], 'pictures/index.html': ['/pictures/pictures.mjs'], 'chat/index.html': ['/chat/chat.mjs'], 'chat/back/index.html': ['/api/v0/v0.4/v0.4.0/back.mjs'] }          // every other page has none. A new one is added here, and read by security
const CODE = ['chat/chat.mjs', 'pictures/pictures.mjs', 'pictures/change/change.mjs', 'pictures/note.mjs'], API_FILE = /^api\/(?:v(\d+)\/v\1\.(\d+)\/v\1\.\2\.\d+|latest)\/(?:[\w-]+\/)*[\w-]+\.mjs$/
/** What a page may be. Gives the faults. */
export function page(f, t) {
    const bad = [], first = /<head>\s*<meta charset="utf-8">\s*<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(t)
    if (first?.[1] !== ({ 'chat/index.html': ASKS, 'pictures/index.html': DRAWS, 'pictures/change/index.html': DRAWS }[f] ?? STILL)) bad.push('the policy is another one, or not at the top'); if ((t.match(/http-equiv/gi) ?? []).length !== 1) bad.push('a second http-equiv')
    const scripts = t.match(/<script\b[^>]*>/gi) ?? [], want = (SCRIPTS[f] ?? []).map(s => `<script type="module" src="${s}">`); if (JSON.stringify(scripts) !== JSON.stringify(want)) bad.push('another script than the list says')
    if (/<(?:iframe|frame|object|embed|base|form|style)\b/i.test(t) || /<[^>]+\s(?:on[a-z]+|style|srcdoc)\s*=/i.test(t) || /(?:href|src)\s*=\s*["']?\s*(?:javascript|data):/i.test(t)) bad.push('something that belongs in no page here')
    if (/<link\b[^>]*rel="(?:stylesheet|manifest|modulepreload|preload)"[^>]*href="(?!\/[^/])/i.test(t)) bad.push('something loaded from elsewhere'); return bad
}
const NEVER = [[/serviceWorker|SharedWorker|\bnew Worker\b|importScripts/, 'a worker'], [/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\b|Function\(|createPolicy/, 'markup or code from a string'], [/localStorage|sessionStorage|indexedDB|document\.cookie|\bcaches\b|console\./, 'keeps or tells something'], [/(?<!way\.)postMessage\(/, 'speaks with another window'], [/XMLHttpRequest|WebSocket|EventSource|sendBeacon|\bimport\(/, 'another way out']]
/** What a module of the API may ask for: another one of its own version, also in a folder, and never one of another version. */
const beside = f => ({ test: a => /^\.{1,2}\/[\w./-]+\.mjs$/.test(a) && new URL(a, `https://x/${f}`).pathname.startsWith(`/${f.split('/').slice(0, 4).join('/')}/`) })
/** What a script may be. */
export function script(f, t) {
    const bad = NEVER.filter(([r]) => r.test(t)).map(([, w]) => w)
    for (const [a] of t.matchAll(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]+[^\s"'`<)]*/g)) if (!/^https:\/\/openrouter\.ai(?:[/;:]|$)/.test(a) && !(['pictures/pictures.mjs', 'pictures/change/change.mjs'].includes(f) && a === 'https://send.sgit.ai/send/')) bad.push(`another address: ${a}`)
    for (const [, a] of t.matchAll(/(?:^|\n)(?:import|export)[^'"\n]*from '([^']+)'/g)) if (!(f.startsWith('api/v') ? beside(f) : /^\/api\/v(\d+)\/v\1\.(\d+)\/v\1\.\2\.\d+\/[\w-]+\.mjs$/).test(a) && !CODE.includes(a.slice(1))) bad.push(`not one pinned version: ${a}`); return bad
}
test('each page has the strict policy, and only the scripts on the list', () => { const pages = files.filter(f => /\.html?$/.test(f)); assert.ok(pages.length >= 8); for (const f of pages) assert.deepEqual(page(f, read(f)), [], f); for (const f of Object.keys(SCRIPTS)) assert.ok(pages.includes(f)) })
test('only scripts that are on the list are published, and each is clean', () => { for (const f of files) { assert.ok(!/\.(?:js|cjs|wasm|svgz?|xht(?:ml)?|xml|mht(?:ml)?|pdf|swf)$/i.test(f), `${f}: this kind of file is not published here`); if (f.endsWith('.mjs')) { assert.ok(CODE.includes(f) || API_FILE.test(f), `${f}: not on the list`); assert.deepEqual(script(f, read(f)), [], f) } assert.ok(!lstatSync(new URL(f, SITE)).isSymbolicLink(), f) } })
test('the gate finds what it is for', () => {
    const good = read('index.html'), chat = read('chat/index.html'); assert.deepEqual(page('index.html', good), [])
    for (const [a, b] of [["script-src 'self'", "script-src 'self' 'unsafe-inline'"], ["'none'; script", "'self'; script"], ['</body>', '<script>1</script></body>'], ['</body>', '<script src="https://other.example/a.js"></script></body>'], ['</body>', '<script type="module" src="/chat/chat.mjs"></script></body>'], ['</body>', '<iframe src="/chat/"></iframe></body>'], ['<body>', '<body onload="x()">'], ['<main', '<main style="x"'], ['</body>', '<a href="javascript:x()">x</a></body>'], ['<title>', '<meta http-equiv="refresh" content="0"><title>'], ['<title>', '<link rel="stylesheet" href="https://other.example/a.css"><title>'], ['<title>', '<base href="/x/"><title>']]) { assert.ok(good.includes(a), a); assert.notDeepEqual(page('index.html', good.replace(a, () => b)), [], b) }
    assert.notDeepEqual(page('index.html', chat), []); for (const t of ["navigator.serviceWorker.register('/x.mjs')", 'x.innerHTML = y', "localStorage.setItem('k', key)", "fetch('https://other.example/')", "\nimport { x } from '/api/latest/openrouter.mjs'", "\nimport x from 'https://openrouter.ai/x.mjs'", "import('/x.mjs')", 'parent.postMessage(key)']) assert.notDeepEqual(script('chat/chat.mjs', t), [], t)
})
test('each version is what its manifest says, and latest is the newest', () => {
    for (const f of files.filter(f => f.startsWith('api/') && !['api/index.html', 'api/releases.json'].includes(f))) assert.ok(f.startsWith('api/latest/') || versions().some(v => f.startsWith(`api/${at(v)}/`)), `${f}: in no version`)
    for (const v of versions()) { const m = JSON.parse(readFileSync(new URL(`${at(v)}/manifest.json`, API))); assert.deepEqual(m, manifest(v, m.date), v); assert.ok(readFileSync(new URL(`${at(v)}/openrouter-api.mjs`, API), 'utf8').includes(`VERSION = '${v}'`), v) }
    const want = latest(); assert.deepEqual(filesOf('latest').concat('manifest.json').sort(), Object.keys(want).sort()); for (const [f, t] of Object.entries(want)) assert.equal(readFileSync(new URL(`latest/${f}`, API), 'utf8'), t, f); assert.equal(readFileSync(new URL('releases.json', API), 'utf8'), list())
    assert.equal(sha(readFileSync(new URL('v0/v0.1/v0.1.0/openrouter.mjs', API))), '4efef6f74734e8d7c8248568475cfcb74b443236b25287107498cb94c6f2366d', 'Site__Tool__LLM a851c4d')
})
test('a published version was never changed', t => {
    const git = (...a) => execFileSync('git', a, { cwd: new URL('..', import.meta.url), encoding: 'utf8' }).trim(); if (git('rev-parse', '--is-shallow-repository') === 'true') { if (process.env.CI) assert.fail('the whole history is needed'); return t.skip('no whole history here') }
    for (const v of versions()) { const path = `site/api/${at(v)}`, born = git('log', '--diff-filter=A', '--format=%H', '--', `${path}/manifest.json`).split('\n').at(-1); if (born) assert.equal(git('diff', '--name-only', born, '--', path), '', `${v} changed after ${born.slice(0, 7)}`) }
})
test('unfit: which key a page may take', async () => {
    const { unfit, keyInfo } = await import('../site/api/v0/v0.4/v0.4.0/openrouter.mjs'), now = Date.parse('2026-12-31T12:00:00Z'), at = d => new Date(now + d * 864e5).toISOString(), ok = { limit: 1, ends: at(1), resets: null, use: true }, given = { most: 5, days: 7, now }
    for (const [x, o, want] of [[{}, { now }, null], [{}, given, null], [{ limit: 5, ends: at(7) }, given, null], [{ use: false }, { now }, 'use'], [{ use: undefined }, { now }, 'use'], [{ limit: null }, { now }, 'limit'], [{ limit: 0 }, { now }, 'limit'], [{ ends: null }, { now }, 'end'], [{ ends: at(-1) }, { now }, 'end'], [{ limit: 50, ends: at(90), resets: 'daily' }, { now }, null], [{ resets: 'daily' }, given, 'renews'], [{ resets: undefined }, given, 'renews'], [{ limit: 5.01 }, given, 'much'], [{ ends: at(8) }, given, 'long']]) assert.equal(unfit({ ...ok, ...x }, o), want, JSON.stringify(x))
    for (const x of [null, undefined, 'x', []]) assert.equal(unfit(x), 'unknown')
    const said = async d => (await keyInfo({ key: 'made-up', fetch: async () => new Response(JSON.stringify({ data: d })) })).use; assert.deepEqual([await said({ is_management_key: false }), await said({ is_management_key: false, is_provisioning_key: false }), await said({ is_management_key: true }), await said({ is_management_key: false, is_provisioning_key: true }), await said({}), await said({ is_management_key: 'false' })], [true, true, false, false, false, false])
})
test('a version may have folders: latest hands them on, and a module never asks for another version', async () => {
    const f = 'api/v0/v0.4/v0.4.0/deep/x.mjs'; assert.ok(API_FILE.test(f)); assert.deepEqual(script(f, "\nimport { HOST } from '../openrouter.mjs'"), []); for (const a of ['../../v0.3.0/openrouter.mjs', '../../../v0.3/v0.3.0/openrouter.mjs', '/api/latest/openrouter.mjs', 'https://openrouter.ai/x.mjs']) assert.notDeepEqual(script(f, `\nimport { HOST } from '${a}'`), [], a)
    const copy = mkdtempSync(join(tmpdir(), 'openrouter-api-')); for (const d of ['tools', 'site/api']) cpSync(new URL(`../${d}`, import.meta.url), join(copy, d), { recursive: true }); writeFileSync(join(copy, 'package.json'), '{"type":"module"}')
    const v = join(copy, 'site/api/v0/v0.99/v0.99.0'); mkdirSync(join(v, 'deep'), { recursive: true }); writeFileSync(join(v, 'deep/x.mjs'), 'export const x = 1\n'); const r = await import(pathToFileURL(join(copy, 'tools/release.mjs'))); assert.deepEqual(Object.keys(r.manifest('v0.99.0', '2026-12-31').entries), ['deep/x.mjs'])
    writeFileSync(join(v, 'manifest.json'), JSON.stringify(r.manifest('v0.99.0', '2026-12-31'))); r.publish(); assert.match(readFileSync(join(copy, 'site/api/latest/deep/x.mjs'), 'utf8'), /export \* from '\/api\/v0\/v0\.99\/v0\.99\.0\/deep\/x\.mjs'/)
})
