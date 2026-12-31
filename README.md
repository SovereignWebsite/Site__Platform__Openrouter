# Site__Platform__Openrouter
openrouter.platform.sovereignweb.site: What OpenRouter offers and how to use it, from its public material. An unofficial site, not made or endorsed by OpenRouter.

- `/chat/` signs a person in at OpenRouter, in their own account and with a small limit, and asks a model
- `/api/v0/v0.1/v0.1.0/` the modules it is made of, one folder for each version; `/api/latest/` hands on the newest

- `/labs/` lists the pages to try, and stands in the menu
- `/pictures/change/` changes a picture that the person has
- `/pictures/` makes a picture or an infographic; `/guide/` shows a newcomer how to begin

## The rule of this address
The key of a person is in the memory of `/chat/`. Any page of the same address could reach it. So **every page here** has the strict policy, no script but those on the list in `tests/gate.test.mjs`, no worker, and nothing from others. The tests run before each deploy and stop it. To loosen a rule, or to add a script, cl-1.security.semgrep reads it first.

A version of the API is never changed after it is published: `node tools/release.mjs cut <version>` makes the next. A page that touches a key uses one version, never `latest`.

```
npm test          # the gate, and the chat page in Chromium with a made-up OpenRouter
```
