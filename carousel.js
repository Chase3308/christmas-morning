(function () {
  var track = document.getElementById('carTrack');
  if (!track) return;
  var box = document.getElementById('carouselBox');
  var slides = track.children.length;
  var dots = Array.prototype.slice.call(document.querySelectorAll('.car-dot'));
  var idx = 0, x0 = null;
  function go(n) {
    idx = (n + slides) % slides;
    track.style.transform = 'translateX(' + (-idx * 100) + '%)';
    dots.forEach(function (d, i) { d.classList.toggle('active', i === idx); });
  }
  document.getElementById('carPrev').addEventListener('click', function () { go(idx - 1); });
  document.getElementById('carNext').addEventListener('click', function () { go(idx + 1); });
  dots.forEach(function (d, i) { d.addEventListener('click', function () { go(i); }); });
  box.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { go(idx - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { go(idx + 1); e.preventDefault(); }
  });
  track.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  track.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) go(idx + (dx < 0 ? 1 : -1));
    x0 = null;
  });
  go(0);
})();
