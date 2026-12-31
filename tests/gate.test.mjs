// The gate of this address. The key of a person is on one of its pages, so no page here may be looser than that one (cl-1.security.semgrep, 31 December 2026). A failing test stops the deploy. Nothing to install.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { API, at, versions, filesOf, manifest, latest, list, sha } from '../tools/release.mjs'
const SITE = new URL('../site/', import.meta.url), read = f => readFileSync(new URL(f, SITE), 'utf8'), files = readdirSync(SITE, { recursive: true }).map(String).filter(f => !lstatSync(new URL(f, SITE)).isDirectory()).sort()
const STILL = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'", ASKS = STILL.replace("img-src 'self'", 'connect-src https://openrouter.ai'), DRAWS = STILL.replace("img-src 'self'", "img-src 'self' blob:; connect-src https://openrouter.ai")
const SCRIPTS = { 'pictures/change/index.html': ['/pictures/change/change.mjs'], 'pictures/index.html': ['/pictures/pictures.mjs'], 'chat/index.html': ['/chat/chat.mjs'], 'chat/back/index.html': ['/api/v0/v0.1/v0.1.0/back.mjs'] }          // every other page has none. A new one is added here, and read by security
const CODE = ['chat/chat.mjs', 'pictures/pictures.mjs', 'pictures/change/change.mjs', 'pictures/note.mjs'], API_FILE = /^api\/(?:v(\d+)\/v\1\.(\d+)\/v\1\.\2\.\d+|latest)\/[\w-]+\.mjs$/
/** What a page may be. Gives the faults. */
export function page(f, t) {
    const bad = [], first = /<head>\s*<meta charset="utf-8">\s*<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(t)
    if (first?.[1] !== ({ 'chat/index.html': ASKS, 'pictures/index.html': DRAWS, 'pictures/change/index.html': DRAWS }[f] ?? STILL)) bad.push('the policy is another one, or not at the top'); if ((t.match(/http-equiv/gi) ?? []).length !== 1) bad.push('a second http-equiv')
    const scripts = t.match(/<script\b[^>]*>/gi) ?? [], want = (SCRIPTS[f] ?? []).map(s => `<script type="module" src="${s}">`); if (JSON.stringify(scripts) !== JSON.stringify(want)) bad.push('another script than the list says')
    if (/<(?:iframe|frame|object|embed|base|form|style)\b/i.test(t) || /<[^>]+\s(?:on[a-z]+|style|srcdoc)\s*=/i.test(t) || /(?:href|src)\s*=\s*["']?\s*(?:javascript|data):/i.test(t)) bad.push('something that belongs in no page here')
    if (/<link\b[^>]*rel="(?:stylesheet|manifest|modulepreload|preload)"[^>]*href="(?!\/[^/])/i.test(t)) bad.push('something loaded from elsewhere'); return bad
}
const NEVER = [[/serviceWorker|SharedWorker|\bnew Worker\b|importScripts/, 'a worker'], [/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\b|Function\(|createPolicy/, 'markup or code from a string'], [/localStorage|sessionStorage|indexedDB|document\.cookie|\bcaches\b|console\./, 'keeps or tells something'], [/(?<!way\.)postMessage\(/, 'speaks with another window'], [/XMLHttpRequest|WebSocket|EventSource|sendBeacon|\bimport\(/, 'another way out']]
/** What a script may be. */
export function script(f, t) {
    const bad = NEVER.filter(([r]) => r.test(t)).map(([, w]) => w)
    for (const [a] of t.matchAll(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]+[^\s"'`<)]*/g)) if (!/^https:\/\/openrouter\.ai(?:[/;:]|$)/.test(a) && !(['pictures/pictures.mjs', 'pictures/change/change.mjs'].includes(f) && a === 'https://send.sgit.ai/send/')) bad.push(`another address: ${a}`)
    for (const [, a] of t.matchAll(/(?:^|\n)(?:import|export)[^'"\n]*from '([^']+)'/g)) if (!(f.startsWith('api/v') ? /^\.\/[\w-]+\.mjs$/ : /^\/api\/v(\d+)\/v\1\.(\d+)\/v\1\.\2\.\d+\/[\w-]+\.mjs$/).test(a) && !CODE.includes(a.slice(1))) bad.push(`not one pinned version: ${a}`); return bad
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
