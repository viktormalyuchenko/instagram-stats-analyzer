const fs=require('node:fs'),path=require('node:path');
const root=__dirname,out=path.join(root,'dist');fs.mkdirSync(out,{recursive:true});
const files=['index.html','v3.css','instagram.css','analyzer.js','providers.js','report.js','script.js','support.js','metrika.js','robots.txt','sitemap.xml','CNAME','vendor/jszip.min.js','vendor/html2canvas.min.js'];
for(const file of files){const target=path.join(out,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,file),target);}
console.log(`Built ${files.length} public files in dist; exports are never copied.`);
