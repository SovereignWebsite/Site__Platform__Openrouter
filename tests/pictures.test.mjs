// The picture page in Chromium, and picture() itself, with a made-up OpenRouter. Nothing leaves this machine, no real key, no real model, nothing is paid.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { PICTURES, KINDS, SHAPES, wording, picture, about } from '../site/api/v0/v0.4/v0.4.0/pictures.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
/** Waits until fn is true in the page. Not page.waitForFunction: in the Playwright of the pipeline it needs eval, which the policy of our pages refuses. */
const until = async (page, fn, arg) => { for (const end = Date.now() + 10000; ;) { if (await page.evaluate(fn, arg)) return; if (Date.now() > end) throw new Error('waited 10 seconds for: ' + fn); await page.waitForTimeout(50) } }
const HERE = 'https://pictures.example', SITE = new URL('../site/', import.meta.url), KEY = 'sk-or-' + 'made-up-for-a-test-0002', TYPES = { html: 'text/html', mjs: 'text/javascript', css: 'text/css', webp: 'image/webp' }, [CHEAP, NEW, DEAR] = PICTURES
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>').toString('base64'), good = (cost = 0.039, b64_json = PNG) => ({ created: 1, data: [{ b64_json, media_type: 'image/svg+xml' }], usage: { cost } })
let browser; before(async () => { browser = await chromium.launch() }); after(() => browser.close())
const day = () => new Date(Date.now() + 864e5).toISOString()
async function open({ info = { limit: 2, limit_remaining: 2, expires_at: day() }, answers = [good()], auth = 'yes', width = 1200, scheme = 'light', framed = false } = {}) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, acceptDownloads: true }), asked = [], faults = [], held = []
    await context.route('**/*', async r => {
        const q = r.request(), u = new URL(q.url()), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization' }; if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
        if (u.origin === HERE) { const f = new URL('.' + (u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname), SITE); return existsSync(f) ? r.fulfill({ contentType: TYPES[f.pathname.split('.').at(-1)] ?? 'text/plain', body: readFileSync(f) }) : r.fulfill({ status: 404, body: '' }) }
        if (u.origin === 'https://other.example') return r.fulfill({ contentType: 'text/html', body: `<iframe src="${HERE}/pictures/" width=800 height=600></iframe>` })
        asked.push({ url: u.href, headers: q.headers(), body: q.postDataJSON?.() ?? null })
        if (u.pathname === '/auth') return r.fulfill({ contentType: 'text/html', body: auth === 'yes' ? `<script>location.replace('${u.searchParams.get('callback_url')}?code=abcd1234&state=${encodeURIComponent(u.searchParams.get('state'))}')</script>` : '<script>close()</script>' })
        if (u.pathname === '/api/v1/auth/keys') return r.fulfill({ headers: cors, json: { key: KEY } }); if (u.pathname === '/api/v1/key') return r.fulfill({ headers: cors, json: { data: { is_management_key: false, is_provisioning_key: false, limit_reset: null, ...info } } })
        if (u.pathname === '/api/v1/images') { const n = asked.filter(a => a.url.endsWith('/images')).length, x = answers[Math.min(n, answers.length) - 1]; if (x === 'wait') return held.push(r); if (typeof x === 'number') return r.fulfill({ status: x, headers: cors, json: { error: { code: x, message: `no ${KEY}` } } }); return r.fulfill({ headers: cors, json: x }) }
        return r.abort()
    })
    const page = await context.newPage(); page.on('dialog', d => d.accept()); page.on('pageerror', e => faults.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/status of [45]/.test(m.text())) faults.push(m.text()) }); await page.goto(framed ? 'https://other.example/' : `${HERE}/pictures/`)
    const go = page.locator('#go'), says = t => page.locator('#says', { hasText: t }).waitFor()
    return { context, page, asked, faults, held, go, says, drawn: () => asked.filter(a => a.url.endsWith('/images')), write: t => page.locator('#words').fill(t), cards: n => until(page, n => document.querySelectorAll('#made img').length === n && document.querySelector('#go').textContent !== 'Stop', n), end: () => context.close() }
}
const call = (json, more = {}) => picture({ key: KEY, model: CHEAP, prompt: 'x', ratio: '16:9', fetch: async (...a) => { call.last = a; return typeof json === 'function' ? json(...a) : Response.json(json, more) } })

test('picture(): one request, to one address, with the companies named, and the picture in the answer itself', async () => {
    const p = await call(good()), [url, o] = call.last, b = JSON.parse(o.body); assert.equal(url, 'https://openrouter.ai/api/v1/images'); assert.deepEqual(b, { model: CHEAP.id, prompt: 'x', aspect_ratio: '16:9', response_format: 'b64_json', provider: { only: CHEAP.at, data_collection: 'deny' } }); assert.deepEqual([o.redirect, o.credentials, o.referrerPolicy], ['error', 'omit', 'no-referrer'])
    assert.deepEqual([p.type, p.ending, p.blob.type, p.usd, p.stopped], ['image/png', 'png', 'image/png', 0.039, false], 'the type is from the bytes, not from the answer'); assert.equal((await call({ data: [{ b64_json: PNG }] })).usd, null)
})
test('picture(): an address, an SVG, other bytes, something too large or no picture are refused, and what it cost is kept', async () => {
    for (const x of [{ data: [{ url: 'https://other.example/x.png' }], usage: { cost: 0.04 } }, good(0.04, SVG), good(0.04, Buffer.from('GIF89a').toString('base64')), good(0.04, '%%%'), good(0.04, ''), { data: [], usage: { cost: 0.04 } }]) await assert.rejects(call(x), e => e.code === 'answer' && e.cost.usd === 0.04 && !`${e.message}`.includes(KEY)); assert.equal(call.last.length, 2)
    let read = 0; const piece = new Uint8Array(4 << 20).fill(65); await assert.rejects(call(async () => new Response(new ReadableStream({ pull(c) { read++; c.enqueue(piece) } }))), { code: 'answer' }); assert.ok(read < 14, `${read} pieces were read`)
    for (const [n, code] of [[401, 'key'], [402, 'credit'], [403, 'refused'], [429, 'rate'], [400, 'request'], [502, 'down']]) await assert.rejects(call({ error: { code: n, message: KEY } }, { status: n }), e => e.code === code && !e.message.includes(KEY)); await assert.rejects(call(async () => { throw new Error(KEY) }), e => e.code === 'network' && !e.message.includes(KEY))
    for (const bad of [{ key: '' }, { model: { ...CHEAP } }, { ratio: '9:1' }]) await assert.rejects(picture({ key: KEY, model: CHEAP, prompt: 'x', ratio: '1:1', fetch: () => assert.fail('asked'), ...bad }))
})
test('our lists: each model says who gets the words, what they keep and what it costs; and each kind goes to the model with our rules', () => {
    for (const m of PICTURES) { for (const k of ['id', 'name', 'who', 'why', 'keeps', 'seen']) assert.ok(m[k], `${m.id} ${k}`); assert.ok(m.usd > 0 && m.at.length) } assert.equal(KINDS.length, 8); assert.equal(about(new Uint8Array(20)), null)
    for (const k of KINDS) { const w = wording(' my words ', k.id); assert.ok(w.includes('my words')); assert.equal(w.includes('only source'), k.id !== 'picture') } for (const bad of ['', ' ', 'x'.repeat(20001)]) assert.throws(() => wording(bad)); assert.throws(() => wording('x', 'other')); assert.equal(SHAPES.length, 3)
})
test('the first press signs in and makes the picture: who, what it keeps and the price stood there before it', async () => {
    const v = await open(); assert.match(await v.page.locator('#who').innerText(), /to OpenRouter and to Google\. Google may keep/); assert.match(await v.page.locator('#price').innerText(), /One try costs about 4 cents/); assert.equal(await v.go.innerText(), 'Sign in and make the picture'); assert.equal(v.asked.length, 0)
    await v.write('A fox'); await v.go.click(); await v.cards(1); const q = new URL(v.asked.find(a => a.url.includes('/auth?')).url).searchParams; assert.deepEqual([q.get('limit'), q.get('expiration')], ['2', '1-day']); assert.equal(v.drawn().length, 1); const d = v.drawn()[0]; assert.match(d.body.prompt, /^A fox\n/); assert.equal(d.headers['x-openrouter-title'], 'Make a picture (unofficial)')
    assert.match(await v.page.locator('#made').innerText(), /Nano Banana 2\.1 · cost 4 cents · \d+ seconds/); assert.match(await v.page.locator('#account').innerText(), /\$1\.96 of \$2\.00/); assert.ok(await v.page.locator('#made img').evaluate(i => i.src.startsWith('blob:') && i.naturalWidth === 1)); assert.equal(await v.page.locator('#empty').isVisible(), false)
    await v.page.getByRole('button', { name: 'Show it large' }).click(); assert.ok(await v.page.locator('#large').isVisible()); await v.page.getByRole('button', { name: 'Close' }).click(); const [f] = await Promise.all([v.page.waitForEvent('download'), v.page.getByRole('link', { name: 'Save' }).click()]); assert.match(f.suggestedFilename(), /^picture-\d{8}-\d{4}\.png$/); assert.equal(readFileSync(await f.path()).toString('base64'), PNG, 'the file is the picture, with nothing put in')
    const all = await v.page.evaluate(() => document.documentElement.outerHTML + JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href])); assert.ok(!all.includes(KEY)); assert.deepEqual([...new Set(v.asked.map(a => new URL(a.url).origin))], ['https://openrouter.ai']); assert.deepEqual(v.faults, []); await v.end()
})
test('a second press costs nothing: while one is made there is one request, and the button stops it', async () => {
    const v = await open({ answers: ['wait', good()] }); await v.write('A fox'); await v.go.click(); await until(v.page, () => !!document.querySelector('.wait')); await v.page.locator('#words').press('Control+Enter'); await v.page.waitForTimeout(150); assert.equal(v.drawn().length, 1); assert.equal(await v.go.innerText(), 'Stop'); await v.go.click(); await v.says('You stopped this. We do not know what it cost'); assert.match(await v.page.locator('#account').innerText(), /At most/); assert.equal(await v.page.locator('#words').inputValue(), 'A fox'); assert.ok(await v.page.locator('#empty').isVisible()); await v.go.click(); await v.cards(1); assert.equal(v.drawn().length, 2); await v.end()
})
test('Google by Google Cloud alone: whichever model is chosen, the request names no other route of Google, and those of others are as they were', async () => {
    for (const m of PICTURES) {
        const v = await open(); await v.write('A fox'); await v.page.locator('#more summary').click(); await v.page.locator(`#models input[value="${m.id}"]`).check(); await v.go.click(); await v.cards(1)
        const b = v.drawn()[0].body; assert.equal(b.model, m.id); assert.deepEqual(b.provider, { only: m.who === 'Google' ? ['google-vertex'] : m.at, data_collection: 'deny' }); assert.deepEqual(v.faults, []); await v.end()
    }
})
test('the same words with another model: its price and its company stand there first, and both pictures stay', async () => {
    const v = await open({ answers: [good(), good(0.18)] }); await v.page.getByRole('button', { name: 'How bread is made' }).click(); assert.match(await v.page.locator('#hint').innerText(), /steps/); await v.go.click(); await v.cards(1); await v.page.getByText('The same words with another model').click(); assert.match(await v.page.locator('#made details').first().innerText(), /GPT-5\.4 Image 2, about 18 cents\s+Goes to OpenAI\. OpenAI is not on the list/)
    await v.page.getByRole('button', { name: `${DEAR.name}, about` }).click(); await v.cards(2); const [a, b] = v.drawn().map(d => d.body); assert.equal(a.prompt, b.prompt); assert.deepEqual([a.aspect_ratio, b.model, b.provider.only], ['4:5', DEAR.id, DEAR.at]); assert.match(await v.page.locator('#account').innerText(), /\$1\.78 of/); await v.page.getByRole('button', { name: 'Take it away' }).first().click(); await v.cards(1); await v.end()
})
test('faults are said, nothing is asked twice, and the words stay', async () => {
    const v = await open({ answers: [402, 403, good(0.04, SVG), 401] }); await v.go.click(); await v.says('Write first'); await v.write('is ' + 'sk-or-' + 'v1-0123456789abcdef0123 fine'); await v.go.click(); await v.says('looks like a key. It was not sent'); assert.equal(v.asked.length, 0); await v.write('A fox')
    await v.go.click(); await v.says('not enough credit in your account'); assert.equal(await v.page.getByRole('link', { name: 'How to add credit' }).getAttribute('href'), '/guide/#credit'); await v.go.click(); await v.says('This was refused'); await v.go.click(); await v.says('no picture that we can show'); assert.equal(await v.page.locator('#made img, svg').count(), 0); await v.go.click(); await v.says('does not accept the key any more'); assert.equal(await v.go.innerText(), 'Sign in and make the picture'); assert.equal(v.drawn().length, 4); assert.equal(await v.page.locator('#words').inputValue(), 'A fox'); assert.deepEqual(v.faults, []); await v.end()
})
test('no key without a limit and an end, none after a closed window, and nothing in a frame', async () => {
    for (const info of [{ limit: null, expires_at: day() }, { limit: 2, expires_at: null }]) { const v = await open({ info }); await v.write('A fox'); await v.go.click(); await v.says('only a key that has a limit and an end'); assert.equal(v.drawn().length, 0); await v.end() }
    { const v = await open({ info: { limit: 2, expires_at: day(), is_management_key: true } }); await v.write('A fox'); await v.go.click(); await v.says('not made for asking models alone'); assert.equal(v.drawn().length, 0); await v.end() }
    const c = await open({ auth: 'closed' }); await c.write('A fox'); await c.go.click(); await c.says('nothing was made. Your words are still here'); assert.equal(c.drawn().length, 0); await c.end(); const f = await open({ framed: true }); await f.page.frameLocator('iframe').getByRole('link', { name: 'Open it in a tab' }).waitFor(); assert.equal(await f.page.frameLocator('iframe').locator('button, textarea').count(), 0); await f.end()
})
test('nobody signed in: what costs nothing, what a key is, and after a closed window whether one has paid', async () => {
    const v = await open({ auth: 'closed' }), free = v.page.locator('#empty a').first(); assert.match(await v.page.locator('#empty').innerText(), /^Without an account and without money/); assert.deepEqual([await free.getAttribute('href'), await free.getAttribute('rel')], ['https://send.sgit.ai/send/', 'noopener noreferrer']); assert.doesNotMatch(await v.page.locator('#price').innerText(), /So far/)
    await v.page.getByText('What is credit, and what is a key?').click(); const t = await v.page.locator('.about').innerText(); for (const x of ['at most $2, for one day', 'in the memory of this page', 'you end it for good']) assert.ok(t.includes(x), x)
    await v.write('A fox'); await v.go.click(); await v.says('Did you pay something? Only if you put money into your account at OpenRouter'); assert.ok(await v.page.locator('.about p').first().isVisible(), 'it stays open'); assert.equal(v.drawn().length, 0); assert.deepEqual(v.faults, []); await v.end()
})
test('the total so far, and with one more: over two keys, with a fault that cost something, and honest when a cost is not known', async () => {
    const price = v => v.page.locator('#price').innerText(), v = await open({ answers: [good(), good(0.18), good(0.04, SVG), { data: [{ b64_json: PNG }] }] }); await v.write('A fox'); await v.go.click(); await v.cards(1); assert.match(await price(v), /So far 4 cents on this page\. With one more: about 8 cents\./); assert.equal(await v.page.locator('.about').count(), 0)
    await v.page.getByRole('button', { name: 'Disconnect' }).click(); assert.match(await price(v), /So far 4 cents/, 'the page has spent it, whatever the key'); await v.go.click(); await v.cards(2); assert.match(await price(v), /So far 22 cents/); assert.match(await v.page.locator('#account').innerText(), /\$1\.82 of/)
    await v.go.click(); await v.says('no picture that we can show'); assert.match(await price(v), /So far 26 cents/); await v.go.click(); await v.cards(3); assert.match(await price(v), /So far at least 26 cents on this page\. With one more: at least 30 cents\./); await v.end()
    const s = await open({ answers: ['wait'] }); await s.write('A fox'); await s.go.click(); await until(s.page, () => !!document.querySelector('.wait')); await s.go.click(); await s.says('You stopped this'); assert.match(await price(s), /So far something that we do not know on this page\. With one more: at least 4 cents/); await s.end()
})
test('what we would count is a word of a list, and never what somebody wrote; today nothing is sent', async () => {
    const { note, connect, WHAT } = await import('../site/pictures/note.mjs'), got = []; const job = { text: 'secret words', kind: KINDS[1], model: CHEAP, shape: SHAPES[0] }; note('made', job); connect(x => got.push(x)); note('made', job); note('opened'); note('something else', job); assert.deepEqual(got, [{ what: 'made', kind: 'summary', model: CHEAP.id }, { what: 'opened' }]); assert.ok(WHAT.length === 8)
})
test('the page and the guide on a phone, light and dark, with large text: no sideways scroll', async () => {
    for (const [scheme, width] of [['light', 320], ['dark', 390]]) { const v = await open({ width, scheme }); await v.write('w'.repeat(300)); await v.go.click(); await v.cards(1); for (const at of ['/pictures/', '/guide/']) { if (at === '/guide/') await v.page.goto(HERE + at); for (const font of ['', '"DejaVu Sans", Verdana, monospace']) for (const size of ['', '200%']) { await v.page.evaluate(([s, f]) => { document.documentElement.style.setProperty('font-size', s); document.body.style.fontFamily = f }, [size, font]); assert.ok(await v.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at} ${width} ${size} ${font}`) } } await v.end() }
})
