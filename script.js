// Reveal the "On Vinyl" section only when Chase's real photos exist in /assets.
(function () {
  var sec = document.getElementById('photos');
  if (!sec) return;
  var imgs = sec.querySelectorAll('img[data-photo]');
  imgs.forEach(function (img) {
    var url = img.getAttribute('data-src');
    var probe = new Image();
    probe.onload = function () { img.src = url; sec.hidden = false; };
    probe.src = url;
  });
})();
