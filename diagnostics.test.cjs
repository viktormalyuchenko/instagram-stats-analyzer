const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const JSZip = require('./vendor/jszip.min.js');
const source = fs.readFileSync(__dirname + '/script.js', 'utf8');
const calls = [];
const context = vm.createContext({
  JSZip, loadLibrary:async()=>{}, navigator:{userAgent:'Mobile'}, state:{}, $:()=>({}),
  setUploadStatus(){}, goal:(...args)=>calls.push(args), requestAnimationFrame:fn=>fn(),
  DataProviders:{merge(){return {provider:{analyze(){throw Error('За выбранный год не нашлось активности.')}}}}}
});
vm.runInContext(source.slice(source.indexOf('async function readExport('),source.indexOf('function chartPercent(')),context);
async function check(file, reason) {
  calls.length = 0;
  file.name = 'PRIVATE.zip';
  await context.handleFiles([file]);
  assert.deepEqual(calls.map(c=>c[0]), ['start_analysis','analysis_error','analysis_error_'+reason]);
  assert.equal(calls[1][1].reason,reason);
  assert.equal(calls[1][1].file_type,'zip');
  assert(!JSON.stringify(calls).includes('PRIVATE'));
}
(async()=>{
  await check({size:251*1048576},'too_large');
  await check(Buffer.from('PRIVATE'),'zip');
  for (const [name,body,reason] of [
    ['index.html','PRIVATE','html'],['photo.jpg','PRIVATE','missing_json'],
    ['PRIVATE.json','{}','schema'],['your_instagram_activity/likes/PRIVATE.json','{','invalid_json'],
    ['your_instagram_activity/likes/PRIVATE.json','[]','no_activity']
  ]) {
    const zip = new JSZip();
    zip.file(name, body);
    await check(await zip.generateAsync({type:'nodebuffer'}),reason);
  }
})();
