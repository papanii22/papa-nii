// Project brief (start.html): emails the answers to Papa Nii through FormSubmit,
// then shows a summary with a button that sends the same brief on WhatsApp.
// If the email can't be sent (no connection, FormSubmit down or not yet activated), the WhatsApp option still works.
(function () {
  var form = document.getElementById('brief-form');
  if (!form) return;

  var WHATSAPP = '233240255272';
  var ENDPOINT = 'https://formsubmit.co/ajax/papanii.dev@gmail.com';

  var done = document.getElementById('brief-done');
  var err = form.querySelector('.form-err');
  var submitBtn = form.querySelector('button[type="submit"]');
  var submitLabel = submitBtn.textContent;
  var sending = false;

  var val = function (name) { var el = form.elements[name]; return el && el.value ? el.value.trim() : ''; };
  var checked = function (name) {
    return Array.prototype.map.call(form.querySelectorAll('input[name="' + name + '"]:checked'), function (i) { return i.value; });
  };

  // Arriving from a price card (start.html?service=business): pre-select that service.
  var want = new URLSearchParams(location.search).get('service');
  if (want) {
    Array.prototype.forEach.call(form.elements.service.options, function (o) { if (o.dataset.key === want) o.selected = true; });
  }

  // Clear a field's error mark as soon as it is edited.
  form.addEventListener('input', function (e) { e.target.removeAttribute('aria-invalid'); });
  form.addEventListener('change', function (e) { e.target.removeAttribute('aria-invalid'); });

  var validate = function () {
    var problems = [];
    var bad = function (name, text) { problems.push({ el: form.elements[name], text: text }); };
    if (!val('name')) bad('name', 'your name');
    if (val('phone').replace(/\D/g, '').length < 9) bad('phone', 'a phone or WhatsApp number');
    if (val('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email'))) bad('email', 'a valid email (or leave it empty)');
    if (!val('service')) bad('service', 'the service you need');
    if (!val('about')) bad('about', 'what your business does and who your customers are');
    form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
    problems.forEach(function (p) { p.el.setAttribute('aria-invalid', 'true'); });
    if (problems.length) {
      err.textContent = 'Please add ' + problems.map(function (p) { return p.text; }).join(', ') + '.';
      err.hidden = false;
      problems[0].el.focus();
      return false;
    }
    err.hidden = true;
    return true;
  };

  // The answers, grouped the same way as the form.
  var collect = function () {
    return [
      ['About me', [
        ['Name', val('name')],
        ['Phone / WhatsApp', val('phone')],
        ['Email', val('email')],
        ['Business or brand', val('brand')]
      ]],
      ['The project', [
        ['Service needed', val('service')],
        ['Main goal', checked('goal').join(', ')],
        ['The business and its customers', val('about')],
        ['Features', checked('features').join(', ')],
        ['Pages in mind', val('pages')]
      ]],
      ['What I already have', [
        ['Already have', checked('have').join(', ')],
        ['A website I like', val('like_url')],
        ['What I like about it', val('like_why')]
      ]],
      ['Budget & timing', [
        ['Budget', val('budget')],
        ['When I need it', val('deadline')],
        ['Anything else', val('extra')]
      ]]
    ];
  };

  // Plain text for the summary and WhatsApp (bold section titles on WhatsApp only).
  var asText = function (sections, bold) {
    var out = ['Hi Papa Nii, here is my project brief from your website.'];
    sections.forEach(function (s) {
      var rows = s[1].filter(function (r) { return r[1]; });
      if (!rows.length) return;
      out.push('', bold ? '*' + s[0] + '*' : s[0].toUpperCase());
      rows.forEach(function (r) { out.push(r[0] + ': ' + r[1]); });
    });
    return out.join('\n');
  };

  var sendEmail = function (sections) {
    var payload = {
      _subject: 'Project brief: ' + val('name') + ' (' + val('service') + ')',
      _template: 'table',
      _honey: val('_honey')
    };
    if (val('email')) payload._replyto = val('email');
    sections.forEach(function (s) { s[1].forEach(function (r) { payload[r[0]] = r[1] || '-'; }); });

    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 15000);
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return r.ok && String(d.success) === 'true'; }); })
      .catch(function () { return false; })
      .then(function (ok) { clearTimeout(timer); return ok; });
  };

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending || !validate()) return;
    sending = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';

    var sections = collect();
    sendEmail(sections).then(function (emailed) {
      done.querySelector('.status').textContent = emailed
        ? '✓ Your brief has been emailed to me. For a faster reply, send it on WhatsApp too.'
        : 'I couldn\'t email your brief just now (it may be your connection). Please send it on WhatsApp instead: your answers are ready below.';
      done.querySelector('pre').textContent = asText(sections, false);
      document.getElementById('brief-wa').href = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(asText(sections, true));

      form.hidden = true;
      done.hidden = false;
      done.querySelector('h2').focus({ preventScroll: true });
      done.scrollIntoView({ block: 'start' });

      sending = false;
      submitBtn.disabled = false;
      submitBtn.textContent = submitLabel;
    });
  });

  // Back to the form to change something (sending again emails the new version).
  document.getElementById('brief-edit').addEventListener('click', function () {
    done.hidden = true;
    form.hidden = false;
    form.elements.name.focus();
  });
})();
