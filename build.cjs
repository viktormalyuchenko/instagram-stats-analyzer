const fs=require('node:fs'),path=require('node:path'),files=require('./public-files.cjs');
const root=__dirname,out=path.join(root,'dist');fs.mkdirSync(out,{recursive:true});
for(const file of files){const target=path.join(out,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,file),target);}
console.log(`Built ${files.length} public files in dist; exports are never copied.`);
