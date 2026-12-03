const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const allowed=new Set(require('./public-files.cjs'));
http.createServer((req,res)=>{let name;try{name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1);}catch{res.writeHead(400).end();return;}
if(!name||name.endsWith('/'))name+='index.html';
if(allowed.has(name+'/index.html')){res.writeHead(301,{Location:'/'+name+'/'}).end();return;}
if(!allowed.has(name)){res.writeHead(404).end();return;}
const type=name.endsWith('.svg')?'image/svg+xml':name.endsWith('.png')?'image/png':name.endsWith('.ico')?'image/x-icon':name.endsWith('.html')?'text/html':name.endsWith('.css')?'text/css':name.endsWith('.xml')?'application/xml':name.endsWith('.txt')?'text/plain':'text/javascript';
res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});fs.createReadStream(path.join(__dirname,name)).pipe(res);
}).listen(8002,'127.0.0.1',()=>console.log('Instagram preview: http://127.0.0.1:8002'));
