/* signin.mjs: a key of the person, from the sign-in of OpenRouter: https://openrouter.ai/docs/guides/overview/auth/oauth. After Ask Send v0.1.3, by cl-1.send.llm; what is different: the key is given back and kept nowhere.
 *
 * The verifier never leaves the memory of this file. The window of the sign-in comes back to a page of ours that runs back.mjs, which hands the code over inside this address (BroadcastChannel);
 * It is taken only with the state of the sign-in that is open, once, and changed for a key with the verifier. */
import { HOST, Fault } from './openrouter.mjs'
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), fresh = () => b64(crypto.getRandomValues(new Uint8Array(32)))
/** The channel between signin.mjs and back.mjs, inside one address. */
export const WAY = 'openrouter-back'
export const ENDS = Object.freeze(['1-hour', '1-day', '7-days', '30-days'])          // there is no "never", on purpose
let open = null
export const stop = () => { open?.end(); open = null }

/** Opens the window of OpenRouter, at a press. It answers with the key, with null when the person closed the window, and throws a Fault. Call it at a press.
 *  limit: dollars, such as '1'. ends: one of ENDS. label: how the person finds the key at OpenRouter. back: the path of our page with back.mjs.
 *  The person can change the limit and the end there: so ask `keyInfo` what the key really has, and take none without both. */
export async function signIn({ limit, ends, label, back }) {
    if (!(Number(limit) > 0) || !ENDS.includes(ends) || !label || !/^\/[\w/.-]*$/.test(back ?? '') || back.startsWith('//')) throw new Fault('request', 'A key needs a limit, an end, a name and a page to come back to')
    stop(); const win = window.open('', '_blank', 'popup,width=520,height=760'); if (!win) throw new Fault('network', 'The browser did not open the window')          // at once, or the browser thinks that nobody pressed
    const verifier = fresh(), state = fresh(), way = new BroadcastChannel(WAY); let look, mine
    try {
        const code = await new Promise((ok, no) => {
            mine = open = { end: () => ok(null) }; way.onmessage = ({ data: m }) => { if (m && typeof m === 'object' && m.state === state && typeof m.code === 'string' && /^[\w.~-]{4,512}$/.test(m.code)) ok(m.code) }
            look = setInterval(() => { if (win.closed) setTimeout(() => ok(null), 1500) }, 500)
            crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(h => { win.location.replace(`https://openrouter.ai/auth?${new URLSearchParams({ callback_url: location.origin + back, code_challenge: b64(h), code_challenge_method: 'S256', key_label: label, limit, expiration: ends, state })}`) }).catch(no)
        }); if (!code) return null
        let r; try { r = await fetch(`${HOST}/auth/keys`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }), credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' }) } catch { throw new Fault('network', 'OpenRouter could not be reached') }
        let key; try { key = (await r.json()).key } catch { /* below */ } if (!r.ok || typeof key !== 'string' || !/^[\x21-\x7e]{8,512}$/.test(key)) throw new Fault('key', 'OpenRouter gave no key', { status: r.status }); return key
    } finally { clearInterval(look); way.close(); if (open === mine) open = null }
}
/** The page at OpenRouter where the owner changes or ends this key. It has a hash of the key and not the key, and opens only for the owner. */
export async function manageAt(key) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)); return `https://openrouter.ai/keys/${[...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('')}` }
