/* ============================================================
   CosmoStudio — UI logic
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fmt = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0') + '\u00A0₽'; };
  var icon = function (name) { return window.ICONS ? window.ICONS[name] || '' : ''; };

  /* ---------- Toast ---------- */
  var toastEl = $('#toast');
  var toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.innerHTML = (icon('check') || '') + '<span></span>';
    toastEl.querySelector('span').textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 2600);
  }
  window._csToast = toast;

  /* ---------- Header ---------- */
  var header = $('#header');
  var fabTop = $('#fabTop');
  function onScroll() {
    var y = window.scrollY || document.documentElement.scrollTop;
    if (header) header.classList.toggle('is-scrolled', y > 24);
    if (fabTop) fabTop.classList.toggle('is-visible', y > 700);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  var burger = $('#burger');
  var mobileMenu = $('#mobileMenu');
  function setMenu(open) {
    if (!burger || !mobileMenu) return;
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    mobileMenu.classList.toggle('is-open', open);
    mobileMenu.setAttribute('aria-hidden', open ? 'false' : 'true');
    document.body.classList.toggle('no-scroll', open);
  }
  if (burger) burger.addEventListener('click', function () {
    setMenu(burger.getAttribute('aria-expanded') !== 'true');
  });
  if (mobileMenu) mobileMenu.addEventListener('click', function (e) {
    if (e.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && mobileMenu && mobileMenu.classList.contains('is-open')) setMenu(false);
  });

  /* ---------- Active nav link by section ---------- */
  var navLinks = $$('.nav a[href^="#"]');
  var sections = navLinks.map(function (a) { return document.querySelector(a.getAttribute('href')); }).filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = '#' + en.target.id;
        navLinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { navIO.observe(s); });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealEls = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var revIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); revIO.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(function (el) { revIO.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Counters ---------- */
  function animateNumber(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
    var fmtNum = function (v) { return decimals ? v.toFixed(decimals).replace('.', ',') : String(Math.round(v)); };
    var dur = 1500, start = null, done = false;
    function finish() { if (done) return; done = true; el.textContent = fmtNum(target); }
    if (reduceMotion) { finish(); return; }
    function step(ts) {
      if (done) return;
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtNum(target * eased);
      if (p < 1) requestAnimationFrame(step); else finish();
    }
    requestAnimationFrame(step);
    // rAF can be throttled or paused in a background tab — guarantee the final value.
    setTimeout(finish, dur + 120);
  }
  var counters = $$('[data-count]');
  if ('IntersectionObserver' in window && counters.length) {
    var cntIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { animateNumber(en.target); cntIO.unobserve(en.target); }
      });
    }, { threshold: 0.5 });
    counters.forEach(function (c) { cntIO.observe(c); });
  } else { counters.forEach(animateNumber); }

  /* ---------- Marquee: clone groups for seamless loop ---------- */
  $$('.marquee').forEach(function (m) {
    var track = $('.marquee__track', m);
    var group = $('.marquee__group', track);
    if (!track || !group) return;
    for (var i = 0; i < 3; i++) track.appendChild(group.cloneNode(true));
    if (m.hasAttribute('data-speed')) m.style.setProperty('--marquee-speed', m.getAttribute('data-speed'));
    if (!reduceMotion) {
      m.addEventListener('mouseenter', function () { track.style.animationPlayState = 'paused'; });
      m.addEventListener('mouseleave', function () { track.style.animationPlayState = 'running'; });
    }
  });

  /* ---------- Generic paged slider ---------- */
  function makeSlider(opts) {
    var track = opts.track, viewport = opts.viewport;
    var cards = Array.prototype.slice.call(track.children);
    var index = 0;
    var pages = 1;
    function metrics() {
      var cs = getComputedStyle(track);
      var gap = parseFloat(cs.columnGap || cs.gap) || 0;
      var cw = cards[0] ? cards[0].getBoundingClientRect().width : 0;
      var step = cw + gap;
      var vw = viewport.getBoundingClientRect().width;
      var perView = Math.max(1, Math.round((vw + gap) / step));
      pages = Math.max(1, cards.length - perView + 1);
      return { step: step, perView: perView };
    }
    function update(animate) {
      var m = metrics();
      if (index > pages - 1) index = pages - 1;
      if (index < 0) index = 0;
      track.style.transition = animate === false || reduceMotion ? 'none' : '';
      track.style.transform = 'translate3d(' + (-index * m.step) + 'px,0,0)';
      if (!animate || reduceMotion) { void track.offsetWidth; track.style.transition = ''; }
      if (opts.onChange) opts.onChange(index, pages, m.perView);
    }
    function go(i) { index = i; update(true); }
    if (opts.prev) opts.prev.addEventListener('click', function () { go(index - 1); });
    if (opts.next) opts.next.addEventListener('click', function () { go(index + 1); });
    // drag / swipe
    var startX = 0, dragging = false, moved = false, pid = null;
    viewport.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true; moved = false; startX = e.clientX; pid = e.pointerId;
    });
    viewport.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      if (Math.abs(e.clientX - startX) > 8) moved = true;
    });
    function endDrag(e) {
      if (!dragging) return; dragging = false;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 45) { if (dx < 0) go(index + 1); else go(index - 1); }
    }
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', function () { dragging = false; });
    viewport.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    viewport.addEventListener('dragstart', function (e) { e.preventDefault(); });
    // keyboard on viewport
    viewport.setAttribute('tabindex', '0');
    viewport.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
    });
    var rt = null;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { update(false); }, 120); });
    return { go: go, next: function () { go(index + 1 >= pages ? 0 : index + 1); }, prev: function () { go(index - 1 < 0 ? pages - 1 : index - 1); }, update: update, get index() { return index; }, get pages() { return pages; } };
  }

  /* ---------- Promo slider ---------- */
  var promo = $('#promoSlider');
  if (promo) {
    var dotsWrap = $('#promoDots');
    var promoSlider = makeSlider({
      track: $('#promoTrack'), viewport: $('#promoViewport'),
      prev: $('#promoPrev'), next: $('#promoNext'),
      onChange: function (i, pages) {
        if (!dotsWrap) return;
        if (dotsWrap.children.length !== pages) {
          dotsWrap.innerHTML = '';
          for (var k = 0; k < pages; k++) {
            var d = document.createElement('button');
            d.type = 'button'; d.className = 'promo__dot'; d.setAttribute('aria-label', 'Акция ' + (k + 1));
            d.addEventListener('click', function () { promoSlider.go(Number(this.getAttribute('data-i'))); });
            d.setAttribute('data-i', k);
            dotsWrap.appendChild(d);
          }
        }
        $$('.promo__dot', dotsWrap).forEach(function (d, k) { d.setAttribute('aria-current', k === i ? 'true' : 'false'); });
        var prevBtn = $('#promoPrev'), nextBtn = $('#promoNext');
        if (prevBtn) prevBtn.disabled = i <= 0;
        if (nextBtn) nextBtn.disabled = i >= pages - 1;
      }
    });
    promoSlider.update(false);
    // autoplay
    var auto = null, paused = false;
    function tick() { if (paused || document.hidden) return; promoSlider.next(); }
    if (!reduceMotion) {
      auto = setInterval(tick, 5200);
      promo.addEventListener('mouseenter', function () { paused = true; });
      promo.addEventListener('mouseleave', function () { paused = false; });
      promo.addEventListener('focusin', function () { paused = true; });
      promo.addEventListener('focusout', function () { paused = false; });
    }
  }

  /* ---------- Reviews slider ---------- */
  var revs = $('#reviewsSlider');
  if (revs) {
    var revProgress = $('#revProgress');
    var revSlider = makeSlider({
      track: $('#revTrack'), viewport: $('#revViewport'),
      prev: $('#revPrev'), next: $('#revNext'),
      onChange: function (i, pages, perView) {
        if (revProgress) {
          var span = 100 / (pages + perView - 1);
          revProgress.style.width = span + '%';
          revProgress.style.transform = 'translateX(' + (pages > 1 ? (i / (pages - 1)) * ((100 - span) / span) * 100 : 0) + '%)';
        }
        var p = $('#revPrev'), n = $('#revNext');
        if (p) p.disabled = i <= 0;
        if (n) n.disabled = i >= pages - 1;
      }
    });
    revSlider.update(false);
    $$('.review-card__more').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('.review-card');
        var text = $('.review-card__text', card);
        var open = text.classList.toggle('is-clamped') === false;
        btn.textContent = open ? 'Свернуть' : 'Читать целиком';
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    });
  }

  /* ---------- Price tabs, search, estimator ---------- */
  var priceData = window.PRICE_DATA || [];
  var priceList = $('#priceList');
  var tabsWrap = $('#priceTabs');
  var searchInput = $('#priceSearch');
  var emptyEl = $('#priceEmpty');
  var noteEl = $('#priceNote');
  var estChips = $('#estChips');
  var estSum = $('#estSum');
  var estCount = $('#estCount');
  var estClear = $('#estClear');
  var currentCat = 'all';
  var query = '';
  var selected = []; // {cat, name, price, prefix}
  var LIMIT = 12;
  var expanded = false;

  function allItems(cat) {
    var out = [];
    priceData.forEach(function (c) {
      if (cat !== 'all' && c.id !== cat) return;
      c.items.forEach(function (it, idx) { out.push({ cat: c.id, catName: c.name, name: it[0], price: it[1], prefix: it[2] || '', key: c.id + ':' + it[0] }); });
    });
    return out;
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function norm(s) { return String(s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim(); }

  function renderPrice() {
    if (!priceList) return;
    var items = allItems(currentCat);
    if (query) { var q = norm(query); items = items.filter(function (it) { return norm(it.name).indexOf(q) !== -1; }); }
    var total = items.length;
    var shown = expanded || query ? items : items.slice(0, LIMIT);
    priceList.innerHTML = '';
    shown.forEach(function (it, i) {
      var row = document.createElement('div');
      row.className = 'price-row' + (isSelected(it.key) ? ' is-checked' : '');
      row.setAttribute('role', 'checkbox');
      row.setAttribute('tabindex', '0');
      row.setAttribute('aria-checked', isSelected(it.key) ? 'true' : 'false');
      row.setAttribute('data-key', it.key);
      row.style.setProperty('--i', Math.min(i, 14));
      row.innerHTML =
        '<span class="price-row__check" aria-hidden="true">' + icon('check') + '</span>' +
        '<span class="price-row__name">' + escapeHtml(it.name) + '</span>' +
        '<span class="price-row__dot" aria-hidden="true"></span>' +
        '<span class="price-row__price">' + (it.prefix ? '<small>' + escapeHtml(it.prefix) + '</small>' : '') + fmt(it.price) + '</span>';
      function toggle() { toggleItem(it); }
      row.addEventListener('click', toggle);
      row.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
      priceList.appendChild(row);
    });
    if (emptyEl) emptyEl.classList.toggle('is-visible', total === 0);
    if (noteEl) {
      noteEl.innerHTML = total === 0
        ? '<span>Ничего не нашлось. Попробуйте другое слово или <b>сбросьте поиск</b>.</span>'
        : '<b>' + total + '</b><span>' + (query ? 'найдено по запросу' : 'услуг · отметьте нужные, и мы посчитаем сумму') + '</span>';
    }
    var moreWrap = $('#priceMore');
    if (moreWrap) {
      moreWrap.innerHTML = '';
      if (!query && total > LIMIT) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn btn--ghost btn--sm';
        b.textContent = expanded ? 'Свернуть список' : 'Показать все ' + total + ' услуг';
        b.addEventListener('click', function () { expanded = !expanded; renderPrice(); });
        moreWrap.appendChild(b);
      }
    }
  }

  function isSelected(key) { return selected.some(function (s) { return s.key === key; }); }
  function toggleItem(it) {
    var i = selected.findIndex(function (s) { return s.key === it.key; });
    if (i >= 0) selected.splice(i, 1); else selected.push({ key: it.key, cat: it.cat, catName: it.catName, name: it.name, price: it.price, prefix: it.prefix });
    // sync DOM rows
    $$('.price-row', priceList).forEach(function (row) {
      if (row.getAttribute('data-key') === it.key) {
        var on = isSelected(it.key);
        row.classList.toggle('is-checked', on);
        row.setAttribute('aria-checked', on ? 'true' : 'false');
      }
    });
    renderEstimator();
  }
  function renderEstimator() {
    if (!estChips) return;
    estChips.innerHTML = '';
    if (!selected.length) {
      var ph = document.createElement('span');
      ph.className = 'estimator__chip estimator__chip--empty';
      ph.textContent = 'Например: лазерная эпиляция, массаж спины, чистка лица…';
      estChips.appendChild(ph);
    } else {
      selected.forEach(function (s) {
        var chip = document.createElement('span');
        chip.className = 'estimator__chip';
        chip.innerHTML = '<span>' + escapeHtml(s.name) + ' · ' + (s.prefix ? escapeHtml(s.prefix) + ' ' : '') + fmt(s.price) + '</span><button type="button" aria-label="Убрать ' + escapeHtml(s.name) + '">' + icon('x') + '</button>';
        chip.querySelector('button').addEventListener('click', function () { toggleItem(s); });
        estChips.appendChild(chip);
      });
    }
    var sum = selected.reduce(function (a, s) { return a + s.price; }, 0);
    if (estSum) { estSum.textContent = fmt(sum); estSum.classList.remove('bump'); void estSum.offsetWidth; estSum.classList.add('bump'); }
    if (estCount) estCount.textContent = selected.length ? 'Выбрано услуг: ' + selected.length : 'Пока ничего не выбрано';
    // sync form select/textarea if present
    var svcSelect = $('#bkService');
    if (svcSelect && selected.length) {
      var stick = selected.map(function (s) { return s.name; }).join('; ');
      $('#bkSticky').value = stick;
    }
  }
  if (tabsWrap) {
    $$('.tab', tabsWrap).forEach(function (tab) {
      tab.addEventListener('click', function () {
        $$('.tab', tabsWrap).forEach(function (t) { t.setAttribute('aria-selected', 'false'); });
        tab.setAttribute('aria-selected', 'true');
        currentCat = tab.getAttribute('data-cat');
        expanded = false;
        renderPrice();
      });
    });
  }
  if (searchInput) {
    var sTimer = null;
    searchInput.addEventListener('input', function () { clearTimeout(sTimer); sTimer = setTimeout(function () { query = searchInput.value; expanded = false; renderPrice(); }, 120); });
  }
  if (estClear) estClear.addEventListener('click', function () { selected = []; renderPrice(); renderEstimator(); if ($('#bkSticky')) $('#bkSticky').value = ''; });
  window._csGetSelected = function () { return selected.slice(); };
  window._csClearSelected = function () { selected = []; renderPrice(); renderEstimator(); };

  /* ---------- Gallery filter + lightbox ---------- */
  var gallery = $('#gallery');
  var photoGrid = $('#photoGrid');
  var photos = photoGrid ? $$('.photo', photoGrid) : [];
  var galleryFilter = 'all';
  if (gallery) {
    $$('.tab', gallery).forEach(function (tab) {
      tab.addEventListener('click', function () {
        $$('.tab', gallery).forEach(function (t) { t.setAttribute('aria-selected', 'false'); });
        tab.setAttribute('aria-selected', 'true');
        galleryFilter = tab.getAttribute('data-filter');
        var n = 0;
        photos.forEach(function (p) {
          var show = galleryFilter === 'all' || (p.getAttribute('data-cat') || '').split(' ').indexOf(galleryFilter) !== -1;
          p.classList.toggle('is-hidden', !show);
          if (show) { p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; p.style.animationDelay = (n * 40) + 'ms'; n++; }
        });
      });
    });
  }
  // Build lightbox from DOM photos
  var lb = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCap'), lbCount = $('#lbCount');
  var lbList = [], lbIndex = 0;
  function visiblePhotos() { return photos.filter(function (p) { return !p.classList.contains('is-hidden'); }); }
  var lbLastFocus = null;
  function openLightbox(list, i) {
    lbLastFocus = document.activeElement;
    lbList = list; lbIndex = i;
    lb.classList.add('is-open'); lb.setAttribute('aria-hidden', 'false'); document.body.classList.add('no-scroll');
    showLb(false);
    setTimeout(function () { var closeBtn = $('#lbClose'); if (closeBtn) closeBtn.focus(); }, 60);
  }
  function showLb(swap) {
    var p = lbList[lbIndex]; if (!p) return;
    var img = $('img', p);
    var full = p.getAttribute('data-full') || (img && img.getAttribute('src'));
    function set() {
      lbImg.src = full; lbImg.alt = img ? img.alt : '';
      if (lbCap) lbCap.textContent = p.getAttribute('data-cap') || '';
      if (lbCount) lbCount.textContent = (lbIndex + 1) + ' / ' + lbList.length;
      lbImg.classList.remove('is-swapping');
    }
    if (swap && !reduceMotion) { lbImg.classList.add('is-swapping'); setTimeout(set, 160); } else set();
  }
  function closeLightbox() {
    lb.classList.remove('is-open'); lb.setAttribute('aria-hidden', 'true'); document.body.classList.remove('no-scroll');
    if (lbLastFocus && lbLastFocus.focus) lbLastFocus.focus();
  }
  function lbStep(d) { if (!lbList.length) return; lbIndex = (lbIndex + d + lbList.length) % lbList.length; showLb(true); }
  photos.forEach(function (p) {
    p.addEventListener('click', function () {
      var list = visiblePhotos();
      openLightbox(list, list.indexOf(p));
    });
    p.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.click(); } });
  });
  if (lb) {
    $('#lbClose').addEventListener('click', closeLightbox);
    $('#lbPrev').addEventListener('click', function (e) { e.stopPropagation(); lbStep(-1); });
    $('#lbNext').addEventListener('click', function (e) { e.stopPropagation(); lbStep(1); });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('lightbox__stage')) closeLightbox(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') lbStep(-1);
      if (e.key === 'ArrowRight') lbStep(1);
    });
    // touch swipe
    var tx = 0;
    lb.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { var dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) lbStep(dx < 0 ? 1 : -1); }, { passive: true });
  }

  /* ---------- Hours: highlight today ---------- */
  var days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var today = days[new Date().getDay()];
  $$('.hours [data-day]').forEach(function (d) { d.classList.toggle('today', d.getAttribute('data-day') === today); });

  /* ---------- Booking form ---------- */
  var form = $('#bookForm');
  if (form) {
    var dateInput = $('#bkDate');
    if (dateInput) {
      var now = new Date();
      var iso = function (d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      dateInput.min = iso(now);
      var maxD = new Date(now.getTime() + 60 * 86400000); dateInput.max = iso(maxD);
    }
    var sticky = $('#bkSticky');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      function check(id, cond, msg) {
        var el = $(id), wrap = el ? el.closest('.field') : null;
        if (!wrap) return;
        wrap.classList.toggle('is-invalid', !cond);
        var errEl = $('.field__err', wrap);
        if (errEl) errEl.textContent = cond ? '' : msg;
        if (!cond && ok) { ok = false; if (el) el.focus(); }
      }
      var name = $('#bkName').value.trim();
      var phone = $('#bkPhone').value.replace(/[^\d]/g, '');
      var date = $('#bkDate').value;
      var time = $('#bkTime').value;
      var service = $('#bkService').value;
      check('#bkName', name.length >= 2, 'Укажите имя (минимум 2 буквы)');
      check('#bkPhone', phone.length >= 10 && phone.length <= 11, 'Введите телефон в формате +7 900 000-00-00');
      check('#bkDate', !!date && date >= dateInput.min, 'Выберите дату приёма');
      check('#bkTime', !!time, 'Выберите удобное время');
      check('#bkService', !!service, 'Выберите направление');
      var success = $('#formSuccess');
      if (!ok) { if (success) success.classList.remove('is-visible'); return; }
      var sel = window._csGetSelected ? window._csGetSelected() : [];
      var timeText = time === 'any' ? 'любое время' : time;
      var lines = [];
      lines.push('Здравствуйте! Хочу записаться в CosmoStudio.');
      lines.push('Имя: ' + name);
      lines.push('Телефон: ' + $('#bkPhone').value.trim());
      lines.push('Направление: ' + $('#bkService').options[$('#bkService').selectedIndex].text);
      if (sel.length) lines.push('Услуги: ' + sel.map(function (s) { return s.name; }).join(', '));
      else if (sticky && sticky.value.trim()) lines.push('Услуги: ' + sticky.value.trim());
      lines.push('Дата: ' + date + ', время: ' + timeText);
      if ($('#bkComment').value.trim()) lines.push('Комментарий: ' + $('#bkComment').value.trim());
      var text = lines.join('\n');
      var wa = 'https://wa.me/79063500353?text=' + encodeURIComponent(text);
      if (success) {
        success.innerHTML = '<b>Заявка собрана — осталось её отправить.</b> Нажмите «Отправить в WhatsApp», чтобы сообщение открылось в чате салона. Или позвоните: <a href="tel:+79063500353">+7 906 350-03-53</a>. Сообщение на сайте никуда не отправляется само по себе.<br><a href="' + wa + '" target="_blank" rel="noopener" data-wa-link>Отправить в WhatsApp →</a>';
        success.classList.add('is-visible');
        success.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
      }
      toast('Заявка собрана. Проверьте блок под формой.');
    });
    // clear invalid state on input
    $$('.field input,.field select', form).forEach(function (el) {
      el.addEventListener('input', function () { var w = el.closest('.field'); if (w) w.classList.remove('is-invalid'); });
      el.addEventListener('change', function () { var w = el.closest('.field'); if (w) w.classList.remove('is-invalid'); });
    });
  }

  /* ---------- Render price on load ---------- */
  renderPrice();
  renderEstimator();

  /* ---------- Service cards → open matching price category ---------- */
  function gotoPrice(cat) {
    var tab = tabsWrap ? $('.tab[data-cat="' + cat + '"]', tabsWrap) : null;
    if (tab) tab.click();
    var target = document.getElementById('price');
    if (target) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }
  $$('[data-go]').forEach(function (card) {
    card.addEventListener('click', function () { gotoPrice(card.getAttribute('data-go')); });
    card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); gotoPrice(card.getAttribute('data-go')); } });
  });
  $$('[data-cat-jump]').forEach(function (a) {
    a.addEventListener('click', function () { gotoPrice(a.getAttribute('data-cat-jump')); });
  });

  /* ---------- Copy address ---------- */
  var copyAddr = $('#copyAddr');
  if (copyAddr) copyAddr.addEventListener('click', function () {
    var text = 'Нижний Новгород, улица Академика Сахарова, 103, 1 этаж — CosmoStudio';
    function done() { toast('Адрес скопирован'); }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); done();
      } catch (err) { toast('Не удалось скопировать — адрес: Академика Сахарова, 103'); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  });

  /* ---------- Back to top ---------- */
  if (fabTop) fabTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  /* ---------- Lightbox: tab trap ---------- */
  if (lb) {
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('is-open') || e.key !== 'Tab') return;
      var f = $$('button, [href], input, [tabindex]:not([tabindex="-1"])', lb).filter(function (el) { return el.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* ---------- Map: mount external embed only when online ---------- */
  var osmMount = $('#osmMount');
  if (osmMount) {
    var loadMap = function () {
      if (osmMount.getAttribute('data-loaded')) return;
      osmMount.setAttribute('data-loaded', '1');
      var f = document.createElement('iframe');
      f.title = 'Карта: CosmoStudio, улица Академика Сахарова, 103';
      f.loading = 'lazy';
      f.src = osmMount.getAttribute('data-src');
      f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
      osmMount.appendChild(f);
    };
    if (navigator.onLine !== false) {
      if ('IntersectionObserver' in window) {
        var mapIO = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) { if (en.isIntersecting) { loadMap(); mapIO.disconnect(); } });
        }, { rootMargin: '300px' });
        mapIO.observe(osmMount);
      } else loadMap();
    }
  }

  /* ---------- Year ---------- */
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
