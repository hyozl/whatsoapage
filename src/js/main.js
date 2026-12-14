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
      '.sec-head > *', '.ws-steps', '.modes li', '.wow-art', '.wow-def', '.playlist .pl-item',
      '.cta-copy > *', '.end-card', '.bento .tile', '.tracklist .track', '.you', '.oa li',
      '.weeks-head > *', '.timeline li', '.faq > li',
      '.ws-stage', '.price-player', '.sec-cta', '.tabs', '.faq-more',
      '.cat-grid > li', '.otc', '.otc-cta', '.showcase', '.sc-stmt > *', '.art-marquee', '.split > *', '.cats-head > *', '.art-cta > *',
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

  /* ---------- 02 관람 단계 시연 (STEP 01~03) ----------
     - 모니터 프레임은 고정, 안쪽 화면(.ws-pane)만 바뀌어요 (opacity 250ms). STEP은 자동으로 넘어가지 않아요
     - STEP 클릭 · 좌우 화살표 · 모바일 좌우 스와이프 · 키보드(← → Home End)가 모두 같은 상태(idx)를 써요
     - STEP 01: 작품 목록이 천천히 스크롤 (8초 반복: 1초 멈춤 → 5초 내려감 → 1초 멈춤 → 1초 처음으로)
     - STEP 03: 공연 영상 재생 (맨 위 영상과 같은 파일, 다른 구간부터)
     - 둘 다 그 STEP이 켜져 있고 섹션이 화면에 보일 때만 움직여요 */
  const ws = $('[data-ws]');
  if (ws) {
    const stage = $('[data-ws-stage]', ws), screen = $('[data-ws-screen]', ws);
    const panes = $$('[data-ws-pane]', ws), tabs = $$('[data-ws-go]', ws);
    const descMo = $('[data-ws-desc]', ws);
    const list = $('[data-ws-list]', ws), listImg = list && $('img', list);
    const motionBtn = $('[data-ws-motion]', ws);
    const pay = $('[data-ws-pay]', ws), payCard = pay && $('.ws-pay-card', pay);
    const video = $('[data-ws-video]', ws), playBtn = $('[data-ws-play]', ws);
    const fullBtn = $('[data-ws-full]', ws), seek = $('[data-ws-seek]', ws), timeEl = $('[data-ws-time]', ws);
    let idx = 0, visible = false, userPaused = false;

    // STEP 02 결제창: 화면 높이에 맞춰 최대한 크게 (결제 버튼까지 잘리지 않게, 너비는 화면의 70%까지)
    const fitPay = () => {
      if (!pay || !payCard || !screen.clientWidth) return;
      const w = payCard.offsetWidth, h = payCard.offsetHeight + 15;                    // +15: 위로 살짝 튀어나온 포스터
      const s = Math.min((screen.clientWidth * 0.70) / w, (screen.clientHeight * 0.92) / h);
      payCard.style.transform = 'translate(-50%,-50%) translateY(' + (7.5 * s).toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
      const cut = $('.ws-pay-cut', payCard); if (cut) payCard.style.setProperty('--cut', (cut.offsetTop + cut.offsetHeight / 2).toFixed(1) + 'px');   // 티켓 홈 위치
    };

    // STEP 01 작품 목록 자동 스크롤 (이동 거리 = 목록 높이 - 화면 높이)
    let raf = 0, t0 = 0, travel = 0;
    const CYCLE = 8000;
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const measureList = () => { travel = list ? Math.max(0, list.offsetHeight - screen.clientHeight) : 0; };
    const listAt = (y) => { if (list) list.style.transform = 'translate3d(0,' + (-y).toFixed(1) + 'px,0)'; };
    const tick = (now) => {
      if (!t0) t0 = now;
      const t = ((now - t0) % CYCLE) / 1000;                       // 0~8초
      let k = 0;
      if (t < 1) k = 0;                                              // 0~1초: 첫 화면
      else if (t < 6) k = ease((t - 1) / 5);                         // 1~6초: 천천히 내려감
      else if (t < 7) k = 1;                                         // 6~7초: 마지막 목록
      else k = 1 - ease(t - 7);                                      // 7~8초: 처음으로 부드럽게
      listAt(travel * k);
      raf = requestAnimationFrame(tick);
    };
    const runList = (on) => {
      cancelAnimationFrame(raf); raf = 0;
      if (on) { measureList(); t0 = 0; raf = requestAnimationFrame(tick); }
    };

    // STEP 03 영상
    const fmt = (v) => { v = Math.max(0, Math.floor(v || 0)); return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'); };
    const syncPlayer = () => {
      if (!video) return;
      const p = !video.paused;
      ws.classList.toggle('is-playing', p);
      playBtn.setAttribute('aria-label', p ? '영상 일시정지' : '영상 재생');
    };
    const syncTime = () => {
      if (!video || !video.duration) return;
      timeEl.textContent = fmt(video.currentTime) + ' / ' + fmt(video.duration);
      seek.value = Math.round((video.currentTime / video.duration) * 1000);
      seek.style.setProperty('--p', (video.currentTime / video.duration * 100).toFixed(2) + '%');
    };
    const playVideo = () => {
      if (!video) return;
      const pr = video.play(); if (pr && pr.catch) pr.catch(() => syncPlayer());
    };
    if (video) {
      video.addEventListener('loadedmetadata', syncTime);
      video.addEventListener('timeupdate', syncTime);
      video.addEventListener('play', syncPlayer); video.addEventListener('pause', syncPlayer); video.addEventListener('volumechange', syncPlayer);
      video.addEventListener('error', () => ws.classList.add('ws-noVideo'));
      playBtn.addEventListener('click', () => { if (video.paused) { userPaused = false; playVideo(); } else { userPaused = true; video.pause(); } });
      seek.addEventListener('input', () => { if (video.duration) video.currentTime = (seek.value / 1000) * video.duration; });
      fullBtn.addEventListener('click', () => {
        const el = $('#ws-pane-2', ws);
        if (document.fullscreenElement) document.exitFullscreen();
        else if (el.requestFullscreen) el.requestFullscreen();
        else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      });
      syncPlayer();
    }

    // 지금 켜진 STEP + 화면에 보이는지 → 움직임 켜고 끄기
    const updateMotion = () => {
      const active = visible && !REDUCE;
      runList(active && idx === 0 && !userPaused);
      if (motionBtn) {
        const paused = !(active && idx === 0 && !userPaused);
        motionBtn.classList.toggle('is-paused', paused);
        motionBtn.setAttribute('aria-pressed', String(userPaused));
        motionBtn.setAttribute('aria-label', userPaused ? '작품 목록 자동 스크롤 재생' : '작품 목록 자동 스크롤 일시정지');
      }
      if (video) {
        if (active && idx === 2 && !userPaused) playVideo();
        else if (!video.paused) video.pause();
      }
    };
    const show = (i, focus) => {
      idx = (i + panes.length) % panes.length;
      userPaused = false;
      panes.forEach((p, n) => {
        const on = n === idx;
        p.classList.toggle('is-on', on);          // 안 보이는 화면은 투명 + 누를 수 없게 (서로 겹쳐 있어 교차 페이드)
        p.inert = !on;
        if (on) p.removeAttribute('aria-hidden'); else p.setAttribute('aria-hidden', 'true');
      });
      tabs.forEach((t, n) => {
        const on = n === idx;
        t.classList.toggle('is-on', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      if (descMo) descMo.textContent = $('.ws-desc', tabs[idx]).textContent;
      if (focus) tabs[idx].focus();
      if (idx === 0) listAt(0);
      if (idx === 1) requestAnimationFrame(fitPay);
      updateMotion();
    };
    tabs.forEach((t, n) => {
      t.addEventListener('click', () => show(n));
      t.addEventListener('keydown', (e) => {
        let n2 = null;
        if (e.key === 'ArrowRight') n2 = idx + 1; else if (e.key === 'ArrowLeft') n2 = idx - 1;
        else if (e.key === 'Home') n2 = 0; else if (e.key === 'End') n2 = panes.length - 1;
        if (n2 === null) return;
        e.preventDefault(); show(n2, true);
      });
    });
    $('[data-ws-prev]', ws).addEventListener('click', () => show(idx - 1));
    $('[data-ws-next]', ws).addEventListener('click', () => show(idx + 1));
    if (motionBtn) motionBtn.addEventListener('click', () => { userPaused = !userPaused; updateMotion(); });
    // 모바일: 좌우로 밀어서 STEP 이동 (세로 스크롤은 그대로)
    let sx = null, sy = 0;
    stage.addEventListener('touchstart', (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (sx === null) return;
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4 && !e.target.closest('.ws-seek')) show(idx + (dx < 0 ? 1 : -1));
      sx = null;
    }, { passive: true });
    // 화면에 보일 때만 움직임
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; updateMotion(); }, { threshold: 0.25 }).observe(stage);
    let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { measureList(); if (idx === 1) fitPay(); }, 120); });
    if (listImg) listImg.addEventListener('load', measureList);
    if (payCard) $$('img', payCard).forEach((im) => im.addEventListener('load', fitPay));
    show(0);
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

  /* ---------- 04 오뗌극장: 직접 넘겨보는 가로 캐러셀 (자동으로 안 넘어감) ----------
     - 목록 앞뒤에 같은 목록을 한 벌씩 복제해(화면낭독기·Tab에서는 숨김) 끝 ↔ 처음이 자연스럽게 이어져요
     - 이전/다음 · 방향키 · 마우스 드래그 · 터치 스와이프로 한 칸씩, 0.35초 ease-out
     - 드래그로 움직였으면 링크가 열리지 않고, 실제 클릭·탭일 때만 열려요 */
  const otc = $('[data-otc]');
  if (otc) {
    const vp = $('[data-otc-viewport]', otc), track = $('[data-otc-track]', otc);
    const real = $$('.otc-item', track), N = real.length;
    const mk = (li) => { const c = li.cloneNode(true); c.classList.add('is-clone'); c.setAttribute('aria-hidden', 'true'); c.inert = true; $$('a', c).forEach((a) => a.setAttribute('tabindex', '-1')); return c; };
    real.slice().reverse().forEach((li) => track.insertBefore(mk(li), track.firstChild));   // 앞쪽 복제
    real.forEach((li) => track.appendChild(mk(li)));                                         // 뒤쪽 복제
    let pos = N, W = 0, G = 0, base = 0, anim = false;                                       // pos: 트랙 안 위치 (진짜 목록은 N ~ 2N-1)
    const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const xOf = (p) => base - p * (W + G);
    const place = (p, smooth) => {
      track.style.transition = smooth && !reduce() ? 'transform .35s cubic-bezier(.22, 1, .36, 1)' : 'none';
      track.style.transform = 'translate3d(' + xOf(p).toFixed(2) + 'px,0,0)';
      anim = smooth && !reduce();
      if (!anim) normalize();
    };
    const normalize = () => {                                  // 복제 구간에 들어가면 같은 그림의 진짜 자리로 몰래 옮겨요
      if (pos < N || pos >= 2 * N) {
        pos = ((pos - N) % N + N) % N + N;
        track.style.transition = 'none';
        track.style.transform = 'translate3d(' + xOf(pos).toFixed(2) + 'px,0,0)';
        void track.offsetWidth;
      }
    };
    track.addEventListener('transitionend', (e) => { if (e.target === track) { anim = false; normalize(); } });
    const measure = () => {
      const first = $('.otc-item', track);
      W = parseFloat(getComputedStyle(first).width) || first.offsetWidth;   // 소수점까지 (가운데 정확히 · 등장 효과의 크기 변화 영향 없음)
      G = parseFloat(getComputedStyle(track).columnGap) || 0;
      base = vp.clientWidth / 2 - W / 2;                      // 지금 칸의 가운데 = 화면 가운데
      otc.style.setProperty('--otc-w', W + 'px');
      place(pos, false);
    };
    const go = (d) => {
      if (anim && (pos + d < 1 || pos + d > 3 * N - 2)) { anim = false; normalize(); }   // 빠르게 연달아 눌러도 끝을 넘지 않게
      pos += d; place(pos, true);
    };
    $('[data-otc-prev]', otc).addEventListener('click', () => go(-1));
    $('[data-otc-next]', otc).addEventListener('click', () => go(1));
    vp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    });
    // Tab으로 화면 밖 링크에 들어가면 그 칸을 가운데로
    real.forEach((li, i) => li.addEventListener('focusin', () => {
      if (pos - N !== i) { const cur = ((pos - N) % N + N) % N; let d = i - cur; if (d > N / 2) d -= N; if (d < -N / 2) d += N; go(d); }
      vp.scrollLeft = 0;
    }));
    // 드래그 · 스와이프 (세로 스크롤은 그대로: touch-action: pan-y)
    let sx = 0, sy = 0, dx = 0, down = false, moved = false, lock = null;
    vp.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (anim) { anim = false; normalize(); }
      down = true; moved = false; lock = null; sx = e.clientX; sy = e.clientY; dx = 0;
    });
    vp.addEventListener('pointermove', (e) => {
      if (!down) return;
      dx = e.clientX - sx; const dy = e.clientY - sy;
      if (lock === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (lock !== 'x') return;
      if (!moved) { moved = true; try { vp.setPointerCapture(e.pointerId); } catch (_) {} otc.classList.add('is-dragging'); }
      track.style.transition = 'none';
      track.style.transform = 'translate3d(' + (xOf(pos) + dx).toFixed(2) + 'px,0,0)';
    });
    const up = () => {
      if (!down) return; down = false; otc.classList.remove('is-dragging');
      if (!moved) return;
      let steps = Math.round(-dx / (W + G));
      if (steps === 0 && Math.abs(dx) > 40) steps = dx < 0 ? 1 : -1;     // 짧게 밀어도 한 칸
      pos += steps; place(pos, true);
    };
    vp.addEventListener('pointerup', up); vp.addEventListener('pointercancel', up);
    // 드래그였으면 링크 열지 않기
    vp.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    $$('img', track).forEach((im) => im.addEventListener('dragstart', (e) => e.preventDefault()));
    let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(measure, 80); });
    // 섹션이 가까워지면 썸네일을 미리 불러와요 (앞뒤 복제 칸이 회색으로 비어 보이지 않게 · 같은 12장이라 추가 다운로드 없음)
    new IntersectionObserver((en, ob) => { if (en[0].isIntersecting) { $$('img', track).forEach((im) => { im.loading = 'eager'; }); ob.disconnect(); } }, { rootMargin: '800px 0px' }).observe(otc);
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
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

  /* ---------- 06 아티스트 모집: 영상 썸네일 두 줄이 계속 흘러요 (윗줄 ←, 아랫줄 →, 초당 25px) ----------
     같은 목록을 두 번 이어 붙이고 한 묶음 길이만큼 움직이면 처음과 똑같아져서 끊김 없이 반복
     이미지가 끝내 안 열리면 그 작품은 두 묶음에서 함께 빼서 빈 칸이 안 생기고 반복도 안 어긋나요 */
  const mq = $('[data-mq]');
  if (mq) {
    const SPEED = 25; // px/s
    const tracks = [];
    $$('.mq-row[data-thumbs]', mq).forEach((row, r) => {
      const list = row.dataset.thumbs.split(',').map((x) => x.trim()).filter(Boolean);
      if (!list.length) return;
      const track = document.createElement('div'); track.className = 'mq-track';
      const pairs = list.map(() => []);
      for (let k = 0; k < 2; k++) list.forEach((p, n) => {
        const card = document.createElement('span'); card.className = 'mq-card';
        const img = document.createElement('img'); img.alt = ''; img.decoding = 'async';
        img.onload = () => card.classList.add('is-loaded');
        img.onerror = () => {
          if (!img.dataset.fb) { img.dataset.fb = '1'; img.src = 'assets/thumbs/' + p.replace(/^\//, '').replace(/\//g, '-') + '.jpg'; return; }
          pairs[n].forEach((c) => c.remove()); fit();
        };
        img.src = 'https://api.oalive.kr/files/image' + p;
        card.appendChild(img); track.appendChild(card); pairs[n].push(card);
      });
      row.appendChild(track);
      tracks.push({ track, offset: r ? 0.43 : 0 }); // 두 줄의 시작 위치를 다르게
    });
    // 한 묶음 길이(카드 수 × (너비+간격)) ÷ 25px = 한 바퀴 시간
    // 패널이 처음 보일 때·창 크기가 바뀔 때 다시 계산하고, 지금 위치 비율은 그대로 이어가요
    const fit = () => tracks.forEach((t) => {
      const first = t.track.firstElementChild;
      const w = first ? first.offsetWidth : 0; // 등장 효과의 확대·축소와 무관한 실제 너비
      if (!w) return; // 숨겨진 탭
      const gap = parseFloat(getComputedStyle(t.track).columnGap) || 0;
      const dur = Math.max(1, ((t.track.children.length / 2) * (w + gap)) / SPEED);
      const anim = t.track.getAnimations ? t.track.getAnimations()[0] : null;
      if (t.dur && Math.abs(dur - t.dur) < 0.01 && anim) return;
      const frac = (anim && t.dur && anim.currentTime != null) ? ((anim.currentTime / 1000) % t.dur) / t.dur : t.offset;
      t.track.style.animationDuration = dur + 's';
      const a2 = t.track.getAnimations ? t.track.getAnimations()[0] : null;
      if (a2) a2.currentTime = frac * dur * 1000;
      else t.track.style.animationDelay = (-frac * dur) + 's';
      t.dur = dur;
    });
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(mq);
    else { fit(); addEventListener('resize', fit); }
  }

  /* ---------- 08 지원: 스포트라이트 탭 (누를 때만 바뀜, 자동 전환 없음) ----------
     패널 4개를 한 자리에 겹쳐 두고 is-on만 보여요 (CSS: 나가는 쪽 0.15초 → 들어오는 쪽 0.25초)
     조명은 is-dim 동안 잠깐 60%로 → 원래대로. 빠르게 여러 번 눌러도 마지막 선택이 남아요 */
  const spot = $('[data-spot]');
  if (spot) {
    const tabs = $$('[data-spot-tab]', spot), panels = $$('.spot-panel', spot), bar = $('.spot-bar', spot);
    const tablist = $('.spot-tabs', spot);
    const moveBar = () => {
      const on = tabs.find((t) => t.classList.contains('is-on'));
      if (!on || !bar) return;
      bar.style.width = on.offsetWidth + 'px';
      bar.style.transform = 'translateX(' + on.offsetLeft + 'px)';
    };
    let cur = 0;
    const select = (n, focus) => {
      if (n === cur) { if (focus) tabs[n].focus(); return; }
      cur = n;
      tabs.forEach((t, i) => {
        const on = i === n;
        t.classList.toggle('is-on', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach((p, i) => {
        const on = i === n;
        p.classList.toggle('is-on', on);
        if (on) { p.removeAttribute('aria-hidden'); p.inert = false; }
        else { p.setAttribute('aria-hidden', 'true'); p.inert = true; }
      });
      if (focus) tabs[n].focus({ preventScroll: true });
      moveBar();
      if (!REDUCE) { spot.classList.remove('is-dim'); void spot.offsetWidth; spot.classList.add('is-dim'); }
    };
    tabs.forEach((t, i) => t.addEventListener('click', () => select(i, false)));
    tablist.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(document.activeElement); if (i < 0) return;
      let n = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = tabs.length - 1;
      if (n === null) return;
      e.preventDefault(); select(n, true);
    });
    spot.addEventListener('animationend', (e) => { if (e.animationName === 'spotDim') spot.classList.remove('is-dim'); });
    // 밑줄 위치: 처음엔 애니메이션 없이 놓고, 이후 창 크기·글꼴이 바뀌면 다시 맞춰요
    if (bar) {
      bar.style.transition = 'none'; moveBar();
      requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transition = ''; }));
      if ('ResizeObserver' in window) new ResizeObserver(() => { bar.style.transition = 'none'; moveBar(); requestAnimationFrame(() => { bar.style.transition = ''; }); }).observe(tablist);
      if (document.fonts) document.fonts.ready.then(moveBar);
    }
  }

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
      t.tabIndex = on ? 0 : -1;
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
  const roleBar = $('.rtabs');
  const headerEl = $('.site-header');
  const setHeaderVar = () => document.documentElement.style.setProperty('--hdr', (headerEl ? headerEl.offsetHeight : 0) + 'px');
  setHeaderVar(); window.addEventListener('resize', setHeaderVar);
  const setRole = (role, scroll) => {
    roleTabs.forEach((t) => {
      const on = t.dataset.roleTab === role;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
    });
    rolePanels.forEach((p) => {
      p.hidden = p.dataset.rolePanel !== role;
    });
    document.body.classList.remove('no-role');
    document.body.dataset.role = role === 'artist' ? 'artist' : 'audience';   // 엔딩 CTA 문구·링크 전환
    selectTab(role === 'artist' ? 'artist' : 'aud');   // FAQ 탭도 같이
    history.replaceState(null, '', role === 'artist' ? '#forArtist' : '#forAudience');
    if (scroll && roleBar) {
      const panelEl = document.getElementById('panel-' + (role === 'artist' ? 'artist' : 'audience'));
      const top = (panelEl || roleBar).getBoundingClientRect().top + window.scrollY - (headerEl ? headerEl.offsetHeight : 0);
      window.scrollTo({ top, behavior: REDUCE ? 'auto' : 'smooth' });
    }
  };
  // 탭을 눌러도 화면은 그 자리에 있어요 (맨 위로 가지 않음). 고른 쪽 내용이 탭 바로 아래에 열려요
  roleTabs.forEach((t) => t.addEventListener('click', () => setRole(t.dataset.roleTab, false)));
  // 키보드: ← → / Home End 로 탭 사이 이동 (WAI-ARIA 탭 패턴)
  roleTabs.forEach((t, i) => t.addEventListener('keydown', (e) => {
    let n = null;
    if (e.key === 'ArrowRight') n = (i + 1) % roleTabs.length;
    else if (e.key === 'ArrowLeft') n = (i - 1 + roleTabs.length) % roleTabs.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = roleTabs.length - 1;
    if (n === null) return;
    e.preventDefault();
    roleTabs[n].focus();
    setRole(roleTabs[n].dataset.roleTab, false);
  }));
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

  /* ---------- 11 엔딩: TV 전원 ON (처음 들어올 때 한 번만) ----------
     tv-ready = 꺼진 화면(내용 숨김) → tv-on = 0.8초 켜짐 → 끝나면 둘 다 빼서 정지 화면
     JS가 없거나 움직임 줄이기면 tv-ready를 안 붙여서 완성 화면 그대로 */
  const tv = $('[data-ending]');
  if (tv && !REDUCE && 'IntersectionObserver' in window) {
    tv.classList.add('tv-ready');
    let done = false, timer = 0;
    const finish = () => { if (done) return; done = true; clearTimeout(timer); tv.classList.remove('tv-ready', 'tv-on'); io.disconnect(); };
    const play = () => {
      if (done || tv.classList.contains('tv-on')) return;
      tv.classList.add('tv-on');
      timer = setTimeout(finish, 900);
    };
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.intersectionRatio >= 0.28) play();
      else if (e.boundingClientRect.bottom < 0) finish();   // 빠르게 지나쳐 위로 넘어갔으면 바로 완성 화면
    }), { threshold: [0, 0.28] });
    io.observe(tv);
    tv.addEventListener('focusin', finish);                  // 키보드로 버튼에 오면 즉시 보이기
  }
})();


/* ---------- 01 히어로: 당근식 첫 화면 (스크롤하면 영상이 화면 가득, 문구 등장) ---------- */
(() => {
  /* ---------- 01 히어로: 스크롤하면 영상이 화면 가득 (당근 회사소개 첫 화면 방식) ----------
     구조: .hv-track(스크롤 길이) > .hv-pin(sticky, 메뉴바 아래 한 화면) > 영상 레이어 · 글 영역(.hv-text) · 재생 버튼
     - 영상 레이어(.hv-media)는 처음부터 고정 영역 전체 크기. 보이는 부분만 clip-path: inset()으로 넓혀요
     - 글 영역(.hv-text) 안에 타이틀과 두 번째 카피가 '같은 중심점'에 겹쳐 있어요.
       글 영역 하나가 스크롤을 따라 처음 타이틀 자리 → 영상 영역(메뉴바 아래) 정중앙까지 translate3d로 내려와요
     - 영상과 텍스트 모두 같은 진행률 p(0~1)를 써요
       0~80% 글 영역이 아래로 이동 (처음엔 천천히, 영상과 겹치는 40% 무렵부터 본격적으로) → 80~100% 정중앙에 머묾
       0~75% 영상 마스크가 줄어 화면 가득 · 40~75% 라운드 → 0
       검정 → 흰색: 영상 안쪽에 흰 글을 한 벌 더 두어, 영상이 덮은 부분만 흰색 (글자 중간에서도 정확히) + 어두운 막 (가독성)
       55~75% 타이틀이 사라지고 60~80% 두 번째 카피가 같은 자리에서 나타남 (둘 다 안 보이는 구간 없음) */
  const hero = document.querySelector('.hv');
  if (!hero) return;
  const track = hero.querySelector('.hv-track'), pin = hero.querySelector('.hv-pin');
  const text = hero.querySelector('.hv-text'), title = hero.querySelector('.hv-title');
  const media = hero.querySelector('.hv-media'), video = hero.querySelector('.hv-video');
  const dim = hero.querySelector('.hv-dim'), copy = hero.querySelector('.hv-copy');
  const play = hero.querySelector('.hv-play');
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)');
  // 영상 안쪽 글 영역: 같은 글을 흰색으로 한 벌 더 만들어 영상 레이어 안에 넣어요 (화면낭독기에는 숨김)
  // → 영상과 함께 clip-path로 잘려서, 영상이 덮은 부분만 흰색 / 덮지 않은 부분은 검정으로 보여요 (글자 중간에서도 정확히)
  const textOn = text.cloneNode(true);
  textOn.classList.add('hv-text--on'); textOn.setAttribute('aria-hidden', 'true');
  textOn.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  media.appendChild(textOn);
  const titleOn = textOn.querySelector('.hv-title'), copyOn = textOn.querySelector('.hv-copy');

  // 영상 재생 / 일시정지 (스크롤과 따로 움직여요)
  if (play && video) {
    const sync = () => {
      const paused = video.paused;
      play.classList.toggle('is-paused', paused);
      play.setAttribute('aria-pressed', String(paused));
      play.setAttribute('aria-label', paused ? '영상 재생' : '영상 일시정지');
    };
    play.addEventListener('click', () => { if (video.paused) { const pr = video.play(); if (pr && pr.catch) pr.catch(() => {}); } else video.pause(); });
    video.addEventListener('play', sync); video.addEventListener('pause', sync);
    video.addEventListener('error', () => hero.classList.add('hv-noVideo'));
    sync();
  }

  const clamp = (v) => Math.max(0, Math.min(1, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);   // 천천히 시작 → 천천히 끝
  const easeIn = (t) => t * t * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const mix = (a, b, t) => a + (b - a) * t;
  let start = 0, dist = 1, T0 = 0, S0 = 0, R0 = 24, C0 = 0, C1 = 0, TH = 0, CH = 0, ready = false;

  // 위치·크기는 여기서만 재요 (처음 · 리사이즈 · 글꼴 로드 후). 스크롤할 때는 계산만 해요
  const measure = () => {
    hero.classList.toggle('hv-static', REDUCE.matches);
    if (REDUCE.matches) { media.style.clipPath = ''; text.style.transform = ''; [title, copy].forEach((el) => { el.style.opacity = ''; el.style.visibility = ''; }); ready = false; return; }
    const root = getComputedStyle(document.documentElement);
    const hdr = parseFloat(root.getPropertyValue('--hdr')) || 0;
    const pad = parseFloat(root.getPropertyValue('--standard-padding')) || 64;   // 타이틀 위 여백
    const gap = parseFloat(root.getPropertyValue('--head-gap')) || 40;           // 타이틀 ↔ 영상 (Head gap 40/30/24)
    const pinH = pin.offsetHeight;
    TH = title.offsetHeight; CH = copy.offsetHeight;                              // 두 문구 높이 (서로 달라요)
    C0 = pad + TH / 2;                                                            // 시작: 처음 타이틀의 중심
    C1 = pinH / 2;                                                                // 끝: 메뉴바 아래 영상 영역의 정중앙
    T0 = pad + TH + gap;                                                          // 영상 윗변: 타이틀 아래 + 간격
    S0 = text.offsetLeft;                                                         // 영상 좌우: 공통 컨테이너 여백
    R0 = pin.offsetWidth > 1000 ? 24 : 16;
    start = track.getBoundingClientRect().top + scrollY - hdr;                    // 고정이 시작되는 스크롤 위치
    dist = Math.max(1, track.offsetHeight - pinH);                                // 고정되는 동안 내릴 수 있는 거리
    ready = true;
  };

  const render = () => {
    if (!ready) return;
    const p = clamp((scrollY - start) / dist);
    // 영상 마스크: 0~75% / 라운드: 40~75%
    const m = ease(seg(p, 0, 0.75));
    const r = R0 * (1 - seg(p, 0.40, 0.75));
    const vTop = T0 * (1 - m), sd = S0 * (1 - m);
    media.style.clipPath = 'inset(' + vTop.toFixed(2) + 'px ' + sd.toFixed(2) + 'px ' + (-r).toFixed(2) + 'px round ' + r.toFixed(2) + 'px)';
    // 글 영역: 0~80% 동안 처음 타이틀 중심 → 영상 정중앙 (처음엔 천천히 → 40% 무렵부터 영상 안으로)
    const k = seg(p, 0, 0.80);
    const c = mix(C0, C1, k < 0.5 ? 0.5 * easeIn(k * 2) : 0.5 + 0.5 * easeOut((k - 0.5) * 2));
    const tf = 'translate3d(0,' + c.toFixed(2) + 'px,0)';
    text.style.transform = tf; textOn.style.transform = tf;
    // 검정 → 흰색: 영상이 덮은 부분은 영상 안쪽 흰 글(textOn)이 보여요. cover = 타이틀이 영상에 덮인 정도
    const cover = clamp((c + TH / 2 - vTop) / TH);
    // 어두운 막: 글이 영상과 겹치는 만큼 (최대 0.4, 영상이 너무 어두워지지 않게)
    dim.style.opacity = (0.4 * Math.max(clamp(cover * 2), ease(seg(p, 0.40, 0.65)))).toFixed(3);   // 글이 영상에 반쯤 걸치면 막이 다 깔려요
    // 같은 중심점에서 교차: 타이틀 55~75% 사라짐 / 카피 60~80% 나타남 (겹치는 구간이 있어 빈 화면 없음)
    const tOut = ease(seg(p, 0.55, 0.75)), cIn = ease(seg(p, 0.60, 0.80));
    [title, titleOn].forEach((el) => { el.style.opacity = (1 - tOut).toFixed(3); el.style.visibility = tOut >= 1 ? 'hidden' : 'visible'; });
    [copy, copyOn].forEach((el) => { el.style.opacity = cIn.toFixed(3); el.style.visibility = cIn <= 0 ? 'hidden' : 'visible'; });
    // 재생 버튼: 영상 오른쪽 아래 안쪽에 붙어 다녀요
    if (play) play.style.transform = 'translate3d(' + (-sd).toFixed(2) + 'px,0,0)';
  };

  let raf = 0;
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); };
  const reflow = () => { measure(); render(); };
  reflow();
  addEventListener('scroll', onScroll, { passive: true });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(reflow, 100); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(reflow);
  addEventListener('load', reflow);
  if (REDUCE.addEventListener) REDUCE.addEventListener('change', reflow);
  new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(reflow, 100); }).observe(document.body);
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

