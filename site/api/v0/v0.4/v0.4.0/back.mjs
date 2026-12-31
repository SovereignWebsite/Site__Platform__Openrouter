/* back.mjs: for the page where the sign-in of OpenRouter comes back to. It takes the code out of the address first, hands it over inside this address, and closes. It asks nothing of anybody. After Ask Send v0.1.3, by cl-1.send.llm.
 * The page has an element with id "back-says"; what happened is written there. */
import { WAY } from './signin.mjs'
const got = new URLSearchParams(location.search); history.replaceState(null, '', location.pathname)
const code = got.get('code'), state = got.get('state'), way = new BroadcastChannel(WAY)
if (code && state) way.postMessage({ code, state })
way.close(); const says = document.getElementById('back-says'); if (says) says.textContent = code ? 'Signed in. You can close this window.' : 'Not signed in. You can close this window.'; setTimeout(() => close(), 300)
