(() => {
  'use strict';

  const SOURCE_DATA = Array.isArray(window.ANIME_DATA) ? window.ANIME_DATA : [];
  // Remove these categories from the website's analysis population entirely.
  // The original source export remains intact in anime-data.js for traceability.
  const DATA = SOURCE_DATA.filter((row) =>
    row.t !== 'Unknown' && row.rating !== 'Unknown' && row.rating !== 'Rx - Hentai'
  );
  const $ = (id) => document.getElementById(id);
  const number = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const sum = (arr, getter) => arr.reduce((a, r) => a + (number(getter(r)) ?? 0), 0);
  const mean = (arr, getter) => {
    const vals = arr.map((r) => number(getter(r))).filter((v) => v !== null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  const fmtInt = (v) => number(v) === null ? '—' : Math.round(v).toLocaleString('zh-TW');
  const fmtCompact = (v) => {
    if (number(v) === null) return '—';
    const n = Math.abs(v);
    if (n >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
    if (n >= 1e4) return `${(v / 1e3).toFixed(1)}K`;
    return Math.round(v).toLocaleString('zh-TW');
  };
  const fmtPct = (v, digits = 2) => number(v) === null ? '—' : `${(v * 100).toFixed(digits)}%`;
  const fmtScore = (v) => number(v) === null ? '—' : v.toFixed(2);
  const escapeHTML = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const uniqueSorted = (key) => [...new Set(DATA.map((r) => r[key]).filter((v) => v !== null && v !== undefined && v !== ''))].sort((a,b) => String(a).localeCompare(String(b), 'zh-Hant'));
  const TYPES = uniqueSorted('t');
  const RATINGS = uniqueSorted('rating');
  const YEARS = DATA.map((r) => r.y).filter((v) => Number.isInteger(v)).sort((a,b) => a-b);
  const MIN_YEAR = YEARS[0] ?? 1917;
  const MAX_YEAR = YEARS[YEARS.length - 1] ?? 2024;
  const DEFAULT_RATINGS = RATINGS;
  const TYPE_COLORS = ['#66afd6','#8dc9e5','#92c9c2','#a9a6d9','#b7c6e7','#e6bf9a','#aebdc6'];
  const SOURCE_COLORS = ['#6db6dc','#83c7df','#8ac9c2','#9daadc','#b6c3e6','#e2bf9f','#a6becb','#8ab3c8'];
  const state = {
    yearFrom: MIN_YEAR,
    yearTo: MAX_YEAR,
    includeUnknownYear: true,
    types: new Set(TYPES),
    ratings: new Set(DEFAULT_RATINGS),
    episodes: new Set(['short','long']),
    chartSelections: {},
    filteredRows: [],
    currentDetail: null,
  };
  let resizeTimer = null;
  // Fixed cover references for the two Top 10 lists. No live search/API call is made.
  // Images remain hosted by their credited public image sources, so viewing them requires internet.
  const COVER_ASSETS = {
    'Shingeki no Kyojin': {url:'https://images.justwatch.com/poster/130288291/s718/season-1.jpg', source:'https://www.justwatch.com/in/tv-show/attack-on-titan/season-1', sourceName:'JustWatch', alt:'Attack on Titan — Season 1'},
    'Death Note': {url:'https://image.tmdb.org/t/p/original/1BloDOEmKxPFzbCIuNCLmCrcx6L.jpg', fallback:'https://cdn.hoshika.app/covers/anime/1858e867-53ed-4f2d-9544-6b18d77b875c.webp', source:'https://watch.plex.tv/show/death-note/season/1', sourceName:'Plex / TMDB', alt:'Death Note — Season 1'},
    'Fullmetal Alchemist: Brotherhood': {url:'https://image.tmdb.org/t/p/original/dzSALlMy3Mss6kPMjvf4Sl4pAtR.jpg', source:'https://www.themoviedb.org/tv/31911-fullmetal-alchemist-brotherhood/images/posters', sourceName:'TMDB', alt:'Fullmetal Alchemist: Brotherhood'},
    'One Punch Man': {url:'https://images.justwatch.com/poster/341608044/s718/sezon-1.jpg', source:'https://www.justwatch.com/tr/tv-sovu/one-punch-man/sezon-1', sourceName:'JustWatch', alt:'One Punch Man — Season 1'},
    'Sword Art Online': {url:'https://image.tmdb.org/t/p/original/xMybvQFv4XOwqRTgkmvIrclPhD4.jpg', source:'https://watch.plex.tv/show/sword-art-online/season/1', sourceName:'Plex / TMDB', alt:'Sword Art Online — Season 1'},
    'Kimetsu no Yaiba': {url:'https://d32qys9a6wm9no.cloudfront.net/images/tvs/poster/4f/2f040102e17c49f057d412a9136c0eed_original.jpg?t=1705676701', source:'https://www.flicks.co.nz/tv/demon-slayer-kimetsu-no-yaiba-tanjiro-kamado-unwavering-resolve-arc/', sourceName:'Flicks', alt:'Demon Slayer: Kimetsu no Yaiba — Season 1'},
    'Boku no Hero Academia': {url:'https://image.tmdb.org/t/p/original/1u4HqgEKOmjXM8ENGtlrF4yXIwp.jpg', source:'https://watch.plex.tv/show/my-hero-academia/season/1', sourceName:'Plex / TMDB', alt:'My Hero Academia — Season 1'},
    'Naruto': {url:'https://japanesegallery.com/pub/media/catalog/product/cache/d864fe008ccb1396261d22d112b7dce0/j/g/jgkp436_1.jpeg', source:'https://japanesegallery.com/anime_and_manga/original-naruto-anime-poster-JGKP436-1N', sourceName:'Japanese Gallery', alt:'Naruto — 2002 TV anime'},
    'Hunter x Hunter (2011)': {url:'https://cdn.t3pedia.org/media/uploads/2025/05/23/r1gotjDXRE15TdMbNmm2TkgTVbcJGAjn.webp', source:'https://kureansiklopedi.com/en/detay/hunter-x-hunter-2011-series-4b201', sourceName:'KÜRE Encyclopedia', alt:'Hunter × Hunter (2011)'},
    'Tokyo Ghoul': {url:'https://images.justwatch.com/poster/346942624/s718/season-1.jpg', source:'https://www.justwatch.com/in/tv-show/tokyo-ghoul/season-1', sourceName:'JustWatch', alt:'Tokyo Ghoul — Season 1'},
    'Suzumiya Haruhi no Shoushitsu': {url:'https://resizing.flixster.com/-XZAfHZM39UwaGJIFWKAE8fS0ak%3D/v3/t/assets/p8123317_p_v10_aa.jpg', source:'https://www.rottentomatoes.com/m/the_disappearance_of_haruhi_suzumiya', sourceName:'Rotten Tomatoes', alt:'The Disappearance of Haruhi Suzumiya'},
    'Kidou Senshi Gundam 0080: Pocket no Naka no Sensou': {url:'https://m.media-amazon.com/images/M/MV5BODM2YWE0YTQtZjA2OC00ZjBmLTg3ZTEtYTI0ZjEyZWFmYmE2XkEyXkFqcGc%40._V1_.jpg', source:'https://www.imdb.com/title/tt0097661/mediaviewer/rm2673586945', sourceName:'IMDb', alt:'Mobile Suit Gundam 0080: War in the Pocket'},
    'Hajime no Ippo': {url:'https://www.manga-news.com/public/images/dvd/hajilme-no-ippo-the-fighting-anime.webp', source:'https://www.manga-news.com/index.php/dvd/hajime-no-ippo', sourceName:'Manga News', alt:'Hajime no Ippo — The Fighting'},
    'Barakamon': {url:'https://ogre.natalie.mu/media/news/comic/2023/1207/BARAKAMON_kv.jpg?imdensity=1&imwidth=1280', source:'https://natalie.mu/comic/column/547523', sourceName:'Comic Natalie', alt:'Barakamon key visual'},
    'Rurouni Kenshin: Meiji Kenkaku Romantan - Tsuioku-hen': {url:'https://images.plex.tv/photo?scale=2&size=medium-360&url=https%3A%2F%2Fmetadata-static.plex.tv%2F2%2Fgracenote%2F260384260cba30d6aa1f46bb9c8bd52b.jpg', source:'https://watch.plex.tv/show/rurouni-kenshin-trust-and-betrayal', sourceName:'Plex', alt:'Rurouni Kenshin: Trust & Betrayal'},
    'Maoujou de Oyasumi': {url:'https://contents.oricon.co.jp/upimg/news/20201006/2173712_202010060130409001601978737e.jpg', source:'https://www.oricon.co.jp/news/2173712/full/', sourceName:'ORICON NEWS', alt:'Sleepy Princess in the Demon Castle'},
    'Tsumiki no Ie': {url:'https://storage.moegirl.org.cn/moegirl/commons/e/e6/Postwwwwwwwwwwwwwwwww.png', source:'https://zh.moegirl.org.cn/回忆积木小屋', sourceName:'萌娘百科', alt:'La Maison en Petits Cubes — Tsumiki no Ie'},
    'Hikaru no Go': {url:'https://m.media-amazon.com/images/M/MV5BNGQyMmJmNjktMjkyNC00ODBkLWI0MzgtYjc0ZjgwMDM2M2QzXkEyXkFqcGc%40._V1_.jpg', source:'https://m.imdb.com/title/tt0426711/mediaviewer/rm2683763200/', sourceName:'IMDb', alt:'Hikaru no Go'},
    'Princess Tutu': {url:'https://artworks.thetvdb.com/banners/posters/76045-5.jpg', source:'https://thetvdb.com/series/princess-tutu', sourceName:'TheTVDB', alt:'Princess Tutu'},
    'Haikyuu!! Karasuno Koukou vs. Shiratorizawa Gakuen Koukou': {url:'https://animeler.top/assets/images/animecover/portrait_ZoUUCikBMh_1775455751.webp', source:'https://animeler.top/haikyuu-karasuno-koukou-vs-shiratorizawa-gakuen-koukou', sourceName:'Animeler', alt:'Haikyuu!! Karasuno vs Shiratorizawa'}
  };
  let coverLoadToken = 0;
  // The studio cohort is always selected by production volume; display order can be toggled.
  let studioSortMode = 'count';

  function ratingShort(v) {
    const map = {
      'PG-13 - Teens 13 or older': 'PG-13',
      'G - All Ages': 'G',
      'PG - Children': 'PG',
      'R - 17+ (violence & profanity)': 'R',
      'R+ - Mild Nudity': 'R+',
    };
    return map[v] || v;
  }
  function episodeBucket(ep) {
    if (typeof ep !== 'number' || !Number.isFinite(ep)) return null;
    return ep <= 100 ? 'short' : 'long';
  }
  function getValue(row, field) {
    const map = {
      Name: row.n,
      Type: row.t,
      Premiered_Year: row.y,
      Source: row.src,
      Primary_Studio: row.studio,
      Rating: row.rating,
    };
    return map[field];
  }

  function initControls() {
    const from = $('yearFrom');
    const to = $('yearTo');
    for (let y = MIN_YEAR; y <= MAX_YEAR; y++) {
      const optA = document.createElement('option');
      optA.value = String(y); optA.textContent = String(y); from.appendChild(optA);
      const optB = document.createElement('option');
      optB.value = String(y); optB.textContent = String(y); to.appendChild(optB);
    }
    from.value = String(state.yearFrom); to.value = String(state.yearTo);
    from.addEventListener('change', () => {
      state.yearFrom = Number(from.value);
      if (state.yearFrom > state.yearTo) { state.yearTo = state.yearFrom; to.value = String(state.yearTo); }
      renderAll();
    });
    to.addEventListener('change', () => {
      state.yearTo = Number(to.value);
      if (state.yearTo < state.yearFrom) { state.yearFrom = state.yearTo; from.value = String(state.yearFrom); }
      renderAll();
    });
    $('includeUnknownYear').addEventListener('change', (e) => { state.includeUnknownYear = e.target.checked; renderAll(); });

    $('typeOptions').innerHTML = TYPES.map((v) => `<button type="button" class="choice-chip selected" data-type="${escapeHTML(v)}">${escapeHTML(v)}</button>`).join('');
    $('typeOptions').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-type]'); if (!btn) return;
      const val = btn.dataset.type;
      state.types.has(val) ? state.types.delete(val) : state.types.add(val);
      renderAll();
    });
    $('ratingOptions').innerHTML = RATINGS.map((v) => `<button type="button" class="choice-chip ${state.ratings.has(v) ? 'selected' : ''}" data-rating="${escapeHTML(v)}" title="${escapeHTML(v)}">${escapeHTML(ratingShort(v))}</button>`).join('');
    $('ratingOptions').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rating]'); if (!btn) return;
      const val = btn.dataset.rating;
      state.ratings.has(val) ? state.ratings.delete(val) : state.ratings.add(val);
      renderAll();
    });
    $('episodeOptions').addEventListener('change', (e) => {
      if (!e.target.matches('input[type="checkbox"]')) return;
      e.target.checked ? state.episodes.add(e.target.value) : state.episodes.delete(e.target.value);
      renderAll();
    });
    document.querySelector('[data-action="all-types"]').addEventListener('click', () => { state.types = new Set(TYPES); renderAll(); });
    document.querySelector('[data-action="default-ratings"]').addEventListener('click', () => { state.ratings = new Set(DEFAULT_RATINGS); renderAll(); });
    $('resetFilters').addEventListener('click', resetAll);
    $('mobileMenu').addEventListener('click', () => {
      const nav = document.querySelector('.main-nav');
      const open = nav.classList.toggle('open');
      $('mobileMenu').setAttribute('aria-expanded', String(open));
    });
    document.querySelectorAll('.main-nav a').forEach((a) => a.addEventListener('click', () => {
      document.querySelector('.main-nav').classList.remove('open'); $('mobileMenu').setAttribute('aria-expanded','false');
    }));
    $('closeModal').addEventListener('click', closeDetail);
    $('retryCover').addEventListener('click', () => { if (!state.currentDetail) return; loadCover(state.currentDetail, ++coverLoadToken); });
    $('modalCloseBottom').addEventListener('click', closeDetail);
    $('detailModal').addEventListener('click', (e) => { if (e.target === $('detailModal')) closeDetail(); });
    $('modalFilter').addEventListener('click', () => {
      if (state.currentDetail) {
        delete state.chartSelections.Name;
        closeDetail(); renderAll();
      }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDetail(); });
  }

  function resetAll() {
    state.yearFrom = MIN_YEAR; state.yearTo = MAX_YEAR; state.includeUnknownYear = true;
    state.types = new Set(TYPES); state.ratings = new Set(DEFAULT_RATINGS); state.episodes = new Set(['short','long']); state.chartSelections = {};
    $('yearFrom').value = String(MIN_YEAR); $('yearTo').value = String(MAX_YEAR); $('includeUnknownYear').checked = true;
    document.querySelectorAll('#episodeOptions input').forEach((el) => { el.checked = true; });
    closeDetail(); renderAll();
  }

  function filterRows() {
    const selections = Object.entries(state.chartSelections);
    return DATA.filter((r) => {
      if (!state.types.has(r.t)) return false;
      if (!state.ratings.has(r.rating)) return false;
      const bucket = episodeBucket(r.ep);
      if (!bucket || !state.episodes.has(bucket)) return false;
      if (typeof r.y === 'number') {
        if (r.y < state.yearFrom || r.y > state.yearTo) return false;
      } else if (!state.includeUnknownYear) return false;
      for (const [field, value] of selections) {
        if (String(getValue(r, field) ?? '') !== String(value)) return false;
      }
      return true;
    });
  }

  function renderControlState() {
    document.querySelectorAll('#typeOptions [data-type]').forEach((b) => b.classList.toggle('selected', state.types.has(b.dataset.type)));
    document.querySelectorAll('#ratingOptions [data-rating]').forEach((b) => b.classList.toggle('selected', state.ratings.has(b.dataset.rating)));
    $('yearLabel').textContent = state.yearFrom === MIN_YEAR && state.yearTo === MAX_YEAR && state.includeUnknownYear ? '全部年份（含未知）' : `${state.yearFrom}–${state.yearTo}${state.includeUnknownYear ? '＋未知' : ''}`;
    const chips = [];
    if (state.yearFrom !== MIN_YEAR || state.yearTo !== MAX_YEAR || !state.includeUnknownYear) chips.push({label:`年份 ${state.yearFrom}–${state.yearTo}${state.includeUnknownYear?'（含未知）':''}`,clear:()=>{state.yearFrom=MIN_YEAR;state.yearTo=MAX_YEAR;state.includeUnknownYear=true;$('yearFrom').value=MIN_YEAR;$('yearTo').value=MAX_YEAR;$('includeUnknownYear').checked=true;renderAll();}});
    if (state.types.size !== TYPES.length) chips.push({label:`形式 ${state.types.size}/${TYPES.length}`,clear:()=>{state.types=new Set(TYPES);renderAll();}});
    if (state.ratings.size !== DEFAULT_RATINGS.length || DEFAULT_RATINGS.some((v)=>!state.ratings.has(v))) chips.push({label:`分級 ${state.ratings.size} 項`,clear:()=>{state.ratings=new Set(DEFAULT_RATINGS);renderAll();}});
    if (state.episodes.size !== 2) chips.push({label:`集數 ${state.episodes.size ? [...state.episodes].join('、') : '未選'}`,clear:()=>{state.episodes=new Set(['short','long']);document.querySelectorAll('#episodeOptions input').forEach(e=>e.checked=true);renderAll();}});
    for (const [field, value] of Object.entries(state.chartSelections)) {
      chips.push({label:`圖表選取 ${fieldLabel(field)}：${value}`,clear:()=>{delete state.chartSelections[field];renderAll();}});
    }
    $('activeChips').innerHTML = chips.map((c,i)=>`<span class="filter-chip">${escapeHTML(c.label)}<button type="button" data-chip="${i}" aria-label="移除篩選">×</button></span>`).join('');
    $('activeChips').querySelectorAll('[data-chip]').forEach((b)=>b.addEventListener('click',()=>chips[Number(b.dataset.chip)]?.clear()));
  }
  function fieldLabel(f) { return ({Type:'形式',Rating:'分級',Name:'作品',Source:'原作',Primary_Studio:'公司',Premiered_Year:'年份'}[f] || f); }

  function toggleChartSelection(field, value) {
    const str = String(value);
    if (String(state.chartSelections[field] ?? '') === str) delete state.chartSelections[field];
    else state.chartSelections[field] = value;
    renderAll();
  }

  function updateKPIs(rows) {
    const avgScore = mean(rows, (r) => r.score);
    const avgMembers = mean(rows, (r) => r.members);
    const members = sum(rows, (r) => r.members);
    const favs = sum(rows, (r) => r.fav);
    $('filteredCount').textContent = fmtInt(rows.length);
    $('kpiCount').textContent = fmtInt(rows.length);
    $('kpiScore').textContent = avgScore === null ? '—' : avgScore.toFixed(2);
    $('kpiMembers').textContent = avgMembers === null ? '—' : fmtCompact(avgMembers);
    $('kpiFavorite').textContent = members ? fmtPct(favs / members, 2) : '—';
    const scored = rows.filter((r) => number(r.score) !== null).length;
    $('kpiScoreFoot').textContent = `以 ${fmtInt(scored)} 部有評分作品計算`;
    $('kpiCountFoot').textContent = `${fmtInt(DATA.length)} 部納入分析的作品資料` ;
    $('datasetCount').textContent = fmtInt(DATA.length);
  }

  function niceAxisMaximum(value) {
    if (!Number.isFinite(value) || value <= 0) return 0.01;
    const target = value * 1.08;
    const magnitude = Math.pow(10, Math.floor(Math.log10(target)));
    const normalized = target / magnitude;
    const step = [1, 1.5, 2, 2.5, 5, 10].find((v) => v >= normalized) || 10;
    return step * magnitude;
  }

  function renderBarList(containerId, items, opts = {}) {
    const el = $(containerId);
    if (!items.length) { el.innerHTML = `<div class="empty-state"><strong>目前沒有符合條件的資料</strong>請調整上方篩選條件。</div>`; return; }
    const observedMax = Math.max(...items.map((d) => Number(d.value) || 0), 1);
    const scaleMin = Number.isFinite(opts.scaleMin) ? opts.scaleMin : 0;
    const scaleMax = Number.isFinite(opts.scaleMax) ? opts.scaleMax : observedMax;
    const scaleSpan = Math.max(Number.EPSILON, scaleMax - scaleMin);
    const active = state.chartSelections[opts.field];
    const axisMarkup = opts.showAxis ? `<div class="bar-axis"><span></span><div class="bar-axis-ticks"><span>${escapeHTML(opts.axisFormat ? opts.axisFormat(scaleMin) : String(scaleMin))}</span><span>${escapeHTML(opts.axisFormat ? opts.axisFormat(scaleMin + scaleSpan / 2) : String(scaleMin + scaleSpan / 2))}</span><span>${escapeHTML(opts.axisFormat ? opts.axisFormat(scaleMax) : String(scaleMax))}</span></div><span></span></div>` : '';
    el.innerHTML = `${axisMarkup}<div class="bar-list">${items.map((d, i) => {
      const rawWidth = ((Number(d.value) || 0) - scaleMin) / scaleSpan * 100;
      const width = Math.max(0, Math.min(100, rawWidth));
      const isActive = active !== undefined && String(active) === String(d.key);
      const valueText = opts.valueFormat ? opts.valueFormat(d.value, d) : fmtCompact(d.value);
      return `<div class="bar-row ${isActive?'active':''}" role="button" tabindex="0" data-index="${i}" title="${escapeHTML(d.tip || `${d.label}：${valueText}`)}">
        <div class="bar-label">${opts.rank ? `<span class="rank-num">${String(i+1).padStart(2,'0')} </span>` : ''}${escapeHTML(d.label)}${d.sub ? `<span class="bar-sub">${escapeHTML(d.sub)}</span>` : ''}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.max(width, width > 0 ? 0.8 : 0)}%"></div></div>
        <div class="bar-value">${escapeHTML(valueText)}</div>
      </div>`;
    }).join('')}</div>`;
    el.querySelectorAll('.bar-row').forEach((row) => {
      const item = items[Number(row.dataset.index)];
      const activate = () => opts.onSelect ? opts.onSelect(item) : toggleChartSelection(opts.field, item.key);
      row.addEventListener('click', activate);
      row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
    });
  }

  function arcPath(cx, cy, rOuter, rInner, startDeg, endDeg) {
    const toXY = (r, deg) => [cx + r * Math.cos(deg * Math.PI / 180), cy + r * Math.sin(deg * Math.PI / 180)];
    const [x1,y1] = toXY(rOuter,startDeg), [x2,y2] = toXY(rOuter,endDeg);
    const [x3,y3] = toXY(rInner,endDeg), [x4,y4] = toXY(rInner,startDeg);
    const large = endDeg-startDeg > 180 ? 1 : 0;
    return `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 ${large} 0 ${x4} ${y4} Z`;
  }
  function renderDonut(containerId, items, opts = {}) {
    const el = $(containerId);
    const cleaned = items.filter((d) => Number(d.value) > 0);
    const total = cleaned.reduce((a,d)=>a+d.value,0);
    if (!cleaned.length || !total) { el.innerHTML = `<div class="empty-state"><strong>目前沒有符合條件的資料</strong>請調整上方篩選條件。</div>`; return; }
    const colors = opts.colors || SOURCE_COLORS;
    let angle = -90;
    const paths = cleaned.map((d,i)=>{
      const span = d.value/total*359.99;
      const start = angle; angle += span;
      const color = colors[i % colors.length];
      return `<path class="donut-slice" d="${arcPath(100,100,82,55,start,angle)}" fill="${color}" data-index="${i}" tabindex="0"><title>${escapeHTML(d.label)}：${fmtInt(d.value)}（${fmtPct(d.value/total,2)}）</title></path>`;
    }).join('');
    el.innerHTML = `<div class="donut-layout"><svg class="donut-svg" viewBox="0 0 200 200" role="img" aria-label="${escapeHTML(opts.aria || '分類圓環圖')}">${paths}<text x="100" y="96" text-anchor="middle" class="donut-center-main">${fmtCompact(total)}</text><text x="100" y="111" text-anchor="middle" class="donut-center-sub">作品數量</text></svg><div class="donut-legend">${cleaned.map((d,i)=>`<div class="legend-row" data-index="${i}" role="button" tabindex="0"><span class="legend-dot" style="background:${colors[i%colors.length]}"></span><span class="legend-name">${escapeHTML(d.label)}</span><span class="legend-value">${fmtInt(d.value)} <small>${fmtPct(d.value/total,1)}</small></span></div>`).join('')}</div></div>`;
    const choose=(i)=>opts.onSelect ? opts.onSelect(cleaned[i]) : toggleChartSelection(opts.field, cleaned[i].key);
    el.querySelectorAll('[data-index]').forEach((node)=>{
      node.addEventListener('click',()=>choose(Number(node.dataset.index)));
      node.addEventListener('keydown',(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(Number(node.dataset.index));}});
    });
  }

  function groupBy(rows, keyGetter) {
    const map = new Map();
    rows.forEach((r)=>{
      const key = keyGetter(r);
      const label = key === null || key === undefined || key === '' ? 'Unknown' : String(key);
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(r);
    });
    return map;
  }

  function averageByYear(rows) {
    const map = groupBy(rows.filter((r)=>Number.isInteger(r.y) && number(r.score)!==null),(r)=>r.y);
    return [...map.entries()].map(([year,rs])=>({year:Number(year),count:rs.length,avg:mean(rs,(r)=>r.score)})).sort((a,b)=>a.year-b.year);
  }

  function rankValues(values) {
    const idx = values.map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v);
    const out = new Array(values.length); let p=0;
    while(p<idx.length){let q=p+1;while(q<idx.length && idx[q].v===idx[p].v)q++;const rank=(p+1+q)/2;for(let k=p;k<q;k++)out[idx[k].i]=rank;p=q;}
    return out;
  }
  function pearson(x,y) {
    if (x.length !== y.length || x.length < 2) return null;
    const mx=x.reduce((a,b)=>a+b,0)/x.length, my=y.reduce((a,b)=>a+b,0)/y.length;
    let num=0,dx=0,dy=0;
    for(let i=0;i<x.length;i++){const a=x[i]-mx,b=y[i]-my;num+=a*b;dx+=a*a;dy+=b*b;}
    return dx&&dy?num/Math.sqrt(dx*dy):null;
  }
  function spearman(rows, xGetter, yGetter) {
    const valid=rows.filter((r)=>number(xGetter(r))!==null && number(yGetter(r))!==null);
    if(valid.length<2)return {value:null,n:valid.length};
    const x=rankValues(valid.map((r)=>xGetter(r))), y=rankValues(valid.map((r)=>yGetter(r)));
    return {value:pearson(x,y),n:valid.length};
  }
  function correlationLabel(v) {
    if (v===null) return '樣本不足';
    const a=Math.abs(v), sign=v>=0?'正向':'負向';
    if(a<.1)return '幾乎沒有單調關聯';
    if(a<.25)return `微弱${sign}關聯`;
    if(a<.45)return `偏弱${sign}關聯`;
    if(a<.65)return `中度${sign}關聯`;
    if(a<.8)return `較強${sign}關聯`;
    return `強${sign}關聯`;
  }

  function renderQ1(rows) {
    const items = rows.filter((r)=>r.jp && r.jp.trim()).sort((a,b)=>b.members-a.members).slice(0,10).map((r)=>({label:r.n,key:r.n,value:r.members,sub:r.jp,tip:`${r.n}｜${r.jp}｜收藏 ${fmtInt(r.members)}｜評分 ${fmtScore(r.score)}`,row:r}));
    renderBarList('chart-q1',items,{field:'Name',rank:true,valueFormat:(v)=>fmtCompact(v),onSelect:(d)=>openDetail(d.row)});
  }
  function renderQ2(rows) {
    const groups=groupBy(rows,(r)=>r.t);
    const items=[...groups.entries()].map(([label,rs])=>({label,key:label,value:rs.length})).sort((a,b)=>b.value-a.value);
    renderDonut('chart-q2',items,{field:'Type',colors:TYPE_COLORS,aria:'播映形式作品數量分布'});
  }
  function renderQ3(rows) {
    const series=averageByYear(rows);
    drawCombo('chart-q3',series);
  }
  function renderQ4(rows) {
    const scored=rows.filter((r)=>number(r.score)!==null && number(r.members)!==null && r.members>0);
    const corr=spearman(scored,(r)=>r.members,(r)=>r.score);
    $('corrScore').textContent=corr.value===null?'—':corr.value.toFixed(3);
    $('corrScoreN').textContent=fmtInt(corr.n);
    $('corrScoreDesc').textContent=correlationLabel(corr.value);
    const types=[...new Set(scored.map((r)=>r.t))].sort((a,b)=>String(a).localeCompare(String(b)));
    $('legend-q4').innerHTML=types.map((t,i)=>`<button type="button" data-type="${escapeHTML(t)}"><i style="background:${TYPE_COLORS[TYPES.indexOf(t)%TYPE_COLORS.length]}"></i>${escapeHTML(t)}</button>`).join('');
    $('legend-q4').querySelectorAll('[data-type]').forEach((b)=>b.addEventListener('click',()=>toggleChartSelection('Type',b.dataset.type)));
    drawScatter('chart-q4',scored,{x:(r)=>r.members,y:(r)=>r.score,xLabel:'收藏人數（對數刻度）',yLabel:'網友評分',xLog:true,yLog:false,color:(r)=>TYPE_COLORS[Math.max(0,TYPES.indexOf(r.t))%TYPE_COLORS.length],tooltip:(r)=>`${escapeHTML(r.n)}<br>${escapeHTML(r.jp||'')}<br>收藏：${fmtInt(r.members)}<br>評分：${fmtScore(r.score)}<br>形式：${escapeHTML(r.t)}`,onPoint:(r)=>openDetail(r)});
  }
  function renderQ5(rows) {
    const items=rows.filter((r)=>number(r.reviews)!==null && r.reviews>=50 && r.reviews>0 && number(r.rec)!==null)
      .map((r)=>({label:r.n,key:r.n,value:r.rec/r.reviews,sub:`${fmtInt(r.reviews)} 則評論`,tip:`${r.n}｜推薦 ${fmtInt(r.rec)} / ${fmtInt(r.reviews)}｜評論推薦率 ${fmtPct(r.rec/r.reviews,2)}`,row:r}))
      .sort((a,b)=>b.value-a.value).slice(0,10);
    renderBarList('chart-q5',items,{field:'Name',rank:true,valueFormat:(v)=>fmtPct(v,2),onSelect:(d)=>openDetail(d.row)});
  }
  function renderQ6(rows) {
    const map=groupBy(rows.filter((r)=>r.src && r.src!=='Unknown'),(r)=>r.src);
    const items=[...map.entries()].map(([src,rs])=>({label:src,key:src,value:mean(rs,(r)=>r.members),sub:`${fmtInt(rs.length)} 部作品`,tip:`${src}｜作品數 ${fmtInt(rs.length)}｜平均收藏 ${fmtInt(mean(rs,r=>r.members))}`})).sort((a,b)=>b.value-a.value);
    renderBarList('chart-q6',items,{field:'Source',valueFormat:(v)=>fmtCompact(v)});
  }
  function renderQ7(rows) {
    const map=groupBy(rows,(r)=>r.src);
    const items=[...map.entries()].map(([src,rs])=>{
      const members=sum(rs,(r)=>r.members),favorites=sum(rs,(r)=>r.fav);
      return {label:src,key:src,value:members?favorites/members:0,sub:`${fmtInt(rs.length)} 部作品`,tip:`${src}｜最愛 ${fmtInt(favorites)} / 收藏 ${fmtInt(members)}｜整體最愛比例 ${fmtPct(members?favorites/members:0,3)}`};
    }).sort((a,b)=>b.value-a.value);
    const axisMax = niceAxisMaximum(Math.max(...items.map((d) => d.value), 0));
    renderBarList('chart-q7',items,{field:'Source',valueFormat:(v)=>fmtPct(v,3),scaleMin:0,scaleMax:axisMax,showAxis:true,axisFormat:(v)=>fmtPct(v,2)});
  }
  function renderQ8(rows) {
    const map=groupBy(rows.filter((r)=>r.studio && r.studio!=='Unknown'),(r)=>r.studio);
    const byProduction=[...map.entries()].map(([studio,rs])=>({
      studio,
      count:rs.length,
      avg:mean(rs,(r)=>r.members),
      avgScore:mean(rs,(r)=>r.score)
    })).sort((a,b)=>b.count-a.count || a.studio.localeCompare(b.studio,'zh-Hant')).slice(0,10);

    // Keep the same ten companies (selected by output volume), but let users
    // reorder that fixed cohort by average Members to compare audience reach.
    const items=[...byProduction];
    if(studioSortMode==='avg') {
      items.sort((a,b)=>(b.avg??-Infinity)-(a.avg??-Infinity) || b.count-a.count || a.studio.localeCompare(b.studio,'zh-Hant'));
    }
    if(!items.length){$('chart-q8').innerHTML='<div class="empty-state"><strong>目前沒有符合條件的資料</strong>請調整篩選條件。</div>';return;}
    const maxCount=Math.max(...items.map((d)=>d.count),1);
    const maxAvg=Math.max(...items.map((d)=>d.avg||0),1);
    const productionRanks=new Map(byProduction.map((d,i)=>[d.studio,i+1]));
    const avgRanks=new Map([...byProduction].sort((a,b)=>(b.avg??-Infinity)-(a.avg??-Infinity) || b.count-a.count).map((d,i)=>[d.studio,i+1]));
    const activeSortLabel=studioSortMode==='count'?'依作品產量排序':'依平均收藏排序';

    $('chart-q8').innerHTML=`
      <div class="studio-explainer">
        <strong>先選公司，再比較表現</strong>
        <span>這十家公司是依「作品數量」挑選出來的；下方可改用「平均收藏」重新排序。兩種指標各自計算，不能把產量第一直接解讀成品質最好。</span>
      </div>
      <div class="studio-sort-toolbar" role="group" aria-label="動畫製作公司排序方式">
        <span>排序方式</span>
        <button type="button" class="studio-sort-btn ${studioSortMode==='count'?'active':''}" data-studio-sort="count" aria-pressed="${studioSortMode==='count'}">作品產量</button>
        <button type="button" class="studio-sort-btn ${studioSortMode==='avg'?'active':''}" data-studio-sort="avg" aria-pressed="${studioSortMode==='avg'}">平均收藏</button>
        <small>目前：${activeSortLabel}</small>
      </div>
      <div class="studio-comparison-head">
        <div class="studio-head-company">製作公司（產量前十）</div>
        <div class="studio-head-metric"><strong>作品數量</strong><small>0–${fmtInt(maxCount)} 部</small></div>
        <div class="studio-head-metric"><strong>平均每部作品收藏</strong><small>0–${fmtCompact(maxAvg)} 人／部</small></div>
      </div>
      <div class="studio-comparison-list">
        ${items.map((d)=>`
          <div class="studio-comparison-row" role="button" tabindex="0" data-studio="${escapeHTML(d.studio)}" title="${escapeHTML(d.studio)}｜產量排名第 ${productionRanks.get(d.studio)}｜作品數量 ${fmtInt(d.count)} 部｜平均收藏 ${fmtInt(d.avg)} 人／部｜平均評分 ${fmtScore(d.avgScore)}">
            <div class="studio-company">
              <strong><span class="studio-rank">產量 #${String(productionRanks.get(d.studio)).padStart(2,'0')}</span>${escapeHTML(d.studio)}</strong>
              <small>平均評分 ${fmtScore(d.avgScore)}${studioSortMode==='avg'?`　·　收藏排序 #${String(avgRanks.get(d.studio)).padStart(2,'0')}`:''}</small>
            </div>
            <div class="studio-measure">
              <div class="studio-measure-label"><span>作品數量</span><strong>${fmtInt(d.count)} 部</strong></div>
              <div class="studio-track"><span class="studio-volume-fill" style="width:${(d.count/maxCount*100).toFixed(1)}%"></span></div>
            </div>
            <div class="studio-measure studio-measure-average">
              <div class="studio-measure-label"><span>平均每部作品收藏</span><strong>${fmtInt(d.avg)} 人</strong></div>
              <div class="studio-track"><span class="studio-average-fill" style="width:${((d.avg||0)/maxAvg*100).toFixed(1)}%"></span></div>
            </div>
          </div>`).join('')}
      </div>
      <div class="studio-chart-note"><span class="studio-legend-dot volume-dot"></span>作品數量　<span class="studio-legend-dot average-dot"></span>平均每部作品收藏
        <span class="studio-note-extra">兩項指標各自依最大值縮放；公司名稱前的 # 為作品產量排名。</span>
      </div>`;

    $('chart-q8').querySelectorAll('[data-studio-sort]').forEach((button)=>{
      button.addEventListener('click',()=>{
        studioSortMode=button.dataset.studioSort;
        renderQ8(state.filteredRows);
      });
    });
    $('chart-q8').querySelectorAll('[data-studio]').forEach((el)=>{
      const act=()=>toggleChartSelection('Primary_Studio',el.dataset.studio);
      el.addEventListener('click',act);el.addEventListener('keydown',(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();act();}});
    });
  }

  function renderQ9(rows) {
    const groups=groupBy(rows.filter((r)=>r.rating && r.rating!=='Unknown' && r.rating!=='Rx - Hentai'),(r)=>r.rating);
    const items=[...groups.entries()].map(([v,rs])=>({label:ratingShort(v),key:v,value:rs.length,full:v})).sort((a,b)=>b.value-a.value);
    renderDonut('chart-q9',items,{field:'Rating',colors:['#67afd6','#82c8db','#92c9bd','#a9acd8','#d6c2e8'],aria:'年齡分級作品數量分布'});
  }
  function renderQ10(rows) {
    const valid=rows.filter((r)=>number(r.ep)!==null && number(r.members)!==null);
    const corr=spearman(valid,(r)=>r.ep,(r)=>r.members);
    $('corrEpisodes').textContent=corr.value===null?'—':corr.value.toFixed(3);
    $('corrEpisodesN').textContent=fmtInt(corr.n);
    drawScatter('chart-q10',valid,{x:(r)=>r.ep,y:(r)=>r.members,xLabel:'總集數',yLabel:'收藏人數（對數刻度）',xLog:false,yLog:true,color:(r)=>'#75b9dc',tooltip:(r)=>`${escapeHTML(r.n)}<br>集數：${fmtInt(r.ep)}<br>收藏：${fmtInt(r.members)}<br>形式：${escapeHTML(r.t)}`,onPoint:(r)=>openDetail(r)});
  }

  function drawCombo(canvasId, series) {
    const canvas=$(canvasId); if(!canvas)return;
    const ctx=prepareCanvas(canvas,270);
    const w=canvas.clientWidth, h=270;
    const L=44,R=43,T=16,B=38, pw=w-L-R,ph=h-T-B;
    ctx.clearRect(0,0,w,h);
    if(!series.length){drawCanvasEmpty(ctx,w,h);return;}
    const maxCount=Math.max(...series.map((d)=>d.count),1);
    const minY=0,maxY=10;
    ctx.font='15px sans-serif';ctx.fillStyle='#718895';ctx.strokeStyle='#edf2f5';ctx.lineWidth=1;
    for(let i=0;i<=4;i++){
      const y=T+ph*i/4;ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(w-R,y);ctx.stroke();
      ctx.fillText(fmtCompact(maxCount*(1-i/4)),4,y+3);
      ctx.fillText((maxY*(1-i/4)).toFixed(1),w-R+8,y+3);
    }
    const step=pw/series.length, bw=Math.max(2,Math.min(9,step*.64));
    const pts=[];
    series.forEach((d,i)=>{
      const x=L+i*step+step/2; const bh=d.count/maxCount*ph; const y=T+ph-bh;
      ctx.fillStyle='#c0e2f1';ctx.fillRect(x-bw/2,y,bw,bh);
      const py=T+ph-(d.avg-minY)/(maxY-minY)*ph;
      pts.push({x,y:py,year:d.year,avg:d.avg,count:d.count});
    });
    ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle='#418fb9';ctx.lineWidth=2.1;ctx.stroke();
    pts.forEach((p)=>{ctx.beginPath();ctx.arc(p.x,p.y,2.5,0,Math.PI*2);ctx.fillStyle='#418fb9';ctx.fill();});
    const yearStep=Math.max(1,Math.ceil(series.length/9));
    series.forEach((d,i)=>{if(i%yearStep===0||i===series.length-1){const x=L+i*step+step/2;ctx.fillStyle='#8e9ea8';ctx.textAlign='center';ctx.fillText(String(d.year),x,h-14);}});
    canvas._comboPoints=pts;canvas._plot={L,R,T,B,w,h};
    const tip=$('tip-q3');
    canvas.onmousemove=(ev)=>{
      const rect=canvas.getBoundingClientRect(),mx=ev.clientX-rect.left,my=ev.clientY-rect.top;
      let nearest=null,dist=Infinity;for(const p of pts){const d=Math.abs(p.x-mx);if(d<dist){dist=d;nearest=p;}}
      if(nearest && dist<Math.max(12,step*.8)){
        tip.innerHTML=`<strong>${nearest.year} 年</strong>作品數：${fmtInt(nearest.count)}<br>平均評分：${fmtScore(nearest.avg)}`;
        tip.style.display='block';tip.style.left=`${Math.min(w-150,Math.max(5,mx+12))}px`;tip.style.top=`${Math.max(5,my-42)}px`;
      }else tip.style.display='none';
    };
    canvas.onmouseleave=()=>tip.style.display='none';
    canvas.onclick=(ev)=>{
      const rect=canvas.getBoundingClientRect(),mx=ev.clientX-rect.left;
      let nearest=null,dist=Infinity;for(const p of pts){const d=Math.abs(p.x-mx);if(d<dist){dist=d;nearest=p;}}
      if(nearest && dist<Math.max(12,step*.8))toggleChartSelection('Premiered_Year',nearest.year);
    };
    canvas.style.cursor='crosshair';
  }

  function prepareCanvas(canvas, height) {
    const width=Math.max(280,canvas.clientWidth||600), dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.style.height=`${height}px`;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);return ctx;
  }
  function drawCanvasEmpty(ctx,w,h){ctx.fillStyle='#8297a3';ctx.font='15px sans-serif';ctx.textAlign='center';ctx.fillText('目前沒有符合條件的資料',w/2,h/2);}

  function drawScatter(canvasId, rows, cfg) {
    const canvas=$(canvasId);if(!canvas)return;
    const h=canvasId==='chart-q4'?330:300;const ctx=prepareCanvas(canvas,h);const w=canvas.clientWidth;
    ctx.clearRect(0,0,w,h);
    if(!rows.length){drawCanvasEmpty(ctx,w,h);return;}
    const L=57,R=18,T=18,B=42,pw=w-L-R,ph=h-T-B;
    const xs=rows.map(cfg.x).filter((v)=>number(v)!==null && (!cfg.xLog||v>0));
    const ys=rows.map(cfg.y).filter((v)=>number(v)!==null && (!cfg.yLog||v>0));
    let xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
    if(xmin===xmax)xmax=xmin+1;if(ymin===ymax)ymax=ymin+1;
    const tx=(v)=>cfg.xLog?Math.log10(Math.max(v,1e-9)):v;
    const ty=(v)=>cfg.yLog?Math.log10(Math.max(v,1e-9)):v;
    const xminT=tx(xmin),xmaxT=tx(xmax),yminT=ty(ymin),ymaxT=ty(ymax);
    const mapX=(v)=>L+(tx(v)-xminT)/(xmaxT-xminT)*pw;
    const mapY=(v)=>T+ph-(ty(v)-yminT)/(ymaxT-yminT)*ph;
    ctx.font='15px sans-serif';ctx.fillStyle='#718895';ctx.strokeStyle='#edf2f5';ctx.lineWidth=1;
    for(let i=0;i<=4;i++){
      const y=T+ph*i/4;ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(w-R,y);ctx.stroke();
      let label;
      const raw=cfg.yLog?Math.pow(10,ymaxT-(ymaxT-yminT)*i/4):ymax-(ymax-ymin)*i/4;
      label=cfg.yLog?fmtCompact(raw):raw.toFixed(cfg.yDecimals??1);
      ctx.textAlign='right';ctx.fillText(label,L-8,y+3);
    }
    for(let i=0;i<=4;i++){
      const x=L+pw*i/4;ctx.beginPath();ctx.moveTo(x,T);ctx.lineTo(x,T+ph);ctx.stroke();
      const raw=cfg.xLog?Math.pow(10,xminT+(xmaxT-xminT)*i/4):xmin+(xmax-xmin)*i/4;
      ctx.textAlign='center';ctx.fillText(cfg.xLog?fmtCompact(raw):fmtCompact(raw),x,h-22);
    }
    // Trend line is fitted in the same transformed coordinate space as the plot.
    const fit=rows.filter((r)=>number(cfg.x(r))!==null && number(cfg.y(r))!==null && (!cfg.xLog||cfg.x(r)>0) && (!cfg.yLog||cfg.y(r)>0));
    if(fit.length>1){
      let sx=0,sy=0,sxx=0,sxy=0,n=fit.length;
      for(const r of fit){const x=tx(cfg.x(r)),y=ty(cfg.y(r));sx+=x;sy+=y;sxx+=x*x;sxy+=x*y;}
      const den=n*sxx-sx*sx;const m=den?(n*sxy-sx*sy)/den:0;const b=(sy-m*sx)/n;
      const y1=m*xminT+b,y2=m*xmaxT+b;
      ctx.beginPath();ctx.moveTo(L,T+ph-(y1-yminT)/(ymaxT-yminT)*ph);ctx.lineTo(L+pw,T+ph-(y2-yminT)/(ymaxT-yminT)*ph);ctx.strokeStyle='#7d9fb1';ctx.lineWidth=1.4;ctx.setLineDash([5,4]);ctx.stroke();ctx.setLineDash([]);
    }
    const hit=[];
    for(const r of rows){
      const xv=cfg.x(r),yv=cfg.y(r);if(number(xv)===null||number(yv)===null||(cfg.xLog&&xv<=0)||(cfg.yLog&&yv<=0))continue;
      const x=mapX(xv),y=mapY(yv);const c=cfg.color?cfg.color(r):'#72b6da';
      ctx.beginPath();ctx.arc(x,y,rows.length>9000?1.8:2.5,0,Math.PI*2);ctx.fillStyle=c;ctx.globalAlpha=rows.length>9000?.52:.62;ctx.fill();ctx.globalAlpha=1;
      hit.push({x,y,r});
    }
    ctx.fillStyle='#607d8f';ctx.font='15px sans-serif';ctx.textAlign='center';ctx.fillText(cfg.xLabel,w/2,h-3);
    ctx.save();ctx.translate(12,h/2);ctx.rotate(-Math.PI/2);ctx.fillText(cfg.yLabel,0,0);ctx.restore();
    canvas._hitPoints=hit;canvas._scatterConfig=cfg;
    const tip=$(canvasId==='chart-q4'?'tip-q4':'tip-q10');
    canvas.onmousemove=(ev)=>{
      const rect=canvas.getBoundingClientRect();const mx=ev.clientX-rect.left,my=ev.clientY-rect.top;
      let best=null,dist=100;
      for(const p of hit){const dx=p.x-mx,dy=p.y-my,d=dx*dx+dy*dy;if(d<dist){dist=d;best=p;}}
      if(best){tip.innerHTML=cfg.tooltip(best.r);tip.style.display='block';tip.style.left=`${Math.min(w-250,Math.max(4,mx+12))}px`;tip.style.top=`${Math.max(3,Math.min(h-78,my-40))}px`;canvas.style.cursor='pointer';}
      else{tip.style.display='none';canvas.style.cursor='crosshair';}
    };
    canvas.onmouseleave=()=>{tip.style.display='none';canvas.style.cursor='crosshair';};
    canvas.onclick=(ev)=>{
      const rect=canvas.getBoundingClientRect();const mx=ev.clientX-rect.left,my=ev.clientY-rect.top;
      let best=null,dist=100;
      for(const p of hit){const dx=p.x-mx,dy=p.y-my,d=dx*dx+dy*dy;if(d<dist){dist=d;best=p;}}
      if(best)cfg.onPoint(best.r);
    };
  }

  function setCoverStatus(message, showRetry = false) {
    $('coverStatus').textContent = message;
    $('retryCover').hidden = !showRetry;
  }

  function loadCover(r, token = coverLoadToken) {
    const img = $('detailCover');
    const placeholder = $('coverPlaceholder');
    img.hidden = true;
    placeholder.hidden = false;
    $('retryCover').hidden = true;
    const asset = COVER_ASSETS[r.n];
    if (!asset) {
      setCoverStatus('目前已整理的封面僅涵蓋兩組 TOP 10；此作品仍可查看完整數據。');
      $('coverSourceNote').textContent = '此作品不在目前的 TOP 10 封面清單中。';
      return;
    }
    if (token !== coverLoadToken) return;
    setCoverStatus('正在顯示已核對的固定封面…');
    img.dataset.fallback = asset.fallback || '';
    img.dataset.fallbackUsed = 'false';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (token !== coverLoadToken) return;
      img.hidden = false;
      placeholder.hidden = true;
    };
    img.onerror = () => {
      if (token !== coverLoadToken) return;
      const fallback = img.dataset.fallback;
      if (fallback && img.dataset.fallbackUsed !== 'true') {
        img.dataset.fallbackUsed = 'true';
        img.src = fallback;
        return;
      }
      img.hidden = true;
      placeholder.hidden = false;
      setCoverStatus('圖片來源目前無法連線；作品數據仍可正常查看。', true);
    };
    img.alt = `${asset.alt || r.n} 動畫封面`;
    $('coverSourceNote').innerHTML = `固定封面來源：<a href="${escapeHTML(asset.source)}" target="_blank" rel="noopener noreferrer">${escapeHTML(asset.sourceName)}</a>。封面不再透過即時搜尋 API；圖片由來源網站提供，需連接網路。`;
    img.src = asset.url;
  }

  function openDetail(r) {
    state.chartSelections.Name = r.n;
    renderAll();
    state.currentDetail=r;
    $('modalTitle').textContent=r.n||'未命名作品';
    $('modalSubtitle').textContent=[r.en,r.jp].filter(Boolean).join('　·　') || '無其他名稱資料';
    $('modalType').textContent=r.t||'—';
    const tags=[r.prem,r.rating,r.src,r.studio].filter(Boolean);
    $('modalTags').innerHTML=tags.map((v)=>`<span class="detail-tag">${escapeHTML(v)}</span>`).join('');
    const metrics=[
      ['網友評分',fmtScore(r.score)],['收藏人數',fmtInt(r.members)],['總集數',number(r.ep)===null?'未提供':fmtInt(r.ep)],['最愛人數',fmtInt(r.fav)],
      ['評論數',fmtInt(r.reviews)],['評論推薦率',number(r.reviews)>0?fmtPct((r.rec||0)/r.reviews,2):'無有效評論'],
      ['首播日期',r.aired||'未提供'],['每集片長',r.duration||'未提供'],
    ];
    $('modalMetrics').innerHTML=metrics.map(([k,v])=>`<div class="detail-metric"><span>${escapeHTML(k)}</span><strong>${escapeHTML(v)}</strong></div>`).join('');
    $('detailCover').hidden = true;
    $('coverPlaceholder').hidden = false;
    $('coverSourceNote').textContent = '點開作品後才顯示固定封面，不會在排行榜預先載入圖片。';
    const token = ++coverLoadToken;
    $('detailModal').classList.add('open');$('detailModal').setAttribute('aria-hidden','false');
    loadCover(r, token);
  }
  function closeDetail(){ coverLoadToken++; $('detailModal').classList.remove('open');$('detailModal').setAttribute('aria-hidden','true');state.currentDetail=null; }

  function renderAll() {
    renderControlState();
    const rows=filterRows();state.filteredRows=rows;
    updateKPIs(rows);
    renderQ1(rows);renderQ2(rows);renderQ3(rows);renderQ4(rows);renderQ5(rows);
    renderQ6(rows);renderQ7(rows);renderQ8(rows);renderQ9(rows);renderQ10(rows);
  }

  function initScroll() {
    const progress=$('topProgress');
    window.addEventListener('scroll',()=>{
      const max=document.documentElement.scrollHeight-window.innerHeight;
      progress.style.width=`${max>0?window.scrollY/max*100:0}%`;
    },{passive:true});
    const links=[...document.querySelectorAll('.nav-link')];
    const sections=links.map((a)=>document.querySelector(a.getAttribute('href'))).filter(Boolean);
    if('IntersectionObserver' in window){
      const obs=new IntersectionObserver((entries)=>{
        entries.forEach((entry)=>{if(entry.isIntersecting){links.forEach((a)=>a.classList.toggle('active',a.getAttribute('href')==='#'+entry.target.id));}});
      },{rootMargin:'-25% 0px -65% 0px'});
      sections.forEach((s)=>obs.observe(s));
    }
  }

  function boot() {
    if (!DATA.length) {
      document.querySelector('main').innerHTML='<div class="empty-state"><strong>資料載入失敗</strong>請確認 anime-data.js 與 index.html 位於同一個資料夾。</div>';
      return;
    }
    initControls();initScroll();renderAll();
    window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>renderAll(),180);});
  }
  document.addEventListener('DOMContentLoaded',boot);
})();
