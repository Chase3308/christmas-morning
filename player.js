(function () {
  var tracks = [
    { base: '01-christmas-day-in-the-morning', parts: 5, title: 'Christmas Day In the Morning', side: 'A' },
    { base: '02-wexford-carol', parts: 6, title: 'Wexford Carol', side: 'A' },
    { base: '03-welcome-to-our-world', parts: 5, title: 'Welcome to Our World', side: 'A' },
    { base: '04-ill-be-home-for-christmas', parts: 5, title: "I'll Be Home For Christmas", side: 'B' },
    { base: '05-christmas-song', parts: 4, title: 'Christmas Song', side: 'B' },
    { base: '06-silver-bells', parts: 4, title: 'Silver Bells', side: 'B' }
  ];
  // The 320 kbps masters are stored as byte segments (audio/parts/NAME.partNN) and rejoined in the browser.
  var cache = {};
  var loadToken = 0;
  var pending = Promise.resolve();
  function fetchTrack(i) {
    if (cache[i]) return Promise.resolve(cache[i]);
    var t = tracks[i], urls = [];
    for (var k = 0; k < t.parts; k++) urls.push('audio/parts/' + t.base + '.part' + (k < 10 ? '0' : '') + k);
    return Promise.all(urls.map(function (u) {
      return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.arrayBuffer(); });
    })).then(function (bufs) {
      cache[i] = URL.createObjectURL(new Blob(bufs, { type: 'audio/mpeg' }));
      return cache[i];
    });
  }
  var audio = document.getElementById('audio');
  if (!audio) return;
  var disc = document.getElementById('discFlip');
  var flipBtn = document.getElementById('flipBtn');
  var playBtn = document.getElementById('playBtn');
  var seek = document.getElementById('seek');
  var vol = document.getElementById('vol');
  var muteBtn = document.getElementById('muteBtn');
  var endSide = document.getElementById('endSide');
  var endMsg = document.getElementById('endMsg');
  var endFlipBtn = document.getElementById('endFlipBtn');
  var btns = Array.prototype.slice.call(document.querySelectorAll('.ptrack'));
  var sides = { A: document.querySelector('.side-a'), B: document.querySelector('.side-b') };

  var current = 0;      // loaded track
  var viewSide = 'A';   // side the record is showing
  var seeking = false;

  function fmt(s) { if (!isFinite(s)) return '0:00'; s = Math.floor(s); var m = Math.floor(s / 60); var r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function sideOf(i) { return tracks[i].side; }

  function setViewSide(side) {
    viewSide = side;
    disc.classList.toggle('flipped', side === 'B');
    flipBtn.innerHTML = side === 'A' ? 'Flip Record &rarr; Side B' : 'Flip Record &rarr; Side A';
    sides.A.classList.toggle('active', side === 'A');
    sides.B.classList.toggle('active', side === 'B');
  }

  function render() {
    var playing = !audio.paused && !audio.ended;
    btns.forEach(function (b) {
      var i = +b.getAttribute('data-i');
      b.classList.toggle('current', i === current);
      b.classList.toggle('paused', i === current && !playing);
    });
    disc.classList.toggle('playing', playing);
    playBtn.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
    playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    document.getElementById('nowSide').textContent = 'Side ' + sideOf(current);
    document.getElementById('nowNum').textContent = (current < 9 ? '0' : '') + (current + 1);
    document.getElementById('nowTitle').textContent = tracks[current].title;
  }

  function load(i) {
    current = i;
    var token = ++loadToken;
    seek.value = 0;
    document.getElementById('curTime').textContent = '0:00';
    pending = fetchTrack(i).then(function (url) {
      if (token !== loadToken) return;
      audio.src = url;
      audio.load();
    }).catch(function (e) { console.error(e); });
    return pending;
  }

  function playTrack(i) {
    endSide.hidden = true;
    var pr = (i !== current || !audio.src) ? load(i) : pending;
    if (sideOf(i) !== viewSide) setViewSide(sideOf(i));
    pr.then(function () { var p = audio.play(); if (p && p.catch) p.catch(function () {}); render(); });
    render();
  }

  function toggle() {
    endSide.hidden = true;
    var pr = !audio.src ? load(current) : pending;
    if (audio.paused) {
      if (sideOf(current) !== viewSide) setViewSide(sideOf(current));
      pr.then(function () { var p = audio.play(); if (p && p.catch) p.catch(function () {}); });
    } else audio.pause();
  }

  btns.forEach(function (b) { b.addEventListener('click', function () { playTrack(+b.getAttribute('data-i')); }); });

  // Flip: turns the record over and cues the first track of the newly shown side (does not auto-play).
  function flip(autoplay) {
    var target = viewSide === 'A' ? 'B' : 'A';
    setViewSide(target);
    endSide.hidden = true;
    if (!audio.paused) audio.pause();
    var first = target === 'A' ? 0 : 3;
    if (sideOf(current) !== target) load(first);
    render();
    if (autoplay) playTrack(first);
  }
  flipBtn.addEventListener('click', function () { flip(false); });
  disc.addEventListener('click', function () { flip(false); });
  endFlipBtn.addEventListener('click', function () {
    if (viewSide === 'A') { setViewSide('B'); playTrack(3); }
    else { setViewSide('A'); playTrack(0); }
    endSide.hidden = true;
  });

  playBtn.addEventListener('click', toggle);
  document.getElementById('prevBtn').addEventListener('click', function () {
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    var wasPlaying = !audio.paused;
    var i = Math.max(0, current - 1);
    if (wasPlaying) playTrack(i); else { load(i); setViewSide(sideOf(i)); render(); }
  });
  document.getElementById('nextBtn').addEventListener('click', function () {
    var wasPlaying = !audio.paused;
    var i = Math.min(tracks.length - 1, current + 1);
    if (wasPlaying) playTrack(i); else { load(i); setViewSide(sideOf(i)); render(); }
  });

  seek.addEventListener('input', function () { seeking = true; if (audio.duration) document.getElementById('curTime').textContent = fmt(seek.value / 1000 * audio.duration); });
  seek.addEventListener('change', function () { if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration; seeking = false; });

  vol.addEventListener('input', function () { audio.volume = +vol.value; audio.muted = false; muteBtn.innerHTML = audio.volume === 0 ? '&#128263;' : '&#128266;'; });
  muteBtn.addEventListener('click', function () { audio.muted = !audio.muted; muteBtn.innerHTML = audio.muted ? '&#128263;' : '&#128266;'; });

  audio.addEventListener('timeupdate', function () {
    if (!seeking && audio.duration) seek.value = Math.round(audio.currentTime / audio.duration * 1000);
    document.getElementById('curTime').textContent = fmt(audio.currentTime);
  });
  audio.addEventListener('loadedmetadata', function () { document.getElementById('totTime').textContent = fmt(audio.duration); });
  audio.addEventListener('play', render);
  audio.addEventListener('pause', render);

  audio.addEventListener('ended', function () {
    if (current === 2) {
      endMsg.textContent = 'End of Side A. Flip the record for Side B.';
      endFlipBtn.innerHTML = 'Flip &amp; Play Side B &rarr;';
      endSide.hidden = false;
      render();
    } else if (current === 5) {
      endMsg.textContent = 'End of Side B. Merry Christmas from our home to yours.';
      endFlipBtn.innerHTML = '&larr; Flip Back &amp; Play Side A';
      endSide.hidden = false;
      render();
    } else {
      playTrack(current + 1);
    }
  });

  load(0);
  setViewSide('A');
  render();
})();
