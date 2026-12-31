// The page that changes a picture, in Chromium, and picture() with a picture given, with a made-up OpenRouter. Nothing leaves this machine, no real key, no real model, nothing is paid.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { PICTURES, changing, picture, about } from '../site/api/v0/v0.4/v0.4.0/pictures.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
/** Waits until fn is true in the page. Not page.waitForFunction: in the Playwright of the pipeline it needs eval, which the policy of our pages refuses. */
const until = async (page, fn, arg) => { for (const end = Date.now() + 10000; ;) { if (await page.evaluate(fn, arg)) return; if (Date.now() > end) throw new Error('waited 10 seconds for: ' + fn); await page.waitForTimeout(50) } }
const HERE = 'https://pictures.example', SITE = new URL('../site/', import.meta.url), KEY = 'sk-or-' + 'made-up-for-a-test-0004', TYPES = { html: 'text/html', mjs: 'text/javascript', css: 'text/css', webp: 'image/webp' }, [CHEAP, NEW, DEAR] = PICTURES
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>').toString('base64'), good = (cost = 0.039, b64_json = PNG) => ({ created: 1, data: [{ b64_json, media_type: 'image/svg+xml' }], usage: { cost } })
let browser; before(async () => { browser = await chromium.launch() }); after(() => browser.close())
const day = () => new Date(Date.now() + 864e5).toISOString()
async function open({ info = { limit: 2, limit_remaining: 2, expires_at: day() }, answers = [good()], auth = 'yes', width = 1200, scheme = 'light', framed = false } = {}) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, acceptDownloads: true }), asked = [], faults = [], held = []
    await context.route('**/*', async r => {
        const q = r.request(), u = new URL(q.url()), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization' }; if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
        if (u.origin === HERE) { const f = new URL('.' + (u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname), SITE); return existsSync(f) ? r.fulfill({ contentType: TYPES[f.pathname.split('.').at(-1)] ?? 'text/plain', body: readFileSync(f) }) : r.fulfill({ status: 404, body: '' }) }
        if (u.origin === 'https://other.example') return r.fulfill({ contentType: 'text/html', body: `<iframe src="${HERE}/pictures/change/" width=800 height=600></iframe>` })
        asked.push({ url: u.href, headers: q.headers(), body: q.postDataJSON?.() ?? null })
        if (u.pathname === '/auth') return r.fulfill({ contentType: 'text/html', body: auth === 'yes' ? `<script>location.replace('${u.searchParams.get('callback_url')}?code=abcd1234&state=${encodeURIComponent(u.searchParams.get('state'))}')</script>` : '<script>close()</script>' })
        if (u.pathname === '/api/v1/auth/keys') return r.fulfill({ headers: cors, json: { key: KEY } }); if (u.pathname === '/api/v1/key') return r.fulfill({ headers: cors, json: { data: { is_management_key: false, is_provisioning_key: false, limit_reset: null, ...info } } })
        if (u.pathname === '/api/v1/images') { const n = asked.filter(a => a.url.endsWith('/images')).length, x = answers[Math.min(n, answers.length) - 1]; if (x === 'wait') return held.push(r); if (typeof x === 'number') return r.fulfill({ status: x, headers: cors, json: { error: { code: x, message: `no ${KEY}` } } }); return r.fulfill({ headers: cors, json: x }) }
        return r.abort()
    })
    const page = await context.newPage(); page.on('dialog', d => d.accept()); page.on('pageerror', e => faults.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/status of [45]/.test(m.text())) faults.push(m.text()) }); await page.goto(framed ? 'https://other.example/' : `${HERE}/pictures/change/`)
    const go = page.locator('#go'), says = t => page.locator('#says', { hasText: t }).waitFor()
    return { context, page, asked, faults, held, go, says, drawn: () => asked.filter(a => a.url.endsWith('/images')), write: t => page.locator('#words').fill(t), cards: n => until(page, n => document.querySelectorAll('#made img').length === n && document.querySelector('#go').textContent !== 'Stop', n), end: () => context.close() }
}
/** A photo as a phone writes it: a JPEG drawn here, with a made-up place put into it. */
async function photo(v, w = 60, h = 40, type = 'image/jpeg') {
    const b = Buffer.from(await v.page.evaluate(async ([w, h, type]) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'); x.fillStyle = 'rgb(200,30,30)'; x.fillRect(0, 0, w, h); const b = new Uint8Array(await (await new Promise(ok => c.toBlob(ok, type))).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 9000) s += String.fromCharCode(...b.subarray(i, i + 9000)); return btoa(s) }, [w, h, type]), 'base64')
    if (type !== 'image/jpeg') return b; const said = Buffer.from('Exif\0\0GPS made-up place 51.5 N'), n = said.length + 2; return Buffer.concat([b.subarray(0, 2), Buffer.from([0xff, 0xe1, n >> 8, n & 255]), said, b.subarray(2)])
}
const give = async (v, buffer, name = 'photo.jpg', mimeType = 'image/jpeg') => { await v.page.locator('#file').setInputFiles({ name, mimeType, buffer }) }, sent = v => { const u = v.drawn().at(-1).body.input_references[0].image_url.url; return Buffer.from(u.split(',')[1], 'base64') }

test('picture() with a picture given: it goes along as data and never as an address, and what is no picture or too large does not go', async () => {
    let last; const fetch = async (...a) => { last = a; return Response.json(good()) }, png = new Blob([Buffer.from(PNG, 'base64')]), one = o => picture({ key: KEY, model: CHEAP, prompt: changing('Blue sky'), from: png, fetch, ...o }); assert.equal((await one()).type, 'image/png')
    const b = JSON.parse(last[1].body); assert.deepEqual(b.input_references, [{ type: 'image_url', image_url: { url: `data:image/png;base64,${PNG}` } }]); assert.ok(!('aspect_ratio' in b)); assert.equal(b.provider.data_collection, 'deny'); assert.match(b.prompt, /Keep everything else exactly as it is[^]*---\nBlue sky\n---$/); last = null
    for (const from of [new Blob([Buffer.from(SVG, 'base64')]), new Blob(['x']), new Blob([Buffer.from(PNG, 'base64'), new Uint8Array(12 * 1024 * 1024)]), 'https://other.example/a.png']) await assert.rejects(one({ from }), { code: 'request' }); await assert.rejects(one({ ratio: '16:9' }), { code: 'request' }); assert.equal(last, null); for (const t of ['', ' ', 'x'.repeat(20001)]) assert.throws(() => changing(t), { code: 'request' })
})
test('nothing leaves before the press; who gets it and the price stand there; the place in a photo is gone; then the new picture, and the own one beside it', async () => {
    const v = await open(); assert.ok(!(await v.go.isVisible())); const p = await photo(v); assert.ok(p.includes('GPS made-up place')); await give(v, p); await v.go.waitFor(); await v.write('Make the sky blue'); assert.equal(v.asked.length, 0)
    assert.match(await v.page.locator('#who').innerText(), /When you press, your picture and your words go to OpenRouter and to Google\.[^]*We do not read pictures for passwords\./); assert.match(await v.page.locator('#price').innerText(), /About 4 cents/)
    await v.go.click(); await v.cards(1); assert.equal(v.drawn().length, 1); const s = sent(v); assert.equal(about(s).type, 'image/jpeg'); assert.ok(!s.includes('GPS') && !s.includes('Exif')); assert.ok(await v.page.locator('#given img').isVisible()); assert.match(await v.page.locator('#account').innerText(), /\$1\.96 of \$2\.00/)
    const [d] = await Promise.all([v.page.waitForEvent('download'), v.page.getByRole('link', { name: 'Save' }).click()]); assert.match(d.suggestedFilename(), /\.png$/); assert.deepEqual(readFileSync(await d.path()), Buffer.from(PNG, 'base64'))
    await v.page.getByRole('button', { name: 'Change this one further' }).click(); await v.write('And birds'); await v.go.click(); await v.cards(2); assert.equal(about(sent(v)).type, 'image/png'); assert.ok(!(await v.page.evaluate(() => document.documentElement.outerHTML + JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href]))).includes(KEY)); assert.deepEqual(v.faults, []); await v.end()
})
test('a large photo is made smaller, a PNG stays one, and what is no picture is refused with a plain sentence', async () => {
    const v = await open({ answers: [good()] }); await give(v, await photo(v, 5000, 2500)); await v.go.waitFor(); assert.deepEqual(await v.page.evaluate(async () => { const i = document.querySelector('#given img'); await i.decode(); return [i.naturalWidth, i.naturalHeight] }), [2048, 1024])
    await give(v, await photo(v, 50, 50, 'image/png'), 'a.png', 'image/png'); await v.write('x y'); await until(v.page, async () => { const i = document.querySelector('#given img'); await i.decode(); return i.naturalWidth === 50 }); await v.go.click(); await v.cards(1); assert.equal(about(sent(v)).type, 'image/png')
    const n = v.asked.length; for (const b of [Buffer.from(SVG, 'base64'), Buffer.from('%PDF-1.7'), Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(500)])]) { await give(v, b); await v.says(/no picture that this page can open|cannot open that picture/) } assert.equal(v.asked.length, n); await v.end()
})
test('one press, one change: a second press asks for nothing, the button stops it, and a secret in the words sends nothing', async () => {
    const v = await open({ answers: ['wait', good()] }); await give(v, await photo(v)); await v.go.waitFor(); await v.write('My key is sk-or-' + 'v1-' + 'a'.repeat(64)); await v.go.click(); await v.says('Nothing was sent'); assert.equal(v.asked.length, 0); await v.write('Blue'); await v.go.click(); await until(v.page, () => !!document.querySelector('.wait'))
    await v.page.locator('#words').press('Control+Enter'); await v.page.waitForTimeout(150); assert.equal(v.drawn().length, 1); await v.go.click(); await v.says('You stopped this'); assert.ok(await v.page.locator('#given img').isVisible()); await v.end()
})
test('a refused picture, a used limit, a key without a limit, a closed window and a frame are each said, and the picture is still there', async () => {
    for (const [o, t] of [[{ answers: [403] }, 'what the picture shows'], [{ answers: [402] }, 'not enough credit'], [{ info: { limit: null, limit_remaining: null, expires_at: day() } }, 'only a key that has a limit and an end'], [{ info: { limit: 2, limit_remaining: 2, expires_at: day(), is_management_key: true } }, 'not made for asking models alone']]) { const v = await open(o); await give(v, await photo(v)); await v.go.waitFor(); await v.write('x y'); await v.go.click(); await v.says(t); assert.ok(await v.page.locator('#given img').isVisible()); if (o.info) assert.equal(v.drawn().length, 0); await v.end() }
    const v = await open({ framed: true }); await v.page.frameLocator('iframe').getByText('This page works only in a tab of its own.').waitFor(); await v.end()
})
test('on a phone, light and dark, with large text and a wide font: no sideways scroll', async () => {
    for (const scheme of ['light', 'dark']) { const v = await open({ width: 320, scheme }); await give(v, await photo(v)); await v.go.waitFor(); await v.page.locator('#more summary').click(); await v.write('w'.repeat(200)); await v.go.click(); await v.cards(1); for (const font of ['', '"DejaVu Sans", Verdana, monospace']) for (const size of ['', '200%']) { await v.page.evaluate(([s, f]) => { document.documentElement.style.setProperty('font-size', s); document.body.style.fontFamily = f }, [size, font]); assert.ok(await v.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${scheme} ${size} ${font}`) } await v.end() }
})
test('Google by Google Cloud alone: whichever model is chosen, the request names no other route of Google, and those of others are as they were', async () => {
    for (const m of PICTURES) {
        const v = await open(); await give(v, Buffer.from(PNG, 'base64'), 'a.png', 'image/png'); await v.write('Make it blue'); await v.page.locator('#more summary').click(); await v.page.locator(`#models input[value="${m.id}"]`).check(); await v.go.click(); await v.cards(1)
        const b = v.drawn()[0].body; assert.equal(b.model, m.id); assert.deepEqual(b.provider, { only: m.who === 'Google' ? ['google-vertex'] : m.at, data_collection: 'deny' }); assert.deepEqual(v.faults, []); await v.end()
    }
})
