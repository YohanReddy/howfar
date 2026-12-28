import {defineConfig,type Plugin} from 'vite';
// Where the site lives. Search engines and link previews need full addresses, so change this when the domain changes.
const SITE='https://howfar.assorted-machines.workers.dev';
const site:Plugin={name:'site',transformIndexHtml:{order:'pre',handler:h=>h.replaceAll('%SITE%',SITE)},generateBundle(){
  this.emitFile({type:'asset',fileName:'robots.txt',source:`User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`});
  this.emitFile({type:'asset',fileName:'sitemap.xml',source:`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}/</loc></url></urlset>\n`});
}};
// the dev server needs a local web socket; the published page must not allow it
const strictCsp:Plugin={name:'strict-csp',apply:'build',transformIndexHtml:h=>h.replace(' ws://localhost:*','')};
export default defineConfig({base:'./',plugins:[site,strictCsp],worker:{format:'es'},build:{target:'es2022'}});
