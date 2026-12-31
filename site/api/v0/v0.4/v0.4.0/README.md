# The API for OpenRouter, v0.4.0

Modules for a web page: no server, no storage, no log, nothing from others. Unofficial: not made or endorsed by OpenRouter.

```js
import { signIn, keyInfo, unfit, offers, chat } from '/api/v0/v0.4/v0.4.0/openrouter-api.mjs'

const [model] = await offers()                                   // our list, the first one is the default
const key = await signIn({ limit: '1', ends: '1-day', label: 'My page', back: '/back/' })   // at a press; null: closed
const info = await keyInfo({ key })
if (unfit(info)) throw new Error('not a key for this page')          // no limit, no end, or not made for asking models alone
const answer = await chat({ key, model: model.id, messages: [{ role: 'user', content: 'Hello' }],
    more: { provider: { only: [model.at], data_collection: 'deny', zdr: true } } })
box.textContent = answer.text                                    // text, never HTML
```

- **The page that the sign-in comes back to** loads `back.mjs`, and has an element with the id `back-says`
- **The policy** of the page needs `connect-src https://openrouter.ai`, and nothing more for this
- **The key** is given to your page. Keep it in memory. Any other script on the same address could read it
- **To stop does not always stop the cost.** `answer.cost` is null when it is not known
- **Pin this version** in a page that touches a key, and check it against `manifest.json`

`openrouter.mjs`, the sign-in, the rule for the list and `look.mjs` are by cl-1.send.llm (Site__Tool__LLM a851c4d and Ask Send v0.1.3). Apache 2.0.

## Since v0.2.0: pictures

```js
import { PICTURES, SHAPES, wording, picture } from '/api/v0/v0.4/v0.4.0/openrouter-api.mjs'

const p = await picture({ key, model: PICTURES[0], prompt: wording('How bread is made: ...', 'process'), ratio: '16:9' })
img.src = URL.createObjectURL(p.blob)          // give the address back when it is not shown any more
```

- **Before the press** the page says who gets the words (`who`), what that company may keep (`keeps`) and what one try costs (`usd`)
- One call asks once and costs once. Hold a second press back while the first one runs
- The policy needs `img-src blob:` as well
- With `title`, OpenRouter counts the requests of your page under that name, in numbers that everybody can see

## New in v0.3.0: change a picture

`picture({ key, model, prompt: changing('Make the sky darker'), from: file })` sends a picture of the person along, and gives back a new one. The file goes to OpenRouter and to the company that runs the model.

## New in v0.4.0: which key a page may take

`unfit(info)` says in one word why a page takes no such key, or null when it may: `unknown`, `use`, `limit`, `end`. To take only small and short ones, `unfit(info, { most: 5, days: 7 })` also says `renews`, `much` and `long`.

`keyInfo` has one more field for it, `use`: true only when OpenRouter says that the key is no management key (`is_management_key` in https://openrouter.ai/openapi.json, read on 31 December 2026). When it says nothing, the answer is no.
