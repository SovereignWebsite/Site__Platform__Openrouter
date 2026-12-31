/* change.mjs, the page: choose a picture, say what should be different, press once. The first press signs in as well.
 *
 * The picture stays in this page until a press on the button. Then it goes to OpenRouter and to the company that is named, and nowhere else. Before that it is drawn anew here, so that what a phone writes into a photo (the place, the camera, the day) is gone.
 * The key is in `key` and nowhere else, and goes with Disconnect or with the page. One change at a time: a second press while one is made does nothing, because each one costs. */
import { keyInfo } from '/api/v0/v0.3/v0.3.0/openrouter.mjs'
import { signIn, manageAt, stop as noSignIn } from '/api/v0/v0.3/v0.3.0/signin.mjs'
import { PICTURES, changing, picture, about as kindOf } from '/api/v0/v0.3/v0.3.0/pictures.mjs'
import { look } from '/api/v0/v0.3/v0.3.0/look.mjs'
const LIMIT = '2', ENDS = '1-day', LARGE = 40 * 1024 * 1024, SIDE = 2048, $ = id => document.getElementById(id)          // dollars; how long the key lives; bytes that we open; the longer side in pixels of what is sent
const el = (tag, set = {}, ...inside) => { const e = Object.assign(document.createElement(tag), set); e.append(...inside); return e }, p = (text, className = '') => el('p', { className, textContent: text }), button = (text, onclick, className = 'plain') => el('button', { type: 'button', textContent: text, onclick, className }), away = (text, href) => el('a', { textContent: text, href, target: '_blank', rel: 'noopener noreferrer' })
const cents = usd => usd < 0.01 ? 'less than 1 cent' : usd < 1 ? `${Math.round(usd * 100)} cent${Math.round(usd * 100) === 1 ? '' : 's'}` : `$${usd.toFixed(2)}`
/* Google's models by Google Cloud alone. The terms of its other route, Google AI Studio, say "not for consumer use" (Issues__Send, #1157). The list is in a version of our API that is out, and that never changes: so the page takes the route out. */
for (const m of PICTURES) m.at = m.at.filter(a => a !== 'google-ai-studio')
const WHY = { 'openai/gpt-5.4-image-2': 'Slower and dearer. In our comparison the only one that changed a drawing and left the rest alone.' }, SEEN = 'for a new picture. Yours goes along, and that can cost a little more. The real cost stands under the result'
const EXAMPLES = ['Make the sky blue, with a few white clouds.', 'Take away what stands in the background, and make it plain and light.', 'Make it look like a watercolour painting.', 'Make it brighter and warmer, as in the evening sun.'], SHORT = ['Blue sky', 'Plain background', 'Watercolour', 'Evening sun']
const FAULTS = { key: 'OpenRouter does not accept the key any more. It may have ended. Press again to sign in.', refused: 'This was refused, by OpenRouter or by the model. It can be about what the picture shows, or what you asked for.', request: 'OpenRouter could not take this for this model. Try another model.', rate: 'Too many pictures just now. Wait a little, and try again.', late: 'No picture came in time. It may still cost something.', down: 'The model did not work just now. Try again, or another model.', network: 'OpenRouter could not be reached.', cut: 'The connection broke before the picture was whole. It may still cost something.', answer: 'What came is no picture that this page can show. It may still cost something.' }
const HIDES = { key: 'a key', link: 'a link with a secret in it', words: 'the words of a backup', password: 'a password' }
let key = null, info = null, manage = null, spent = 0, unsure = false, busy = null, unsaved = 0, model = PICTURES[0], given = null          // given: { blob, address, name }

const tell = (...what) => $('says').replaceChildren(...what[0] ? what.map(w => typeof w === 'string' ? p(w) : el('p', {}, w)) : [])
function forget() { noSignIn(); busy?.abort(); key = info = null; spent = 0; unsure = false }
function say() {
    $('after').hidden = !given; $('chosen').textContent = `By ${model.name}, about ${cents(model.usd)}. Change`; $('who').textContent = `When you press, your picture and your words go to OpenRouter and to ${model.who}. ${model.keeps} We do not read pictures for passwords.`; $('price').textContent = `About ${cents(model.usd)} ${SEEN}.`
    $('go').textContent = busy ? 'Stop' : key ? 'Change the picture' : 'Sign in and change the picture'; $('choose').textContent = given ? 'Choose another picture' : 'Choose a picture'; $('choose').classList.toggle('main', !given); $('file').disabled = !!busy
    $('account').replaceChildren(...key ? [p(`Signed in. ${unsure ? 'At most ' : ''}$${Math.max(0, (info.left ?? info.limit) - spent).toFixed(2)} of $${info.limit.toFixed(2)} left on this key.`), button('Disconnect', () => { const at = manage; forget(); say(); tell('This page has forgotten the key.', away('End it at OpenRouter', at)); $('choose').focus() })]
        : given ? [p(`The first time, a window of OpenRouter opens. You pay there, from your own credit. We ask for a key with a limit of $${LIMIT} that ends after one day. The key stays in the memory of this page.`)] : [])
}
/** Opens a file here, makes it no larger than it needs to be, and draws it anew: only what one sees goes on. */
async function open(file) {
    if (busy || !file) return; tell('')
    if (file.size > LARGE) return tell('This file is larger than 40 MB. Choose a smaller one.')
    const kind = kindOf(new Uint8Array(await file.slice(0, 16).arrayBuffer())); if (!kind) return tell('This is no picture that this page can open. It takes PNG, JPEG and WebP.')
    let blob; try {
        const seen = await createImageBitmap(file), less = Math.min(1, SIDE / Math.max(seen.width, seen.height)), canvas = el('canvas', { width: Math.max(1, Math.round(seen.width * less)), height: Math.max(1, Math.round(seen.height * less)) }); canvas.getContext('2d').drawImage(seen, 0, 0, canvas.width, canvas.height); seen.close()
        blob = await new Promise(ok => canvas.toBlob(ok, kind.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.92)); if (!blob) throw new Error('empty')
    } catch { return tell('This browser cannot open that picture. Choose another one, or save it as JPEG first.') }
    use(blob, 'Your picture')
}
function use(blob, name) {
    if (given) URL.revokeObjectURL(given.address); given = { blob, address: URL.createObjectURL(blob), name }; $('given').replaceChildren(el('h2', { textContent: name }), el('img', { src: given.address, alt: name })); $('empty').hidden = true; say(); $('words').focus({ preventScroll: true })
}
/** Signs in, at a press. true when there is a key that has a limit and an end. */
async function enter() {
    tell('Waiting for the window of OpenRouter…'); const got = await signIn({ limit: LIMIT, ends: ENDS, label: 'Change a picture', back: '/chat/back/' }); if (!got) { tell('You are not signed in, and nothing was sent. Your picture is still here.'); return false }
    const at = await manageAt(got); let i = null; try { i = await keyInfo({ key: got }) } catch { /* below */ } const ends = Date.parse(i?.ends)
    if (!(i?.limit > 0) || !(ends > Date.now())) { tell(i ? 'This page takes only a key that has a limit and an end. Press again, and leave both as they are.' : 'OpenRouter made a key, but did not say what limit it has. So this page did not take it.', away('End that key at OpenRouter', at)); return false }
    key = got; info = { ...i, ends }; manage = at; spent = 0; unsure = false; tell(''); return true
}
async function make() {
    if (busy || !given) return; const box = $('words'), job = { text: box.value.trim(), model, from: given.blob }; if (!job.text) { tell('Say first what should be different.'); return box.focus() }
    const hidden = look(job.text); if (hidden) { tell(`This looks like ${HIDES[hidden] ?? 'a secret'}. Nothing was sent. Take it out, and press again.`); return box.focus() }
    let prompt; try { prompt = changing(job.text) } catch { return tell('This text is too long: at most 20,000 letters.') }
    const mine = busy = new AbortController(); say(); let card = null, clock
    try {
        if (!key && !await enter()) return; if (mine.signal.aborted) return tell('Stopped. Nothing was sent, and nothing was paid.'); say()
        const time = p('', 'small'), began = Date.now(), tick = () => { time.textContent = `${job.model.name} is at work: ${Math.round((Date.now() - began) / 1000)} seconds. It can take up to two minutes.` }
        card = el('article', {}, el('div', { className: 'wait wide', ariaHidden: 'true' }), time); tick(); clock = setInterval(tick, 1000); $('made').prepend(card); card.scrollIntoView({ block: 'nearest' }); tell(`${job.model.name} is changing your picture.`)
        const got = await picture({ key, model: job.model, prompt, from: job.from, signal: mine.signal, title: 'Change a picture (unofficial)' })
        if (got.stopped) { unsure = true; card.remove(); return tell('You stopped this. We do not know what it cost: some models finish the picture and charge for it.') }
        if (got.usd === null) unsure = true; else spent += got.usd; show(card, job, got); tell('Your new picture is here. Compare it with yours below it.')
    } catch (e) {
        card?.remove(); if (e?.cost) spent += e.cost.usd; else if (['late', 'cut', 'answer'].includes(e?.code)) unsure = true
        if (e?.code === 'credit') tell(info && (info.left ?? info.limit) - spent < job.model.usd ? 'The limit of this key is used. Disconnect, and sign in again for a new one.' : 'OpenRouter says that there is not enough credit in your account.', el('a', { href: '/guide/#credit', textContent: 'How to add credit' }))
        else { tell(FAULTS[e?.code] ?? 'Something went wrong in this page. Nothing more is sent.'); if (e?.code === 'key') key = info = null }
    } finally { clearInterval(clock); if (busy === mine) busy = null; say() }
}
function show(card, job, got) {
    const address = URL.createObjectURL(got.blob), state = { saved: false }; unsaved++; const saved = () => { if (!state.saved) { state.saved = true; unsaved-- } }
    card.replaceChildren(el('img', { src: address, alt: `Changed by ${job.model.name}: ${job.text.replace(/\s+/g, ' ').slice(0, 120)}` }), p(job.text), p(`${job.model.name} · ${got.usd === null ? 'what it cost is not known' : `cost ${cents(got.usd)}`} · ${Math.round(got.ms / 1000)} seconds`, 'small'),
        el('div', { className: 'row' }, el('a', { href: address, download: `picture-${new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')}.${got.ending}`, className: 'button main', textContent: 'Save', onclick: saved }), button('Change this one further', () => { if (busy) return; use(got.blob, 'The one that you change now'); $('words').value = ''; tell('Your next change begins from this picture.') }),
            button('Take it away', () => { if (!state.saved && !confirm('This picture is not saved. Take it away?')) return; saved(); URL.revokeObjectURL(address); card.remove(); $('words').focus() })),
        el('p', { className: 'small' }, 'To give it to somebody, encrypted: save it, then ', away('send it with SGit Send', 'https://send.sgit.ai/send/'), '.'))
}

if (window.top !== window) document.body.replaceChildren(el('main', {}, p('This page works only in a tab of its own.'), el('p', {}, away('Open it in a tab', `${location.origin}/pictures/change/`))))
else {
    $('form').hidden = false; $('says').setAttribute('role', 'status'); const drop = $('drop'), over = is => drop.classList.toggle('over', is)
    $('models').replaceChildren(el('legend', { textContent: 'Who changes it?' }), el('div', { className: 'chips' }, ...PICTURES.map(m => el('label', {}, el('input', { type: 'radio', name: 'models', value: m.id, checked: m === model, onchange: () => { model = m; say() } }), el('span', {}, el('strong', { textContent: m.name }), ` about ${cents(m.usd)}`, el('small', { textContent: WHY[m.id] ?? m.why }))))))
    $('examples').append(el('span', { className: 'small', textContent: 'Try:' }), ...EXAMPLES.map((text, n) => button(SHORT[n], () => { $('words').value = text; $('words').focus() }, 'chip')))
    $('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; await open(f) }; $('go').onclick = () => busy ? busy.abort() : make(); $('words').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); make() } }
    addEventListener('dragover', e => { e.preventDefault(); over(true) }); addEventListener('dragleave', () => over(false)); addEventListener('drop', e => { e.preventDefault(); over(false); open(e.dataTransfer.files[0]) }); addEventListener('paste', e => { const f = [...e.clipboardData.files][0]; if (f) { e.preventDefault(); open(f) } })
    addEventListener('beforeunload', e => { if (unsaved > 0) e.preventDefault() }); addEventListener('pagehide', forget); addEventListener('pageshow', e => { if (e.persisted) say() }); say()
}
