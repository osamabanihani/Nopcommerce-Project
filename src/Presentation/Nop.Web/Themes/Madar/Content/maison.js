/**
 * Madar storefront behaviour: navigation, homepage storytelling and order guidance.
 * nopCommerce remains responsible for cart, checkout, validation and payments.
 */
(() => {
  const root = document.documentElement;
  const ar = root.lang.startsWith('ar');
  const t = (a, e) => (ar ? a : e);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  const scrollTasks = [];
  let queued = false;
  const runScrollTasks = () => {
    queued = false;
    scrollTasks.forEach(task => task());
  };
  const queueScroll = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(runScrollTasks);
    }
  };

  /* ---------- header ---------- */
  const header = document.querySelector('[data-header]');
  if (header) {
    const menu = header.querySelector('#mz-menu');
    const menuToggle = header.querySelector('[data-menu-toggle]');
    const search = header.querySelector('#mz-search');
    const searchToggles = header.querySelectorAll('[data-search-toggle]');

    const measure = () => root.style.setProperty('--header-h', `${header.offsetHeight}px`);
    new ResizeObserver(measure).observe(header);
    scrollTasks.push(() => {
      // Hysteresis: collapsing changes the page height, so the two thresholds are far apart.
      const compact = header.classList.contains('is-compact');
      if (!compact && scrollY > 140) header.classList.add('is-compact');
      else if (compact && scrollY < 20) header.classList.remove('is-compact');
    });

    const setMenu = open => {
      header.classList.toggle('menu-open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('mz-lock', open);
    };
    const setSearch = open => {
      search.hidden = !open;
      searchToggles.forEach(b => b.setAttribute('aria-expanded', String(open)));
      if (open) {
        setMenu(false);
        search.querySelector('input').focus();
      }
    };
    menuToggle.addEventListener('click', () => {
      search.hidden = true;
      setMenu(!header.classList.contains('menu-open'));
    });
    searchToggles.forEach(b => b.addEventListener('click', () => setSearch(search.hidden)));
    menu.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (header.classList.contains('menu-open')) { setMenu(false); menuToggle.focus(); }
      if (!search.hidden) setSearch(false);
    });
    matchMedia('(min-width: 1001px)').addEventListener('change', () => setMenu(false));
  }

  /* ---------- homepage chapter bar ---------- */
  const chapterBar = document.querySelector('[data-chapters]');
  if (chapterBar) {
    const toggle = chapterBar.querySelector('.mz-chapter-toggle');
    const list = chapterBar.querySelector('ol');
    const current = chapterBar.querySelector('[data-chapter-current]');
    const sections = [...document.querySelectorAll('[data-chapter]')];
    const setList = open => {
      list.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    };
    toggle.addEventListener('click', () => setList(list.hidden));
    list.addEventListener('click', event => { if (event.target.closest('a')) setList(false); });
    document.addEventListener('click', event => { if (!chapterBar.contains(event.target)) setList(false); });
    chapterBar.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !list.hidden) { setList(false); toggle.focus(); }
    });
    scrollTasks.push(() => {
      let active = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top < innerHeight * 0.45) active = section;
      }
      if (current.textContent !== active.dataset.chapter) current.textContent = active.dataset.chapter;
      list.querySelectorAll('a').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === `#${active.id}`));
    });
  }

  /* ---------- opening film closes into an orbit ---------- */
  const orbit = document.querySelector('[data-orbit]');
  if (orbit) {
    scrollTasks.push(() => {
      if (reduced.matches) { orbit.style.clipPath = ''; return; }
      const w = orbit.offsetWidth, h = orbit.offsetHeight;
      const p = clamp(scrollY / (h * 0.72));
      if (p === 0) { orbit.style.clipPath = ''; return; }
      const d = Math.min(w * 0.72, h * 0.5, 440);
      const side = p * (w - d) / 2;
      const bottom = p * Math.min(150, h * 0.2);
      const top = p * (h - d - Math.min(150, h * 0.2));
      const radius = p * Math.min(w - side * 2, h - top - bottom) / 2;
      orbit.style.clipPath = `inset(${top}px ${side}px ${bottom}px ${side}px round ${radius}px)`;
    });
  }

  /* ---------- ambient films: play only when visible, always pausable ---------- */
  document.querySelectorAll('video[data-ambient]').forEach(video => {
    const button = video.parentElement.querySelector('[data-video-toggle]');
    let visible = false;
    let choice = null; // the visitor's explicit decision wins over autoplay
    const wanted = () => visible && !document.hidden && (choice ?? (!reduced.matches && !navigator.connection?.saveData));
    // Films that offer a landscape and a portrait file get no src in the markup: pick one here, and only
    // when it is first needed, so a visitor never downloads both and reduced motion downloads neither.
    const portrait = video.dataset.portraitMedia ? matchMedia(video.dataset.portraitMedia) : null;
    const orientation = () => (portrait?.matches ? 'portrait' : 'landscape');
    let loaded = null;
    const load = () => {
      if (!video.dataset.landscape || loaded === orientation()) return;
      loaded = orientation();
      video.poster = video.dataset[`${loaded}Poster`];
      video.src = video.dataset[loaded];
    };
    if (video.dataset.landscape) {
      video.addEventListener('error', () => { video.hidden = true; button.hidden = true; }); // the still behind it stays
      portrait?.addEventListener('change', () => { if (loaded) { load(); apply(); } });
    }
    const sync = () => {
      const playing = !video.paused;
      button.setAttribute('aria-pressed', String(!playing));
      button.classList.toggle('is-playing', playing);
      button.firstElementChild.textContent = playing ? button.dataset.pause : button.dataset.play;
    };
    const apply = () => {
      if (wanted()) {
        load();
        video.play().catch(sync);
      } else video.pause();
    };
    button.addEventListener('click', () => {
      choice = video.paused;
      apply();
    });
    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      apply();
    }, { threshold: 0.15 }).observe(video);
    document.addEventListener('visibilitychange', apply);
    reduced.addEventListener('change', apply);
    sync();
  });

  /* ---------- hero reel: slow cross-fade of photographs, only while visible, always pausable ---------- */
  document.querySelectorAll('[data-reel]').forEach(reel => {
    const button = reel.parentElement.querySelector('[data-reel-toggle]');
    let visible = false;
    let choice = null;
    const playing = () => visible && !document.hidden && (choice ?? (!reduced.matches && !navigator.connection?.saveData));
    const apply = () => {
      const on = playing();
      reel.classList.toggle('is-playing', on);
      button.setAttribute('aria-pressed', String(!on));
      button.classList.toggle('is-playing', on);
      button.firstElementChild.textContent = on ? button.dataset.pause : button.dataset.play;
    };
    button.addEventListener('click', () => {
      choice = !reel.classList.contains('is-playing');
      if (choice && reduced.matches) choice = false;
      apply();
    });
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      apply();
    }, { threshold: 0.15 }).observe(reel);
    document.addEventListener('visibilitychange', apply);
    reduced.addEventListener('change', apply);
    apply();
  });

  /* ---------- gallery ---------- */
  document.querySelectorAll('.mz-gallery').forEach(gallery => {
    const track = gallery.querySelector('[data-track]');
    gallery.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => {
      const width = track.clientWidth;
      const position = Math.round(Math.abs(track.scrollLeft) / width);
      const last = track.children.length - 1;
      let next = position + Number(button.dataset.step);
      next = next < 0 ? last : next > last ? 0 : next;
      track.scrollTo({ left: (getComputedStyle(track).direction === 'rtl' ? -1 : 1) * next * width, behavior: reduced.matches ? 'auto' : 'smooth' });
    }));
  });

  /* ---------- image sequences scrubbed by scroll ----------
   * Frames load only near the section, through a small queue (coarse frames first, then the gaps),
   * stop loading when the section moves away, and are released once it is far away.
   * The canvas is redrawn only when the frame changes. Reduced motion and data saver keep the still image. */
  document.querySelectorAll('[data-sequence]').forEach(box => {
    if (reduced.matches || navigator.connection?.saveData) return;
    const small = box.dataset.mobileBase && matchMedia('(max-width: 900px)').matches;
    const base = small ? box.dataset.mobileBase : box.dataset.sequence;
    const total = Number(small ? box.dataset.mobileFrames : box.dataset.frames);
    const pad = Number(box.dataset.pad || 2);
    const url = i => `${base}${String(i).padStart(pad, '0')}${box.dataset.ext || '.webp'}${box.dataset.version || ''}`;
    const canvas = box.querySelector('canvas');
    const context = canvas.getContext('2d');
    const section = box.closest('article');
    const order = [];
    const seen = new Set();
    for (const step of [16, 8, 4, 2, 1]) {
      for (let i = 0; i < total; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
    }
    const MAX_REQUESTS = 6;
    let frames = [], next = 0, active = 0, wanted = 0, drawn = -1, near = false, generation = 0;

    const fit = image => {
      // Canvas pixels: the frame's own size at most, and no more than the box needs at up to 2x density.
      const cover = Math.max(box.clientWidth / image.naturalWidth, box.clientHeight / image.naturalHeight);
      const scale = Math.min(1, cover * Math.min(devicePixelRatio || 1, 2));
      const w = Math.round(image.naturalWidth * scale), h = Math.round(image.naturalHeight * scale);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; drawn = -1; }
    };
    const draw = () => {
      for (let offset = 0; offset < total; offset++) {
        for (const i of [wanted - offset, wanted + offset]) {
          const image = frames[i];
          if (!image) continue;
          if (i === drawn) return;
          fit(image);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          drawn = i;
          box.dataset.frame = String(i);
          box.classList.add('is-ready');
          return;
        }
      }
    };
    const pump = () => {
      while (near && active < MAX_REQUESTS && next < order.length) {
        const i = order[next++];
        const image = new Image();
        const mine = generation;
        active++;
        image.decoding = 'async';
        image.onload = () => {
          if (mine !== generation) return; // released meanwhile
          active--;
          frames[i] = image;
          if (drawn < 0 || Math.abs(i - wanted) < Math.abs(drawn - wanted)) draw();
          pump();
        };
        image.onerror = () => { if (mine === generation) { active--; pump(); } }; // a missing frame is skipped
        image.src = url(i);
      }
    };
    const release = () => {
      generation++;
      frames = []; next = 0; drawn = -1; active = 0;
      box.classList.remove('is-ready');
      delete box.dataset.frame;
    };
    scrollTasks.push(() => {
      const rect = section.getBoundingClientRect();
      const wasNear = near;
      near = rect.bottom > -innerHeight && rect.top < innerHeight * 2;
      if (rect.bottom < -innerHeight * 4 || rect.top > innerHeight * 5) { if (next) release(); return; }
      if (!near) return;
      const p = clamp((innerHeight * 0.8 - rect.top) / (rect.height + innerHeight * 0.3));
      wanted = Math.round(p * (total - 1));
      if (!wasNear) pump();
      draw();
    });
  });

  if (scrollTasks.length) {
    addEventListener('scroll', queueScroll, { passive: true });
    addEventListener('resize', queueScroll);
    queueScroll();
  }

  /* ---------- coupon codes ---------- */
  document.querySelectorAll('.madar-copy-code').forEach(button => button.addEventListener('click', async () => {
    const label = button.querySelector('em');
    const status = document.getElementById('madar-copy-status');
    const original = t('انسخ الكود', 'Copy code');
    try {
      await Promise.race([navigator.clipboard.writeText(button.dataset.code),
        new Promise((_, reject) => setTimeout(() => reject(new Error('clipboard unavailable')), 1500))]);
      label.textContent = t('تم النسخ', 'Copied');
      status.textContent = `${t('تم نسخ الكود', 'Code copied:')} ${button.dataset.code}`;
      setTimeout(() => { label.textContent = original; }, 2200);
    } catch {
      label.textContent = `${t('اكتب الكود:', 'Type the code:')} ${button.dataset.code}`;
      status.textContent = label.textContent;
    }
  }));

  /* ---------- phones: filters start closed so the watches are in view ---------- */
  document.querySelectorAll('.block.product-filters').forEach((filters) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mz-filter-toggle';
    button.textContent = ar ? 'تصفية الساعات' : 'Filter watches';
    button.setAttribute('aria-expanded', 'false');
    filters.before(button);
    button.addEventListener('click', () => button.setAttribute('aria-expanded', String(filters.classList.toggle('is-open'))));
  });

  /* ---------- floating concierge ---------- */
  // The launcher steps aside whenever a buying or form control is underneath it.
  const widget = document.querySelector('.madar-help-widget');
  if (widget) {
    const launcher = widget.querySelector('.madar-help-launcher');
    const controls = 'button, input, select, textarea, a.button-1, a.button-2, a.mz-button, [role="button"]';
    let queued = false;
    const yieldToControls = () => {
      queued = false;
      const help = widget.querySelector('.madar-help-panel');
      const mine = launcher.getBoundingClientRect();
      const covering = (!help || help.hidden) && [...document.querySelectorAll(controls)].some(el => {
        if (widget.contains(el)) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.right > mine.left - 4 && r.left < mine.right + 4 && r.bottom > mine.top - 4 && r.top < mine.bottom + 4;
      });
      widget.classList.toggle('is-yielding', covering);
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(yieldToControls); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    addEventListener('load', queue);
    new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden'] });
    queue();
  }

  const open = document.getElementById('madar-help-open');
  const panel = document.getElementById('madar-help-panel');
  const close = document.getElementById('madar-help-close');
  if (open && panel && close) {
    const toggle = show => {
      panel.hidden = !show;
      open.setAttribute('aria-expanded', String(show));
      if (show) document.getElementById('madar-help-query').focus();
      else {
        panel.dispatchEvent(new Event('madar:close'));
        open.focus();
      }
    };
    open.addEventListener('click', () => toggle(panel.hidden));
    close.addEventListener('click', () => toggle(false));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) {
        event.preventDefault();
        toggle(false);
      }
    });
  }

  /* ---------- reviews disclosure ---------- */
  const review = document.querySelector('.mv-review-disclosure');
  if (review) {
    const reveal = () => { if (['#addreview', '#review-form'].includes(location.hash)) review.open = true; };
    reveal();
    addEventListener('hashchange', reveal);
    document.querySelectorAll('a[href="#addreview"]').forEach(a => a.addEventListener('click', () => { review.open = true; }));
    if (review.querySelector('.field-validation-error,.validation-summary-errors')) review.open = true;
  }

  /* ---------- progressive order guidance ---------- */
  const cart = document.querySelector('.shopping-cart-page');
  const checkout = document.querySelector('.checkout-page');
  const completed = checkout && (checkout.classList.contains('order-completed') || checkout.querySelector('.order-completed'));
  const note = (parent, title, text) => {
    if (!parent) return;
    const box = document.createElement('aside');
    box.className = 'madar-journey-note';
    const heading = document.createElement('strong'), body = document.createElement('p');
    heading.textContent = title;
    body.textContent = text;
    box.append(heading, body);
    parent.append(box);
  };
  if (cart || checkout) {
    const nav = document.createElement('nav');
    nav.className = 'madar-journey';
    nav.setAttribute('aria-label', t('مراحل الطلب', 'Order progress'));
    const list = document.createElement('ol');
    [t('السلة', 'Cart'), t('التوصيل والدفع', 'Delivery & payment'), t('التأكيد', 'Confirmation')].forEach((label, i) => {
      const item = document.createElement('li');
      if (i === (cart ? 0 : completed ? 2 : 1)) item.setAttribute('aria-current', 'step');
      const number = document.createElement('span');
      number.textContent = String(i + 1);
      item.append(number, document.createTextNode(label));
      list.append(item);
    });
    nav.append(list);
    (cart || checkout).prepend(nav);
  }
  if (cart) {
    const empty = cart.querySelector('.no-data');
    if (empty) {
      const link = document.createElement('a');
      link.href = '/#madar-categories';
      link.className = 'mz-button';
      link.textContent = t('تصفّح الساعات', 'Browse watches');
      empty.append(document.createElement('br'), link);
    }
    note(cart.querySelector('.totals'), t('الخطوة التالية: التوصيل والدفع', 'Next: delivery and payment'),
      t('راجع الساعات والكميات ثم أدخل عنوانك. الدفع تجريبي ولا يتطلب أموالًا حقيقية.', 'Check your watches and quantities, then add your address. Payment is a demo; no real money is needed.'));
  }
  if (completed) {
    note(checkout.querySelector('.page-title'), t('تم تسجيل طلبك التجريبي', 'Your demo order is recorded'),
      t('افتح تفاصيل الطلب لمراجعة حالة الدفع. طلب كليك يبقى غير مدفوع حتى المراجعة اليدوية.', 'Open the order details to check its payment status. CliQ orders stay unpaid until a manual review.'));
  }
  if (checkout && !completed) {
    note(checkout.querySelector('.page-title'), t('طلب تجريبي، بخطوات واضحة', 'A demo order, one step at a time'),
      t('العنوان، ثم التوصيل، ثم كليك أو PayPal التجريبي. راجع الإجمالي قبل التأكيد. لن يُسحب أي مبلغ.', 'Address, delivery, then demo CliQ or PayPal. Review the total before confirming. No money will be charged.'));
    const steps = checkout.querySelector('.opc');
    if (steps) {
      const sync = () => steps.querySelectorAll('.tab-section').forEach(section => {
        const title = section.querySelector('.step-title'), active = section.classList.contains('active');
        if (!title) return;
        title.setAttribute('aria-expanded', String(active));
        title.tabIndex = section.classList.contains('allow') ? 0 : -1;
        title.setAttribute('role', 'button');
        title.setAttribute('aria-disabled', String(!section.classList.contains('allow')));
        if (active) {
          title.setAttribute('aria-current', 'step');
          document.querySelectorAll('.madar-journey li').forEach((item, index) => {
            if (index === (section.id === 'opc-confirm_order' ? 2 : 1)) item.setAttribute('aria-current', 'step');
            else item.removeAttribute('aria-current');
          });
        } else title.removeAttribute('aria-current');
      });
      steps.addEventListener('keydown', event => {
        if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.allow .step-title')) {
          event.preventDefault();
          event.target.click();
        }
      });
      sync();
      new MutationObserver(sync).observe(steps, { subtree: true, attributes: true, attributeFilter: ['class'] });
    }
  }
})();
