const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const files=require('./public-files.cjs'),allowed=new Set(files),origin='https://inst.viktoor.ru';
assert(!files.some(f=>/\.zip$|^(private|exports|\.git)\//.test(f)));
for(const file of files.filter(f=>f.endsWith('.html'))){
 const text=fs.readFileSync(path.join(__dirname,file),'utf8');
 assert.equal((text.match(/<h1\b/g)||[]).length,1,`${file}: one h1`);
 const expected=origin+'/'+(file==='index.html'?'':file.replace(/index\.html$/,''));
 assert(text.includes(`rel="canonical" href="${expected}"`),`${file}: canonical`);
 const ids=[...text.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,`${file}: unique ids`);
 for(const m of text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(m[1]);
 for(const m of text.matchAll(/\b(?:href|src)="([^"]+)"/g)){
  const url=new URL(m[1].replace(/&amp;/g,'&'),origin+'/'+file);
  if(url.origin!==origin)continue;
  let target=decodeURIComponent(url.pathname).slice(1);if(!target||target.endsWith('/'))target+='index.html';
  assert(allowed.has(target),`${file}: missing public target ${target}`);
  if(url.hash){const dest=fs.readFileSync(path.join(__dirname,target),'utf8');assert(dest.includes(`id="${url.hash.slice(1)}"`),`${file}: missing anchor ${url.hash}`);}
 }
}
const sitemap=fs.readFileSync(__dirname+'/sitemap.xml','utf8');
for(const f of files.filter(f=>f.endsWith('.html')))assert(sitemap.includes(origin+'/'+(f==='index.html'?'':f.replace(/index\.html$/,''))));
console.log('PASS: all public links, anchors, unique IDs, canonical URLs, JSON-LD and sitemap; private files excluded');
