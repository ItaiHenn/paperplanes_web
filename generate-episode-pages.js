#!/usr/bin/env node
/* Builds static SEO pages: episodes/<id>.html (full HTML, unique meta, content in source).
   Called automatically by generate-sitemap.js. Template = episode.html. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = __dirname, BASE = 'https://paperplanes.co.il';

const w = { localStorage:{getItem(){return null},setItem(){}}, document:{}, location:{search:''},
  fetch:()=>Promise.reject(), addEventListener(){} };
w.window = w; vm.createContext(w);
vm.runInContext(fs.readFileSync(path.join(root,'js/data.js'),'utf8'), w);
const eps = w.PP.episodes();

const esc = s => String(s||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const bare = t => !!t && /^https?:\/\/\S+$/.test(t.trim());
const paras = t => (t||'').split(/\n+/).map(s => { s=s.trim(); if(!s) return '';
  const m = s.match(/^#{2,3}\s+(.*)$/); return m ? `<h2 class="art-h2">${m[1]}</h2>` : `<p>${s}</p>`; }).join('');
const clip = s => (s||'').replace(/\s+/g,' ').trim().substring(0,160);

const tpl = fs.readFileSync(path.join(root,'episode.html'),'utf8');
const dir = path.join(root,'episodes'); fs.mkdirSync(dir,{recursive:true});

function setHtml(h, id, inner){
  const re = new RegExp(`(<(\\w+)[^>]*id="${id}"[^>]*>)([\\s\\S]*?)(</\\2>)`);
  if(!re.test(h)) throw new Error('missing #'+id);
  return h.replace(re, (_,a,_t,_b,c)=>a+inner+c);
}

let n=0;
for (const e of eps) {
  const url = `${BASE}/episodes/${encodeURIComponent(e.id)}.html`;
  const title = `${e.title} · מטוסי נייר`;
  const desc = esc(clip(e.description));
  const img = e.cover || `${BASE}/assets/podcast-cover.jpg`;
  let h = tpl;
  h = h.replace('<head>\n<meta charset="UTF-8">', `<head>\n<meta charset="UTF-8">\n<base href="/">`);
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  h = h.replace(/(<meta name="description" content=")[^"]*"/, `$1${desc}"`);
  h = h.replace(/(<link rel="canonical" href=")[^"]*"/, `$1${url}"`);
  h = h.replace(/(hreflang="[^"]+" href=")[^"]*"/g, `$1${url}"`);
  h = h.replace(/(property="og:title" content=")[^"]*"/, `$1${esc(title)}"`)
       .replace(/(property="og:description" content=")[^"]*"/, `$1${desc}"`)
       .replace(/(property="og:image" content=")[^"]*"/, `$1${esc(img)}"`)
       .replace(/(property="og:url" content=")[^"]*"/, `$1${url}"`)
       .replace(/(name="twitter:title" content=")[^"]*"/, `$1${esc(title)}"`)
       .replace(/(name="twitter:description" content=")[^"]*"/, `$1${desc}"`)
       .replace(/(name="twitter:image" content=")[^"]*"/, `$1${esc(img)}"`)
       .replace('content="website"', 'content="article"');
  h = setHtml(h,'eTitle', e.title + (e.title_en?`<small>${e.title_en}</small>`:''));
  h = setHtml(h,'eDesc', paras(e.description));
  h = setHtml(h,'paneHe', paras(bare(e.transcript_he) ? e.description : (e.transcript_he||e.description)));
  if (e.transcript_en && !bare(e.transcript_en)) h = setHtml(h,'paneEn', paras(e.transcript_en));
  h = h.replace('<script src="js/data.js"></script>', `<script>window.__EP_ID=${JSON.stringify(e.id)};</script>\n<script src="js/data.js"></script>`);
  fs.writeFileSync(path.join(dir,e.id+'.html'), h); n++;
}
console.log(`✅ episodes/ — ${n} static episode pages`);
