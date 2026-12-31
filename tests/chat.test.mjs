// node --test tests/chat.test.mjs: the page in Chromium with a made-up OpenRouter. Nothing leaves this machine, and there is no real key and no real model.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { offers, OURS } from '../site/api/v0/v0.1/v0.1.0/models.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
/** Waits until fn is true in the page. Not page.waitForFunction: in the Playwright of the pipeline it needs eval, which the policy of our pages refuses. */
const until = async (page, fn, arg) => { for (const end = Date.now() + 10000; ;) { if (await page.evaluate(fn, arg)) return; if (Date.now() > end) throw new Error('waited 10 seconds for: ' + fn); await page.waitForTimeout(50) } }
const HERE = 'https://chat.example', SITE = new URL('../site/', import.meta.url), KEY = 'sk-or-' + 'made-up-for-a-test-0001', TYPES = { html: 'text/html', mjs: 'text/javascript', css: 'text/css', json: 'application/json' }, HASH = createHash('sha256').update(KEY).digest('hex')
let browser; before(async () => { browser = await chromium.launch() }); after(() => browser.close())
const sse = (...list) => list.map(o => `data: ${JSON.stringify(o)}\n\n`).join('') + 'data: [DONE]\n\n', words = (content, cost = 0.0012, finish_reason = 'stop') => sse({ choices: [{ delta: { content } }] }, { choices: [{ delta: {}, finish_reason }], usage: { cost } })
// The tests know the models of the page only by their place in OURS, so that the choice can change without them.
const [ONE, TWO] = OURS, route = (m, tail = '', more = {}) => ({ model_id: m.id, tag: m.at + tail, provider_name: m.who, pricing: { prompt: '0.000001', completion: '0.000004' }, safety_retention: false, ...more }), ROUTES = [route(ONE), route(ONE, '/fast', { pricing: { prompt: '0.000003', completion: '0.000002' } }), ...OURS.slice(1).map(m => route(m))]
const day = () => new Date(Date.now() + 864e5).toISOString()

async function open({ info = { limit: 1, limit_remaining: 1, expires_at: day() }, answers = [words('Hello.')], routes = ROUTES, framed = false, width = 1000, scheme = 'light', auth = 'yes', keys = 200 } = {}) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: scheme }), asked = [], faults = [], state = { routes, info }
    await context.route('**/*', async r => {
        const q = r.request(), u = new URL(q.url()), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type' }; if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
        if (u.origin === HERE) { const f = new URL('.' + (u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname), SITE); return existsSync(f) ? r.fulfill({ contentType: TYPES[f.pathname.split('.').at(-1)] ?? 'text/plain', body: readFileSync(f) }) : r.fulfill({ status: 404, body: '' }) }
        if (u.origin === 'https://other.example') return r.fulfill({ contentType: 'text/html', body: `<iframe src="${HERE}/chat/" width=800 height=600></iframe>` })
        asked.push({ url: u.href, headers: q.headers(), body: q.postDataJSON?.() ?? null })
        if (u.pathname === '/auth') return r.fulfill({ contentType: 'text/html', body: auth === 'yes' ? `<script>location.replace('${u.searchParams.get('callback_url')}?code=abcd1234&state=${encodeURIComponent(u.searchParams.get('state'))}')</script>` : auth === 'forged' ? `<script>location.replace('${HERE}/chat/back/?code=abcd1234&state=other')</script>` : '<title>made-up sign-in</title>' })
        if (u.pathname === '/api/v1/endpoints/zdr') return state.routes ? r.fulfill({ headers: cors, json: { data: state.routes } }) : r.fulfill({ status: 500, headers: cors, body: '' })
        if (u.pathname === '/api/v1/auth/keys') return r.fulfill({ status: keys, headers: cors, json: { key: KEY } }); if (u.pathname === '/api/v1/key') return state.info ? r.fulfill({ headers: cors, json: { data: state.info } }) : r.fulfill({ status: 500, headers: cors, json: {} })
        if (u.pathname === '/api/v1/chat/completions') { const n = asked.filter(a => a.url.endsWith('completions')).length, x = answers[Math.min(n, answers.length) - 1]; if (x === 'wait') return; if (typeof x === 'number') return r.fulfill({ status: x, headers: cors, json: { error: { code: x, message: `no ${KEY}` } } }); return r.fulfill({ headers: { ...cors, 'content-type': 'text/event-stream' }, body: x }) }
        return r.abort()
    })
    const page = await context.newPage(); page.on('pageerror', e => faults.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/status of [45]/.test(m.text())) faults.push(m.text()) }); await page.goto(framed ? 'https://other.example/' : `${HERE}/chat/`)
    const chats = () => asked.filter(a => a.url.endsWith('completions')), enter = async () => { await page.getByRole('button', { name: 'Sign in with OpenRouter' }).click(); await page.getByText('Signed in.').waitFor() }, choose = async m => { await page.getByRole('button', { name: 'Change' }).click(); await page.getByRole('radio', { name: m.name }).check(); await page.getByRole('button', { name: 'Use this one' }).click() }, ask = async t => { await page.locator('#ask').fill(t); await page.locator('#ask').press('Enter') }
    return { context, page, asked, chats, faults, state, enter, choose, ask, ready: enter, text: () => page.locator('body').innerText(), done: n => until(page, n => document.querySelectorAll('article').length === n && document.querySelector('#go')?.textContent === 'Ask', n), end: () => context.close() }
}
const everywhere = page => page.evaluate(() => document.documentElement.outerHTML + JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href, [...document.querySelectorAll('input,textarea')].map(x => x.value)]))

test('our list: each has what a person reads, and is offered only when each route of its provider keeps nothing, at the dearest price', async () => {
    for (const m of OURS) for (const k of ['id', 'at', 'name', 'maker', 'who', 'why']) assert.ok(typeof m[k] === 'string' && m[k], `${m.id} ${k}`); assert.equal(new Set(OURS.map(m => m.id)).size, OURS.length)
    const get = data => async () => Response.json({ data }), ids = async r => (await offers({ fetch: get(r) })).map(o => o.id); assert.deepEqual(await ids(ROUTES), OURS.map(m => m.id))
    for (const r of [ROUTES, [...ROUTES].reverse()]) assert.deepEqual((await offers({ fetch: get(r) }))[0].price, { prompt: 0.000003, completion: 0.000004 })
    for (const bad of [{ safety_retention: true }, { safety_retention: undefined }, { pricing: {} }, { pricing: { prompt: '-1', completion: '1' } }, { pricing: { prompt: '0', completion: '0' } }]) assert.deepEqual(await ids([route(ONE), route(ONE, '/x', bad), route(TWO)]), [TWO.id], JSON.stringify(bad))
    assert.deepEqual(await ids([{ ...route(ONE), tag: 'other' }, { ...route(TWO), model_id: 'x/y' }, null]), []); for (const f of [get(null), async () => { throw new Error('x') }, async () => new Response('no', { status: 500 })]) await assert.rejects(offers({ fetch: f }), { code: 'network' })
})
test('before anything: unofficial, who pays, the limit and the end; and no question can be asked', async () => {
    const v = await open(); await v.page.locator('#chosen').waitFor(); const t = await v.text(); assert.match(t, /unofficial page[^]*You pay, from your own credit[^]*limit of \$1 and an end after one day/); assert.equal(await v.page.locator('textarea').count(), 0)
     assert.match(await v.text(), new RegExp(`${ONE.name}, run by ${ONE.who}`)); assert.match(await v.text(), /\$3\.00 in, \$4\.00 out, for a million tokens/); assert.ok(v.asked.every(a => !a.headers.authorization)); assert.deepEqual(v.faults, []); await v.end()
})
test('sign in, ask, and ask again: what goes out, to whom, and what it cost', async () => {
    const v = await open({ answers: [words('Hello.', 0.25), words('Again.', 0.5)] }); await v.ready(); const q = new URL(v.asked.find(a => a.url.includes('/auth?')).url).searchParams
    assert.deepEqual([q.get('limit'), q.get('expiration'), q.get('callback_url'), q.get('code_challenge_method')], ['1', '1-day', `${HERE}/chat/back/`, 'S256']); const x = v.asked.find(a => a.url.endsWith('/auth/keys')).body; assert.equal(createHash('sha256').update(x.code_verifier).digest('base64url'), q.get('code_challenge'))
    assert.match(await v.page.locator('#line').innerText(), new RegExp(`goes to OpenRouter and to ${ONE.who}, which runs this model\\. Never write a password`)); assert.match(await v.page.locator('#most').innerText(), /^This question costs about 2 cents at most\./); assert.equal(v.chats().length, 0)
    await v.ask('first?'); await v.done(1); assert.match(await v.text(), new RegExp(`first\\?\\s+Hello\\.\\s+${ONE.name}, ${ONE.who}\\. Cost: \\$0\\.25\\.`)); assert.match(await v.page.locator('#door').innerText(), /\$0\.75 of \$1\.00/); await v.ask('second?'); await v.done(2)
    const [a, b] = v.chats().map(c => c.body); assert.deepEqual(a.provider, { only: [ONE.at], data_collection: 'deny', zdr: true }); assert.equal(a.model, ONE.id); assert.equal(a.max_tokens, 4000); assert.deepEqual(a.messages, [{ role: 'user', content: 'first?' }]); assert.deepEqual(b.messages.map(m => m.content), ['first?', 'Hello.', 'second?'])
    assert.match(await v.page.locator('#door').innerText(), /\$0\.25 of/); assert.deepEqual([...new Set(v.asked.map(a => new URL(a.url).origin))], ['https://openrouter.ai']); await v.page.getByRole('button', { name: 'New chat' }).click(); await v.ask('third?'); await v.done(1); assert.equal(v.chats()[2].body.messages.length, 1); assert.deepEqual(v.faults, []); await v.end()
})
test('the key is in no element, address or storage; Disconnect forgets it and shows where to end it', async () => {
    const v = await open(); await v.ready(); await v.ask('hi?'); await v.done(1); assert.ok(!(await everywhere(v.page)).includes(KEY)); await v.page.getByRole('button', { name: 'Disconnect' }).click()
    assert.equal(await v.page.getByRole('link', { name: 'End it now at OpenRouter' }).getAttribute('href'), `https://openrouter.ai/keys/${HASH}`); assert.equal(await v.page.locator('textarea').count(), 0); const n = v.asked.length; await v.page.waitForTimeout(200); assert.equal(v.asked.length, n)
    await v.enter(); await v.page.reload(); await v.page.getByRole('button', { name: 'Sign in with OpenRouter' }).waitFor(); assert.ok(!(await everywhere(v.page)).includes(KEY)); await v.end()
})
test('a key with no limit or no end is not taken', async () => {
    for (const [info, why] of [[{ limit: null, expires_at: day() }, /no limit/], [{ limit: 1, limit_remaining: 1, expires_at: null }, /no end/], [{ limit: 1, expires_at: '2020-01-01T00:00:00Z' }, /no end/], [null, /did not say what limit/]]) { const v = await open({ info }); v.state.info = info;  await v.page.getByRole('button', { name: 'Sign in with OpenRouter' }).click(); await v.page.locator('#door .box').waitFor(); assert.match(await v.text(), why); assert.equal(await v.page.locator(`#door a[href="https://openrouter.ai/keys/${HASH}"]`).count(), 1); assert.equal(await v.page.locator('textarea').count(), 0); assert.ok(!(await everywhere(v.page)).includes(KEY)); await v.end() }
})
test('a code of another sign-in is not taken, nor a refused one, nor a closed window', async () => {
    const f = await open({ auth: 'forged' }); await f.page.getByRole('button', { name: 'Sign in with OpenRouter' }).click(); await f.page.getByText('Not signed in. The window was closed.').waitFor(); assert.ok(!f.asked.some(a => a.url.endsWith('/auth/keys'))); await f.end()
    const r = await open({ keys: 403 }); await r.page.getByRole('button', { name: 'Sign in with OpenRouter' }).click(); await r.page.locator('.note:not(:empty)', { hasText: 'Sign in again' }).waitFor(); await r.end()
})
test('something like a secret does not leave', async () => { const v = await open(); await v.ready(); await v.ask('is ' + 'sk-or-' + 'v1-0123456789abcdef0123 fine'); await v.page.getByText('looks like a key. It was not sent').waitFor(); assert.equal(v.chats().length, 0); await v.end() })
test('what a model writes is text', async () => {
    const bad = '<img src=https://other.example/x.png onerror=alert(1)> [press](https://other.example/) <script>x=1</script>', v = await open({ answers: [words(bad)] }); await v.enter();  await v.ask('what?'); await v.done(1); assert.ok((await v.page.locator('.text').innerText()).includes('<img src='))
    assert.deepEqual(await v.page.evaluate(() => [document.querySelectorAll('img, iframe, form, article a, #pick a').length, globalThis.x]), [0, undefined]); assert.deepEqual(v.faults, []); await v.end()
})
test('Stop, faults, a cut answer and a key that ended are said, and a question that failed is not lost', async () => {
    const s = await open({ answers: ['wait'] }); await s.ready(); await s.ask('long?'); await s.page.getByRole('button', { name: 'Stop' }).click(); await s.done(1); assert.match(await s.text(), /You stopped this\. We do not know what it cost/); assert.match(await s.page.locator('#door').innerText(), /at most/); await s.end()
    const c = await open({ answers: [words('half', 0.01, 'length'), 429, 402, 401] }); await c.ready(); await c.ask('a?'); await c.done(1); assert.match(await c.text(), /It was cut here/)
    await c.ask('b?'); await c.done(2); assert.match(await c.text(), /Too many questions/); assert.equal(await c.page.locator('#ask').inputValue(), 'b?'); await c.page.getByRole('button', { name: 'Ask again' }).click(); await c.page.getByText('limit of this key is used').waitFor(); await c.done(2); assert.ok(!(await c.text()).includes('Too many')); await c.page.locator('#ask').fill(''); assert.deepEqual(c.chats()[2].body.messages.map(m => m.content), ['a?', 'half', 'b?'])
    await c.ask('d?'); await c.page.getByText('This page has forgotten the key').waitFor(); assert.ok(!(await everywhere(c.page)).includes(KEY)); assert.deepEqual(c.faults, []); await c.end()
})
test('an old list is read again before a question, and a provider that is gone gets none', async () => {
    const v = await open(); await v.page.clock.install(); await v.page.reload(); await v.ready(); v.state.routes = [route(ONE, '', { safety_retention: true }), route(TWO)]; await v.page.clock.fastForward(11 * 60e3); await v.ask('still?'); await v.page.getByText('not on the list any more').waitFor(); assert.equal(v.chats().length, 0); assert.match(await v.page.locator('#chosen').innerText(), new RegExp(`^${TWO.name}`)); assert.equal(await v.page.locator('#ask').inputValue(), 'still?'); await v.end()
})
test('no list: nothing is offered, and it can be read again', async () => { const v = await open({ routes: null }); await v.page.getByText('could not be reached').waitFor(); assert.equal(await v.page.locator('#chosen').count(), 0); v.state.routes = ROUTES; await v.page.getByRole('button', { name: 'Read the list again' }).click(); await v.page.locator('#chosen').waitFor(); await v.end() })
test('in the frame of another site: a link, and nothing else', async () => { const v = await open({ framed: true }), f = v.page.frameLocator('iframe'); await f.getByRole('link', { name: 'Open it in a tab' }).waitFor(); assert.equal(await f.locator('button, input, select, textarea').count(), 0); assert.equal(v.asked.length, 0); await v.end() })
test('a phone, light and dark, and large text: no sideways scroll', async () => {
    for (const scheme of ['light', 'dark']) for (const width of [320, 390]) { const v = await open({ width, scheme, answers: [words('w'.repeat(300))] }); await v.ready(); await v.ask('x?'); await v.done(1); for (const font of ['', '"DejaVu Sans", Verdana, monospace']) for (const size of ['', '200%']) { await v.page.evaluate(([s, f]) => { document.documentElement.style.setProperty('font-size', s); document.body.style.fontFamily = f }, [size, font]); assert.ok(await v.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${scheme} ${width} ${size} ${font}`); if (!size) assert.ok(await v.page.evaluate(() => [...document.querySelectorAll('button')].every(b => b.getBoundingClientRect().height < 50)), 'no button breaks its word') } await v.end() }
})
test('another model: who gets the question changes with it, and nothing changes before the press', async () => {
    const v = await open(); await v.enter(); await v.page.locator('#ask').fill('kept?'); await v.page.getByRole('button', { name: 'Change' }).click(); assert.equal(await v.page.getByRole('radio').count(), OURS.length); assert.ok(await v.page.getByRole('radio', { name: ONE.name }).isChecked()); const t = await v.page.locator('#pick').innerText(); for (const m of OURS) assert.ok(t.includes(m.name) && t.includes(m.why) && t.includes(`run by ${m.who}`)); assert.match(t, /100 short questions cost about 15 cents\./)
    await v.page.getByRole('radio', { name: TWO.name }).check(); assert.match(await v.page.locator('#line').innerText(), new RegExp(`to ${ONE.who},`)); await v.page.getByRole('button', { name: 'Use this one' }).click(); assert.match(await v.page.locator('#line').innerText(), new RegExp(`to ${TWO.who},`)); assert.equal(await v.page.locator('#ask').inputValue(), 'kept?')
    await v.page.locator('#ask').press('Enter'); await v.done(1); assert.deepEqual([v.chats()[0].body.model, v.chats()[0].body.provider.only], [TWO.id, [TWO.at]]); assert.deepEqual(v.faults, []); await v.end()
})
test('none of ours may be offered: it is said, and nothing can be asked', async () => { const v = await open({ routes: [] }); await v.enter(); assert.match(await v.text(), /None of our models[^]*Without a model/); assert.equal(await v.page.locator('textarea').count(), 0); await v.end() })
test('the API: all of it in one import, latest is the same, and a key is never asked for without a limit, an end and a page to come back to', async () => {
    const v = await open(), got = await v.page.evaluate(async () => { const a = await import('/api/v0/v0.3/v0.3.0/openrouter-api.mjs'), b = await import('/api/latest/openrouter-api.mjs'), bad = []; for (const x of [{}, { limit: '0' }, { limit: '1', ends: 'never' }, { limit: '1', ends: '1-day' }, { limit: '1', ends: '1-day', label: 'x', back: 'https://other.example/' }, { limit: '1', ends: '1-day', label: 'x', back: '//other.example/' }]) await a.signIn(x).then(() => bad.push('taken'), e => bad.push(e.code)); return [Object.keys(a).sort(), Object.keys(a).every(k => a[k] === b[k]) && Object.keys(b).length === Object.keys(a).length, a.VERSION, bad] })
    assert.deepEqual(got, [['ENDS', 'Fault', 'HOST', 'KINDS', 'OURS', 'PICTURES', 'SHAPES', 'VERSION', 'about', 'after', 'changing', 'chat', 'estimate', 'keyInfo', 'look', 'manageAt', 'models', 'offers', 'picture', 'signIn', 'stopSignIn', 'wording'], true, 'v0.3.0', Array(6).fill('request')]); assert.equal(v.context.pages().length, 1); await v.end()
})
