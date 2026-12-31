/* note.mjs: the one place where the page says that something happened, so that we can count it. Today it sends nothing and keeps nothing: how we count here is not settled yet.
 * What it may ever say is a word of WHAT, with the kind and the model of our own lists. Never what somebody wrote, a key, a price or a picture. */
export const WHAT = ['opened', 'signed-in', 'asked', 'made', 'failed', 'stopped', 'saved', 'other-model']
let send = null
export const connect = f => { send = f }
export function note(what, job) { if (send && WHAT.includes(what)) send(job ? { what, kind: job.kind.id, model: job.model.id } : { what }) }
