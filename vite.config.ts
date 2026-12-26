import {defineConfig,type Plugin} from 'vite';
// the dev server needs a local web socket; the published page must not allow it
const strictCsp:Plugin={name:'strict-csp',apply:'build',transformIndexHtml:h=>h.replace(' ws://localhost:*','')};
export default defineConfig({base:'./',plugins:[strictCsp],worker:{format:'es'},build:{target:'es2022'}});
