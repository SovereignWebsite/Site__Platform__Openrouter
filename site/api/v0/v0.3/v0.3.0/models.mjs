/* models.mjs: the models that we offer. We chose them (Dinis Cruz, 31 December 2026: "we will do the curation for the user"), and one public list of OpenRouter says, with no key, if each may be offered now
 * and what it costs: https://openrouter.ai/api/v1/endpoints/zdr.
 *
 * A model is offered when each route of its provider keeps nothing. A route with `safety_retention` may keep a question to look for abuse, and OpenRouter chooses among the routes of a provider: so one of
 * them, or one that does not say, is enough to leave it out. The rule is that of routes.mjs of Ask Send, by cl-1.send.llm, and so are these four, which it tried on 31 December 2026 with five questions each.
 * at: the provider for the request. who: the company that gets the question. why: one plain reason, from that trial or from the price list. The first one is chosen when the page opens (Dinis Cruz, 31 December 2026: "can you default to sonnet"). */
import { HOST, Fault } from './openrouter.mjs'
export const OURS = [
    { id: 'anthropic/claude-sonnet-5.6', at: 'amazon-bedrock', name: 'Claude Sonnet 5.6', maker: 'Anthropic', who: 'Amazon', why: 'The large one. It costs many times what the small ones do.' },
    { id: 'anthropic/claude-haiku-5.5', at: 'amazon-bedrock', name: 'Claude Haiku 5.5', maker: 'Anthropic', who: 'Amazon', why: 'Small, and the quickest in our trial.' },
    { id: 'mistralai/mistral-5-flash', at: 'mistral', name: 'Mistral 5 Flash', maker: 'Mistral', who: 'Mistral', why: 'Small, with the lowest price for long answers.' },
    { id: 'openai/gpt-6-luna', at: 'azure', name: 'GPT-6 Luna', maker: 'OpenAI', who: 'Microsoft', why: 'Small and cheap, for a second opinion.' },
]
/** Those of `ours` that may be offered now, each with price: { prompt, completion }, in dollars for one token, of the dearest of its routes. Throws a Fault when the list cannot be read: then nothing is offered. */
export async function offers({ ours = OURS, fetch = globalThis.fetch } = {}) {
    let list; try { const r = await fetch(`${HOST}/endpoints/zdr`, { credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' }); if (r.ok) list = (await r.json()).data } catch { /* below */ }
    if (!Array.isArray(list)) throw new Fault('network', 'The list of models could not be read')
    return ours.flatMap(m => {
        const mine = list.filter(e => e?.model_id === m.id && typeof e.tag === 'string' && e.tag.split('/')[0] === m.at), cost = k => { const all = mine.map(e => Number(e.pricing?.[k] ?? NaN)); return all.every(n => n > 0) ? Math.max(...all) : NaN }, price = { prompt: cost('prompt'), completion: cost('completion') }
        return mine.length && mine.every(e => e.safety_retention === false) && price.prompt > 0 && price.completion > 0 ? [{ ...m, price }] : []
    })
}
