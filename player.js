(function () {
  var tracks = [
    { base: '01-christmas-day-in-the-morning', parts: 5, title: 'Christmas Day In the Morning', side: 'A', film: 'track-01-christmas-day-in-the-morning.mp4' },
    { base: '02-wexford-carol', parts: 6, title: 'Wexford Carol', side: 'A', film: 'track-02-wexford-carol.mp4' },
    { base: '03-welcome-to-our-world', parts: 5, title: 'Welcome to Our World', side: 'A', film: 'track-03-welcome-to-our-world.mp4' },
    { base: '04-ill-be-home-for-christmas', parts: 5, title: "I'll Be Home For Christmas", side: 'B', film: 'track-04-ill-be-home-for-christmas.mp4' },
    { base: '05-christmas-song', parts: 4, title: 'Christmas Song', side: 'B', film: 'track-05-the-christmas-song.mp4' },
    { base: '06-silver-bells', parts: 4, title: 'Silver Bells', side: 'B', film: 'track-06-silver-bells.mp4' }
  ];
  // Studio films: 720p H.264 MP4s hosted as GitHub Release assets (the 302 redirect is followed by <video>).
  var FILM_BASE = 'https://github.com/Chase3308/christmas-morning/releases/download/v1.0-video/';
  // Frame-lock offsets (seconds): film time = master (record) time + OFFSETS[i]. Measured against the WAV masters.
  var OFFSETS = [-0.08331, 0, 0, 0.01438, 0.00719, -0.04162];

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
  var film = document.getElementById('film');
  if (!audio) return;
  var filmStage = document.getElementById('filmStage');
  var filmMsg = document.getElementById('filmMsg');
  var playerEl = document.getElementById('player');
  var disc = document.getElementById('discFlip');
  var flipBtn = document.getElementById('flipBtn');
  var playBtn = document.getElementById('playBtn');
  var seek = document.getElementById('seek');
  var vol = document.getElementById('vol');
  var muteBtn = document.getElementById('muteBtn');
  var endSide = document.getElementById('endSide');
  var endMsg = document.getElementById('endMsg');
  var endFlipBtn = document.getElementById('endFlipBtn');
  var modeBtns = Array.prototype.slice.call(document.querySelectorAll('.mode-btn'));
  var btns = Array.prototype.slice.call(document.querySelectorAll('.ptrack'));
  var sides = { A: document.querySelector('.side-a'), B: document.querySelector('.side-b') };

  var mode = 'record';            // 'record' (vinyl + master audio) or 'film' (studio video)
  var loadedIdx = { record: -1, film: -1 };
  var current = 0;      // loaded track
  var viewSide = 'A';   // side the record is showing
  var seeking = false;

  function media() { return mode === 'film' ? film : audio; }
  function fmt(s) { if (!isFinite(s)) return '0:00'; s = Math.floor(s); var m = Math.floor(s / 60); var r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function sideOf(i) { return tracks[i].side; }
  function tryPlay(el) { var p = el.play(); if (p && p.catch) p.catch(function () {}); }

  function setViewSide(side) {
    viewSide = side;
    disc.classList.toggle('flipped', side === 'B');
    flipBtn.innerHTML = side === 'A' ? 'Flip Record &rarr; Side B' : 'Flip Record &rarr; Side A';
    sides.A.classList.toggle('active', side === 'A');
    sides.B.classList.toggle('active', side === 'B');
  }

  function render() {
    var m = media();
    var playing = !m.paused && !m.ended;
    btns.forEach(function (b) {
      var i = +b.getAttribute('data-i');
      b.classList.toggle('current', i === current);
      b.classList.toggle('paused', i === current && !playing);
    });
    disc.classList.toggle('playing', mode === 'record' && playing);
    playBtn.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
    playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    document.getElementById('nowSide').textContent = 'Side ' + sideOf(current);
    document.getElementById('nowNum').textContent = (current < 9 ? '0' : '') + (current + 1);
    document.getElementById('nowTitle').textContent = tracks[current].title;
  }

  // Resolves once the element knows its duration (or has failed); never rejects.
  function ready(el) {
    return new Promise(function (resolve) {
      if (el.readyState >= 1) return resolve();
      function done() { el.removeEventListener('loadedmetadata', done); el.removeEventListener('error', done); resolve(); }
      el.addEventListener('loadedmetadata', done);
      el.addEventListener('error', done);
    });
  }

  function loadFilm(i) {
    filmMsg.hidden = true;
    film.src = FILM_BASE + tracks[i].film;
    film.load();
    loadedIdx.film = i;
    return ready(film);
  }

  function loadRecord(i) {
    var token = loadToken;
    return fetchTrack(i).then(function (url) {
      if (token !== loadToken) return;
      audio.src = url;
      audio.load();
      loadedIdx.record = i;
      return ready(audio);
    }).catch(function (e) { console.error(e); });
  }

  function load(i) {
    current = i;
    ++loadToken;
    seek.value = 0;
    document.getElementById('curTime').textContent = '0:00';
    pending = mode === 'film' ? loadFilm(i) : loadRecord(i);
    return pending;
  }

  function playTrack(i) {
    endSide.hidden = true;
    var pr = (i !== current || loadedIdx[mode] !== i) ? load(i) : pending;
    if (sideOf(i) !== viewSide) setViewSide(sideOf(i));
    pr.then(function () { tryPlay(media()); render(); });
    render();
  }

  function toggle() {
    endSide.hidden = true;
    var m = media();
    var pr = loadedIdx[mode] !== current ? load(current) : pending;
    if (m.paused) {
      if (sideOf(current) !== viewSide) setViewSide(sideOf(current));
      pr.then(function () { tryPlay(m); });
    } else m.pause();
  }

  btns.forEach(function (b) { b.addEventListener('click', function () { playTrack(+b.getAttribute('data-i')); }); });

  // Record / Film: carries position (through the frame-lock offset) and play state across.
  function setMode(next) {
    if (next === mode) return;
    var from = media();
    var wasPlaying = !from.paused && !from.ended;
    var t = from.currentTime || 0;
    from.pause();
    mode = next;
    var to = media();
    var target = Math.max(0, mode === 'film' ? t + OFFSETS[current] : t - OFFSETS[current]);
    playerEl.classList.toggle('film-mode', mode === 'film');
    filmStage.hidden = mode !== 'film';
    modeBtns.forEach(function (b) { var on = b.getAttribute('data-mode') === mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var eb = document.getElementById('modeEyebrow'), hd = document.getElementById('modeHeading');
    if (eb) eb.innerHTML = mode === 'film' ? 'The Film &nbsp;&bull;&nbsp; 720p Studio Session' : 'The Record &nbsp;&bull;&nbsp; 320 kbps Stereo';
    if (hd) hd.textContent = mode === 'film' ? 'Watch the Session' : 'Listen on Vinyl';
    var token = ++loadToken;
    pending = (loadedIdx[mode] === current ? ready(to) : (mode === 'film' ? loadFilm(current) : loadRecord(current)));
    pending.then(function () {
      if (token !== loadToken || mode !== next) return;
      if (to.readyState >= 1) { try { to.currentTime = target; } catch (e) {} }
      if (wasPlaying) tryPlay(to);
      syncTime();
      render();
    });
    render();
  }
  modeBtns.forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });

  // Flip: turns the record over and cues the first track of the newly shown side (does not auto-play).
  function flip(autoplay) {
    var target = viewSide === 'A' ? 'B' : 'A';
    setViewSide(target);
    endSide.hidden = true;
    var m = media();
    if (!m.paused) m.pause();
    var first = target === 'A' ? 0 : 3;
    if (sideOf(current) !== target) load(first);
    render();
    if (autoplay) playTrack(first);
  }
  flipBtn.addEventListener('click', function () { flip(false); });
  disc.addEventListener('click', function () { flip(false); });
  film.addEventListener('click', toggle);
  endFlipBtn.addEventListener('click', function () {
    if (viewSide === 'A') { setViewSide('B'); playTrack(3); }
    else { setViewSide('A'); playTrack(0); }
    endSide.hidden = true;
  });

  playBtn.addEventListener('click', toggle);
  document.getElementById('prevBtn').addEventListener('click', function () {
    var m = media();
    if (m.currentTime > 3) { m.currentTime = 0; return; }
    var wasPlaying = !m.paused;
    var i = Math.max(0, current - 1);
    if (wasPlaying) playTrack(i); else { load(i); setViewSide(sideOf(i)); render(); }
  });
  document.getElementById('nextBtn').addEventListener('click', function () {
    var wasPlaying = !media().paused;
    var i = Math.min(tracks.length - 1, current + 1);
    if (wasPlaying) playTrack(i); else { load(i); setViewSide(sideOf(i)); render(); }
  });

  seek.addEventListener('input', function () { var m = media(); if (m.duration) document.getElementById('curTime').textContent = fmt(seek.value / 1000 * m.duration); seeking = true; });
  seek.addEventListener('change', function () { var m = media(); if (m.duration) m.currentTime = seek.value / 1000 * m.duration; seeking = false; });

  function applyVolume() {
    audio.volume = film.volume = +vol.value;
    audio.muted = film.muted = false;
    muteBtn.innerHTML = audio.volume === 0 ? '&#128263;' : '&#128266;';
  }
  vol.addEventListener('input', applyVolume);
  muteBtn.addEventListener('click', function () { audio.muted = film.muted = !audio.muted; muteBtn.innerHTML = audio.muted ? '&#128263;' : '&#128266;'; });

  function syncTime() {
    var m = media();
    if (!seeking && m.duration) seek.value = Math.round(m.currentTime / m.duration * 1000);
    document.getElementById('curTime').textContent = fmt(m.currentTime);
    if (m.duration) document.getElementById('totTime').textContent = fmt(m.duration);
  }
  function onlyActive(el, fn) { return function (e) { if (el === media()) fn(e); }; }

  [audio, film].forEach(function (el) {
    el.addEventListener('timeupdate', onlyActive(el, syncTime));
    el.addEventListener('loadedmetadata', onlyActive(el, function () {
      document.getElementById('totTime').textContent = fmt(el.duration);
      if (el === film) filmMsg.hidden = true;
    }));
    el.addEventListener('play', onlyActive(el, render));
    el.addEventListener('pause', onlyActive(el, render));
    el.addEventListener('ended', onlyActive(el, onEnded));
  });
  // A missing or unplayable film shows a friendly note instead of a broken player.
  film.addEventListener('error', function () { if (mode === 'film') { filmMsg.hidden = false; render(); } });

  function onEnded() {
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
  }

  load(0);
  setViewSide('A');
  render();
})();
