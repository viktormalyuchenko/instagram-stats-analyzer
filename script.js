/* UI orchestration: files -> provider -> report -> shared story / export views. */
const $ = (id) => document.getElementById(id);
const state = { report: null, demo: false, slides: [], index: 0, timer: null, paused: false,
  hideName: false, hiddenSearches: new Set(), selected: new Set(), busy: false, exportBusy: false, focusBeforeStory: null };
const escapeHTML = ReportView.escape;
const libs = new Map();
let overlayScroll = 0, overlaysOpen = false, sharedBlob = null, sharedUrl = null, sharedName = '', shareRequest = 0;
function syncOverlays() {
  const open = !!document.querySelector('dialog[open]');
  if (open && !overlaysOpen) overlayScroll = window.scrollY;
  document.documentElement.classList.toggle('overlay-open', open);
  document.body.classList.toggle('overlay-open', open);
  if (open && !overlaysOpen) window.scrollTo(0, 0);
  if (!open && overlaysOpen) window.scrollTo(0, overlayScroll);
  overlaysOpen = open;
}
function goal(name, params = {}) { if (window.INSTAGRAM_METRICA_ID && typeof ym === 'function') ym(window.INSTAGRAM_METRICA_ID, 'reachGoal', name, { ui_version: 'instagram-2026', ...params }); }
function reportGoal(name, params = {}) { goal(state.demo ? `demo_${name}` : name, params); }
const experimentGroups = new Map();
function experimentGroup(name) {
  if (experimentGroups.has(name)) return experimentGroups.get(name);
  const key = 'experiment:' + name;
  let group;
  try { group = localStorage.getItem(key); } catch {}
  if (group !== 'A' && group !== 'B') {
    group = Math.random() < 0.5 ? 'A' : 'B';
    try { localStorage.setItem(key, group); } catch {}
  }
  experimentGroups.set(name, group);
  return group;
}
const coffeeGroup = () => experimentGroup('coffee_v1');
let coffeeSeen = new Set();
let coffeeAsked = false;
const coffeeObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    const link = entry.target;
    if (entry.intersectionRatio >= .5 && link.isConnected && !document.hidden &&
        (!document.querySelector('dialog[open]') || link.closest('dialog[open]'))) coffeeView(link);
  }
}, { threshold: .5 }) : null;
function coffeeView(link) {
  const place = link.dataset.coffee;
  if (coffeeSeen.has(place)) return;
  coffeeSeen.add(place);
  const counter = window.INSTAGRAM_METRICA_ID;
  if (counter && typeof ym === 'function') {
    ym(counter, 'params', { coffee_v1: coffeeGroup(), ['coffee_v1_' + place]: coffeeGroup() });
  }
  goal('coffee_' + place + '_view', { variant: coffeeGroup() });
}
function observeCoffee() {
  coffeeObserver?.disconnect();
  document.querySelectorAll('[data-coffee]').forEach(link => coffeeObserver?.observe(link));
}
document.addEventListener('visibilitychange', observeCoffee);
document.addEventListener('close', observeCoffee, true);
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-coffee]');
  if (!link) return;
  coffeeView(link);
  goal('coffee_' + link.dataset.coffee + '_click', { variant: coffeeGroup() });
});
function coffeeLink(place) {
  return '<a class="coffee-link" data-open-support data-coffee="' + place + '" href="https://yoomoney.ru/to/410016256312437" target="_blank" rel="noopener noreferrer">' + (coffeeGroup() === 'B' ? '❤️ Поддержать проект' : '☕ Угостить автора кофе') + ' ↗</a>';
}
function coffeeBlock(place) {
  const count = state.report.stats.watchHistory.slideInfo.realVideoCount;
  const title = count ? 'В твоей истории ' + count.toLocaleString('ru-RU') + ' ' +
    ({ one: 'просмотр', few: 'просмотра', many: 'просмотров' }[new Intl.PluralRules('ru').select(count)] || 'просмотров') + '!' : 'Как тебе итоги за ' + state.report.year + ' год?';
  return '<div class="coffee-box ym-hide-content"><div><strong id="coffee-' + place + '">' + title +
    '</strong><p>' + (coffeeGroup() === 'B' ? 'Сервис бесплатный. Если тебе понравились итоги, поддержи проект. Даже 50 ₽ будет приятно ❤️' : 'Я собрал всё это в одну историю. Если понравилось, можешь угостить меня кофе.') + '</p></div>' + coffeeLink(place) + '</div>';
}
function askForCoffee() {
  if (state.demo || coffeeAsked || $('secretShareConfirmation')?.hidden === false && $('shareDialog').open) return;
  const key = 'coffee-after-save-v1';
  try { if (sessionStorage.getItem(key)) return; } catch {}
  const dialog = document.createElement('dialog');
  dialog.className = 'coffee-dialog';
  dialog.setAttribute('aria-labelledby', 'coffee-save');
  dialog.innerHTML = coffeeBlock('save') + '<form method="dialog"><button class="text-button">Не сейчас</button></form>';
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();
  coffeeAsked = true;
  try { sessionStorage.setItem(key, '1'); } catch {}
  observeCoffee();
}
function savedImageGoal() { reportGoal('save_image'); goal(state.demo ? 'demo_save' : 'share_results'); askForCoffee(); }
function startOwnReport(source) { if ($('storyDialog').open) closeStory(); showUpload(source); }
function loadLibrary(name, url) {
  if (window[name]) return Promise.resolve();
  if (!libs.has(name)) libs.set(name, new Promise((resolve, reject) => {
    const script = document.createElement('script'); script.src = url;
    script.onload = () => window[name] ? resolve() : reject(new Error('Не удалось загрузить библиотеку.'));
    script.onerror = () => { libs.delete(name); reject(new Error('Нет связи с библиотекой. Проверь интернет и попробуй ещё раз.')); };
    document.head.appendChild(script);
  }));
  return libs.get(name);
}
function setUploadStatus(text, error = false) { $('uploadStatus').textContent = text; $('uploadStatus').classList.toggle('error', error); }
function showUpload(source = 'report') { if (state.busy || state.exportBusy || $('uploadModal').open) return; goal('open_upload', { source, from_demo: state.demo }); if (state.demo) goal('demo_to_upload', { source }); setUploadStatus(''); $('uploadModal').showModal(); }
function showGuide() { goal('view_guide'); $('uploadModal').close(); $('mainResults').hidden = true; $('mainContent').hidden = false; $('guide').scrollIntoView({ behavior: 'smooth' }); }
function refreshSlides() { state.slides = ReportView.build(state.report, { hideName: state.hideName, hiddenSearches: state.hiddenSearches }); }
async function readExport(file, info = {}) {
  const mb = file.size / 1048576;
  Object.assign(info, {
    file_type: file.name.toLowerCase().match(/\.(zip|json|html?|txt)$/)?.[1] || 'other',
    size_mb: mb > 500 ? '500+' : mb > 250 ? '250-500' : mb > 50 ? '50-250' : mb > 10 ? '10-50' : mb > 1 ? '1-10' : '0-1',
    zip_json:'unknown', zip_html:'unknown', stage:'input'
  });
  function fail(reason, message) {
    throw Object.assign(new Error(message), { analysisReason:reason });
  }
  if (file.size > 250 * 1024 * 1024) fail('too_large', 'Архив больше 250 МБ. Запроси JSON без фото и видео в высоком качестве.');
  if (!/\.zip$/i.test(file.name)) fail('format', 'Выбери ZIP из Instagram. Формат экспорта должен быть JSON.');
  info.stage = 'library';
  await loadLibrary('JSZip', 'vendor/jszip.min.js');
  info.stage = 'zip';
  const zip = await JSZip.loadAsync(file);
  const entries = Object.values(zip.files).filter(entry => !entry.dir);
  info.zip_json = entries.some(entry => /\.json$/i.test(entry.name)) ? 'yes' : 'no';
  info.zip_html = entries.some(entry => /\.html?$/i.test(entry.name)) ? 'yes' : 'no';
  if (info.zip_json === 'no') {
    if (info.zip_html === 'yes') fail('html', 'В ZIP найдены страницы HTML. Запроси новый экспорт Instagram в формате JSON и загрузи ZIP целиком.');
    fail('missing_json', 'В ZIP нет JSON. Проверь, что выбрана часть архива с данными об активности в формате JSON.');
  }
  const allowed = /(?:^|\/)(?:your_instagram_activity\/(?:likes|saved|comments|story_interactions)\/|your_instagram_activity\/messages\/inbox\/|messages\/inbox\/|connections\/followers_and_following\/|ads_information\/ads_and_topics\/(?:videos_watched|posts_viewed)\.json$|personal_information\/personal_information\/personal_information\.json$)/;
  const files = {}; let size = 0;
  for (const entry of entries) {
    if (entry.dir || !/\.json$/i.test(entry.name) || !allowed.test(entry.name)) continue;
    const declared = entry._data?.uncompressedSize || 0;
    if (declared > 150 * 1024 * 1024 || size + declared > 150 * 1024 * 1024) fail('json_size', 'Слишком большой объём JSON. Выбери архив с нужными разделами без лишних данных.');
    info.stage = 'extract';
    const text = await entry.async('string'); size += text.length;
    if (size > 150 * 1024 * 1024) fail('json_size', 'Слишком много JSON для обработки на устройстве. Выбери архив без лишних разделов.');
    const path = entry.name.replace(/^.*?(?=(?:your_instagram_activity|connections|ads_information|personal_information|messages)\/)/, '');
    info.stage = 'parse';
    files[path] = JSON.parse(text);
  }
  if (!Object.keys(files).length) fail('schema', 'В архиве нет нужных JSON Instagram. При экспорте выбери JSON и данные об активности.');
  return { files };
}
async function handleFiles(files) {
  if (state.busy || !files?.length) return;
  const info = { device: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'mobile' : 'desktop', batch: files.length > 1 ? 'multiple' : 'single' };
  state.busy = true; $('zipFileInput').disabled = true; goal('start_analysis');
  try {
    const exports = [];
    for (const [index, file] of Array.from(files).entries()) {
      setUploadStatus(`Читаем файл ${index + 1} из ${files.length}…`); exports.push(await readExport(file, info));
    }
    setUploadStatus('Собираем твою историю…'); await new Promise((resolve) => requestAnimationFrame(resolve));
    info.stage = 'merge';
    const merged = DataProviders.merge(exports);
    info.stage = 'analyze';
    const report = merged.provider.analyze(merged.data, Number($('yearSelect').value), Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    info.stage = 'render';
    report.fileCount = exports.length; showReport(report, false); goal('analysis_success');
    if (exports.length > 1) goal('merge_archives'); $('uploadModal').close();
  } catch (error) {
        const reason = error.analysisReason ||
      (error.name === 'NotReadableError' || error.name === 'NotFoundError' ? 'read' :
      info.stage === 'merge' && error.message?.includes('разных аккаунтов') ? 'accounts' :
      info.stage === 'analyze' && error.message?.includes('не нашлось активности') ? 'no_activity' :
      ({ library:'library', zip:'zip', extract:'zip', parse:'invalid_json', render:'render' })[info.stage] || 'other');
    const messages = {
      read:'Устройство не смогло прочитать файл. Сохрани ZIP на устройство и выбери его снова.',
      zip:'Не удалось распаковать ZIP. Скачай исходный архив заново и попробуй ещё раз.',
      invalid_json:'Не получилось прочитать JSON. Выбери исходный архив Instagram.',
      render:'Не получилось показать отчёт. Обнови страницу и попробуй ещё раз.',
      other:'Не удалось обработать данные. Проверь формат экспорта и попробуй другой архив.'
    };
    setUploadStatus(messages[reason] || error.message, true);
    goal('analysis_error', { ...info, reason });
    goal('analysis_error_' + reason);
  } finally { state.busy = false; $('zipFileInput').disabled = false; $('zipFileInput').value = ''; }
}
function chartPercent(value, total) {
  const percent = total ? value / total * 100 : 0;
  return percent > 0 && percent < 0.1 ? '<0,1%' : `${percent.toLocaleString('ru-RU', { maximumFractionDigits: 1 })}%`;
}
function activityChart(title, labels, values, tone) {
  const max = Math.max(...values, 0), total = values.reduce((sum, value) => sum + value, 0);
  if (!max) return '';
  const peak = values.indexOf(max), step = 600 / values.length;
  const bars = values.map((value, i) => {
    const height = value / max * 130, readout = `${labels[i]} — ${chartPercent(value, total)} действий`;
    return `<g class="chart-bar${i === peak ? ' is-selected' : ''}" role="button" tabindex="${i === peak ? '0' : '-1'}" aria-pressed="${i === peak}" aria-label="${escapeHTML(readout)}" data-readout="${escapeHTML(readout)}"><title>${escapeHTML(readout)}</title><rect class="chart-hit" x="${i * step}" y="0" width="${step}" height="185" fill="transparent"/><rect class="chart-column" x="${i * step + 3}" y="${150 - height}" width="${Math.max(3, step - 6)}" height="${height}" rx="3" fill="${tone}"/>${labels.length <= 12 || i % 3 === 0 ? `<text x="${i * step + step / 2}" y="174" text-anchor="middle">${escapeHTML(labels[i])}</text>` : ''}</g>`;
  }).join('');
  return `<article class="activity-chart"><div class="chart-heading"><h3>${escapeHTML(title)}</h3><p class="chart-readout" role="status" aria-live="polite">${escapeHTML(labels[peak])} — ${escapeHTML(chartPercent(max, total))} действий</p></div><svg viewBox="0 0 600 185" role="group" aria-label="${escapeHTML(title)}: доля действий. Стрелки влево и вправо выбирают столбец."><line x1="0" y1="151" x2="600" y2="151" stroke="#19191b20"/>${bars}</svg><p class="chart-touch-hint">Коснись столбца или проведи по графику</p></article>`;
}
function initReportCharts() {
  document.querySelectorAll('.activity-chart').forEach((chart) => {
    const svg = chart.querySelector('svg'), bars = [...chart.querySelectorAll('.chart-bar')];
    const peak = bars.findIndex((bar) => bar.classList.contains('is-selected'));
    let selected = peak;
    const select = (index, focus = false) => {
      if (index === selected && !focus) return;
      selected = index;
      bars.forEach((bar, i) => { bar.classList.toggle('is-selected', i === index); bar.setAttribute('aria-pressed', String(i === index)); bar.setAttribute('tabindex', i === index ? '0' : '-1'); });
      chart.querySelector('.chart-readout').textContent = bars[index].dataset.readout;
      if (focus) bars[index].focus();
    };
    const selectAtPointer = (event) => {
      const bounds = svg.getBoundingClientRect();
      select(Math.max(0, Math.min(bars.length - 1, Math.floor((event.clientX - bounds.left) / bounds.width * bars.length))));
    };
    svg.addEventListener('pointerdown', (event) => { if (event.isPrimary && event.button === 0) selectAtPointer(event); });
    svg.addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse' || event.buttons === 1) selectAtPointer(event); });
    chart.addEventListener('chart-reset', () => select(peak));
    svg.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') select(peak); });
    svg.addEventListener('pointercancel', () => select(peak));
    svg.addEventListener('focusout', (event) => { if (!svg.contains(event.relatedTarget)) select(peak); });
    bars.forEach((bar, index) => {
      bar.addEventListener('click', () => select(index));
      bar.addEventListener('focus', () => select(index));
      bar.addEventListener('keydown', (event) => {
        let next = index;
        if (event.key === 'ArrowRight') next = (index + 1) % bars.length;
        else if (event.key === 'ArrowLeft') next = (index + bars.length - 1) % bars.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = bars.length - 1;
        else if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault(); select(next, true);
      });
    });
  });
}
function reportCharts(report) {
  const w = report.stats.watchHistory.slideInfo, d = report.details;
  if (!d.activityCount) return '';
  return `<section class="report-charts"><div class="section-topline"><h2>Твой ритм в Instagram</h2></div><div class="activity-chart-grid">${activityChart('По часам', Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`), d.hourlyActivity, 'var(--peach)')}${activityChart('По дням недели', ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], [1, 2, 3, 4, 5, 6, 0].map((i) => d.weekdayCounts[i]), 'var(--lime)')}</div></section>`;
}
function showReport(report, demo) {
  coffeeSeen.clear();
  state.report = report; state.demo = demo; state.storyFinalReached = false; state.hideName = false; state.hiddenSearches = new Set();
  refreshSlides(); state.selected = new Set(state.slides.map((slide) => slide.id));
  $('mainContent').hidden = true; $('mainResults').hidden = false;
  const { stats, details, year } = report;
  const name = stats.profile.slideInfo.userName || 'Твой год';
  const w = stats.watchHistory.slideInfo;
  const d = details;
  const tableGroups = [
    {title:'♥ Лайки и находки за год',rows:[['Лайков публикациям',d.totalLikes],['Из них Reels',d.reelLikes],['Другим публикациям',d.postLikes],['Лайков сторис',d.storyLikes],['Сохранено',d.favorites],['Комментариев',d.commentCount],['Лайков комментариям',d.likedComments]]},
    {title:'▶ Свежая история просмотров',rows:[['Видеопросмотров в архиве',d.watches.total],['Со ссылкой на Reels',d.watches.reels],['Других видеопросмотров',d.watches.total-d.watches.reels],['Разных видео по ссылкам',d.watches.unique],['Период истории видео',w.dateRange],['Просмотров публикаций',d.posts],['Просмотров сторис',d.stories]]},
    {title:'💬 Общение и ритм за год',rows:[['Собеседников и групп',d.contacts],['Reels отправлено',d.sentReels],['Reels получено',d.receivedReels],...(d.bestie?[['Напарник по Reels',d.bestie.name],['Reels на двоих',d.bestie.videosSent+d.bestie.videosReceived]]:[]),['Дней с действиями',d.activeDays],['Ночей после полуночи',d.nightDays]]},
    ...(d.followersPresent&&d.followingPresent?[{title:'✦ Подписки на дату выгрузки',rows:[['Подписчиков',d.followers],['Подписок',d.following],['Не подписаны в ответ',d.notBack.length],['Новых подписок за год',d.newFollowing],['Новых подписчиков из текущего списка',d.newFollowers],['Ты недавно отписался от аккаунтов',d.unfollowed]]}]:[]),
  ];
  const rowCount = tableGroups.reduce((sum, group) => sum + group.rows.length, 0);
  let visibleRow = 0;
  const table = tableGroups.map((group, index) => `<tbody class="table-group" ${index ? 'data-extra hidden' : ''}><tr class="table-group-heading"><th colspan="2">${group.title}</th></tr>${group.rows.map(([key, value]) => { const hidden = ++visibleRow > 8; return `<tr ${hidden ? 'data-extra hidden' : ''}><th scope="row">${escapeHTML(key)}</th><td>${escapeHTML(value)}</td></tr>`; }).join('')}</tbody>`).join('');
  $('mainResults').innerHTML = `${demo ? '<section class="demo-convert"><div><p class="eyebrow">СЕЙЧАС ТЫ СМОТРИШЬ ПРИМЕР</p><h2>А что было в твоей ленте?</h2><p>Загрузи свой архив Instagram и получи личные итоги.</p></div><div class="demo-convert-actions"><button class="button primary" id="demoOwnReport">Создать мои итоги</button><button class="text-button" id="demoFileGuide">У меня пока нет файла</button></div></section>' : ''}<header class="results-header dashboard-header">${demo ? '<span class="result-demo">ДЕМО · ВЫМЫШЛЕННАЯ ИСТОРИЯ</span>' : ''}<p class="eyebrow">${year} · ${escapeHTML(report.platformName)}</p><h1>${escapeHTML(name)}, твои <em>итоги года.</em></h1><p>Итоги по доступным разделам архива${report.fileCount > 1 ? ` · объединено файлов: ${report.fileCount}` : ''}</p></header>
  <div class="dashboard-layout"><div class="dashboard-primary"><section class="story-launch"><div><span class="eyebrow">ТВОЙ ГОД ЗАСЛУЖИВАЕТ ИСТОРИИ</span><h2>Все твои «ещё одно».<br>В ${state.slides.length} слайдах.</h2><p>Рекорды, привычки и немного дружеского подкола. Включай — это про тебя.</p></div><button class="button primary" id="playReport"><span class="play-disc">▶</span><span>${demo ? 'Посмотреть сторис-пример' : 'Смотреть мои итоги'}<small>${state.slides.length} слайдов · около минуты</small></span><b>↗</b></button><p class="launch-hint">Тап — следующий слайд · удержание или пробел — пауза</p></section>
  ${reportCharts(report)}
  ${(d.topFriends || []).length ? `<section class="report-friends"><div class="section-topline"><h2>Твои напарники по Reels</h2><span>Топ-${d.topFriends.length}</span></div><p>Личные диалоги с наибольшим обменом Reels за ${year} год. Считаем отправленные и полученные ссылки.</p>${ReportView.friendsList(d.topFriends)}${d.topFriends.length<3?'<p class="stats-note">Показаны все подходящие диалоги из архива. Группы не участвуют.</p>':''}</section>` : ''}
  <section class="numbers-panel"><div class="section-topline"><h2>Вся твоя статистика</h2><span>${rowCount} показателей</span></div><table class="result-table" id="reportNumbers">${table}</table><button class="numbers-expand" id="toggleNumbers" aria-expanded="false">Показать все показатели (${rowCount}) ↓</button></section>
  </div>
  <aside class="dashboard-summary"><p class="eyebrow">ТВОЙ ГОД НА ОДНОЙ КАРТОЧКЕ</p><div class="summary-preview">${ReportView.card(state.slides.at(-1))}</div><button class="button dark summary-share" id="shareSummary">↗ Поделиться моими итогами</button><div class="summary-tools"><button class="button light" id="saveSummary">↓ Сохранить картинку</button><button class="button light" id="summaryCopyLink">Ссылка на сервис</button></div><p id="summaryStatus" role="status"></p><button class="text-button" id="openExport">Выбрать слайды для карусели →</button></aside></div>
  ${d.followersPresent&&d.followingPresent?`<details class="report-identity"><summary>Кто не подписан в ответ · ${d.notBack.length}</summary><p class="stats-note">Сравнение списков на дату выгрузки. Это не список тех, кто отписался.</p><div class="identity-list">${d.notBack.map(n=>`<span>@${escapeHTML(n)}</span>`).join('') || '<p>Все подписки взаимны.</p>'}</div></details>`:''}
  <a class="tiktok-promo" href="https://tiktok.viktoor.ru/?utm_source=instagram&amp;utm_medium=cross_promo&amp;utm_campaign=wrapped_2026" data-tiktok-promo="report"><p class="eyebrow">СИДИШЬ И В TIKTOK?</p><h3>Одна лента — хорошо. Итоги двух — ещё интереснее.</h3><span class="promo-link">Посмотреть мой год в TikTok</span></a>
  <details class="method"><summary>Как считаются итоги?</summary><p>Лайки, сохранения, комментарии и сообщения фильтруются по выбранному году в часовом поясе ${escapeHTML(report.timezone)}. Графики показывают долю действий: лайков, сохранений, комментариев и отправленных сообщений. Это распределение активности, а не экранное время.</p><p>История видео может охватывать короткий период — её даты указаны отдельно. Видео определяется как Reels только по ссылке /reel/. Оценка годового темпа в сторис — среднее за период истории, умноженное на 365; это не число фактических просмотров за год. Длительность видео не оцениваем.</p><p>Напарник — личный диалог с наибольшим обменом ссылками на Reels за год. Тексты переписок не показываем. Подписчики и подписки — состояние на момент выгрузки. Отсутствующий раздел не позволяет судить о полном числе событий. Совпадающие записи из нескольких архивов удаляются.</p></details><div class="result-ad" id="resultAd"></div>${demo ? '' : coffeeBlock('report')}<div class="return-home"><button class="text-button" id="uploadMore">${demo ? 'Создать мои итоги' : 'Загрузить другие файлы'}</button><button class="text-button" id="backHome">← На главную</button></div>`;
  initReportCharts();
  $('toggleNumbers').onclick = () => {
    const expanded = $('toggleNumbers').getAttribute('aria-expanded') !== 'true';
    $('reportNumbers').querySelectorAll('[data-extra]').forEach((row) => { row.hidden = !expanded; });
    $('toggleNumbers').setAttribute('aria-expanded', expanded);
    $('toggleNumbers').textContent = expanded ? 'Свернуть дополнительные показатели ↑' : `Показать все показатели (${rowCount}) ↓`;
  };
  $('shareSummary').onclick = () => openShare(state.slides.at(-1));
  $('summaryCopyLink').onclick = async () => {
    try { await navigator.clipboard.writeText('https://inst.viktoor.ru/'); $('summaryStatus').textContent = 'Ссылка на сервис скопирована. Личные данные не передаются.'; reportGoal('copy_service_link'); }
    catch { $('summaryStatus').textContent = 'Ссылка: https://inst.viktoor.ru/'; }
  };
  $('playReport').onclick = startStory; $('openExport').onclick = openExport;
  observeCoffee();
  $('saveSummary').onclick = async () => {
    const button = $('saveSummary'); button.disabled = true;
    try { await saveSingle(state.slides.at(-1)); } catch (error) { button.textContent = error.message; }
    finally { button.disabled = false; }
  };
  if (demo) { $('demoOwnReport').onclick = () => startOwnReport('demo_banner'); $('demoFileGuide').onclick = showGuide; }
  $('uploadMore').onclick = () => { if (!state.demo) goal('reset_analysis'); showUpload('report_footer'); };
  $('backHome').onclick = () => { state.demo = false; state.report = null; state.slides = []; $('mainResults').innerHTML = ''; $('mainResults').hidden = true; $('mainContent').hidden = false; window.scrollTo({ top: 0 }); };
  window.scrollTo({ top: 0 });

}
function clearStoryTimer() { cancelAnimationFrame(state.timer); state.timer = null; }
function startStory() {
  refreshSlides(); state.storyFinalReached = false; state.index = 0; state.paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!$('storyDialog').open) { state.focusBeforeStory = document.activeElement; $('storyDialog').showModal(); } renderStory(); goal(state.demo ? 'demo_play' : 'play_recap');
}
function updatePauseControl() {
  $('pauseStory').hidden = !state.paused;
  $('pauseStory').textContent = 'Ⅱ Пауза';
  $('pauseStory').setAttribute('aria-label', 'Продолжить историю');
}
function setStoryPaused(paused) {
  if (state.paused === paused) return;
  if (paused && state.tickStart != null) state.elapsed += performance.now() - state.tickStart;
  state.paused = paused; state.tickStart = null; clearStoryTimer();
  updatePauseControl();
  if (!paused) state.tickStart = performance.now();
  state.timer = requestAnimationFrame(tickStory);
}
function paintStory(elapsed, now = performance.now()) {
  const progress = $('storyProgress').children[state.index]?.firstElementChild;
  if (progress) progress.style.width = `${Math.min(100, elapsed / state.duration * 100)}%`;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let countersFinished = true;
  for (const counter of state.counters || []) {
    const position = reduced ? 1 : Math.max(0, Math.min(1, (now - state.contentStartedAt - counter.delay) / 1100));
    if (position < 1) countersFinished = false;
    const value = counter.value * (1 - Math.pow(1 - position, 3));
    counter.element.textContent = position >= 1 ? counter.final : counter.format(value);
  }
  return countersFinished;
}
function tickStory(now) {
  if (!$('storyDialog').open) return;
  const elapsed = state.paused ? state.elapsed : state.elapsed + now - state.tickStart;
  const countersFinished = paintStory(elapsed, now);
  if (state.paused) {
    if (!countersFinished) state.timer = requestAnimationFrame(tickStory);
    return;
  }
  if (elapsed >= state.duration) {
    if (state.index < state.slides.length - 1) moveStory(1);
    else { state.elapsed = state.duration; state.tickStart = null; state.paused = true; updatePauseControl(); }
    return;
  }
  state.timer = requestAnimationFrame(tickStory);
}
function renderStory() {
  clearStoryTimer(); (state.entryAnimations || []).forEach((animation) => animation.cancel());
  state.elapsed = 0; state.tickStart = null; state.entryAnimations = []; state.counters = []; state.contentStartedAt = performance.now();
  const slide = state.slides[state.index]; $('storyStage').innerHTML = ReportView.card(slide);
  state.duration = slide.list || slide.bars || slide.friends || slide.traits || slide.kind === 'summary' ? 11000 : 8500;
  $('storyProgress').innerHTML = state.slides.map((item, index) => `<button aria-label="Слайд ${index + 1}: ${escapeHTML(item.title)}" ${index === state.index ? 'aria-current="step"' : ''} class="${index < state.index ? 'done' : ''}" data-index="${index}"><i></i></button>`).join('');
  $('storyCounter').textContent = `${state.index + 1} / ${state.slides.length}`;
  updatePauseControl(); $('prevStory').disabled = state.index === 0;
  $('nextStory').textContent = state.index === state.slides.length - 1 ? '✓' : '→';
  $('nextStory').setAttribute('aria-label', state.index === state.slides.length - 1 ? 'Вернуться к отчёту' : 'Следующий слайд');
  $('storyDialog').classList.toggle('story-finale', slide.kind === 'summary');
  let finale = $('storyFinaleActions');
  if (!finale) { finale = document.createElement('div'); finale.id = 'storyFinaleActions'; finale.className = 'story-finale-actions'; $('storyDialog').appendChild(finale); }
  finale.hidden = slide.kind !== 'summary';
  finale.innerHTML = slide.kind === 'summary' ? `${state.demo ? '<button class="button primary" id="finaleOwnReport">Создать мои итоги</button>' : '<button class="button primary" id="finaleShare">Поделиться моими итогами ↗</button>'}<button class="text-button" id="finaleReplay">↻ Посмотреть ещё раз</button><button class="text-button" id="finaleReport">Вернуться к статистике →</button>` : '';
  if (slide.kind === 'summary' && !state.demo) { $('finaleShare').insertAdjacentHTML('afterend', coffeeLink('final')); observeCoffee(); }
  if (slide.kind === 'summary') { if (!state.storyFinalReached) { reportGoal('recap_final'); state.storyFinalReached = true; } if (state.demo) $('finaleOwnReport').onclick = () => startOwnReport('demo_finale'); else $('finaleShare').onclick = () => { setStoryPaused(true); openShare(slide); }; $('finaleReplay').onclick = startStory; $('finaleReport').onclick = closeStory; }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const card = $('storyStage').firstElementChild;
  if (!reduced) {
    const elements = [...card.querySelector('.card-main').children, card.querySelector('.story-joke')];
    elements.forEach((element, index) => {
      const animation = element.animate([{ opacity: 0, transform: 'translateY(22px) scale(.97)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 520, delay: index * 110, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' });
      state.entryAnimations.push(animation);
    });
    card.querySelectorAll('.story-bars i').forEach((bar, index) => {
      const animation = bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 700, delay: 350 + index * 35, easing: 'ease-out', fill: 'both' });
      bar.style.transformOrigin = 'left'; state.entryAnimations.push(animation);
    });
  }
  if (slide.counter) {
    const element = card.querySelector('.story-value');
    const format = slide.counter.format === 'minutes' ? (value) => ReportView.minutes(Math.round(value)) : (value) => `${ReportView.number(Math.round(value))}${slide.counter.suffix || ''}`;
    element.setAttribute('aria-label', slide.value);
    state.counters.push({ element, value: slide.counter.value, final: slide.value, format, delay: 110 });
  }
  card.querySelectorAll('.story-tiles strong').forEach((element) => {
    const final = element.textContent; const clean = final.replace(/[\s\u00a0\u202f]/g, '');
    if (!/^\d+(?:[.,]\d+)?$/.test(clean)) return;
    const decimals = clean.includes('.') || clean.includes(',') ? 1 : 0;
    state.counters.push({ element, value: Number(clean.replace(',', '.')), final, format: (value) => value.toLocaleString('ru-RU', { maximumFractionDigits: decimals, minimumFractionDigits: decimals }), delay: 350 });
  });
  paintStory(0);
  if (!state.paused) state.tickStart = performance.now();
  state.timer = requestAnimationFrame(tickStory);
}
function moveStory(delta) {
  if (state.exportBusy) return;
  if (state.index + delta >= state.slides.length) { closeStory(); return; }
  state.index = Math.max(0, state.index + delta); state.paused = false; renderStory();
}
function closeStory() { clearStoryTimer(); $('storyDialog').close(); state.focusBeforeStory?.focus(); }
function openExport() {
  refreshSlides(); $('hideName').checked = state.hideName; $('exportStatus').textContent = '';
  renderExportChoices(); $('exportDialog').showModal(); reportGoal('open_export');
}
function renderExportChoices() {
  refreshSlides(); const formatClass = $('exportFormat').value === 'post' ? ' export-post' : '';
  $('slideChoices').innerHTML = state.slides.map((slide) => `<label class="slide-choice"><input type="checkbox" value="${slide.id}" aria-label="Выбрать: ${escapeHTML(slide.title)}" ${state.selected.has(slide.id) ? 'checked' : ''}>${ReportView.shareCard(slide).replace('story-card ', `story-card${formatClass} `)}<span>${escapeHTML(slide.title)}</span></label>`).join('');
  $('searchPrivacy').hidden = !state.report.details.searches.length;
  $('searchChoices').innerHTML = state.report.details.searches.slice(0, 100).map((item, index) => `<label><input type="checkbox" data-search="${index}" ${state.hiddenSearches.has(item.text) ? '' : 'checked'}>${escapeHTML(item.text.slice(0, 100))}</label>`).join('');
  updateSelectionLabel();
}
function updateSelectionLabel() {
  const count = state.slides.filter((slide) => state.selected.has(slide.id)).length;
  $('downloadSelected').textContent = `↓ Скачать выбранные слайды (${count}) · ZIP`; $('downloadSelected').disabled = !count || state.exportBusy;
  $('toggleAllSlides').textContent = count === state.slides.length ? 'Снять выбор' : 'Выбрать все';
}
async function renderPng(slide, format = 'story') {
  await loadLibrary('html2canvas', 'vendor/html2canvas.min.js');
  await document.fonts.ready; $('exportStage').innerHTML = ReportView.shareCard(slide);
  const element = $('exportStage').firstElementChild; if (format === 'post') element.classList.add('export-post');
  await document.fonts.ready;
  await new Promise((resolve) => requestAnimationFrame(resolve));
  try {
    const originals = [element, ...element.querySelectorAll('*')];
    const styles = originals.map((node, index) => { node.dataset.exportIndex = index; const computed = getComputedStyle(node); return Object.fromEntries(Array.from(computed).map((key) => [key, computed.getPropertyValue(key)])); });
    const canvas = await html2canvas(element, { scale: 1, backgroundColor: null, logging: false, width: 1080, height: format === 'post' ? 1350 : 1920,
      onclone: (doc) => {
        const clone = doc.getElementById('exportStage').firstElementChild;
        [clone, ...clone.querySelectorAll('[data-export-index]')].forEach((node) => {
          Object.entries(styles[Number(node.dataset.exportIndex)]).forEach(([key, value]) => node.style.setProperty(key, value));
          node.style.animation = 'none'; node.style.transition = 'none';
        });
      },
    });
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Не удалось создать картинку.')), 'image/png'));
  } finally { $('exportStage').innerHTML = ''; }
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = name;
  document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function openShare(slide) {
  if (state.exportBusy) return;
  const request = ++shareRequest;
  sharedBlob = null; sharedName = `${state.report.platform}-${state.report.year}-${slide.id}.png`;
  if (sharedUrl) { URL.revokeObjectURL(sharedUrl); sharedUrl = null; }
  $('sharePreview').replaceChildren(); $('shareStatus').textContent = 'Готовим картинку…';
  $('saveSharedImage').disabled = true; $('nativeShareImage').hidden = true;
  $('shareDialog').showModal(); reportGoal('open_share', { card: slide.id === 'summary' ? 'summary' : 'slide' });
  try {
    state.exportBusy = true;
    const blob = await renderPng(slide);
    if (request !== shareRequest || !$('shareDialog').open) return;
    sharedBlob = blob; sharedUrl = URL.createObjectURL(blob);
    const image = new Image(); image.src = sharedUrl; image.alt = slide.title;
    $('sharePreview').replaceChildren(image); $('shareStatus').textContent = '';
    $('saveSharedImage').disabled = false;
    const file = new File([blob], sharedName, { type: 'image/png' });
    $('nativeShareImage').hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
  } catch (error) { $('shareStatus').textContent = error.message; }
  finally { state.exportBusy = false; }
}
async function saveSingle(slide) {
  if (state.exportBusy) return; state.exportBusy = true;
  try { const blob = await renderPng(slide); downloadBlob(blob, `${state.report.platform}-${state.report.year}-${slide.id}.png`); savedImageGoal(); }
  finally { state.exportBusy = false; }
}
async function downloadSelected() {
  if (state.exportBusy) return;
  const slides = state.slides.filter((slide) => state.selected.has(slide.id)); if (!slides.length) return;
  const report = state.report;
  state.exportBusy = true; updateSelectionLabel();
  $('hideName').disabled = true; $('exportFormat').disabled = true; $('toggleAllSlides').disabled = true;
  $('slideChoices').inert = true; $('searchChoices').inert = true;
  try {
    await loadLibrary('JSZip', 'vendor/jszip.min.js'); const zip = new JSZip();
    for (const [index, slide] of slides.entries()) {
      if (!$('exportDialog').open) throw new Error('Сохранение отменено');
      $('exportStatus').textContent = `Создаём слайд ${index + 1} из ${slides.length}…`;
      zip.file(`${String(index + 1).padStart(2, '0')}-${slide.id}.png`, await renderPng(slide, $('exportFormat').value));
    }
    $('exportStatus').textContent = 'Упаковываем слайды…';
    const blob = await zip.generateAsync({ type: 'blob' });
    if (!$('exportDialog').open) throw new Error('Сохранение отменено');
    downloadBlob(blob, `${report.platform}-${report.year}-viktoor.zip`);
    $('exportStatus').textContent = 'Готово! Слайды сохранены в ZIP. Можно загрузить их в сторис или карусель.'; goal(state.demo ? 'demo_download' : 'download_slides');
  } catch (error) { $('exportStatus').textContent = `Не получилось сохранить: ${error.message}`; }
  finally {
    state.exportBusy = false; $('hideName').disabled = false; $('exportFormat').disabled = false; $('toggleAllSlides').disabled = false;
    $('slideChoices').inert = false; $('searchChoices').inert = false; updateSelectionLabel();
  }
}
function demoReport() {
  const year = new Date().getFullYear(), files = {};
  const rows = (count, kind) => Array.from({length:count},(_,i)=>({timestamp:Math.floor(Date.UTC(year, i%11, i%27+1, i%5===0?2:20, i%60)/1000),label_values:[{label:'URL',href:`https://www.instagram.com/${i%10?'reel':'p'}/demo-${kind}-${i}/`}]}));
  files['personal_information/personal_information/personal_information.json']={profile_user:[{string_map_data:{Username:{value:'твой_ник'},Name:{value:'Ты'}}}]};
  files['your_instagram_activity/likes/liked_posts.json']=rows(260,'like');
  files['your_instagram_activity/saved/saved_posts.json']=rows(410,'save');
  files['your_instagram_activity/story_interactions/story_likes.json']=rows(32,'story');
  files['ads_information/ads_and_topics/videos_watched.json']=Array.from({length:420},(_,i)=>({timestamp:Math.floor(Date.UTC(year,10,25+i%7,12,i%60)/1000),label_values:[{label:'URL',href:`https://www.instagram.com/reel/demo-view-${i}/`}]}));
  files['connections/followers_and_following/following.json']={relationships_following:Array.from({length:18},(_,i)=>({title:`demo_${i}`,string_list_data:[{value:`demo_${i}`,timestamp:Math.floor(Date.UTC(year,2,1)/1000)}]}))};
  files['connections/followers_and_following/followers_1.json']=Array.from({length:12},(_,i)=>({string_list_data:[{value:`demo_${i}`,timestamp:Math.floor(Date.UTC(year,2,1)/1000)}]}));
  files['your_instagram_activity/messages/inbox/demo/message_1.json']={title:'Друг по мемам',participants:[{name:'Ты'},{name:'Друг по мемам'}],messages:Array.from({length:200},(_,i)=>({sender_name:i%2?'Ты':'Друг по мемам',timestamp_ms:Date.UTC(year,i%11,10,23,i%60),share:{link:`https://www.instagram.com/reel/demo-${i}/`}}))};
  [['Лера',124],['Саша',68]].forEach(([name,count],index)=>{files[`your_instagram_activity/messages/inbox/demo-${index}/message_1.json`]={title:name,participants:[{name:'Ты'},{name}],messages:Array.from({length:count},(_,i)=>({sender_name:i%3?'Ты':name,timestamp_ms:Date.UTC(year,i%11,12,18,i%60),share:{link:`https://www.instagram.com/reel/demo-friend-${index}-${i}/`}}))};});
  showReport(InstagramData.analyze({files},year,Intl.DateTimeFormat().resolvedOptions().timeZone),true);goal('view_demo');
}

document.addEventListener('DOMContentLoaded', () => {
  document.addEventListener('click', (event) => { const link = event.target.closest('[data-tiktok-promo]'); if (link) goal('open_tiktok', { source: link.dataset.tiktokPromo }); });
  document.addEventListener('pointerdown', (event) => {
    document.querySelectorAll('.activity-chart').forEach((chart) => { if (!chart.querySelector('svg').contains(event.target)) chart.dispatchEvent(new Event('chart-reset')); });
  });
  window.addEventListener('blur', () => { document.querySelectorAll('.activity-chart').forEach((chart) => chart.dispatchEvent(new Event('chart-reset'))); });


  new MutationObserver(syncOverlays).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  document.querySelectorAll('dialog').forEach((dialog) => dialog.addEventListener('close', syncOverlays));
  // Both press and release must be outside: dragging from content must not dismiss it.
  ['uploadModal', 'exportDialog', 'shareDialog'].forEach((id) => {
    const dialog = $(id);
    const isBusy = () => id === 'uploadModal' ? state.busy : state.exportBusy;
    const outside = (event) => {
      const bounds = (id === 'shareDialog' ? dialog.querySelector('.share-panel') : dialog).getBoundingClientRect();
      return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (event) => { pressedOutside = event.isPrimary && event.button === 0 && outside(event); });
    dialog.addEventListener('pointercancel', () => { pressedOutside = false; });
    dialog.addEventListener('click', (event) => {
      if (pressedOutside && outside(event) && !isBusy()) dialog.close();
      pressedOutside = false;
    });
    dialog.addEventListener('close', () => { pressedOutside = false; });
    dialog.addEventListener('cancel', (event) => { if (isBusy()) event.preventDefault(); });
    dialog.querySelector('form[method="dialog"]')?.addEventListener('submit', (event) => { if (isBusy()) event.preventDefault(); });
  });

  $('shareDialog').addEventListener('close', () => { shareRequest++; });
  $('saveSharedImage').onclick = () => { if (sharedBlob) { downloadBlob(sharedBlob, sharedName); savedImageGoal(); } };
  $('nativeShareImage').onclick = async () => {
    if (!sharedBlob) return;
    try { await navigator.share({ files: [new File([sharedBlob], sharedName, { type: 'image/png' })], title: 'Мои итоги Instagram', text: 'Твоя статистика на inst.viktoor.ru' }); reportGoal('native_share_success'); }
    catch (error) { if (error.name !== 'AbortError') $('shareStatus').textContent = 'Не удалось отправить. Сохрани картинку и отправь её вручную.'; }
  };
  $('copySiteLink').onclick = async () => {
    try { await navigator.clipboard.writeText('https://inst.viktoor.ru/'); $('shareStatus').textContent = 'Ссылка на сервис скопирована. Личные данные в неё не входят.'; reportGoal('copy_service_link'); }
    catch { $('shareStatus').textContent = 'Ссылка на сервис: https://inst.viktoor.ru/'; }
  };
  const currentYear = new Date().getFullYear(); for (let year = currentYear; year >= 2018; year--) $('yearSelect').add(new Option(year === currentYear ? `${year} · текущий` : year, year));
  ['startButton', 'haveFileButton', 'guideUploadButton'].forEach((id) => $(id).onclick = () => showUpload(id));
  document.querySelectorAll('a[href="https://accountscenter.instagram.com/info_and_permissions/dyi/"]').forEach((link) => link.addEventListener('click', () => goal('request_instagram_data')));
  $('previewDemoButton').onclick = demoReport;
  $('guideButton').onclick = showGuide; $('uploadGuideButton').onclick = showGuide; $('demoButton').onclick = demoReport;
  $('navGuide').onclick = (event) => { event.preventDefault(); showGuide(); };
  $('zipFileInput').onchange = (event) => handleFiles(event.target.files);
  $('uploadArea').ondragover = (event) => { event.preventDefault(); $('uploadArea').classList.add('dragover'); };
  $('uploadArea').ondragleave = () => $('uploadArea').classList.remove('dragover');
  $('uploadArea').ondrop = (event) => { event.preventDefault(); $('uploadArea').classList.remove('dragover'); handleFiles(event.dataTransfer.files); };
  $('closeStory').onclick = closeStory;
  // Pointer navigation runs on release so holding the side zones pauses too.
  $('nextStory').onclick = (event) => { if (event.detail === 0) moveStory(1); };
  $('prevStory').onclick = (event) => { if (event.detail === 0) moveStory(-1); };
  $('pauseStory').onclick = () => setStoryPaused(!state.paused); $('storyDialog').onclose = clearStoryTimer;
  $('storyDialog').onkeydown = (event) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); moveStory(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); moveStory(-1); }
    if (event.code === 'Space' && !event.target.closest('input, textarea, select, [contenteditable="true"]')) {
      event.preventDefault();
      if (!event.repeat) setStoryPaused(!state.paused);
    }
  };
  $('storyProgress').onclick = (event) => { const button = event.target.closest('button[data-index]'); if (!button || state.exportBusy) return; state.index = Number(button.dataset.index); state.paused = false; renderStory(); };
  let gesture = null, holdTimer;
  $('storyStage').onpointerdown = (event) => {
    if (state.exportBusy || event.button !== 0) return;
    gesture = { x: event.clientX, y: event.clientY, wasPaused: state.paused, held: false };
    $('storyStage').setPointerCapture(event.pointerId);
    holdTimer = setTimeout(() => { if (gesture) { gesture.held = true; setStoryPaused(true); } }, 180);
  };
  $('storyStage').onpointerup = (event) => {
    clearTimeout(holdTimer); if (!gesture) return;
    const previous = gesture; gesture = null;
    const distance = event.clientX - previous.x;
    if (previous.held && !previous.wasPaused && !document.hidden && document.hasFocus()) setStoryPaused(false);
    if (Math.abs(distance) > 50) moveStory(distance < 0 ? 1 : -1);
    else if (!previous.held && Math.abs(event.clientY - previous.y) < 30) moveStory(event.clientX < innerWidth / 2 ? -1 : 1);
  };
  $('storyStage').onpointercancel = () => { clearTimeout(holdTimer); if (gesture?.held && !gesture.wasPaused && !document.hidden && document.hasFocus()) setStoryPaused(false); gesture = null; };
  ['prevStory', 'nextStory'].forEach((id) => { $(id).onpointerdown = $('storyStage').onpointerdown; });
  function pauseOnFocusLoss() {
    clearTimeout(holdTimer); gesture = null;
    if ($('storyDialog').open) setStoryPaused(true);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseOnFocusLoss(); });
  window.addEventListener('blur', pauseOnFocusLoss);
  $('saveStory').onclick = async () => {
    setStoryPaused(true); $('saveStory').disabled = true; $('storyStatus').textContent = 'Сохраняем…';
    try { await openShare(state.slides[state.index]); $('storyStatus').textContent = ''; }
    catch (error) { $('storyStatus').textContent = error.message; } finally { $('saveStory').disabled = false; }
  };
  $('hideName').onchange = () => { state.hideName = $('hideName').checked; renderExportChoices(); }; $('exportFormat').onchange = renderExportChoices;
  $('slideChoices').onchange = (event) => { if (event.target.checked) state.selected.add(event.target.value); else state.selected.delete(event.target.value); updateSelectionLabel(); };
  $('searchChoices').onchange = (event) => { const item = state.report.details.searches[Number(event.target.dataset.search)]; if (!item) return; if (event.target.checked) state.hiddenSearches.delete(item.text); else state.hiddenSearches.add(item.text); renderExportChoices(); };
  $('toggleAllSlides').onclick = () => { const all = state.slides.every((slide) => state.selected.has(slide.id)); state.selected = new Set(all ? [] : state.slides.map((slide) => slide.id)); renderExportChoices(); };
  $('downloadSelected').onclick = downloadSelected;
  const entry = new URLSearchParams(location.search);
  if (entry.get('upload') === '1') { showUpload(entry.get('from') === 'guide' ? 'full_guide' : 'article'); history.replaceState(null, '', location.pathname + location.hash); }
  const steps = [...document.querySelectorAll('.guide-steps > details')];
  document.querySelectorAll('[data-guide-next]').forEach(button => button.addEventListener('click', () => { const step = steps.find(item => item.dataset.step === button.dataset.guideNext); if (step) { step.open = true; step.scrollIntoView({ behavior: 'smooth', block: 'start' }); step.querySelector('summary').focus({ preventScroll: true }); } }));
  try { const saved = localStorage.getItem('instagram-guide-step'); if (saved) steps.forEach((step) => { step.open = step.dataset.step === saved; }); } catch {}
  steps.forEach((step) => step.addEventListener('toggle', () => { if (!step.open) return; steps.forEach((other) => { if (other !== step) other.open = false; }); try { localStorage.setItem('instagram-guide-step', step.dataset.step); } catch {} }));
});
