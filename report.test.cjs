const vm=require('node:vm'),fs=require('node:fs');
const assert=require('node:assert/strict');const a=require('./analyzer.js');const t=Date.UTC(2026,5,1),event=(id,ms=t)=>({timestamp:ms/1000,label_values:[{label:'URL',href:`https://instagram.com/reel/${id}/`}]});
const profile={profile_user:[{string_map_data:{Username:{value:'me'},Name:{value:'My Name'}}}]};
const files={'personal_information/personal_information/personal_information.json':profile,'your_instagram_activity/likes/liked_posts.json':[event('a')],'messages/inbox/friend/message_1.json':{title:'Friend',participants:[{name:'My Name'},{name:'Friend'}],messages:[{sender_name:'My Name',timestamp_ms:t,share:{link:'https://instagram.com/reel/x/'}},{sender_name:'Friend',timestamp_ms:t+3600000,share:{link:'https://instagram.com/reel/y/'}}]}};
let r=a.analyze({files},2026,'UTC');assert.equal(r.details.bestie.count,2);assert.equal(r.details.bestie.sent,1);assert.equal(r.details.bestie.received,1);assert.equal(r.details.activityCount,2,'received messages are not personal actions');
let following=n=>({relationships_following:[{title:n,string_list_data:[{value:n,timestamp:t/1000}]}]});
const first={files:{...files,'connections/followers_and_following/following.json':following('old')}};const last={files:{...files,'your_instagram_activity/likes/liked_posts.json':[event('b',t+86400000)],'connections/followers_and_following/following.json':following('new')}};
let merged=a.merge([last,first]);r=a.analyze(merged.data,2026,'UTC');assert.equal(r.details.totalLikes,2);assert.equal(r.details.following,1);assert.equal(merged.data.files['connections/followers_and_following/following.json'].relationships_following[0].title,'new');assert.equal(r.details.bestie.count,2);
const old={files:{'your_instagram_activity/likes/liked_posts.json':{likes_media_likes:[{string_list_data:[{href:'https://instagram.com/reel/x/',timestamp:t/1000}]}]}}};assert.equal(a.analyze(old,2026,'UTC').details.reelLikes,1);
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(__dirname+'/report.js','utf8')+';this.view=ReportView',ctx);r=a.analyze({files},2026,'UTC');r.stats.profile.slideInfo.userName='<img src=x onerror=alert(1)>';r.details.bestie.name='<script>private</script>';
const slides=ctx.view.build(r,{hideName:true});const html=slides.map(ctx.view.card).join('');assert(!html.includes('private'));assert(!html.includes('onerror'));assert.equal(slides.at(-1).kind,'summary');
const exposed=ctx.view.build(r).map(ctx.view.card).join('');assert(exposed.includes('&lt;script&gt;private&lt;/script&gt;'));assert(!exposed.includes('<script>private'));
console.log('PASS: split messages, sender attribution, incoming exclusion, latest snapshots, legacy JSON, privacy and HTML escaping');

r.details.watches={total:1112,days:6.807,daily:163,reels:915};
let views=ctx.view.build(r).find(s=>s.id==='views');assert.equal(views.label,'видеопросмотров за последние 7 дней');assert(!views.chips.join(' ').includes('915'));
r.details.watches.days=120;views=ctx.view.build(r).find(s=>s.id==='views');assert.equal(views.label,'видеопросмотров за 120 дней');
const week=ctx.view.build(r).find(s=>s.id==='week');assert.equal(week.bars.filter(b=>b.peak).length,1);assert(ctx.view.card(week).includes('class="is-peak"'));
console.log('PASS: truthful viewing period and peak weekday highlight');

const shared=ctx.view.build(r,{hideName:true}).map(ctx.view.shareCard).join('');assert(!shared.includes('private'));assert(!shared.includes('onerror'));assert(shared.includes('inst.viktoor.ru'));assert(shared.includes('share-art'));console.log('PASS: share-card privacy and branding');
