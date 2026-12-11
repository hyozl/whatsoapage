// 오아라이브 서비스 소개 — 인터랙션
// 움직임 줄이기(prefers-reduced-motion)를 켠 사용자에게는 자동 움직임을 끕니다.
(() => {
  const REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const onView = (el, cb, opt = { threshold: 0.3 }) => {
    const io = new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting, e)), opt);
    io.observe(el);
    return io;
  };

  // 캡처 이미지가 아직 없으면 빈 화면(어두운 배경)으로 둡니다.
  $$('img').forEach((img) => {
    const miss = () => img.classList.add('is-missing');
    if (img.complete && img.naturalWidth === 0) miss();
    img.addEventListener('error', miss, { once: true });
  });

  /* ---------- 헤더: 스크롤하면 그림자 ---------- */
  const header = $('.site-header');
  const onScrollHeader = () => header && header.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', onScrollHeader, { passive: true });
  onScrollHeader();

  /* ---------- 스크롤 등장 (섹션 제목, 카드, 목록이 아래에서 떠오름) ---------- */
  if (!REDUCE) {
    const groups = [
      '.sec-head > *', '.hero-inner > *', '.steps .step', '.modes li', '.wow-flow li', '.playlist .pl-item',
      '.cta-copy > *', '.end-card', '.bento .tile', '.tracklist .track', '.you', '.oa li',
      '.weeks-head > *', '.timeline li', '.faq > li', '.ending-screen > h3, .ending-screen > p, .ending-cta',
      '.curation .laptop', '.devices', '.price-player', '.sec-cta', '.tabs', '.faq-more',
      '.cat-grid > li', '.ots-head > *', '.showcase', '.sc-stmt > *', '.art-marquee', '.feat-grid > li', '.sp-grid > li', '.split > *', '.step-tabs', '.cats-head > *', '.art-cta > *',
    ];
    const items = new Set();
    groups.forEach((sel) => {
      $$(sel).forEach((el, i, arr) => {
        if (items.has(el)) return; // 숨겨진 탭 안의 요소도 등록 (탭이 열리고 화면에 들어오면 떠올라요)
        items.add(el);
        el.classList.add('reveal');
        // 같은 묶음 안에서는 조금씩 늦게 (최대 0.4초)
        const siblings = arr.filter((x) => x.parentElement === el.parentElement);
        el.style.setProperty('--d', Math.min(siblings.indexOf(el) * 0.1, 0.5) + 's');
      });
    });
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });
    items.forEach((el) => io.observe(el));
  }

  /* ---------- 01 히어로: 숫자 카운트 (data-count 에 숫자가 있을 때만) ---------- */
  $$('[data-count]').forEach((el) => {
    const target = parseInt(String(el.dataset.count).replace(/[^\d]/g, ''), 10);
    const num = $('.num', el);
    if (!target || !num) return; // 숫자가 정해지기 전에는 그대로 둠
    const fmt = (n) => n.toLocaleString('ko-KR');
    if (REDUCE) { num.textContent = fmt(target); return; }
    num.textContent = '0';
    const io = onView(el, (vis) => {
      if (!vis) return;
      io.disconnect();
      const t0 = performance.now(), dur = 1400;
      const tick = (t) => {
        const k = Math.min((t - t0) / dur, 1);
        num.textContent = fmt(Math.round(target * (1 - Math.pow(1 - k, 3))));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.6 });
  });

  /* ---------- 01 히어로 화면: 채팅이 하나씩 올라오고, 재생바·시간이 흐름 ---------- */
  const stage = $('.stage-screen');
  if (stage) {
    const chats = $$('.stage-chat li', stage);
    const bar = $('[data-stage-bar]', stage);
    const time = $('[data-stage-time]', stage);
    const TOTAL = 3600;
    let sec = 134;      // 02:14 에서 시작
    let ci = 0, timer;
    const render = () => {
      if (bar) bar.style.width = (sec / TOTAL) * 100 + '%';
      if (time) time.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
    };
    const step = () => {
      sec = sec >= TOTAL ? 0 : sec + 1;
      render();
      if (sec % 2 === 0) { // 2초마다 채팅 하나씩, 다 나오면 다시 처음부터
        if (ci < chats.length) chats[ci++].classList.add('is-show');
        else if (sec % 8 === 0) { chats.forEach((c) => c.classList.remove('is-show')); ci = 0; }
      }
    };
    render();
    if (REDUCE) chats.forEach((c) => c.classList.add('is-show'));
    else onView(stage, (vis) => { clearInterval(timer); if (vis && !stage.classList.contains('is-playing')) timer = setInterval(step, 1000); });

  }

  /* ---------- 02 스텝 플레이어: 3초마다 자동으로 넘어가고, 누르면 그 단계로 (진행바 채움 없음) ---------- */
  const player = $('[data-step-player]');
  if (player) {
    const steps = $$('.step', player);
    const tabs = $$('[data-step-go]', player);
    const pc = $('[data-step-img="pc"]', player);
    const mo = $('[data-step-img="mo"]', player);
    let idx = 0;
    steps.forEach((s) => { [s.dataset.pc, s.dataset.mo].forEach((src) => { if (src) new Image().src = src; }); });
    // 디졸브: 새 화면을 위에 겹쳐 천천히 나타나게 하고, 다 나타나면 아래 화면을 바꿔요 (검정 화면 없이)
    const swap = (img, src) => {
      if (!img || !src || img.getAttribute('src') === src) return;
      const box = img.parentElement;
      $$('.step-fade', box).forEach((n) => n.remove());
      const top = img.cloneNode();
      top.removeAttribute('data-step-img');
      top.removeAttribute('loading');
      top.className = (img.className + ' step-fade').trim();
      top.style.cssText = 'position:absolute;left:' + img.offsetLeft + 'px;top:' + img.offsetTop + 'px;opacity:0;transition:opacity .8s cubic-bezier(.4,0,.2,1);z-index:1;';
      const done = () => {
        img.classList.remove('is-missing');
        img.src = src;
        // 아래 화면이 다 그려진 다음에 위 화면을 치워요 (깜빡임 방지)
        const rm = () => requestAnimationFrame(() => top.remove());
        if (img.decode) img.decode().then(rm, rm); else img.onload = rm;
      };
      top.onload = () => { box.appendChild(top); requestAnimationFrame(() => requestAnimationFrame(() => { top.style.opacity = 1; })); setTimeout(done, 820); };
      top.onerror = () => { img.classList.add('is-missing'); img.src = src; };
      top.src = src;
    };
    const show = (i) => {
      idx = (i + steps.length) % steps.length;
      steps.forEach((s, n) => {
        s.classList.toggle('is-active', n === idx);
        s.setAttribute('aria-current', n === idx ? 'step' : 'false');
      });
      tabs.forEach((t, n) => { t.classList.toggle('is-on', n === idx); t.setAttribute('aria-selected', n === idx); });
      swap(pc, steps[idx].dataset.pc);
      swap(mo, steps[idx].dataset.mo);
    };
    const STEP_MS = 3000;
    let timer, visible = false, paused = false;
    const run = () => {
      clearInterval(timer);
      if (visible && !paused && !REDUCE) timer = setInterval(() => show(idx + 1), STEP_MS);
    };
    const go = (n) => { show(n); run(); };
    player.addEventListener('mouseenter', () => { paused = true; run(); });
    player.addEventListener('mouseleave', () => { paused = false; run(); });
    onView(player, (vis) => { visible = vis; run(); });
    steps.forEach((s, n) => {
      s.tabIndex = 0;
      s.setAttribute('role', 'button');
      s.addEventListener('click', () => go(n));
      s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(n); } });
    });
    tabs.forEach((t) => t.addEventListener('click', () => go(+t.dataset.stepGo)));
    const prevBtn = $('[data-step-prev]', player), nextBtn = $('[data-step-next]', player);
    if (prevBtn) prevBtn.addEventListener('click', () => go(idx - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => go(idx + 1));
    // 모바일: 좌우로 밀어서 단계 이동
    let x0 = null;
    player.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    player.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) go(idx + (dx < 0 ? 1 : -1));
      x0 = null;
    });
  }

  /* ---------- 03 가격 슬라이더 (설명용 예시) ---------- */
  const range = $('[data-price]');
  const tipBox = $('[data-price-tip]');
  const tip = tipBox && $('b', tipBox);
  const tipLabel = tipBox && $('small', tipBox);
  if (range && tip) {
    const update = (bump) => {
      const p = ((range.value - range.min) / (range.max - range.min)) * 100;
      range.parentElement.style.setProperty('--p', p + '%');
      range.style.setProperty('--p', p + '%');
      // 금액 대신 WoW의 o 개수로 (1개 ~ 최대 8개)
      const n = Math.max(1, Math.min(8, Math.round(Number(range.value))));
      tip.textContent = 'W' + 'o'.repeat(n) + 'W';
      tipBox.classList.toggle('is-wow', n === 8);
      // WoW 손그림: o가 적을 땐 연하고, 많아질수록 점점 진해져요
      const wi = $('.wow-illust');
      if (wi) { wi.style.opacity = n === 1 ? '0' : Math.min(1, 0.35 + (n - 2) / 6 * 0.65).toFixed(2); wi.style.setProperty('--wow-k', (0.25 + (n - 1) / 7 * 1.1).toFixed(3)); } // 크기 25% → 135%, 통통 튀며 커져요
      range.setAttribute('aria-valuetext', tip.textContent);
      // 말풍선이 양 끝에서 잘리지 않게
      const half = tipBox.offsetWidth / 2 + 4, wrapW = range.parentElement.offsetWidth;
      tipBox.style.left = Math.min(Math.max(half, wrapW * p / 100), wrapW - half) + 'px';
      if (bump) { tipBox.classList.remove('bump'); void tipBox.offsetWidth; tipBox.classList.add('bump'); }
    };
    range.addEventListener('input', () => update(true));
    update(false);
    // 화면에 처음 들어오면 WoW → WooooW 로 스르륵 움직여 "끌 수 있다"는 걸 보여줌
    if (!REDUCE) {
      const io = onView(range, (vis) => {
        if (!vis) return;
        io.disconnect();
        const to = Number(range.value), from = Number(range.min);
        const t0 = performance.now(), dur = 900;
        const tick = (t) => {
          const k = Math.min((t - t0) / dur, 1);
          const v = from + (to - from) * (1 - Math.pow(1 - k, 3));
          range.value = Math.round(v);
          update(false);
          if (k < 1) requestAnimationFrame(tick); else { range.value = to; update(true); }
        };
        requestAnimationFrame(tick);
      }, { threshold: 0.6 });
    }
  }

  /* ---------- 04 오뗌극장: 테마 4개 무작위 · 내릴 때마다 다음 테마 (당근 사용자 이야기 구조) ---------- */
  const themeList = $('[data-oatheme]');
  if (themeList) {
    const API = 'https://api.oalive.kr';
    const localThumb = (p) => 'assets/thumbs/' + String(p).replace(/^\//, '').replace(/\//g, '-') + '.jpg';
    const esc = (t) => String(t || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    // API를 못 불러올 때 쓰는 테마 목록 (2026.12.11 기준, 공개 테마 전체)
    const SNAPSHOT = [{"oathemeNo": 14, "title": "ACC 온라인 극장", "titleEn": "ACC ONLINVE STAGE", "thumbnailPath": "/20260305/e6399abc898c11964bd7172261497a5e", "url": "/oatheme/ACC-온라인-극장"}, {"oathemeNo": 17, "title": "제4회 대한민국 국제뮤지컬콩쿠르", "titleEn": "4th Korea International Musical Concours", "thumbnailPath": "/20261006/f39e0db17ea98cfe37269ef9d36e54bb", "url": "/oatheme/제4회-대한민국-국제뮤지컬콩쿠르"}, {"oathemeNo": 13, "title": "숏폼 드라마 <채워지는 날들>", "titleEn": "Filling Days", "thumbnailPath": "/20260114/d67ac6e84fe81cd0f55e66d8644e7858", "url": "/oatheme/숏폼-드라마-채워지는-날들-"}, {"oathemeNo": 7, "title": "서울연극제", "titleEn": "Seoul Theater Festival", "thumbnailPath": "/20260918/2e9673876acd2bcce66c1e4ab5af9828", "url": "/oatheme/서울연극제"}, {"oathemeNo": 1, "title": "동아 콩쿠르", "titleEn": "DONG-A Competion", "thumbnailPath": "/20240419/117e89daf14219b94d2e569a0c547e51", "url": "/oatheme/동아-콩쿠르"}, {"oathemeNo": 16, "title": "제1회 부산프린지 페스티벌", "titleEn": "The 1st Busan Fringe Festival", "thumbnailPath": "/20260519/bcdbef0d7db7a0947337debca0553e70", "url": "/oatheme/제1회-부산프린지-페스티벌"}, {"oathemeNo": 15, "title": "섬나비 여름 극장", "titleEn": "sumnavi", "thumbnailPath": "/20260519/63dcfbc6b8e9cb3a26e8f6d0597744be", "url": "/oatheme/섬나비-여름-극장"}, {"oathemeNo": 6, "title": "신진연극인페스티벌", "titleEn": "New Artists Festival", "thumbnailPath": "/20260313/5aa6707a2580fdaf7572fc6a71ec38ce", "url": "/oatheme/신진연극인페스티벌"}, {"oathemeNo": 8, "title": "오아라이브 페스티벌", "titleEn": "OALIVE Festival", "thumbnailPath": "/20241030/1f40efa8485cae30b649018cbf55c472", "url": "/oatheme/오아라이브-페스티벌"}, {"oathemeNo": 10, "title": "아이엠컬처 10주년", "titleEn": "imculture 10th", "thumbnailPath": "/20241227/6ca43c5400d82982ea2ed01e3869e8b8", "url": "/oatheme/아이엠컬처-10주년"}, {"oathemeNo": 12, "title": "주다컬쳐를 다 주다", "titleEn": "JOO:DA.zip", "thumbnailPath": "/20250819/6a80827f2f2af2bf81f9c6ebce5d5f97", "url": "/oatheme/주다컬쳐를-다-주다"}, {"oathemeNo": 11, "title": "1번출구 연극제", "titleEn": "exit1 theater festival", "thumbnailPath": "/20250718/f7b943942eaefc6713e30c7e175afa04", "url": "/oatheme/1번출구-연극제"}, {"oathemeNo": 3, "title": "[OA Originals] 웹뮤지컬 ‘골드보이’", "titleEn": "[OA Originals] Web Musical ‘GOLD BOY’", "thumbnailPath": "/20221104/0444672b44588b8758035bb6effd5626", "url": "/oatheme/OA-Originals-웹뮤지컬-‘골드보이’"}, {"oathemeNo": 9, "title": "창무국제공연예술제", "titleEn": "ChangMu International Performing Arts Festival", "thumbnailPath": "/20241206/48f8100a9416cad8716bdb4210795519", "url": "/oatheme/창무국제공연예술제"}, {"oathemeNo": 5, "title": "서울세계무용축제", "titleEn": "SIDance", "thumbnailPath": "/20240419/79f09611bb430586ab7bab0690779646", "url": "/oatheme/서울세계무용축제"}, {"oathemeNo": 4, "title": "극공작소 마방진", "titleEn": "Playfactory Mabangzen", "thumbnailPath": "/20240419/5ae4e70fed67c59254583574a51692fa", "url": "/oatheme/극공작소-마방진"}, {"oathemeNo": 2, "title": "브리즈 뮤지컬 컴퍼니", "titleEn": "BREEZE the active musical team", "thumbnailPath": "/20220124/1f62fe21642fe7a08e63100d2534fc75", "url": "/oatheme/브리즈-뮤지컬-컴퍼니"}];
    const SNAP_THUMBS = new Set(SNAPSHOT.map((t) => t.thumbnailPath));
    // 테마 설명: 테마 번호(oathemeNo)별로 적어 두면 테마 이름 아래에 나와요 (비워 두면 영문 이름만)
    const THEME_DESC = {};
    const listEl = $('[data-ots-list]', themeList), frame = $('[data-ots-frame]', themeList);
    let items = [], shots = [], active = -1;
    const pin = $('.ots-pin', themeList);
    const setActive = (i) => {
      if (i === active || i < 0) return;
      active = i;
      items.forEach((el, n) => el.classList.toggle('is-active', n === i));
    };
    const render = (list) => {
      const open = list.slice();
      for (let k = open.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [open[k], open[r]] = [open[r], open[k]]; }
      const pick = open.slice(0, 4);
      if (!pick.length || !listEl || !frame) return;
      const bgOf = (t) => t.thumbnailPath ? "url('" + API + '/files/image' + t.thumbnailPath + "')" + (SNAP_THUMBS.has(t.thumbnailPath) ? ", url('" + localThumb(t.thumbnailPath) + "')" : '') : '';
      const linkOf = (t) => 'https://oalive.kr' + (t.url ? encodeURI(decodeURI(t.url)) : '/oatheme');
      const shot = (t, cls) => '<div class="' + cls + '"><span class="ots-img" style="background-image:' + bgOf(t) + '"></span>' +
        '<span class="ots-chip">오뗌극장</span>' +
        '<a class="ots-more" href="' + linkOf(t) + '" target="_blank" rel="noopener">테마 보러 가기 <span class="oa-ico ico-link" aria-hidden="true">\ue90b</span></a></div>';
      listEl.innerHTML = pick.map((t) => {
        const title = esc(String(t.title).trim()), en = esc(String(t.titleEn || '').trim()), desc = THEME_DESC[t.oathemeNo];
        return '<li class="ots-item">' + shot(t, 'ots-shot ots-shot-mo') +
          '<div class="ots-txt">' + (en ? '<p class="ots-en">' + en + '</p>' : '') + '<h4>' + title + '</h4>' + (desc ? '<p class="ots-desc">' + esc(desc) + '</p>' : '') +
          '<a class="ots-link" href="' + linkOf(t) + '" target="_blank" rel="noopener">테마 보러 가기</a></div></li>';
      }).join('');
      frame.innerHTML = pick.map((t) => shot(t, 'ots-shot')).join('');
      items = $$('.ots-item', listEl); shots = $$('.ots-shot', frame);
      active = -1; layout(); update();
    };
    /* 당근 "사용자 이야기" 모션 (about.daangn.com에서 측정)
       - 섹션이 화면에 고정된 동안 스크롤한 만큼 다음 테마로 넘어가요 (멈추면 그 자리에서 멈춤)
       - 테마 하나당 스크롤 0.8화면: 0.25화면 머무르고 0.55화면 동안 넘어감
       - 글: 나가는 글은 위로 48px 올라가며 사라지고, 들어오는 글은 아래 48px에서 올라오며 나타남
       - 사진: 다음 사진이 아래에서 밀고 올라오고 지금 사진은 위로 밀려 나감 */
    const PC = () => innerWidth > 1000;
    const HOLD = 0.25, TRANS = 0.55, SEG = HOLD + TRANS;
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const easeOut = (v) => 1 - Math.pow(1 - v, 3);
    const layout = () => {
      if (!PC() || items.length < 2) { themeList.style.height = ''; return; }
      const vh = innerHeight, pinH = pin ? pin.offsetHeight : 0;
      themeList.style.height = Math.round(pinH + vh * (HOLD + (items.length - 1) * SEG + HOLD)) + 'px';
    };
    const update = () => {
      if (!items.length) return;
      if (!PC()) {
        items.forEach((el) => { const t = $('.ots-txt', el); if (t) t.style.cssText = ''; });
        shots.forEach((el) => { el.style.transform = ''; });
        setActive(0);
        return;
      }
      const vh = innerHeight, r = themeList.getBoundingClientRect(), pinTop = pin ? parseFloat(getComputedStyle(pin).top) || 0 : 0;
      const s = Math.max(0, pinTop - r.top) / vh;                        // 고정된 뒤 스크롤한 양 (화면 단위)
      const k = Math.min(items.length - 1, Math.max(0, Math.floor((s - HOLD) / SEG)));
      const t = s < HOLD ? 0 : clamp((s - HOLD - k * SEG) / TRANS);        // 지금 넘어가는 정도 0~1 (k → k+1)
      const last = items.length - 1;
      items.forEach((el, n) => {
        const box = $('.ots-txt', el); if (!box) return;
        let o = 0, y = 48;
        if (n < k) { o = 0; y = -48; }
        else if (n === k) { const v = k === last ? 0 : clamp(t / 0.6); o = 1 - easeOut(v); y = -48 * v; }
        else if (n === k + 1) { const v = easeOut(clamp((t - 0.25) / 0.75)); o = v; y = 48 * (1 - v); }
        box.style.opacity = o.toFixed(3);
        box.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)';
      });
      shots.forEach((el, n) => {
        let y = 100;
        if (n < k) y = -100;
        else if (n === k) y = k === last ? 0 : -100 * t;
        else if (n === k + 1) y = 100 * (1 - t);
        el.style.transform = 'translate3d(0,' + y.toFixed(2) + '%,0)';
      });
      setActive(t > 0.5 && k < last ? k + 1 : k);
    };
    addEventListener('resize', () => { layout(); update(); });
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    // 먼저 내장 목록으로 바로 보여주고, API가 되면 최신 목록으로 바꿔요
    render(SNAPSHOT);
    fetch(API + '/oatheme')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((res) => {
        // 오뗌극장에 공개된 테마 전체에서 무작위 (판매가 끝난 테마도 포함)
        const open = (res.data || []).filter((t) => t.isOpen);
        if (open.length) render(open);
      })
      .catch(() => { /* 불러오기 실패: 내장 목록 유지 */ });
  }

  /* ---------- 05 카테고리: 카테고리마다 추천 작품 한 편씩 ---------- */
  const catCards = $$('.cat-card[data-genre]');
  if (catCards.length) {
    const API = 'https://api.oalive.kr';
    const localThumb = (p) => 'assets/thumbs/' + String(p).replace(/^\//, '').replace(/\//g, '-') + '.jpg';
    const Q = { free: 'genre=all&type=vod&excludeCharged=true', musical: 'genre=musical&type=all', theater: 'genre=theater&type=all', dance: 'genre=dance&type=all', music: 'genre=music&type=all', oaplus: null };
    // API를 못 불러올 때 쓰는 작품 목록 (2026.11.24 기준)
    const CAT_SNAPSHOT = {"free": [{"title": "연극 <장도>", "thumbnail": "/20250124/33cac6ad0306edc73b36f6eb5a93de2b", "route": "/watch/vod/연극-장도"}, {"title": "숏폼 드라마 <채워지는 날들> 1-7화", "thumbnail": "/20260114/4907b9f96129d3d1621b04c8d8fa4f19", "route": "/watch/vod/숏폼-드라마-채워지는-날들-1-7화"}, {"title": "연극 <매일이 크리스마스(낭독공연)>", "thumbnail": "/20250328/740361267b9f3a27845b1160dcd12ae7", "route": "/watch/vod/연극-매일이-크리스마스낭독공연"}, {"title": "연극 <미미를 채워주세요(낭독공연)>", "thumbnail": "/20250328/5792772e4cd64c84b2f57c68f4754506", "route": "/watch/vod/연극-미미를-채워주세요낭독공연"}, {"title": "연극 <데스포이나(낭독공연)>", "thumbnail": "/20250328/43c52e5bcc4974b73e58f54aff1ed4f8", "route": "/watch/vod/연극-데스포이나낭독공연"}], "musical": [{"title": "[제4회 대한민국 국제뮤지컬콩쿠르] 고등부", "thumbnail": "/20261006/47ea637e0ce9e3449e8e0cbf6d770dc1", "route": "/watch/vod/제4회-대한민국-국제뮤지컬콩쿠르-고등부"}, {"title": "[제4회 대한민국 국제뮤지컬콩쿠르] 초등부 (2)", "thumbnail": "/20261006/2daa136074943664ece2455bc77c55b4", "route": "/watch/vod/제4회-대한민국-국제뮤지컬콩쿠르-초등부-2"}, {"title": "[제4회 대한민국 국제뮤지컬콩쿠르] 초등부 (1)", "thumbnail": "/20261006/335b58b791b60f1e09d3d093f1b32e61", "route": "/watch/vod/제4회-대한민국-국제뮤지컬콩쿠르-초등부-1"}, {"title": "[제4회 대한민국 국제뮤지컬콩쿠르] 대학일반부 (1)", "thumbnail": "/20261006/fd9fd063c120c501facae99eeb195c04", "route": "/watch/vod/제4회-대한민국-국제뮤지컬콩쿠르-대학일반부-1"}, {"title": "[제4회 대한민국 국제뮤지컬콩쿠르] 중등부", "thumbnail": "/20261006/8964e8d6a5d870bb1e9edf1e6276144c", "route": "/watch/vod/제4회-대한민국-국제뮤지컬콩쿠르-중등부"}], "theater": [{"title": "연극 <장도>", "thumbnail": "/20250124/33cac6ad0306edc73b36f6eb5a93de2b", "route": "/watch/vod/연극-장도"}, {"title": "연극 <회란기>", "thumbnail": "/20250305/73e512581980696d5c54019ab1f3930d", "route": "/watch/vod/연극-회란기"}, {"title": "연극 <당신은 아들을 모른다>", "thumbnail": "/20260805/bcc3a50cae63af9b456b8c0bee176401", "route": "/watch/vod/연극-당신은-아들을-모른다"}, {"title": "숏폼 드라마 <채워지는 날들> 1-7화", "thumbnail": "/20260114/4907b9f96129d3d1621b04c8d8fa4f19", "route": "/watch/vod/숏폼-드라마-채워지는-날들-1-7화"}, {"title": "연극 <장소>", "thumbnail": "/20251020/8cd98e7e33ac44762d580b140b0098ea", "route": "/watch/vod/연극-장소"}], "dance": [{"title": "[53회 동아무용] 한국무용(창작) 고등부 본선 진출작", "thumbnail": "/20230706/5de34e97f9c742391142cb2f9da7d394", "route": "/watch/vod/53회-동아무용-한국무용창작-고등부-본선-진출작"}, {"title": "무용 <7th Altimeets - 시선 너머의 결핍>", "thumbnail": "/20251208/c4dc3240817e7b3bfb25c744028906cb", "route": "/watch/vod/무용-7th-altimeets---시선-너머의-결핍"}, {"title": "전복된 해부학적 풍경(SAL) <88>", "thumbnail": "/20241129/1db95fb9d77515d47156c414ebe0f77a", "route": "/watch/vod/전복된-해부학적-풍경sal-88"}, {"title": "[53회 동아무용] 한국무용(창작) 일반부(여자) 본선 진출작", "thumbnail": "/20230706/3879e14662085e355e1ae09d061424e6", "route": "/watch/vod/53회-동아무용-한국무용창작-일반부여자-본선-진출작"}, {"title": "[53회 동아무용] 현대무용 전체 부문 수상작", "thumbnail": "/20230706/be21c76f0e46baf3878afa3ee8c574dc", "route": "/watch/vod/53회-동아무용-현대무용-전체-부문-수상작"}], "music": [{"title": "[62회 동아음악] 콘트라베이스 본선 경연 영상", "thumbnail": "/20230118/792992abea8a3a6c0f8a13f9f67969c9", "route": "/watch/vod/62회-동아음악-콘트라베이스-본선-경연-영상"}, {"title": "[62회 동아음악] 바이올린 본선 경연 영상", "thumbnail": "/20230118/63f65dd60c07a155c294dc6693225bed", "route": "/watch/vod/62회-동아음악-바이올린-본선-경연-영상"}, {"title": "[62회 동아음악] 트롬본 본선 경연 영상", "thumbnail": "/20230118/432c4925a1a1260ccfe4f2fd176380da", "route": "/watch/vod/62회-동아음악-트롬본-본선-경연-영상"}, {"title": "[62회 동아음악] 비올라 본선 경연 영상", "thumbnail": "/20230118/ea52ba3829f9d40ada22fb77033a3e6c", "route": "/watch/vod/62회-동아음악-비올라-본선-경연-영상"}], "oaplus": [{"title": "체계적인 극단 운영을 위한 총괄 프로듀서의 역할", "thumbnail": "/20230413/30d51c8f01195f8124279d5716c00788", "route": "/watch/vod/체계적인-극단-운영을-위한-총괄-프로듀서의-역할"}, {"title": "작품과 사람을 이끄는 ‘사랑받는 연출가’ 고선웅", "thumbnail": "/20230413/5f3377b1837657fdbbf54ce69338def2", "route": "/watch/vod/작품과-사람을-이끄는-‘사랑받는-연출가’-고선웅"}, {"title": "예술가에서 문화예술기획자로, 뉴욕에서 살아남기", "thumbnail": "/20230413/ad15f8392ac79271288eab5dd4c01db3", "route": "/watch/vod/예술가에서-문화예술기획자로-뉴욕에서-살아남기"}, {"title": "지속가능성을 높이는 미국 비영리 예술기관의 운영방식", "thumbnail": "/20230413/8d2fd41b0d0606f76bc6e8da2ef5fdf9", "route": "/watch/vod/지속가능성을-높이는-미국-비영리-예술기관의-운영방식"}, {"title": "국제교류 기획자의 필수자질과 역량", "thumbnail": "/20230413/300549b4b4bfac2d49c037aff58e36fd", "route": "/watch/vod/국제교류-기획자의-필수자질과-역량"}]};
    const used = new Set();
    const pickOne = (list) => {
      const pool = list.filter((w) => !used.has(w.route)).slice(0, 5);
      if (!pool.length) return null;
      const w = pool[Math.floor(Math.random() * pool.length)];
      used.add(w.route); return w;
    };
    const fill = (card, w) => {
      if (!w) return;
      let img = card.querySelector('.cat-img img');
      if (!img) { img = document.createElement('img'); img.alt = ''; img.loading = 'lazy'; card.querySelector('.cat-img').prepend(img); }
      img.loading = 'eager'; img.alt = '';
      // API 이미지가 안 열리면 저장해 둔 작은 썸네일(assets/thumbs)로 바꿔요
      img.onerror = () => { img.onerror = null; img.src = localThumb(w.thumbnail); };
      img.src = API + '/files/image' + w.thumbnail;
      // 링크는 장르 필터 화면 그대로, 작품명은 표시하지 않아요
    };
    const clean = (k, items) => items.filter((i) => i.thumbnail && i.route && (k === 'oaplus' || (i._tag === 'feature' && !String(i.type || '').includes('oaplus'))))
      .map((i) => ({ title: String(i.title).trim(), thumbnail: i.thumbnail, route: i.route }));
    Promise.all(catCards.map((card) => {
      const k = card.dataset.genre;
      const url = k === 'oaplus' ? API + '/oaplus/watch/features?sort=recommend'
        : API + '/board/features/watch?excludeClosed=false&fixedContentsIndex=&size=15&sort=recommend&' + Q[k];
      return fetch(url)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((res) => { const raw = Array.isArray(res.data) ? res.data : ((res.data && res.data.items) || []); const l = clean(k, raw); return l.length ? l : CAT_SNAPSHOT[k]; })
        .catch(() => CAT_SNAPSHOT[k] || []);
    })).then((lists) => lists.forEach((l, n) => fill(catCards[n], pickOne(l))));
  }

  /* ---------- 06 아티스트 카드: 위쪽 이미지 (data-thumbs 에 지정한 썸네일, 여러 개면 무작위) ---------- */
  $$('.sc-top[data-thumbs]').forEach((box) => {
    const list = box.dataset.thumbs.split(',').map((x) => x.trim()).filter(Boolean);
    if (!list.length) return; // 비워 두면 연보라 칸 그대로
    const p = list[Math.floor(Math.random() * list.length)];
    const img = document.createElement('img'); img.alt = ''; img.decoding = 'async';
    if (p.startsWith('/')) { // 오아라이브 썸네일 경로
      img.onerror = () => { img.onerror = null; img.src = 'assets/thumbs/' + p.replace(/^\//, '').replace(/\//g, '-') + '.jpg'; };
      img.src = 'https://api.oalive.kr/files/image' + p;
    } else img.src = p; // 사이트 안 이미지 파일
    box.appendChild(img);
  });

  /* ---------- 06 아티스트 모집: 영상 썸네일 두 줄이 계속 흘러요 (윗줄 왼쪽, 아랫줄 오른쪽) ---------- */
  $$('.mq-row[data-thumbs]').forEach((row) => {
    const list = row.dataset.thumbs.split(',').map((x) => x.trim()).filter(Boolean);
    if (!list.length) return;
    const track = document.createElement('div'); track.className = 'mq-track';
    // 같은 목록을 두 번 이어 붙여서, 절반만큼 움직이면 처음과 똑같아져 끊김 없이 반복돼요
    for (let k = 0; k < 2; k++) list.forEach((p) => {
      const card = document.createElement('span'); card.className = 'mq-card';
      const img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; img.loading = 'lazy';
      img.onerror = () => { img.onerror = null; img.src = 'assets/thumbs/' + p.replace(/^\//, '').replace(/\//g, '-') + '.jpg'; };
      img.src = 'https://api.oalive.kr/files/image' + p;
      card.appendChild(img); track.appendChild(card);
    });
    track.style.animationDuration = (list.length * 10) + 's';   // 썸네일 1장당 10초: 두 줄 속도가 같게
    row.appendChild(track);
  });

  /* ---------- 06 아티스트 카드: 누르면 왼쪽으로 한 칸씩 회전 ---------- */
  const showcase = $('.showcase');
  if (showcase) {
    let busy = false;
    const rotateLeft = () => {
      if (busy) return;
      busy = true;
      const cards = $$('.sc-card', showcase);
      const first = new Map(cards.map((c) => [c, c.getBoundingClientRect()]));
      const out = cards[0];
      showcase.appendChild(out); // 맨 앞 카드가 맨 뒤로: 모두 왼쪽으로 한 칸
      const vertical = getComputedStyle(showcase).flexDirection === 'column';
      cards.forEach((c) => {
        const a = first.get(c), b = c.getBoundingClientRect();
        if (c === out) {
          // 빠지는 카드는 오른쪽(모바일은 아래)에서 살며시 들어와요
          c.animate([
            { transform: vertical ? 'translateY(40px)' : 'translateX(60px)', opacity: 0 },
            { transform: 'none', opacity: 1 }
          ], { duration: 520, easing: 'cubic-bezier(.22,.8,.24,1)' });
          return;
        }
        const dx = a.left - b.left, dy = a.top - b.top, sy = a.height / b.height;
        c.animate([
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scaleY(' + sy + ')', transformOrigin: 'top center' },
          { transform: 'none', transformOrigin: 'top center' }
        ], { duration: 520, easing: 'cubic-bezier(.22,.8,.24,1)' });
      });
      setTimeout(() => { busy = false; }, 540);
    };
    showcase.addEventListener('click', (e) => { if (e.target.closest('.sc-card')) rotateLeft(); });
    showcase.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.sc-card')) { e.preventDefault(); rotateLeft(); } });
  }

  /* ---------- 04 오아가 골라드려요: 분석 보드 ---------- */
  const aiBoard = $('[data-ai-board]');
  if (aiBoard) {
    const cnt = $('[data-ai-count]', aiBoard);
    let played = false;
    onView(aiBoard, (vis) => {
      if (!vis || played) return;
      played = true;
      aiBoard.classList.add('is-on');
      const t0 = performance.now(), dur = 1600;
      if (!cnt) return;
      const tick = (t) => { const k = Math.min(1, (t - t0) / dur); cnt.textContent = Math.round(100 * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }, { threshold: 0.35 });
  }

  /* ---------- 07·10 펼침 목록: 부드럽게 열리고, 하나만 열림 ---------- */
  $$('.track-a, .faq-a').forEach((a) => {
    if (a.firstElementChild && a.firstElementChild.classList.contains('acc-inner')) return;
    const inner = document.createElement('div');
    inner.className = 'acc-inner';
    while (a.firstChild) inner.appendChild(a.firstChild);
    a.appendChild(inner);
  });
  $$('[data-accordion]').forEach((list) => {
    list.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || !list.contains(btn)) return;
      const item = btn.parentElement;
      const willOpen = !item.classList.contains('is-open');
      [...list.children].forEach((li) => {
        li.classList.remove('is-open');
        li.querySelector('button')?.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* ---------- 10 FAQ 탭 ---------- */
  const tabs = $$('.tabs [data-tab]');
  const panels = $$('.faq[data-panel]');
  const selectTab = (name) => {
    tabs.forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on);
    });
    panels.forEach((p) => {
      p.hidden = p.dataset.panel !== name;
    });
  };
  tabs.forEach((t) => t.addEventListener('click', () => selectTab(t.dataset.tab)));
  $$('[data-faq-tab]').forEach((a) => a.addEventListener('click', () => selectTab(a.dataset.faqTab)));

  /* ---------- 관객 / 아티스트 탭: 고른 쪽 내용만 보여줘요 ---------- */
  const roleTabs = $$('[data-role-tab]');
  const rolePanels = $$('[data-role-panel]');
  const roleBar = $('.role-tabs');
  const headerEl = $('.site-header');
  const setHeaderVar = () => document.documentElement.style.setProperty('--hdr', (headerEl ? headerEl.offsetHeight : 0) + 'px');
  setHeaderVar(); window.addEventListener('resize', setHeaderVar);
  const setRole = (role, scroll) => {
    roleTabs.forEach((t) => {
      const on = t.dataset.roleTab === role;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on);
    });
    rolePanels.forEach((p) => {
      p.hidden = p.dataset.rolePanel !== role;
    });
    document.body.classList.remove('no-role');
    selectTab(role === 'artist' ? 'artist' : 'aud');   // FAQ 탭도 같이
    history.replaceState(null, '', role === 'artist' ? '#forArtist' : '#forAudience');
    if (scroll && roleBar) {
      const panelEl = document.getElementById('panel-' + (role === 'artist' ? 'artist' : 'audience'));
      const top = (panelEl || roleBar).getBoundingClientRect().top + window.scrollY - (headerEl ? headerEl.offsetHeight : 0);
      window.scrollTo({ top, behavior: REDUCE ? 'auto' : 'smooth' });
    }
  };
  roleTabs.forEach((t) => t.addEventListener('click', () => setRole(t.dataset.roleTab, true)));
  $$('[data-role-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); setRole(a.dataset.roleGo, true); }));
  // 숨겨진 쪽 섹션으로 가는 링크(#artist 등)를 누르면 탭부터 바꿔요
  $$('a[href^="#"]').forEach((a) => {
    const id = a.getAttribute('href').slice(1);
    const target = id && document.getElementById(id);
    const panel = target && target.closest('[data-role-panel]');
    if (!panel) return;
    a.addEventListener('click', (e) => {
      if (!panel.hidden) return;
      e.preventDefault();
      setRole(panel.dataset.rolePanel, false);
      requestAnimationFrame(() => target.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' }));
    });
  });
  // 처음에는 아무 쪽도 열지 않아요: 첫 화면에서 관객 / 아티스트를 골라야 아래 섹션이 열려요
  rolePanels.forEach((p) => { p.hidden = true; });
  document.body.classList.add('no-role');
  if (/forArtist|artist|weeks|features|support/i.test(location.hash)) setRole('artist', false);
  else if (/forAudience|how|wow|curated|categories|faq/i.test(location.hash)) setRole('audience', false);
  window.addEventListener('hashchange', () => {
    if (/forArtist/i.test(location.hash)) setRole('artist', true);
    else if (/forAudience/i.test(location.hash)) setRole('audience', true);
  });

  /* ---------- 스크롤에 따라 채워지는 것들 ---------- */
  const dividers = $$('.chapter-divider');
  const timeline = $('.timeline');
  const tlItems = timeline ? $$('li', timeline) : [];
  const progress = (el, start = 0.9, end = 0.4) => {
    // el 이 화면 아래쪽(start)에서 위쪽(end)까지 지나가는 동안 0 → 1
    const r = el.getBoundingClientRect();
    const vh = innerHeight;
    const k = (vh * start - r.top) / (vh * (start - end) + r.height);
    return Math.max(0, Math.min(1, k));
  };
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      // 챕터 구분선: 원래 비율(45%, 82%)까지 스크롤에 맞춰 차오름
      dividers.forEach((d) => {
        const i = $('.cd-track i', d);
        if (!i) return;
        const max = parseFloat(i.style.width) || 50;
        d.style.setProperty('--cd', (progress(d, 1, 0.5) * max).toFixed(1) + '%');
      });
      // 09 타임라인: 선이 채워지고, 지나간 주차의 점이 켜짐
      if (timeline) {
        const k = progress(timeline, 0.75, 0.35);
        timeline.style.setProperty('--tl', (k * 100).toFixed(1) + '%');
        tlItems.forEach((li, n) => li.classList.toggle('is-on', k >= n / (tlItems.length - 1) - 0.02));
      }
      ticking = false;
    });
  };
  if (REDUCE) {
    dividers.forEach((d) => { const i = $('.cd-track i', d); if (i) d.style.setProperty('--cd', i.style.width); });
    if (timeline) { timeline.style.setProperty('--tl', '100%'); tlItems.forEach((li) => li.classList.add('is-on')); }
  } else {
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    onScroll();
  }

  /* ---------- 11 엔딩: 화면에 들어오면 빛이 가운데로 모이고 선이 줄어듦 ---------- */
  const ending = $('[data-ending]');
  if (ending) onView(ending, (vis) => ending.classList.toggle('is-in', vis), { threshold: 0.5 });
})();


/* ---------- 01 히어로: 당근식 첫 화면 (스크롤하면 영상이 화면 가득, 문구 등장) ---------- */
(() => {
  /* 당근식 첫 화면
     1) 제목 아래 큰 영상 카드 (화면 아래 끝까지)
     2) 스크롤하면 카드가 화면 가득 커지고, 제목은 화면 세로 가운데로 내려가며 검정 → 흰색
     3) 더 내리면 제목이 빠지고, 다음 문구가 한 줄씩 떠요 (1줄 → 2줄)
     4) 마지막으로 관객 / 아티스트 버튼이 나타나요. 버튼을 골라야 아래 섹션이 열려요 */
  const hero = document.querySelector('.hero');
  const inner = hero && hero.querySelector('.hero-inner');
  const screen = hero && hero.querySelector('.stage-screen');
  const stage = hero && hero.querySelector('.hero-stage');
  const title = hero && hero.querySelector('.hero-title');
  const desc = hero && hero.querySelector('.hero-desc');
  const tabs = hero && hero.querySelector('.role-tabs');
  if (!screen || !stage || !title) return;
  hero.classList.add('dg');
  const header = document.querySelector('header');
  // 구조: track > pin(sticky, 100vh) > [head(제목), stage(영상)]  /  track 아래 역할 탭
  const track = document.createElement('div'); track.className = 'dg-track';
  const pin = document.createElement('div'); pin.className = 'dg-pin';
  const head = document.createElement('div'); head.className = 'dg-head';
  inner.insertBefore(track, inner.firstChild);
  track.appendChild(pin); head.appendChild(title); pin.appendChild(head); pin.appendChild(stage);
  const shade = document.createElement('div'); shade.className = 'dg-shade'; screen.appendChild(shade);
  // 다음 문구: 제목과 같은 자리·같은 크기로, 제목이 흰색이 된 뒤 바뀌어 나와요
  const msg = document.createElement('p'); msg.className = 'dg-msg'; msg.setAttribute('aria-hidden', 'true');
  msg.innerHTML = '<span class="dg-line">보고 싶은 공연을 선택해<br class="mo" /> 바로 관람하고</span><span class="dg-line">WoW로 좋아하는<br class="mo" /> 아티스트를 응원해요</span>'; head.appendChild(msg);
  const lines = [...msg.querySelectorAll('.dg-line')];
  // 관객 / 아티스트 버튼: 문구 아래(영상 위)에 마지막으로 나타나요
  if (tabs) { tabs.classList.add('dg-roles'); head.appendChild(tabs); }

  const clamp = (v) => Math.max(0, Math.min(1, v));
  const io = (t) => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const mix = (a, b, t) => a + (b - a) * t;
  let vw, vh, hd, W0, H0, T0, R0, D, titleTop, mobile;
  const measure = () => {
    vw = document.documentElement.clientWidth; vh = innerHeight; mobile = vw < 768;
    hd = header ? header.getBoundingClientRect().height : 64;
    track.style.marginTop = -hd + 'px';                        // 고정 영역을 메뉴바 뒤까지 끌어올려서, 처음과 고정된 뒤의 위치가 같게
    titleTop = hd + (mobile ? 60 : 110);                       // 메뉴바 아래 제목까지 (당근과 같게: PC 110, 모바일 60)
    head.style.top = titleTop + 'px';
    const tH = title.offsetHeight;
    T0 = titleTop + tH + (mobile ? 28 : 60);                 // 카드 위쪽 (당근과 같게: PC 60, 모바일 28)
    W0 = vw <= 1000 ? vw - 40 : vw - (vw >= 1680 ? 160 : 128);  // 카드 폭 = 컨테이너 폭 (좌우 여백: 가이드 Standard-padding)
    H0 = Math.max(220, vh - T0);                               // 카드 높이: 화면 아래 끝까지
    R0 = mobile ? 16 : 24;
    D = Math.round(vh * 2.5);                                  // 고정되는 스크롤 길이 (화면 높이의 2.5배: 한 줄씩 + 버튼까지)
    track.style.height = (vh + D) + 'px';
  };
  const update = () => {
    // 진행 정도를 '화면 높이 몇 배만큼 내렸는지'(S)로 계산해요. 앞부분 속도는 이전과 같아요
    const S = Math.max(0, -track.getBoundingClientRect().top) / vh;
    const g = io(clamp(S / 0.756));                            // 카드 → 전체 화면
    const m = io(clamp((S - 0.936) / 0.324));                  // 제목이 빠지고 1줄째가 뜸
    const l2 = io(clamp((S - 1.38) / 0.28));                   // 2줄째가 뜸
    const rb = io(clamp((S - 1.78) / 0.26));                   // 관객 / 아티스트 버튼이 뜸
    const w = mix(W0, vw, g), h = mix(H0, vh - hd, g), t = mix(T0, hd, g);
    // 글자 묶음: 영상이 커지는 만큼 화면(메뉴바 아래) 세로 가운데로 내려가요
    const tH0 = title.offsetHeight, mH = msg.offsetHeight;
    const centerTop = hd + (vh - hd) / 2 - tH0 / 2;
    const headTop = mix(titleTop, Math.max(titleTop, centerTop), g);
    head.style.top = headTop.toFixed(1) + 'px';
    msg.style.top = ((tH0 - mH) / 2).toFixed(1) + 'px';            // 다음 문구도 같은 가운데 기준
    screen.style.width = w + 'px'; screen.style.height = h + 'px';
    screen.style.transform = 'translate(-50%,' + t.toFixed(1) + 'px)';
    screen.style.borderRadius = (R0 * (1 - g)).toFixed(1) + 'px';
    // 제목: 영상 윗변이 제목을 덮어 올라가는 만큼 검정 → 흰색
    const tH = tH0, cover = clamp((headTop + tH - t) / tH);
    const c = Math.round(33 + (255 - 33) * cover);
    title.style.color = 'rgb(' + c + ',' + c + ',' + c + ')';
    // 그다음 제목은 위로 빠지고, 같은 자리에 다음 문구가 아래에서 올라와요
    const mOut = clamp(m / 0.5), mIn = clamp((m - 0.5) / 0.5);   // 제목이 다 빠진 뒤 다음 문구가 들어와요 (겹치지 않게)
    title.style.opacity = (1 - mOut).toFixed(3);
    title.style.transform = 'translateY(' + (-24 * mOut).toFixed(1) + 'px)';
    msg.style.opacity = '1';
    lines[0].style.opacity = mIn.toFixed(3);
    lines[0].style.transform = 'translateY(' + (24 * (1 - mIn)).toFixed(1) + 'px)';
    lines[1].style.opacity = l2.toFixed(3);
    lines[1].style.transform = 'translateY(' + (24 * (1 - l2)).toFixed(1) + 'px)';
    if (tabs) {
      tabs.style.setProperty('top', (msg.offsetTop + lines[1].offsetTop + lines[1].offsetHeight + (mobile ? 28 : 48)).toFixed(1) + 'px', 'important');   // 2줄째 아래 PC 48 · 모바일 28
      tabs.style.opacity = rb.toFixed(3);
      tabs.style.transform = 'translate(-50%,' + (24 * (1 - rb)).toFixed(1) + 'px)';
      tabs.style.pointerEvents = rb > 0.6 ? 'auto' : 'none';
    }
    shade.style.opacity = (Math.min(1, cover * 0.6 + g * 0.5)).toFixed(3);
  };
  measure(); update();
  let raf = 0;
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }, { passive: true });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { measure(); update(); }, 120); });
})();


/* ---------- 09 6주 흐름: 그림 디졸브 + 스크롤로 그려지는 손그림 선 + 펜 ---------- */
(() => {
  const box = document.querySelector('[data-wkf]');
  if (!box) return;
  const imgs = [...box.querySelectorAll('.wkf-img')];
  const steps = [...box.querySelectorAll('.wkf-step')];
  const svg = box.querySelector('.wkf-svg'), path = box.querySelector('.wkf-path');
  const pen = box.querySelector('.wkf-pen'), artist = box.querySelector('.wkf-artist');
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 펜 그림(pen.svg 375.94×685.09)에서 펜 끝(보라색 촉) 위치
  const TIP = { x: 235 / 375.94, y: 662 / 685.09 };
  // 선이 끝나는 자리(펜 끝): 아티스트 손그림 바로 옆 — PC는 오른쪽, 모바일은 왼쪽
  const HAND_PC = { x: 1.12, y: 0.86 }, HAND_MO = { x: -0.12, y: 0.86 };
  let L = 0, samples = [], centers = [], ready = false;

  // 점들을 부드러운 곡선(캣멀-롬 → 베지어)으로 이어요
  const SOFT = 1.3;                                        // 곡선 부드러움: 기본 대비 30% 더 둥글게 (손잡이 길이 ×1.3)
  const WIG = 0.7;                                         // 중간점 흔들림 폭: 30% 줄임
  const smooth = (pts) => {
    let d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) * SOFT / 6, p1[1] + (p2[1] - p0[1]) * SOFT / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) * SOFT / 6, p2[1] - (p3[1] - p1[1]) * SOFT / 6];
      d += ' C' + c1.map((v) => v.toFixed(1)).join(' ') + ' ' + c2.map((v) => v.toFixed(1)).join(' ') + ' ' + p2.map((v) => v.toFixed(1)).join(' ');
    }
    return d;
  };

  const layout = () => {
    const b = box.getBoundingClientRect();
    if (!b.width) return;
    const mobile = innerWidth < 768;
    svg.setAttribute('viewBox', '0 0 ' + b.width.toFixed(1) + ' ' + b.height.toFixed(1));
    const pts = [];
    centers = [];
    steps.forEach((li, i) => {
      const r = li.querySelector('.en-label').getBoundingClientRect();
      const lr = li.getBoundingClientRect();
      const x = r.left - b.left - (mobile ? 14 : 52);              // 선(펜)과 글자 사이: PC 52px
      const y = lr.top - b.top + lr.height / 2;
      centers.push(lr.top + lr.height / 2 - b.top);
      if (i === 0) pts.push([x + 6, r.top - b.top - (mobile ? 10 : 24)]);
      else {                                                  // 단계 사이에 살짝 흔들리는 중간점 (손으로 그린 느낌)
        const prev = pts[pts.length - 1];
        pts.push([(prev[0] + x) / 2 + (i % 2 ? 22 : -18) * (mobile ? 0.5 : 1) * WIG, (prev[1] + y) / 2]);
      }
      pts.push([x, y]);
    });
    // 왼쪽 그림 6장: 각 주차 글자와 같은 높이에 하나씩 놓아요 (고정·디졸브 없음)
    const st = box.querySelector('.wkf-stick').getBoundingClientRect();
    imgs.forEach((im, i) => {
      const lr = steps[i].getBoundingClientRect();
      const h = im.offsetHeight || st.height;
      im.style.top = (lr.top - st.top + lr.height / 2 - h / 2).toFixed(1) + 'px';
    });
    const a = artist.getBoundingClientRect();
    const HAND = HAND_PC;                                  // 모바일도 PC와 같은 배치: 펜은 아티스트 오른쪽
    const end = [a.left - b.left + a.width * HAND.x, a.top - b.top + a.height * HAND.y];
    const last = pts[pts.length - 1];
    pts.push([(last[0] + end[0]) / 2 + (mobile ? 8 : 24) * WIG, (last[1] + end[1]) / 2]);
    pts.push(end);
    path.setAttribute('d', smooth(pts));
    L = path.getTotalLength();
    path.style.strokeDasharray = L.toFixed(1);
    samples = [];
    for (let k = 0; k <= 240; k++) { const l = (L * k) / 240; samples.push([l, path.getPointAtLength(l).y]); }
    ready = true;
  };

  const ease = (t) => t * t * (3 - 2 * t);
  const update = () => {
    if (!ready) return;
    const b = box.getBoundingClientRect();
    const probe = innerHeight * 0.58 - b.top;                 // 화면의 이 높이까지 선이 그려져요
    // 1) 선: probe 높이에 해당하는 길이만큼만 보이게
    let drawn = 0;
    if (REDUCE) drawn = L;
    else if (probe >= samples[samples.length - 1][1]) drawn = L;
    else for (let k = 1; k < samples.length; k++) {
      if (samples[k][1] >= probe) {
        const [l0, y0] = samples[k - 1], [l1, y1] = samples[k];
        drawn = probe <= y0 ? l0 : l0 + (l1 - l0) * ((probe - y0) / Math.max(1, y1 - y0));
        break;
      }
    }
    path.style.strokeDashoffset = (L - drawn).toFixed(1);
    // 2) 펜: 선 끝을 따라가며 그리는 것처럼
    const pt = path.getPointAtLength(Math.max(0.1, drawn));
    const pw = pen.offsetWidth, ph = pen.offsetHeight;
    pen.style.transform = 'translate(' + (pt.x - pw * TIP.x).toFixed(1) + 'px,' + (pt.y - ph * TIP.y).toFixed(1) + 'px)';
    pen.style.opacity = drawn > 2 ? 1 : 0;
    // 3) 마지막에 아티스트 손그림이 디졸브로 나타나요
    artist.style.opacity = REDUCE ? 1 : ease(Math.max(0, Math.min(1, (drawn / L - 0.82) / 0.18))).toFixed(3);
    // 4) 왼쪽 그림: 내려가면서 주차 그림이 하나씩 차례로 나타나고, 그대로 남아요
    imgs.forEach((im, i) => { if (REDUCE || probe >= centers[i] - innerHeight * 0.15) im.classList.add('is-on'); });
  };

  const relayout = () => { layout(); update(); };
  let raf = 0;
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }, { passive: true });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(relayout, 150); });
  artist.complete ? relayout() : artist.addEventListener('load', relayout);
  addEventListener('load', relayout);
  // 아티스트 탭을 눌러 섹션이 열릴 때(숨김 → 보임) 다시 계산
  if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(box);
})();

/* WoW 카드 TICKET 칸: 연극 썸네일 랜덤 */
(function () {
  document.querySelectorAll('[data-random-thumbs]').forEach((box) => {
    const list = box.dataset.randomThumbs.split(',').map((x) => x.trim()).filter(Boolean);
    const img = box.querySelector('img');
    if (!list.length || !img) return;
    img.addEventListener('load', () => img.classList.remove('is-missing'));
    const p = list[Math.floor(Math.random() * list.length)];
    img.onerror = () => { img.onerror = null; img.src = 'assets/thumbs/' + p.replace(/^\//, '').replace(/\//g, '-') + '.jpg'; };
    img.src = 'https://api.oalive.kr/files/image' + p;
  });
})();
