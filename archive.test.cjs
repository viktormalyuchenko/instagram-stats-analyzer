const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const JSZip=require('./vendor/jszip.min.js'),a=require('./analyzer.js');
(async()=>{const source=fs.readFileSync(__dirname+'/script.js','utf8');const read=source.slice(source.indexOf('async function readExport('),source.indexOf('async function handleFiles('));const context=vm.createContext({JSZip,loadLibrary:async()=>{},window:{},JSON,Error,Object});vm.runInContext(read+';this.readExport=readExport',context);
const fileName=fs.readdirSync(__dirname).find(n=>/^instagram-.*\.zip$/.test(n));if(!fileName){console.log('SKIP: private fixture is not installed');return;}const buffer=fs.readFileSync(path.join(__dirname,fileName));buffer.name=fileName;buffer.size=buffer.length;
const data=await context.readExport(buffer);const report=a.analyze(a.merge([data]).data,2026,'Asia/Qyzylorda'),d=report.details;
assert.equal(d.totalLikes,100);assert.equal(d.reelLikes,90);assert.equal(d.favorites,1049);assert.equal(d.watches.total,1112);assert.equal(d.watches.reels,915);assert.equal(d.notBack.length,80);assert.equal(d.bestie.videosSent,428);assert.equal(d.bestie.videosReceived,715);assert.equal(d.bestie.count,1593);
assert(!Object.keys(data.files).some(p=>/contacts|device|login|payment|advertisers/.test(p)),'reader only selects required files');assert(Object.keys(data.files).length<60);
console.log('PASS: actual ZIP reader and fixture aggregates; unrelated private sections excluded');})();
