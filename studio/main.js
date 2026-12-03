// <papa nii/> studio
{
  const WHATSAPP = '233240255272';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);

  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

  // ---- Photos: a frame with data-src shows its image once the file exists.
  const loadFrame = (fr, done) => {
    const img = new Image();
    img.alt = fr.dataset.alt || '';
    img.decoding = 'async';
    img.onload = () => { fr.prepend(img); fr.classList.add('loaded'); if (done) done(); };
    img.onerror = () => { if (done) done(); };
    img.src = fr.dataset.src;
  };

  // Hero still (outside any gallery)
  document.querySelectorAll('.frame[data-src]').forEach(fr => { if (!fr.closest('.gallery')) loadFrame(fr); });

  // Galleries: a tile whose file is missing is removed; an empty gallery shows a short message instead.
  document.querySelectorAll('.gallery').forEach(gallery => {
    const shots = [...gallery.querySelectorAll('.shot')];
    let pending = shots.length;
    const settle = () => {
      if (--pending > 0) return;
      const live = shots.filter(s => !s.classList.contains('is-missing'));
      const filters = document.querySelector('.filters');
      if (!live.length) {
        gallery.hidden = true;
        const empty = gallery.nextElementSibling;
        if (empty && empty.classList.contains('gallery-empty')) empty.hidden = false;
        if (filters) filters.hidden = true;
        return;
      }
      // Only offer filters for the kinds of work that actually exist.
      if (filters) {
        const types = new Set(live.map(s => s.dataset.type));
        if (types.size < 2) filters.hidden = true;
        filters.querySelectorAll('button[data-filter]').forEach(b => {
          if (b.dataset.filter !== 'all' && !types.has(b.dataset.filter)) b.hidden = true;
        });
      }
    };
    shots.forEach(shot => {
      const fr = shot.querySelector('.frame[data-src]');
      if (!fr) { settle(); return; }
      loadFrame(fr, () => {
        if (!fr.classList.contains('loaded')) { shot.classList.add('is-missing'); shot.hidden = true; }
        settle();
      });
    });
  });

  // ---- Showreel: muted autoplay video, skipped for "reduce motion" and "data saver" users.
  if (!reduce && !saveData) {
    document.querySelectorAll('.frame[data-video]').forEach(fr => {
      const v = document.createElement('video');
      Object.assign(v, { muted: true, loop: true, autoplay: true, playsInline: true });
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.oncanplay = () => { if (!v.isConnected) fr.append(v); fr.classList.add('loaded'); v.play().catch(() => {}); };
      v.src = fr.dataset.video;
    });
  }

  // ---- Running timecode on the hero (stays still for "reduce motion" users)
  const tc = document.querySelector('[data-timecode]');
  if (tc && !reduce) {
    const start = performance.now();
    const pad = n => String(n).padStart(2, '0');
    const tick = () => {
      const t = (performance.now() - start) / 1000;
      const f = Math.floor((t % 1) * 24);
      tc.textContent = `${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(Math.floor(t) % 60)}:${pad(f)}`;
      requestAnimationFrame(tick);
    };
    tick();
  }

  // ---- Gallery filters
  const filterButtons = document.querySelectorAll('.filters button');
  filterButtons.forEach(btn => btn.addEventListener('click', () => {
    filterButtons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    const want = btn.dataset.filter;
    document.querySelectorAll('.gallery .shot').forEach(s => {
      s.hidden = s.classList.contains('is-missing') || (want !== 'all' && s.dataset.type !== want);
    });
  }));

  // ---- Lightbox for photos
  const lb = document.querySelector('.lightbox');
  if (lb) {
    const lbImg = new Image();
    lb.prepend(lbImg);
    const lbCap = lb.querySelector('p');
    const closeBtn = lb.querySelector('.lb-close'), prevBtn = lb.querySelector('.lb-prev'), nextBtn = lb.querySelector('.lb-next');
    let list = [], idx = 0, lastFocus = null;
    const show = i => {
      idx = (i + list.length) % list.length;
      const s = list[idx];
      lbImg.src = s.dataset.full; lbImg.alt = s.dataset.title || '';
      lbCap.textContent = s.dataset.title || '';
    };
    const open = s => {
      list = [...document.querySelectorAll('.gallery .shot[data-type="photo"]:not([hidden])')]
        .filter(x => x.querySelector('.frame.loaded'));
      if (!list.includes(s)) return;
      prevBtn.hidden = nextBtn.hidden = list.length < 2;
      lastFocus = s; show(list.indexOf(s));
      lb.classList.add('open');
      document.documentElement.style.overflow = 'hidden';
      closeBtn.focus();
    };
    const close = () => {
      lb.classList.remove('open');
      document.documentElement.style.overflow = '';
      if (lastFocus) lastFocus.focus();
    };
    document.querySelectorAll('.gallery .shot[data-type="photo"]').forEach(s => s.addEventListener('click', () => open(s)));
    closeBtn.addEventListener('click', close);
    prevBtn.addEventListener('click', () => show(idx - 1));
    nextBtn.addEventListener('click', () => show(idx + 1));
    lb.addEventListener('click', e => { if (e.target === lb) close(); });
    lb.addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(idx - 1);
      else if (e.key === 'ArrowRight') show(idx + 1);
      else if (e.key === 'Tab') {
        // Keep keyboard focus inside the viewer while it is open
        const btns = [closeBtn, prevBtn, nextBtn].filter(b => !b.hidden);
        const i = btns.indexOf(document.activeElement);
        e.preventDefault();
        btns[(i + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].focus();
      }
    });
  }

  // ---- Pre-select a service when arriving from a package (book.html?pkg=event)
  const sel = document.getElementById('service');
  if (sel) {
    const want = new URLSearchParams(location.search).get('pkg');
    if (want) [...sel.options].forEach(o => { if (o.dataset.key === want) sel.value = o.value; });
  }

  // ---- Booking form -> email (FormSubmit) + WhatsApp message
  // The request is emailed first; the WhatsApp button is shown either way, so a failed email never loses a booking.
  const EMAIL_ENDPOINT = 'https://formsubmit.co/ajax/papanii.dev@gmail.com';
  const sendEmail = async payload => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const r = await fetch(EMAIL_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal
      });
      const data = await r.json().catch(() => ({}));
      return r.ok && String(data.success) === 'true';
    } catch (_) {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  const form = document.getElementById('book-form');
  if (form) {
    const date = form.querySelector('#date');
    if (date) date.min = new Date().toISOString().slice(0, 10);
    const submitBtn = form.querySelector('button[type="submit"]');
    const submitLabel = submitBtn.textContent;
    let sending = false;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (sending) return;
      const v = id => form.querySelector('#' + id).value.trim();
      const err = form.querySelector('.err');
      if (!v('name') || !v('phone') || !v('service')) {
        err.textContent = 'Please add your name, phone number and the service you need.';
        err.classList.add('show');
        return;
      }
      err.classList.remove('show');
      const when = v('date') ? new Date(v('date') + 'T12:00').toDateString() : '';
      const lines = [
        'Hi Papa Nii, I would like to book a shoot.',
        '',
        `Name: ${v('name')}`,
        `Phone: ${v('phone')}`,
        `Service: ${v('service')}`,
        when ? `Date: ${when}` : '',
        v('location') ? `Location: ${v('location')}` : '',
        v('details') ? `Details: ${v('details')}` : ''
      ].filter((l, i) => l || i === 1);
      const msg = lines.join('\n');

      sending = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending…';
      const emailed = await sendEmail({
        _subject: `Shoot booking: ${v('name')} (${v('service')})`,
        _template: 'table',
        _honey: v('hp'),
        'Name': v('name'),
        'Phone / WhatsApp': v('phone'),
        'Service': v('service'),
        'Date': when || '-',
        'Location': v('location') || '-',
        'Details': v('details') || '-'
      });
      sending = false;
      submitBtn.disabled = false;
      submitBtn.textContent = submitLabel;

      const sent = form.querySelector('.sent');
      sent.querySelector('.status').textContent = emailed
        ? '✓ Your request has been emailed to me. For a faster reply, send it on WhatsApp too.'
        : 'I couldn\'t email your request just now (it may be your connection). Please send it on WhatsApp instead: it\'s ready below.';
      sent.querySelector('pre').textContent = msg;
      sent.querySelector('a').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
      sent.classList.add('show');
      sent.querySelector('a').focus();
    });
  }

  // ---- Fallback "fade to black" for browsers without cross-page view transitions
  const native = 'onpagereveal' in window;
  if (!native && !reduce) {
    document.documentElement.classList.add('js-fade');
    document.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname === location.pathname || !/\.html$|\/$/.test(u.pathname)) return;
      e.preventDefault();
      document.documentElement.classList.add('is-leaving');
      setTimeout(() => { location.href = a.href; }, 300);
    });
    addEventListener('pageshow', () => document.documentElement.classList.remove('is-leaving'));
  }
}
