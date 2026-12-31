/* pictures.mjs, the page: write, press once, and a picture comes. The first press signs in as well.
 *
 * The key is in `key` and nowhere else, and goes with Disconnect or with the page. What a person writes goes to OpenRouter and to the company that is named, at a press, and nowhere else.
 * One picture at a time: a second press while one is made does nothing, because each one costs. */
import { keyInfo, unfit } from '/api/v0/v0.4/v0.4.0/openrouter.mjs'
import { signIn, manageAt, stop as noSignIn } from '/api/v0/v0.4/v0.4.0/signin.mjs'
import { KINDS, SHAPES, PICTURES, wording, picture } from '/api/v0/v0.4/v0.4.0/pictures.mjs'
import { look } from '/api/v0/v0.4/v0.4.0/look.mjs'
import { note } from '/pictures/note.mjs'
const LIMIT = '2', ENDS = '1-day', $ = id => document.getElementById(id)
const el = (tag, set = {}, ...inside) => { const e = Object.assign(document.createElement(tag), set); e.append(...inside); return e }, p = (text, className = '') => el('p', { className, textContent: text }), button = (text, onclick, className = 'plain') => el('button', { type: 'button', textContent: text, onclick, className }), away = (text, href) => el('a', { textContent: text, href, target: '_blank', rel: 'noopener noreferrer' })
const cents = usd => usd < 0.01 ? 'less than 1 cent' : usd < 1 ? `${Math.round(usd * 100)} cent${Math.round(usd * 100) === 1 ? '' : 's'}` : `$${usd.toFixed(2)}`, about = m => `about ${cents(m.usd)}`
const EXAMPLES = [
    { name: 'A fox in the snow', kind: 'picture', shape: 'wide', text: 'A red fox asleep in fresh snow at the edge of a pine forest, first light of the morning, soft watercolour, much empty space on the left.' },
    { name: 'How bread is made', kind: 'process', shape: 'tall', text: 'How we bake a loaf:\n1. Mix flour, water, salt and starter\n2. Let the dough rest for four hours\n3. Fold it, and shape a round loaf\n4. Leave it in the fridge overnight\n5. Bake it for 45 minutes in a very hot pot' },
    { name: 'Two ways to work', kind: 'comparison', shape: 'wide', text: 'Working at home: quiet, no travel, but fewer chats with others.\nWorking at the office: quick answers and lunch together, but travel, and more noise.' },
    { name: 'A year in numbers', kind: 'numbers', shape: 'square', text: 'The Ferncombe garden club, a made-up club, in 2026: 48 members, 12 new ones. 310 kilos of vegetables. 9 open days, with 640 visitors.' },
]
const FAULTS = { key: 'OpenRouter does not accept the key any more. It may have ended. Press again to sign in.', refused: 'This was refused, by OpenRouter or by the model. Often it is about what the words ask for. Change them, and try again.', request: 'OpenRouter could not take this for this model. Try another model.', rate: 'Too many pictures just now. Wait a little, and try again.', late: 'No picture came in time. It may still cost something.', down: 'The model did not work just now. Try again, or another model.', network: 'OpenRouter could not be reached.', cut: 'The connection broke before the picture was here. It may still have cost something.', answer: 'What came back is no picture that we can show.' }
const HIDES = { key: 'a key', link: 'a link with a secret in it', words: 'the words of a backup', password: 'a password' }
let key = null, info = null, manage = null, spent = 0, unsure = false, busy = null, unsaved = 0, total = 0, more = false          // total: what this page has spent since it was opened, with every key. more: and perhaps something that we do not know
let kind = KINDS[0], shape = SHAPES[0], model = PICTURES[0]

/** A group of choices as radio buttons: list of { id, name }. */
function choices(at, title, list, chosen, on, draw = x => [x.name]) {
    const name = at; $(at).replaceChildren(el('legend', { textContent: title }), el('div', { className: 'chips' }, ...list.map(x => el('label', {}, el('input', { type: 'radio', name, value: x.id, checked: x === chosen, onchange: () => on(x) }), el('span', {}, ...draw(x))))))
}
const pick = (at, x) => { for (const i of $(at).querySelectorAll('input')) i.checked = i.value === x.id }
const so = () => !more ? cents(total) : total ? `at least ${cents(total)}` : 'something that we do not know'
/** What a try cost, for this key and for the page. null: not known. */
const paid = usd => { if (usd === null) unsure = more = true; else { spent += usd; total += usd } }
function say() {
    $('hint').textContent = kind.hint; $('chosen').textContent = `${shape.name}, by ${model.name}, ${about(model)}. Change`; $('who').textContent = `Your words go to OpenRouter and to ${model.who}. ${model.keeps} So write nothing private.`
    $('price').textContent = `One try costs ${about(model)}, ${model.seen}. Not each try is a good one.${total || more ? ` So far ${so()} on this page. With one more: ${more ? 'at least' : 'about'} ${cents(total + model.usd)}.` : ''}`
    const go = $('go'); go.textContent = busy ? 'Stop' : key ? 'Make the picture' : 'Sign in and make the picture'; go.classList.toggle('main', !busy)
    $('account').replaceChildren(...key ? [el('p', {}, el('strong', { textContent: 'Signed in. ' }), `${unsure ? 'At most ' : ''}$${Math.max(0, (info.left ?? info.limit) - spent).toFixed(2)} of $${info.limit.toFixed(2)} left on this key.`), button('Disconnect', () => { const at = manage; forget(); say(); tell('This page has forgotten the key.', at && away('End it at OpenRouter', at)); $('go').focus() })]
        : [el('p', {}, `The first time, a window of OpenRouter opens. You pay there, from your own credit. We ask for a key with a limit of $${LIMIT} that ends after one day. `, el('a', { href: '/guide/', textContent: 'No account yet? The guide shows how' }), '.'), about_])
}
const tell = (text, ...more) => $('says').replaceChildren(...text ? [el('p', {}, text, ...more.filter(Boolean).flatMap(m => [' ', m]))] : [])
function forget() { noSignIn(); busy?.abort(); key = info = null; spent = 0; unsure = false }

/** For the first time that one signs in: credit and a key, in plain sentences. One element, so that it stays open while the page changes. */
const about_ = el('details', { className: 'about' }, el('summary', { textContent: 'What is credit, and what is a key?' }), p('Credit is money that you put into your own account at OpenRouter. Each picture is paid from it. We never get it.'),
    p(`A key lets this page use that credit. What it may spend: at most $${LIMIT}, for one day.`), p('Where it is kept: in the memory of this page. It is gone when you close the page.'), p('How to end it: Disconnect makes this page forget it, and shows the way to OpenRouter, where you end it for good. After one day it ends by itself.'))
/** Signs in, at a press. true when there is a key that has a limit and an end. */
async function enter() {
    tell('Waiting for the window of OpenRouter…'); const got = await signIn({ limit: LIMIT, ends: ENDS, label: 'Make a picture', back: '/chat/back/' }); if (!got) { tell('You are not signed in, and nothing was made. Your words are still here. Did you pay something? Only if you put money into your account at OpenRouter. It is still there, and it is yours.'); return false }
    const at = await manageAt(got); let i = null; try { i = await keyInfo({ key: got }) } catch { /* below */ } const ends = Date.parse(i?.ends), no = unfit(i)
    if (no) { tell(no === 'use' ? 'This key is not made for asking models alone, so this page did not take it.' : i ? 'This page takes only a key that has a limit and an end. Press again, and leave both as they are.' : 'OpenRouter made a key, but did not say what limit it has. So this page did not take it.', away('End that key at OpenRouter', at)); return false }
    key = got; info = { ...i, ends }; manage = at; spent = 0; unsure = false; tell(''); note('signed-in'); return true
}
/** Makes one picture with what is chosen, or with `from`, the words of an earlier one. */
async function make(from) {
    if (busy) return; const box = $('words'), job = from ?? { text: box.value.trim(), kind, shape, model }; if (!job.text) { tell('Write first what the picture should show.'); return box.focus() }
    const hidden = look(job.text); if (hidden) { tell(`This looks like ${HIDES[hidden] ?? 'a secret'}. It was not sent. Take it out, and press again.`); return box.focus() }
    let prompt; try { prompt = wording(job.text, job.kind.id) } catch { return tell('This text is too long: at most 20,000 letters.') }
    const mine = busy = new AbortController(); say(); let card = null, clock
    try {
        if (!key && !await enter()) return; if (mine.signal.aborted) return tell('Stopped. Nothing was made, and nothing was paid.'); say()
        const time = p('', 'small'), wait = el('div', { className: `wait ${job.shape.id}`, ariaHidden: 'true' }), began = Date.now(), tick = () => { time.textContent = `${job.model.name} is at work: ${Math.round((Date.now() - began) / 1000)} seconds.${job.model.seconds ? ` It took about ${job.model.seconds} when we measured.` : ''}` }
        card = el('article', {}, wait, time); tick(); clock = setInterval(tick, 1000); $('empty').hidden = true; $('made').prepend(card); card.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); tell(`${job.model.name} is making your picture.`); note('asked', job)
        const got = await picture({ key, model: job.model, prompt, ratio: job.shape.ratio, signal: mine.signal, title: 'Make a picture (unofficial)' })
        if (got.stopped) { paid(null); card.remove(); note('stopped', job); return tell('You stopped this. We do not know what it cost: some models finish the picture and charge for it.') }
        paid(got.usd); show(card, job, got); note('made', job); tell('Your picture is here.')
    } catch (e) {
        card?.remove(); note('failed', job); if (e?.cost) paid(e.cost.usd); else if (['late', 'cut', 'answer'].includes(e?.code)) paid(null)
        if (e?.code === 'credit') tell(info && (info.left ?? info.limit) - spent < job.model.usd ? 'The limit of this key is used. Disconnect, and sign in again for a new one.' : 'OpenRouter says that there is not enough credit in your account.', el('a', { href: '/guide/#credit', textContent: 'How to add credit' }))
        else { tell(FAULTS[e?.code] ?? 'Something went wrong in this page. Nothing more is sent.', e?.code === 'key' && manage && away('Your key at OpenRouter', manage)); if (e?.code === 'key') { key = info = null } }
    } finally { clearInterval(clock); if (busy === mine) busy = null; if (!$('made').children.length) $('empty').hidden = false; say() }
}
/** The picture, and what one can do with it. The words stand beside it and are not in the file. */
function show(card, job, got) {
    const address = URL.createObjectURL(got.blob), first = job.text.replace(/\s+/g, ' ').slice(0, 120), img = el('img', { src: address, alt: `Made by ${job.model.name}: ${first}` }), state = { saved: false }; unsaved++
    const saved = () => { if (!state.saved) { state.saved = true; unsaved-- } }, stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')
    const save = el('a', { href: address, download: `picture-${stamp}.${got.ending}`, className: 'button main', textContent: 'Save', onclick: () => { saved(); note('saved', job) } })
    const copy = got.type === 'image/png' && globalThis.ClipboardItem && navigator.clipboard?.write ? button('Copy', async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': got.blob })]); saved(); tell('The picture is copied.') } catch { tell('This browser did not let us copy it. Save it instead.') } }) : null
    card.replaceChildren(el('button', { type: 'button', className: 'large', ariaLabel: 'Show it large', onclick: () => { $('large-picture').replaceChildren(el('img', { src: address, alt: img.alt })); $('large').showModal() } }, img),
        p(`${job.model.name} · ${got.usd === null ? 'what it cost is not known' : `cost ${cents(got.usd)}`} · ${Math.round(got.ms / 1000)} seconds`, 'small'),
        el('div', { className: 'row' }, save, ...copy ? [copy] : [], button('Change the words', () => { $('words').value = job.text; kind = job.kind; shape = job.shape; pick('kinds', kind); pick('shapes', shape); say(); $('words').focus() }), button('Take it away', () => { if (!state.saved && !confirm('This picture is not saved. Take it away?')) return; saved(); URL.revokeObjectURL(address); card.remove(); if (!$('made').children.length) $('empty').hidden = false; $('words').focus() })),
        el('details', {}, el('summary', { textContent: 'The same words with another model' }), ...PICTURES.filter(m => m !== job.model).map(m => el('div', { className: 'row' }, button(`${m.name}, ${about(m)}`, () => { note('other-model', { ...job, model: m }); make({ ...job, model: m }) }), p(`Goes to ${m.who}. ${m.keeps}`, 'small')))),
        el('details', {}, el('summary', { textContent: 'Your words' }), p(job.text, 'text')),
        el('p', { className: 'small' }, 'To give it to somebody, encrypted: save it, then ', away('send it with SGit Send', 'https://send.sgit.ai/send/'), '.'))
}

if (window.top !== window) document.body.replaceChildren(el('main', {}, p('This page works only in a tab of its own.'), el('p', {}, away('Open it in a tab', `${location.origin}/pictures/`))))
else {
    $('form').hidden = false; $('says').setAttribute('role', 'status')
    choices('kinds', 'As what?', KINDS, kind, x => { kind = x; say() }); choices('shapes', 'Shape', SHAPES, shape, x => { shape = x; say() })
    choices('models', 'Who makes it?', PICTURES, model, x => { model = x; say() }, m => [el('strong', { textContent: m.name }), ` ${about(m)}`, el('small', { textContent: m.why })])
    $('examples').append(el('span', { className: 'small', textContent: 'Try:' }), ...EXAMPLES.map(x => button(x.name, () => { $('words').value = x.text; kind = KINDS.find(k => k.id === x.kind); shape = SHAPES.find(s => s.id === x.shape); pick('kinds', kind); pick('shapes', shape); say(); tell('An example with made-up words. Change it as you like.'); $('words').focus(); $('words').setSelectionRange(0, 0); $('words').scrollTop = 0 }, 'chip')))
    $('go').onclick = () => busy ? busy.abort() : make(); $('words').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); make() } }
    $('close').onclick = () => $('large').close(); $('large').onclick = e => { if (e.target === $('large')) $('large').close() }
    addEventListener('beforeunload', e => { if (unsaved > 0) e.preventDefault() }); addEventListener('pagehide', forget); addEventListener('pageshow', e => { if (e.persisted) say() }); say(); note('opened')
}
