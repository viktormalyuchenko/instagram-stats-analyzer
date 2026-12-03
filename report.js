/* Platform-independent story model and renderer, shared by playback and PNG export. */
const ReportView = (() => {
  const number = (n) => Number(n || 0).toLocaleString('ru-RU');
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const minutes = (n) => n >= 60 ? `${Math.floor(n / 60)} ч ${n % 60 ? `${n % 60} мин` : ''}`.trim() : `${n} мин`;
  const word = (n, forms) => forms[n % 100 >= 11 && n % 100 <= 14 ? 2 : n % 10 === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 ? 1 : 2];
  const date = (value, timezone) => new Date(value).toLocaleDateString('ru-RU', { timeZone: timezone, day: 'numeric', month: 'long' });
  const weekdays = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  function build(report, options = {}) {
    const {year, details:d, type} = report;
    const name = options.hideName ? '' : report.stats.profile.slideInfo.userName;
    const w = d.watches, pct = n => `${Math.round(n)}%`, date = value => new Date(value).toLocaleDateString('ru-RU',{timeZone:report.timezone,day:'numeric',month:'long'});
    const historyDays = Math.max(1, Math.ceil(w.days || 1));
    const historyPeriod = `${historyDays} ${word(historyDays, ['день', 'дня', 'дней'])}`;
    const slides = [{ id:'hello', theme:'violet', kind:'intro', title:`Твой ${year} в Instagram`, value: name ? `${name}, это твой год.` : 'Это был твой год.', label:'Лайки, мемы и все твои «смотри, это мы».', joke:'Архив распакован. У твоего большого пальца появился биограф.' }];
    if (d.totalLikes || d.storyLikes) slides.push({id:'likes',theme:'coral',title:'Сердечки выдавались по делу',value:number(d.totalLikes),counter:{value:d.totalLikes},label:'лайков публикациям за год',tiles:[{label:'Reels',value:number(d.reelLikes)},{label:'другим публикациям',value:number(d.postLikes)},{label:'сторис',value:number(d.storyLikes)}],chips:d.peakLikes?[`${d.peakLikes[1]} за ${date(`${d.peakLikes[0]}T12:00:00Z`)}`]:[],joke:d.reelLikes>d.postLikes?'Фотографии друзей держались достойно. Но Reels снова победили.':'Это не просто лайки. Это маленькие премии за попадание в настроение.',background:{type:'float',items:['♥','💗','💖','💕']}});
    if(w.total) slides.push({id:'views',theme:'night',title:'Твоя лента в цифрах',value:number(w.total),counter:{value:w.total},label:`видеопросмотров ${historyDays <= 8 ? 'за последние' : 'за'} ${historyPeriod}`,chips:[`≈ ${number(Math.round(w.daily))} в день`],tiles:w.days>=3?[{label:'при таком темпе за год · оценка',value:`≈ ${number(Math.round(w.daily*365))}`}]:[],joke:'Открыл проверить одно видео. Алгоритм понял это как приглашение на весь вечер.',background:{type:'float',items:['🎬','📱','🌀']}});
    if(d.activityCount) {const day=d.weekdayCounts.indexOf(Math.max(...d.weekdayCounts));const hour=d.hourlyActivity.indexOf(Math.max(...d.hourlyActivity));const total=d.weekdayCounts.reduce((a,b)=>a+b,0);slides.push({id:'week',theme:'cream',title:'У твоего Instagram есть расписание',value:`${String(hour).padStart(2,'0')}:00`,label:'любимый час лайков, сохранений и сообщений',bars:[1,2,3,4,5,6,0].map(i=>({label:weekdays[i],value:Math.round(d.weekdayCounts[i]/total*100),peak:i===day})),chips:[`Активных дней: ${d.activeDays}`],joke:`${['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'][day]}: у тебя планы. У ленты на тебя тоже.`});}
    if(d.latestNight) slides.push({id:'night',theme:'night',title:'Твой ночной след',value:d.latestNight.time,label:date(d.latestNight.date),chips:[`${d.nightDays} ночей после полуночи`,`${d.nightPercent}% действий с 00:00 до 05:00`],joke:`${d.latestNight.time}. «Ты спишь?» — вопрос риторический, если ты только что отправил мем.`,background:{type:'float',items:['🌙','✨','💤','⭐']}});
    if(d.bestie) slides.push({id:'bestie',theme:'peach',title:'Твой напарник по Reels',value:options.hideName?'Тот самый человек':d.bestie.name,label:`${number(d.bestie.count)} сообщений за год`,tiles:[{label:'Reels от тебя',value:number(d.bestie.videosSent)},{label:'Reels в ответ',value:number(d.bestie.videosReceived)}],chips:[`${number(d.bestie.videosSent+d.bestie.videosReceived)} Reels на двоих`],joke:'У вас не переписка, а совместная редакция мемного канала.',background:{type:'float',items:['🫶','💬','😂','💛']}});
    if ((d.topFriends || []).length > 1) slides.push({id:'friends',theme:'peach',title:'Твоя редакция Reels',value:'Мемы сами себя не отправят.',label:`Топ-${d.topFriends.length} по обмену Reels за ${year}`,friends:d.topFriends.map((friend,index)=>({...friend,name:options.hideName?`Друг №${index+1}`:friend.name})),joke:'У каждого свой вкус. Но рассылка мемов у вас работает без выходных.',background:{type:'float',items:['🫶','💬','😂','💛']}});
    if(d.followersPresent&&d.followingPresent) slides.push({id:'follows',theme:'lime',title:'Доклад о взаимности',value:number(d.notBack.length),counter:{value:d.notBack.length},label:'аккаунтов не подписаны в ответ',tiles:[{label:'ты читаешь',value:number(d.following)},{label:'читают тебя',value:number(d.followers)}],chips:[`${d.newFollowing} подписок в этом году`,`Отписался от аккаунтов: ${d.unfollowed}`],joke:'Часть из них — бренды. Не будем ждать, что кофейня подпишется на твой отпуск.'});
    if(d.favorites||d.commentCount||d.likedComments) slides.push({id:'extras',theme:'cream',title:'Склад очень важных находок',value:number(d.favorites),counter:{value:d.favorites},label:'сохранено за год',tiles:[{label:'комментариев',value:number(d.commentCount)},{label:'лайков комментариям',value:number(d.likedComments)}],joke:'Сохранить рецепт — почти приготовить. Остался один небольшой шаг.'});
    slides.push({id:'type',theme:'violet',title:'Твой стиль в Instagram',value:type.title,label:type.description,traits:type.traits,joke:'Диагноз: умеешь находить контент. Лечение: отправить другу.'});
    slides.push({id:'summary',kind:'summary',theme:'night',title:`${year} · Instagram`,value:type.title,label:'Мой год в Instagram',tiles:[{label:'лайков за год',value:number(d.totalLikes)},{label:'сохранено за год',value:number(d.favorites)},...(d.bestie?[{label:'напарник по Reels',value:options.hideName?'Тот самый человек':d.bestie.name}]:[]),...(d.followersPresent&&d.followingPresent?[{label:'не подписаны в ответ',value:number(d.notBack.length)}]:[])],joke:'Год прошёл. Мемы остались. Покажи свою историю друзьям.'});
    return slides.map(slide=>({...slide,name,year,platformName:'Instagram'}));
  }
  function backdrop(background) {
    if (!background?.items?.length) return '';
    if (background.type === 'float') return `<div class="story-backdrop floating-emojis" aria-hidden="true">${Array.from({ length: 18 }, (_, index) => `<i style="--x:${(index * 37 + 3) % 100}%;--y:${(index * 29 + 8) % 100}%;--flight:${12 + index % 7}s;--delay:-${index * 1.7}s;--size:${22 + index % 4 * 9}px">${escape(background.items[index % background.items.length])}</i>`).join('')}</div>`;
    const words = background.items.map((item) => item.slice(0, 100));
    return `<div class="story-backdrop text-tickers" aria-hidden="true">${Array.from({ length: 9 }, (_, row) => {
      const sequence = words.slice(row % words.length).concat(words.slice(0, row % words.length));
      const line = Array.from({ length: 2 }, () => sequence.map((text) => `<span>${escape(text)}</span>`).join('')).join('');
      return `<div class="ticker-row" style="--row:${row};--ticker-speed:${55 + row * 4}s"><div>${line}</div></div>`;
    }).join('')}</div>`;
  }
  function friendsList(friends) {
    return `<ol class="friends-ranking">${friends.map((friend,index)=>`<li><span class="friend-rank">${index+1}</span><div class="friend-person"><strong>${escape(friend.name)}</strong><span>От тебя: ${number(friend.videosSent)} · В ответ: ${number(friend.videosReceived)}</span></div><div class="friend-total"><b>${number(friend.videosSent+friend.videosReceived)}</b><span>Reels на двоих</span></div></li>`).join('')}</ol>`;
  }
  function card(slide) {
    const chips = (slide.chips || []).map((text) => `<span class="sticker">${escape(text)}</span>`).join('');
    const max = Math.max(1, ...(slide.bars || []).map((bar) => bar.value));
    return `<article class="story-card theme-${slide.theme} ${slide.kind || ''}" data-slide="${escape(slide.id)}">${backdrop(slide.background)}
      <div class="story-decoration" aria-hidden="true"><span>✦</span><span>✳</span><span>✦</span><span>↗</span></div>
      <header class="card-top"><span>${escape(slide.name)}</span><span>${slide.year} · ${escape(slide.platformName)}</span></header>
      <div class="card-main"><p class="eyebrow">${escape(slide.title)}</p><h2 class="story-value">${escape(slide.value)}</h2>
        ${slide.label ? `<p class="story-label">${escape(slide.label)}</p>` : ''}
        ${slide.bars ? `<div class="story-bars">${slide.bars.map((bar) => `<div class="${bar.peak ? 'is-peak' : ''}"${bar.peak ? ' aria-label="Самый активный день"' : ''}><span>${escape(bar.label)}</span><i style="--bar:${bar.value / max * 100}%"><b>${number(bar.value)}%</b></i></div>`).join('')}</div>` : ''}
        ${slide.list ? `<ol class="story-ranking">${slide.list.map((item) => `<li><span>${escape(item.text)}</span><b>×${item.count}</b></li>`).join('')}</ol>` : ''}
        ${slide.tiles ? `<div class="story-tiles">${slide.tiles.map((tile) => `<div><strong>${escape(tile.value)}</strong><span>${escape(tile.label)}</span></div>`).join('')}</div>` : ''}
        ${slide.friends ? friendsList(slide.friends) : ''}
        ${slide.traits ? `<div class="story-traits">${slide.traits.map((trait) => `<div><p><span>${escape(trait.left)}</span><span>${escape(trait.right)}</span></p><div class="trait-track"><i style="left:${Math.max(3, Math.min(97, trait.value))}%"></i></div></div>`).join('')}</div>` : ''}
        ${chips ? `<div class="story-stickers">${chips}</div>` : ''}
      </div><div class="card-bottom"><div class="story-joke"><span class="joke-avatar" aria-hidden="true">✦</span><small>INSTAGRAM VIKTOOR ГОВОРИТ</small><p>${escape(slide.joke)}</p></div><footer><span>ТВОИ ИТОГИ INSTAGRAM</span><b>inst.viktoor.ru ↗</b></footer></div>
    </article>`;
  }
  function shareCard(slide) {
    const numeric = /^[\d\s\u00a0\u202f:.,≈]+$/.test(slide.value);
    const length = Math.max(1, String(slide.value).length);
    const valueSize = numeric ? Math.min(26, 82 / (length * .62)) : length > 32 ? 9 : length > 18 ? 11 : 14;
    const name = slide.name ? `@${String(slide.name).replace(/^@/, '')}` : '';
    return card(slide)
      .replace('class="story-card ', 'class="story-card share-art ')
      .replace('data-slide=', `style="--share-value-size:${valueSize}cqw" data-slide=`)
      .replace(/<header class="card-top">[\s\S]*?<\/header>/, `<header class="card-top"><span>${escape(name)}</span><span>Итоги ${slide.year}</span></header>`)
      .replace('<small>INSTAGRAM VIKTOOR ГОВОРИТ</small>', '<small>ЛЕНТА ГОВОРИТ</small>')
      .replace(/<footer>[\s\S]*?<\/footer>/, '<footer class="share-brand"><span>Твой год в Instagram — попробуй</span><b>inst.viktoor.ru</b></footer>');
  }
  return { build, card, shareCard, friendsList, escape, number, minutes };
})();
