/* Instagram exports stay in memory. No account API, uploads or message text rendering. */
const InstagramData = (() => {
  const fix = (value) => {
    if (typeof value !== 'string' || !/[\u00c0-\u00ff]/.test(value) || [...value].some(c => c.charCodeAt(0) > 255)) return value;
    try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(value, c => c.charCodeAt(0))); } catch { return value; }
  };
  function rows(value) {
    if (Array.isArray(value)) return value;
    if (!value || typeof value !== 'object') return [];
    if (value.timestamp || value.string_map_data || value.string_list_data || value.label_values) return [value];
    return Object.values(value).flatMap(v => Array.isArray(v) ? v : []);
  }
  function entries(row) { return row.label_values || []; }
  function timestamp(row) {
    return Number(row.timestamp || row.string_list_data?.[0]?.timestamp || row.string_map_data?.Time?.timestamp || Object.values(row.string_map_data || {}).find(v => v.timestamp)?.timestamp || 0) * 1000;
  }
  function url(row) {
    return row.string_map_data?.URL?.href || row.string_map_data?.URL?.value || entries(row).find(v => /^(URL|Ссылка)$/i.test(fix(v.label || '')))?.href || row.string_list_data?.[0]?.href || '';
  }
  const account = data => rows(data.files['personal_information/personal_information/personal_information.json'])[0]?.string_map_data || {};
  function snapshotDate(data) { return Object.entries(data.files || {}).filter(([p]) => /videos_watched|liked_posts|saved_posts/.test(p)).reduce((max,[,d]) => rows(d).reduce((n,r) => Math.max(n,timestamp(r)),max),0); }
  function merge(exports) {
    const accounts = exports.map(account).map(p => p.Username?.value).filter(Boolean);
    if (new Set(accounts.map(n => n.toLowerCase())).size > 1) throw new Error('Это архивы разных аккаунтов. Выбери файлы одного Instagram-аккаунта.');
    const files = {}, snapshotScores = {};
    const newestFirst = [...exports].sort((a,b) => snapshotDate(b)-snapshotDate(a));
    for (const data of newestFirst) {
      if (!data?.files || !Object.keys(data.files).length) throw new Error('Не найден JSON Instagram. Запроси архив в формате JSON.');
      for (const [path, value] of Object.entries(data.files)) {
        if (('/'+path).includes('/messages/')) {
          if (!files[path]) files[path] = { ...value, messages: [] };
          const seen = new Set(files[path].messages.map(m => JSON.stringify(m)));
          for (const m of value.messages || []) { const key = JSON.stringify(m); if (!seen.has(key)) { seen.add(key); files[path].messages.push(m); } }
        } else if (/connections\/followers_and_following\/(?:following|followers(?:_\d+)?)\.json$/.test(path)) {
          const kind = /\/followers(?:_\d+)?\.json$/.test(path) ? 'followers' : 'following';
          const score = snapshotDate(data);
          if (snapshotScores[kind] == null) snapshotScores[kind] = score;
          if (score === snapshotScores[kind] && !files[path]) files[path] = value;
        } else if (!files[path]) files[path] = value;
        else { const unique = new Map([...rows(files[path]), ...rows(value)].map(r => [JSON.stringify(r), r])); files[path] = [...unique.values()]; }
      }
    }
    return { data: { files }, provider: { analyze } };
  }
  function analyze(data, year, timezone = 'UTC') {
    const files = data.files;
    const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', minute: '2-digit' });
    const local = ms => Object.fromEntries(formatter.formatToParts(new Date(ms)).map(p => [p.type,p.value]));
    const inYear = ms => ms > 0 && Number(local(ms).year) === year;
    const get = regex => {
      const records = Object.entries(files).filter(([p]) => regex.test(p)).flatMap(([,d]) => rows(d));
      return [...new Map(records.map(r => [JSON.stringify(r),r])).values()];
    };
    const selected = regex => get(regex).filter(r => inYear(timestamp(r)));
    const profile = account(data), name = fix(profile.Username?.value || ''), ownName = fix(profile.Name?.value || name);
    const watched = selected(/(?:ads_and_topics|your_instagram_activity).*\/videos_watched\.json$/);
    const liked = selected(/\/likes\/liked_posts\.json$/), storyLikes = selected(/\/story_interactions\/story_likes\.json$/);
    const saved = selected(/\/saved\/saved_posts\.json$/), comments = selected(/\/comments\/post_comments_\d+\.json$/), likedComments = selected(/\/likes\/liked_comments\.json$/);
    const stories = selected(/\/story_interactions\/stories_viewed\.json$/), posts = selected(/\/ads_and_topics\/posts_viewed\.json$/);
    const followersPresent = Object.keys(files).some(p => /connections\/followers_and_following\/followers(?:_\d+)?\.json$/.test(p));
    const followingPresent = Object.keys(files).some(p => /connections\/followers_and_following\/following\.json$/.test(p));
    const followers = get(/connections\/followers_and_following\/followers(?:_\d+)?\.json$/), following = get(/connections\/followers_and_following\/following\.json$/);
    const identity = r => String(r.string_list_data?.[0]?.value || r.title || '').toLowerCase();
    const followerSet = new Set(followers.map(identity)), followingSet = new Set(following.map(identity));
    const notBack = following.filter(r => !followerSet.has(identity(r))).map(r => fix(r.string_list_data?.[0]?.value || r.title));
    const unfollowed = selected(/connections\/followers_and_following\/recently_unfollowed_profiles\.json$/);
    const hours = Array(24).fill(0), weekdays = Array(7).fill(0), days = new Set(), nights = new Set(); let latestNight = null, nightCount = 0;
    // Habits use annual interactions rather than extrapolating a single week of views.
    const activity = [...liked, ...storyLikes, ...saved, ...comments].map(timestamp);
    const dialogs = new Map();
    for (const [path, thread] of Object.entries(files)) {
      if (!/\/messages\/inbox\/.+\/message_\d+\.json$/.test('/' + path)) continue;
      const key = path.replace(/\/message_\d+\.json$/, '');
      if (!dialogs.has(key)) dialogs.set(key, { name: fix(thread.title || 'Собеседник'), sent: 0, received: 0, videosSent: 0, videosReceived: 0, count: 0, participants: thread.participants?.length || 0 });
      const dialog = dialogs.get(key);
      for (const m of thread.messages || []) {
        if (!inYear(m.timestamp_ms)) continue;
        dialog.count++;
        const sent = [ownName,name].filter(Boolean).includes(fix(m.sender_name || ''));
        if (sent) { dialog.sent++; activity.push(m.timestamp_ms); } else dialog.received++;
        if (/instagram\.com\/(?:reel|reels)\//i.test(m.share?.link || '')) { if (sent) dialog.videosSent++; else dialog.videosReceived++; }
      }
    }
    const contacts = [...dialogs.values()].filter(d => d.count > 0);
    const topFriends = contacts.filter(d => d.participants === 2 && d.videosSent + d.videosReceived > 0).sort((a,b) => (b.videosSent+b.videosReceived)-(a.videosSent+a.videosReceived) || b.count-a.count || a.name.localeCompare(b.name,'ru')).slice(0,3);
    const bestie = topFriends[0] || null;
    for (const ms of activity) {
      const p = local(ms), date = `${p.year}-${p.month}-${p.day}`, hour = Number(p.hour), day = new Date(`${date}T12:00:00Z`).getUTCDay();
      hours[hour]++; weekdays[day]++; days.add(date);
      if (hour < 5) { nightCount++; nights.add(date); const minutes = hour * 60 + Number(p.minute); if (!latestNight || minutes > latestNight.minutes) latestNight = { time: `${p.hour}:${p.minute}`, minutes, date: ms }; }
    }
    const times = watched.map(timestamp).sort((a,b) => a-b), span = times.length ? Math.max(1, (times.at(-1)-times[0])/86400000) : 0;
    const watches = { total: watched.length, reels: watched.filter(r => /\/(?:reel|reels)\//.test(url(r))).length, unique: new Set(watched.map(url).filter(Boolean)).size, days: span, start: times[0], end: times.at(-1), daily: span ? watched.length/span : 0 };
    const totalLikes = liked.length, reelLikes = liked.filter(r => /\/(?:reel|reels)\//.test(url(r))).length;
    const peakLikesMap = new Map(); for (const r of liked) { const p = local(timestamp(r)), date = `${p.year}-${p.month}-${p.day}`; peakLikesMap.set(date,(peakLikesMap.get(date)||0)+1); }
    const peakLikes = [...peakLikesMap].sort((a,b) => b[1]-a[1])[0];
    const sentReels = contacts.reduce((n,d) => n+d.videosSent,0), receivedReels = contacts.reduce((n,d) => n+d.videosReceived,0);
    if (!activity.length && !watched.length && !following.length && !followers.length && !stories.length) throw new Error('За выбранный год не нашлось активности. Попробуй другой год или полный архив JSON.');
    const nightPercent = activity.length ? Math.round(nightCount/activity.length*100) : 0;
    const title = nightPercent >= 20 ? 'Ночной курьер мемов' : sentReels > totalLikes ? 'Доставщик хорошего настроения' : saved.length > totalLikes ? 'Коллекционер «на потом»' : 'Ценитель своей ленты';
    const details = { watches, totalLikes, reelLikes, postLikes: totalLikes-reelLikes, storyLikes: storyLikes.length, favorites: saved.length, commentCount: comments.length, likedComments: likedComments.length, stories: stories.length, posts: posts.length, followers: followerSet.size, following: followingSet.size, followersPresent, followingPresent, notBack, newFollowing: following.filter(r => inYear(timestamp(r))).length, newFollowers: followers.filter(r => inYear(timestamp(r))).length, unfollowed: unfollowed.length, bestie, topFriends, contacts: contacts.length, sentReels, receivedReels, nightDays: nights.size, latestNight, nightPercent, activeDays: days.size, activityCount: activity.length, hourlyActivity: hours, weekdayCounts: weekdays, searches: [], peakLikes };
    const type = { title, description: 'Твой стиль — по лайкам, сохранениям и общению за выбранный год.', traits: [{ left: `Ночью ${nightPercent}%`, right: 'Днём', value: 100-nightPercent }, { left: 'Reels', right: 'Публикации', value: totalLikes ? (1-reelLikes/totalLikes)*100 : 50 }, { left: 'Сохраняешь', right: 'Лайкаешь', value: saved.length+totalLikes ? totalLikes/(saved.length+totalLikes)*100 : 50 }] };
    const period = times.length ? `${new Date(times[0]).toLocaleDateString('ru-RU',{timeZone:timezone})} — ${new Date(times.at(-1)).toLocaleDateString('ru-RU',{timeZone:timezone})}` : 'нет истории';
    return { platform: 'instagram', platformName: 'Instagram', year, timezone, details, type, stats: { profile: { slideInfo: { userName: name || 'Твой Instagram' } }, watchHistory: { slideInfo: { realVideoCount: watched.length, videoCount: watched.length, dateRange: period, hourlyActivity: hours } } } };
  }
  return { fix, rows, timestamp, url, merge, analyze };
})();
if (typeof module !== 'undefined') module.exports = InstagramData;
