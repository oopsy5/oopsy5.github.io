// Oopsy5 포털 스크립트 (CSP: 같은 출처 파일만, 인라인 스크립트 없음)
// - 테마: 시스템 설정 · 밝게 · 어둡게. 고른 값은 이 브라우저에만 기억한다 (localStorage).
//   <head>에서 바로 실행해 화면이 깜빡이지 않게 한다.
// - 테마 메뉴: 머리글의 아이콘 버튼 → 아이콘 세 개 (키보드: 화살표·Home·End·Esc)
// - 툴팁: [data-tooltip] 대상에 말풍선. 마우스는 0.3초 뒤(차트 막대 data-tooltip-instant는 바로), 키보드 초점은 바로. 화면 가장자리에서 뒤집거나 안쪽으로 민다.
// - 복사 버튼: [data-copy] 버튼이 가리키는 글을 복사한다.
// - 설치하기 탭: 일반 사용자용·개발자용 중 하나만 보인다. 주소 #cli면 개발자용 (이용 안내에서 바로 연결), 그 밖에는 일반 사용자용.
//   스크립트가 없으면 두 구역이 위아래로 다 보인다.
// - 접힌 칸 열기: 주소의 #이 <details> 안을 가리키면 펼친다.
// - 로그인 뒤 돌아갈 곳: 주소의 #(예: 설치하기 #cli)을 로그인·비밀번호 화면의 next에 붙여 넘긴다.
// - 이용 안내 영상: 장면 카드의 [data-seek] 버튼이 영상을 그 장면으로 옮겨 틀고, 영상이 도는 동안 지금 장면 카드를 표시한다.
// - 소개 영상: [data-intro-open](머리글 아이콘·소개 화면 링크)을 누르면 팝업을 열고 처음부터 튼다. 닫기 버튼·Esc·바깥을 누르면 닫고 멈춘다.
//   스크립트가 없으면 링크가 영상 파일을 그대로 연다.
// 스크립트가 없어도 화면은 그대로 쓸 수 있다 (테마 버튼·복사 버튼만 숨겨짐, 아이콘 버튼 이름은 aria-label로 전달).
(function () {
  'use strict';
  var KEY = 'oopsy5-theme';
  var root = document.documentElement;
  var THEME_NAMES = { system: '시스템 설정 따르기', light: '밝게', dark: '어둡게' };

  function stored() {
    try {
      var v = localStorage.getItem(KEY);
      return v === 'light' || v === 'dark' ? v : 'system';
    } catch {
      return 'system';
    }
  }

  function apply(theme) {
    if (theme === 'light' || theme === 'dark') root.setAttribute('data-theme', theme);
    else root.removeAttribute('data-theme');
  }

  apply(stored());

  // 설치하기 탭: 화면을 그리기 전에 고를 탭을 정해 깜빡이지 않게 한다 (CSS가 data-install-tab을 보고 다른 탭을 숨김)
  // 포털은 /install, 공개 웹 페이지는 /install/ (GitHub Pages 폴더 주소)
  if (/^\/install\/?(?:index\.html)?$/.test(location.pathname)) root.setAttribute('data-install-tab', location.hash === '#cli' ? 'cli' : 'browser');

  // ── 툴팁 ─────────────────────────────────────────────
  var tip = null;
  var tipText = null;
  var tipArrow = null;
  var tipTarget = null;
  var showTimer = 0;
  var hideTimer = 0;
  /** 마지막으로 누른 포인터 종류 (mouse·touch·pen). click 이벤트만으로는 터치인지 알 수 없는 경우가 있다 */
  var lastPointer = 'mouse';

  function ensureTip() {
    if (tip) return;
    tip = document.createElement('div');
    tip.className = 'tooltip';
    tip.setAttribute('aria-hidden', 'true'); // 이름은 aria-label로 전달하므로 낭독기에는 숨긴다
    tipText = document.createElement('span');
    tipArrow = document.createElement('span');
    tipArrow.className = 'tooltip-arrow';
    tip.appendChild(tipText);
    tip.appendChild(tipArrow);
    document.body.appendChild(tip);
  }

  function placeTip(target) {
    var gap = 8;
    var margin = 8;
    var r = target.getBoundingClientRect();
    var w = tip.offsetWidth;
    var h = tip.offsetHeight;
    var side = r.bottom + gap + h + margin <= window.innerHeight || r.top - gap - h < margin ? 'bottom' : 'top';
    var top = side === 'bottom' ? r.bottom + gap : r.top - gap - h;
    var center = r.left + r.width / 2;
    var left = Math.min(Math.max(center - w / 2, margin), window.innerWidth - w - margin);
    tip.setAttribute('data-side', side);
    tip.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)';
    // 화살표는 대상 가운데를 가리킨다 (말풍선 모서리 안쪽으로)
    tipArrow.style.left = Math.min(Math.max(center - left - 4, 10), w - 18) + 'px';
  }

  function showTip(target, text) {
    ensureTip();
    // 팝업(<dialog>)은 맨 위 층에 그려지므로 그 안의 대상이면 말풍선도 팝업 안에 둔다
    var host = target.closest('dialog[open]') || document.body;
    if (tip.parentNode !== host) host.appendChild(tip);
    clearTimeout(hideTimer);
    tipTarget = target;
    tipText.textContent = text || target.getAttribute('data-tooltip') || '';
    tip.removeAttribute('data-show');
    placeTip(target);
    tip.setAttribute('data-show', '');
  }

  function hideTip() {
    clearTimeout(showTimer);
    tipTarget = null;
    if (tip) tip.removeAttribute('data-show');
  }

  /** 휴대폰처럼 마우스가 없을 때: 잠깐 보여 주고 닫는다 */
  function flashTip(target, text, ms) {
    showTip(target, text);
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideTip, ms || 1500);
  }

  function tooltipTarget(node) {
    return node && node.closest ? node.closest('[data-tooltip]') : null;
  }

  document.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse') return;
    var t = tooltipTarget(e.target);
    if (!t || t === tipTarget) return;
    clearTimeout(showTimer);
    // 차트 막대(data-tooltip-instant)는 바로: 막대를 옮겨 다니며 값을 읽으므로
    if (t.hasAttribute('data-tooltip-instant')) return showTip(t);
    showTimer = setTimeout(function () {
      showTip(t);
    }, 300);
  });
  document.addEventListener('pointerout', function (e) {
    if (e.pointerType !== 'mouse') return; // 터치는 손을 떼면 pointerout이 오므로 무시 (잠깐 보여 주기가 바로 닫히지 않게)
    var t = tooltipTarget(e.target);
    if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return;
    clearTimeout(showTimer);
    if (t === tipTarget) hideTip();
  });
  document.addEventListener('focusin', function (e) {
    var t = tooltipTarget(e.target);
    if (t && t.matches(':focus-visible')) showTip(t);
  });
  document.addEventListener('focusout', function (e) {
    // 지금 툴팁이 붙은 대상이 초점을 잃을 때만 닫는다 (메뉴가 닫히며 다른 대상의 툴팁을 지우지 않게)
    if (tipTarget && tooltipTarget(e.target) === tipTarget) hideTip();
  });
  document.addEventListener('pointerdown', function (e) {
    lastPointer = e.pointerType || 'mouse';
    clearTimeout(showTimer);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') hideTip();
  });
  window.addEventListener('scroll', hideTip, { passive: true });
  window.addEventListener('resize', hideTip);

  // ── 복사 ─────────────────────────────────────────────
  function selectText(el) {
    var range = document.createRange();
    range.selectNodeContents(el);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function legacyCopy(el) {
    selectText(el);
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    }
  }

  function copyText(el) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(el.textContent).then(
        function () {
          return true;
        },
        function () {
          return legacyCopy(el);
        },
      );
    }
    return Promise.resolve(legacyCopy(el));
  }

  // ── 화면이 준비되면 ───────────────────────────────────
  document.addEventListener('DOMContentLoaded', function () {
    setupThemeMenu();

    document.querySelectorAll('button[data-copy]').forEach(function (btn) {
      var target = document.getElementById(btn.getAttribute('data-copy'));
      if (!target) return;
      var label = btn.textContent;
      var timer;
      btn.addEventListener('click', function () {
        copyText(target).then(function (ok) {
          btn.textContent = ok ? '복사했어요' : '선택했어요. Ctrl+C로 복사하세요';
          if (!ok) selectText(target);
          clearTimeout(timer);
          timer = setTimeout(function () {
            btn.textContent = label;
          }, 2000);
        });
      });
      btn.hidden = false;
    });

    setupGuideVideos();
    setupIntroVideo();
    setupInstallTabs();
    keepHashAfterLogin();
    openHashTarget();
    window.addEventListener('hashchange', openHashTarget);
  });

  /**
   * 주소의 #이 접힌 칸(<details>) 안을 가리키면 펼친 뒤 그곳으로 옮긴다 (관리 › 탐지 규칙의 명세 링크 등).
   * 칸 자체를 가리켜도 펼친다
   */
  function openHashTarget() {
    var target;
    try {
      target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    } catch {
      target = null; // 잘못된 % 표기
    }
    if (!target) return;
    var opened = false;
    for (var d = target.tagName === 'DETAILS' ? target : target.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) {
      if (!d.open) {
        d.open = true;
        opened = true;
      }
    }
    if (opened) target.scrollIntoView();
  }

  /**
   * 로그인·비밀번호 화면: 돌아갈 곳(next)에 주소의 #을 붙인다. #은 서버로 가지 않아 화면에서 넘긴다.
   * 예: 이용 안내의 /install#cli → 로그인 화면(/login?next=%2Finstall#cli) → 로그인 뒤 /install#cli (개발자용 탭)
   */
  function keepHashAfterLogin() {
    if (!location.hash) return;
    document.querySelectorAll('form input[type="hidden"][name="next"]').forEach(function (input) {
      if (input.value.charAt(0) === '/' && input.value.indexOf('#') < 0) input.value += location.hash;
    });
  }

  /**
   * 설치하기 탭. 누르면 바꾸고 주소를 #browser·#cli로 바꿔 둔다 (새로 고치거나 주소를 보내도 같은 탭).
   * 주소가 탭 안의 곳(#extension-steps, #server-cert 등)을 가리키면 그 탭을 고르고, 접힌 칸이면 편다.
   * 키보드: 화살표·Home·End로 탭을 옮긴다.
   */
  function setupInstallTabs() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.install-tab[role="tab"]'));
    if (!tabs.length) return;

    function select(id) {
      root.setAttribute('data-install-tab', id);
      tabs.forEach(function (t) {
        var on = t.getAttribute('aria-controls') === id;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
      });
    }

    function choose(tab) {
      var id = tab.getAttribute('aria-controls');
      select(id);
      try {
        history.replaceState(null, '', '#' + id);
      } catch {
        /* 주소를 못 바꿔도 탭은 바뀜 */
      }
    }

    function fromHash() {
      var current = root.getAttribute('data-install-tab') || 'browser';
      var target;
      try {
        target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
      } catch {
        target = null; // 잘못된 % 표기
      }
      var panel = target ? target.closest('.install-panel') : null;
      if (!panel) return select(current);
      select(panel.id);
      if (target.tagName === 'DETAILS') target.open = true;
      // 숨어 있던 탭 안의 곳이면 브라우저가 옮겨 주지 못했으므로 직접 옮긴다
      if (panel.id !== current && target !== panel) target.scrollIntoView();
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function (e) {
        e.preventDefault();
        choose(tab);
      });
    });

    tabs[0].parentNode.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      var next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      var tab = tabs[(next + tabs.length) % tabs.length];
      tab.focus();
      choose(tab);
    });

    window.addEventListener('hashchange', fromHash);
    fromHash();
  }

  /** 이용 안내: 장면 카드 ↔ 영상 (스크립트가 없으면 영상만 그대로 틀 수 있다) */
  function setupGuideVideos() {
    document.querySelectorAll('video[data-scenes]').forEach(function (video) {
      var buttons = Array.prototype.slice.call(document.querySelectorAll('button[data-seek][data-video="' + video.id + '"]'));
      if (!buttons.length) return;
      var cards = buttons.map(function (b) {
        return { start: Number(b.getAttribute('data-seek')), card: b.closest('.scene-card') };
      });
      buttons.forEach(function (b) {
        b.addEventListener('click', function () {
          video.currentTime = Number(b.getAttribute('data-seek'));
          var played = video.play();
          if (played && played.catch) played.catch(function () {});
          var r = video.getBoundingClientRect();
          if (r.top < 0 || r.bottom > window.innerHeight) video.scrollIntoView({ block: 'center', behavior: 'smooth' });
        });
        b.hidden = false;
      });
      var last = null;
      function mark() {
        var now = null;
        cards.forEach(function (c) {
          if (video.currentTime + 0.05 >= c.start) now = c.card;
        });
        if (video.paused && video.currentTime === 0) now = null;
        if (now === last) return;
        if (last) last.removeAttribute('aria-current');
        if (now) now.setAttribute('aria-current', 'step');
        last = now;
      }
      video.addEventListener('timeupdate', mark);
      video.addEventListener('seeked', mark);
      video.addEventListener('ended', function () {
        if (last) last.removeAttribute('aria-current');
        last = null;
      });
    });
  }

  /** 소개 영상 팝업 */
  function setupIntroVideo() {
    var dialog = document.getElementById('intro-dialog');
    if (!dialog || typeof dialog.showModal !== 'function') return; // 팝업을 못 쓰는 브라우저는 링크로 영상 파일을 연다
    var video = dialog.querySelector('video');
    document.querySelectorAll('[data-intro-open]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        hideTip();
        if (!dialog.open) dialog.showModal();
        video.currentTime = 0;
        var played = video.play();
        if (played && played.catch) played.catch(function () {}); // 재생이 막히면 재생 버튼으로 직접
      });
    });
    dialog.querySelector('[data-dialog-close]').addEventListener('click', function () {
      dialog.close();
    });
    // 바깥(어두운 곳)을 누르면 닫는다. 팝업 안을 누르면 대상이 안쪽 요소라 닫히지 않는다
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', function () {
      hideTip();
      video.pause();
    });
  }

  function setupThemeMenu() {
    var wrap = document.querySelector('[data-theme-menu]');
    if (!wrap) return;
    var toggle = wrap.querySelector('[data-theme-toggle]');
    var menu = wrap.querySelector('[role="menu"]');
    var items = Array.prototype.slice.call(menu.querySelectorAll('[data-value]'));

    function sync() {
      var current = stored();
      var label = '화면 테마: ' + THEME_NAMES[current];
      toggle.setAttribute('aria-label', label);
      toggle.setAttribute('data-tooltip', label);
      items.forEach(function (b) {
        b.setAttribute('aria-checked', String(b.getAttribute('data-value') === current));
      });
    }

    function open(focusCurrent) {
      menu.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      hideTip();
      if (focusCurrent) (menu.querySelector('[aria-checked="true"]') || items[0]).focus();
    }

    function close(focusToggle) {
      if (menu.hidden) return;
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      if (focusToggle) toggle.focus();
    }

    toggle.addEventListener('click', function (e) {
      if (menu.hidden) open(e.detail === 0); // 키보드로 열면 지금 항목에 초점
      else close(false);
    });

    menu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-value]');
      if (!b) return;
      var value = b.getAttribute('data-value');
      try {
        if (value === 'system') localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, value);
      } catch {
        /* 기억하지 못해도 지금 화면에는 적용 */
      }
      apply(value);
      sync();
      var keyboard = e.detail === 0;
      var touch = !keyboard && lastPointer !== 'mouse';
      close(!touch);
      // 마우스가 없으면 고른 모드 이름을 잠깐 보여 준다
      if (touch) flashTip(toggle, THEME_NAMES[value]);
    });

    menu.addEventListener('keydown', function (e) {
      var i = items.indexOf(document.activeElement);
      var next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
      if (next !== undefined) {
        e.preventDefault();
        items[(next + items.length) % items.length].focus();
      } else if (e.key === 'Escape') {
        close(true);
      } else if (e.key === 'Tab') {
        close(false);
      }
    });

    document.addEventListener('pointerdown', function (e) {
      if (!wrap.contains(e.target)) close(false);
    });

    window.addEventListener('storage', function (e) {
      if (e.key === KEY) {
        apply(stored());
        sync();
      }
    });

    sync();
    wrap.hidden = false;
  }
})();
