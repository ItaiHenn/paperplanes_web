/* Adds new podcast episodes from the RSS feed to SEED_EPISODES in js/data.js.
   Usage: RSS_URL=<feed> node sync-rss.js   (RSS_FILE=<path> to read a local file) */
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, 'js/data.js');

const un = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
const ent = s => s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&');
const text = h => ent(h).replace(/<br\s*\/?>|<\/p>/gi,'\n').replace(/<[^>]+>/g,'').replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n').trim();
const tag = (s, t) => { const m = s.match(new RegExp('<'+t+'[^>]*>([\\s\\S]*?)</'+t+'>')); return m ? un(m[1]).trim() : ''; };
const num = t => { const m = t.match(/^\s*(\d+)\s*[-–]/); return m ? m[1] : null; };

async function main() {
  const xml = process.env.RSS_FILE ? fs.readFileSync(process.env.RSS_FILE, 'utf8')
    : await (await fetch(process.env.RSS_URL)).text();
  let src = fs.readFileSync(FILE, 'utf8');
  const exist = src.split('var SEED_EPISODES')[1].split('];')[0];
  const nums = new Set([...exist.matchAll(/\bid:"ep-(\d+)-/g)].map(m => m[1]));
  const titles = new Set([...exist.matchAll(/\btitle:"((?:[^"\\]|\\.)*)"/g)].map(m => m[1]));
  const dates = [...exist.matchAll(/\bdate:"(\d{4}-\d{2}-\d{2})"/g)].map(m => m[1]).sort();
  const latest = dates[dates.length - 1];

  const out = [];
  for (const it of xml.split('<item>').slice(1)) {
    const title = tag(it, 'title');
    const n = num(title);
    const date = new Date(tag(it, 'pubDate')).toISOString().slice(0, 10);
    if (!title || date <= latest) continue;
    if ((n && nums.has(n)) || titles.has(JSON.stringify(title).slice(1, -1))) continue;
    const img = (it.match(/<itunes:image href="([^"]+)"/) || [])[1] || '';
    const dur = tag(it, 'itunes:duration').replace(/^00:/, '').replace(/^0(\d:)/, '$1');
    const guid = tag(it, 'guid').slice(0, 8);
    out.push({ id: 'ep-' + (n || guid), country: '', title, cover: img, spotify: tag(it, 'link'),
      date, duration: dur, description: text(tag(it, 'itunes:summary') || tag(it, 'description')) });
  }
  if (!out.length) { console.log('No new episodes.'); return; }
  out.sort((a, b) => b.date.localeCompare(a.date));
  const lines = out.map(e => '    ' + JSON.stringify(e).replace(/^\{"(\w+)":/, '{$1:').replace(/,"(\w+)":/g, ',$1:') + ',').join('\n');
  src = src.replace('var SEED_EPISODES = [\n', 'var SEED_EPISODES = [\n' + lines + '\n');
  fs.writeFileSync(FILE, src);
  console.log('Added ' + out.length + ': ' + out.map(e => e.id).join(', '));
}
main().catch(e => { console.error(e); process.exit(1); });
