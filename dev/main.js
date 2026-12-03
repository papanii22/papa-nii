// Papa Nii website script

// Footer year
document.querySelectorAll('[data-year]').forEach(function (el) {
  el.textContent = new Date().getFullYear();
});

// Fallback page fade for browsers without cross-page view transitions (e.g. Firefox).
(function () {
  var nativeTransitions = 'onpagereveal' in window;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (nativeTransitions || reduceMotion) return;

  document.documentElement.classList.add('js-fade');

  document.addEventListener('click', function (e) {
    var link = e.target.closest('a');
    if (!link) return;
    var url = new URL(link.href, location.href);
    var samePage = url.pathname === location.pathname;
    var internal = url.origin === location.origin && /\.html$|\/$/.test(url.pathname);
    if (!internal || samePage || link.target === '_blank' ||
        e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

    e.preventDefault();
    document.documentElement.classList.add('is-leaving');
    setTimeout(function () { location.href = link.href; }, 240);
  });

  // Coming back with the browser's Back button: show the page again.
  window.addEventListener('pageshow', function () {
    document.documentElement.classList.remove('is-leaving');
  });
})();
