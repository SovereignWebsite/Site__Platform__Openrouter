/* chat.mjs: sign in at OpenRouter, choose a model, ask. No server of ours, no storage, no script of others.
 *
 * The key is in `key` below and nowhere else: not in an element, an address, a storage or a log. It goes with Disconnect, and with the page.
 * What a model writes, and the names in the lists, are shown with textContent alone. */
import { chat, keyInfo, unfit } from '/api/v0/v0.4/v0.4.0/openrouter.mjs'
import { signIn, manageAt, stop as noSignIn } from '/api/v0/v0.4/v0.4.0/signin.mjs'
import { offers } from '/api/v0/v0.4/v0.4.0/models.mjs'
import { look } from '/api/v0/v0.4/v0.4.0/look.mjs'
const LIMIT = '1', ENDS = '1-day', LONG = 4000, OLD = 10 * 60e3          // dollars; how long the key lives; the most tokens of an answer; after so long the list is read again
const el = (tag, set = {}, ...inside) => { const e = Object.assign(document.createElement(tag), set); e.append(...inside); return e }, p = (text, className = '') => el('p', { className, textContent: text }), button = (text, onclick, className = '') => el('button', { type: 'button', textContent: text, onclick, className })
const away = (text, href) => el('a', { textContent: text, href, target: '_blank', rel: 'noopener noreferrer' }), money = usd => `$${usd >= 0.1 ? usd.toFixed(2) : usd.toFixed(4)}`, million = usd => `$${(Math.round(usd * 1e9) / 1e3).toFixed(3).replace(/0$/, '')}`
/** In words that say something: a hundredth of a cent does not. */
const cents = usd => usd < 0.01 ? 'less than 1 cent' : usd < 1 ? `about ${Math.ceil(usd * 100)} cents` : `about ${money(usd)}`
const SAYS = { key: 'OpenRouter does not accept the key any more. It may have ended. Sign in again.', credit: 'The limit of this key is used, or there is no credit left in your account.', refused: 'OpenRouter refused this question.', request: 'OpenRouter could not take this question for this model. Try another model.', rate: 'Too many questions just now. Wait a little, and ask again.', late: 'No answer came in time.', down: 'The model did not work just now. Try again, or another model.', network: 'OpenRouter could not be reached.', cut: 'The answer broke off in the middle.', answer: 'The answer could not be read.' }
const says = e => SAYS[e?.code] ?? 'Something went wrong in this page. Nothing more is sent.'
const HIDES = { key: 'a key', link: 'a link with a secret in it', words: 'the words of a backup', password: 'a password' }

let key = null, info = null, manage = null, spent = 0, unsure = false, list = [], read = 0, model = null, turns = [], busy = null

const top = el('header', {}, p('Labs. An unofficial page, not made or endorsed by OpenRouter.', 'small'), el('h1', { textContent: 'Chat on your own OpenRouter account' }))
const door = el('section', { id: 'door' }), pick = el('section', { id: 'pick' }), log = el('section', { id: 'log', ariaLabel: 'The chat' }), foot = el('section', { id: 'foot' }), note = p('', 'note'); note.setAttribute('role', 'status')
const tell = text => { note.textContent = text }

// --- the key ---------------------------------------------------------------------
function forget() { noSignIn(); busy?.abort(); key = info = null; spent = 0; unsure = false }
function drawDoor(after = []) {
    if (key) {
        const left = info.left === null ? null : Math.max(0, info.left - spent)
        return door.replaceChildren(el('div', { className: 'row' }, el('p', {}, el('strong', { textContent: 'Signed in. ' }), `Left on this key: ${unsure ? 'at most ' : ''}${money(left ?? info.limit)} of ${money(info.limit)}. It ends ${new Date(info.ends).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}.`), button('Disconnect', () => { const at = manage; forget(); drawDoor([gone(at)]); drawFoot(); door.querySelector('button').focus() }, 'plain')))
    }
    door.replaceChildren(...after, p('You pay, from your own credit at OpenRouter. Nothing is paid to us.'),
        p(`OpenRouter makes a key for this page. We ask for a limit of $${LIMIT} and an end after one day. You can change both in their window. This page takes only a key that has a limit and an end.`),
        el('div', { className: 'row' }, button('Sign in with OpenRouter', enter, 'main')), p('The key stays in the memory of this page. When you close or reload the page it is gone, and you sign in again.', 'small'))
}
const gone = at => { const b = el('div', { className: 'box' }, p('This page has forgotten the key. It still exists at OpenRouter until it ends.')); if (at) b.append(el('p', {}, away('End it now at OpenRouter', at))); return b }
async function enter(e) {
    const b = e.currentTarget; b.disabled = true; tell('Waiting for the window of OpenRouter…')
    try {
        const got = await signIn({ limit: LIMIT, ends: ENDS, label: 'Chat page', back: '/chat/back/' }); if (!got) return tell('Not signed in. The window was closed.')
        manage = await manageAt(got); let i; try { i = await keyInfo({ key: got }) } catch (x) { drawDoor([el('div', { className: 'box' }, p('OpenRouter made a key, but did not say what limit it has. So this page did not take it.'), el('p', {}, away('Look at the key at OpenRouter', manage)))]); return tell(says(x)) }
        const ends = Date.parse(i?.ends), no = unfit(i)
        if (no) { drawDoor([el('div', { className: 'box' }, p(no === 'use' ? 'This key is not made for asking models alone, so this page did not take it.' : `This key has no ${no === 'end' ? 'end that lies ahead' : 'limit'}, so this page did not take it. Sign in again, and leave the limit and the end as they are.`), el('p', {}, away('End that key at OpenRouter', manage)))]); return tell('') }
        key = got; info = { ...i, ends }; spent = 0; unsure = false; tell(''); drawDoor(); drawFoot(); foot.querySelector('textarea')?.focus()
    } catch (x) { tell(x?.message === 'The browser did not open the window' ? 'The browser did not open the window. Allow windows for this page, and press again.' : says(x)) } finally { b.disabled = false }
}

// --- the models ------------------------------------------------------------------
const same = (a, b) => a.id === b.id && a.at === b.at, prices = o => `${million(o.price.prompt)} in, ${million(o.price.completion)} out`
/** 100 questions of 100 words with answers of 200, at four tokens for three words. */
const hundred = o => { const c = 100 * 100 * 4 / 3 * (o.price.prompt + 2 * o.price.completion) * 100; return c < 1 ? 'less than 1 cent' : `about ${c < 10 ? Math.ceil(c) : Math.round(c / 5) * 5} cent${Math.ceil(c) === 1 ? '' : 's'}` }
async function load() { list = await offers(); read = Date.now() }
/** One line with the model that is chosen, or with `change` all that we offer. */
function drawPick(change = false) {
    if (!list.length) return pick.replaceChildren(p('None of our models has a provider that keeps nothing just now, by the list of OpenRouter. So no question can be asked.'), button('Read the list again', start))
    if (model && !change) return pick.replaceChildren(el('div', { className: 'box row' }, el('p', { id: 'chosen' }, el('strong', { textContent: model.name }), `, run by ${model.who}. ${prices(model)}, for a million tokens.`), button('Change', () => { if (busy) return; drawPick(true); pick.querySelector('input:checked, input').focus() }, 'plain')))
    const take = () => { model = list[Number(pick.querySelector('input:checked')?.value ?? 0)]; drawPick(); drawFoot(); (foot.querySelector('textarea') ?? pick.querySelector('button')).focus() }
    pick.replaceChildren(el('fieldset', {}, el('legend', { textContent: 'Which model?' }), ...list.map((o, n) => el('label', { className: 'model' }, el('input', { type: 'radio', name: 'model', value: String(n), checked: !!model && same(o, model) }), el('span', {}, el('strong', { textContent: o.name }), el('span', { textContent: o.why }), el('span', { textContent: `100 short questions cost ${hundred(o)}.` }), el('small', { textContent: `${o.maker === o.who ? `Made and run by ${o.who}` : `Made by ${o.maker}, run by ${o.who}`} · ${prices(o)}` })))),
        p('We chose these. Each is run by a company that keeps nothing of what you ask, by the public list of OpenRouter. A short question here has 100 words, and its answer 200. A model that thinks before it answers costs more. The small prices are for a million tokens.', 'small'), button('Use this one', take, 'main')))
}
async function start() { pick.replaceChildren(p('Reading prices from OpenRouter…')); try { await load(); model = list.find(o => model && same(o, model)) ?? list[0] ?? null; drawPick(); drawFoot() } catch (e) { pick.replaceChildren(p(says(e)), button('Read the list again', start)) } }

// --- the chat --------------------------------------------------------------------
const history = () => turns.flatMap(t => [{ role: 'user', content: t.asked }, { role: 'assistant', content: t.text }])
/** A guess before it is asked: three signs for a token, and an answer as long as it may be. */
const most = text => { const signs = history().reduce((n, m) => n + m.content.length, text.length); return (signs / 3 + 50) * model.price.prompt + LONG * model.price.completion }
function drawFoot() {
    const before = foot.querySelector('textarea')?.value ?? ''; if (!key || !model) return foot.replaceChildren(p(key ? 'Without a model no question can be asked.' : 'Sign in, and then you can ask.', 'small'))
    const box = el('textarea', { id: 'ask', rows: 3, value: before, oninput: () => cost(), onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) send() } } }), go = button('Ask', () => busy ? busy.abort() : send(), 'main'), about = p('', 'small'); about.id = 'most'; go.id = 'go'; if (busy) go.textContent = 'Stop'
    const cost = () => { about.textContent = `This question costs ${cents(most(box.value))} at most.${turns.length ? ' The chat above is sent again with each question, so a long chat costs more.' : ''}` }; cost()
    const line = p(`What you write goes to OpenRouter and to ${model.who}, which runs this model. Never write a password, a key or somebody's private details.`); line.id = 'line'; box.setAttribute('aria-describedby', 'line most')
    foot.replaceChildren(line, el('label', { htmlFor: 'ask', textContent: 'Your question' }), box, el('div', { className: 'row' }, go, ...turns.length ? [button('New chat', () => { if (busy) return; turns = []; log.replaceChildren(); drawFoot(); foot.querySelector('textarea').focus() }, 'plain')] : [], about))
}
async function send() {
    const box = foot.querySelector('textarea'), asked = box.value.trim(), with_ = model; if (!asked || busy || !key) return
    const kind = look(asked); if (kind) return tell(`This looks like ${HIDES[kind] ?? 'a secret'}. It was not sent. Take it out, and ask again.`)
    busy = new AbortController(); const mine = busy, answer = p('', 'text'), low = p('', 'small'), turn = el('article', {}, p(asked, 'asked'), answer, low); tell('')
    let sent = false; try {
        if (Date.now() - read > OLD) { await load(); if (!list.some(o => same(o, with_))) { model = list[0] ?? null; drawPick(); return tell(`${with_.who} is not on the list any more as one that keeps nothing. The question was not sent.`) } } if (mine.signal.aborted || !key) return
        for (const t of log.querySelectorAll('article')) if (t.dataset.failed === asked) t.remove(); log.append(turn); box.value = ''; foot.querySelector('#go').textContent = 'Stop'; low.textContent = 'Waiting for the answer…'; turn.scrollIntoView({ block: 'nearest' }); sent = true
        const a = await chat({ key, model: with_.id, messages: [...history(), { role: 'user', content: asked }], maxTokens: LONG, signal: mine.signal, more: { provider: { only: [with_.at], data_collection: 'deny', zdr: true } }, onText: (_, all) => { answer.textContent = all; low.textContent = '' } })
        if (key) { spent += a.cost?.usd ?? 0; unsure ||= !a.cost } const paid = a.cost ? `Cost: ${money(a.cost.usd)}.` : 'What it cost is not known.'
        low.textContent = a.stopped ? `You stopped this. ${a.cost ? paid : 'We do not know what it cost: some providers finish the answer and charge for it.'}` : `${with_.name}, ${with_.who}. ${paid}${a.fault ? ` ${says(a.fault)}` : a.finish === 'length' ? ' It was cut here, because it is long.' : !a.text ? ' No words came.' : ''}`
        if (a.text) turns.push({ asked, text: a.text })
    } catch (e) {
        if (key) { spent += e?.cost?.usd ?? 0; if (sent && !e?.cost && ['late', 'cut', 'answer', 'down'].includes(e?.code)) unsure = true } if (sent) { low.className = 'fault'; low.textContent = says(e); answer.remove(); turn.dataset.failed = asked; if (e?.code !== 'key') turn.append(button('Ask again', () => { const b = foot.querySelector('textarea'); if (busy || !b) return; b.value = asked; send() }, 'plain')); box.value ||= asked } else tell(says(e)); if (e?.code === 'key' && key) { const at = manage; forget(); drawDoor([gone(at)]) }
    } finally { if (busy === mine) busy = null; if (key) drawDoor(); drawFoot(); if (key && sent) foot.querySelector('textarea')?.focus({ preventScroll: true }) }
}

// --- begin -----------------------------------------------------------------------
if (window.top !== window) document.body.replaceChildren(el('main', {}, p('This page works only in a tab of its own.'), el('p', {}, away('Open it in a tab', `${location.origin}/chat/`))))
else {
    addEventListener('pagehide', forget); addEventListener('pageshow', e => { if (e.persisted) { drawDoor(); drawFoot() } })
    document.getElementById('app').replaceChildren(top, door, pick, log, note, foot)
    drawDoor(); drawFoot(); start()
}
