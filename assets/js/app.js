(function () {
  'use strict';

  function initThemeToggle() {
    var toggle = document.getElementById('theme-toggle');
    if (!toggle) return;

    toggle.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      var next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('smartsleep-theme', next);
      } catch (e) {}
    });
  }

  function initMobileMenu() {
    var btn = document.getElementById('mobile-menu-btn');
    var drawer = document.getElementById('mobile-drawer');
    if (!btn || !drawer) return;

    function setOpen(open) {
      drawer.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    btn.addEventListener('click', function () {
      setOpen(drawer.hidden);
    });

    drawer.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !drawer.hidden) {
        setOpen(false);
      }
    });
  }

  function formatTime(totalMinutes) {
    var mins = ((totalMinutes % 1440) + 1440) % 1440;
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  function formatDuration(totalMinutes) {
    var h = Math.floor(totalMinutes / 60);
    var m = totalMinutes % 60;
    if (h === 0) return m + 'm';
    if (m === 0) return h + 'h';
    return h + 'h ' + m + 'm';
  }

  function initSleepCalculator() {
    var resultsEl = document.getElementById('cycle-results');
    var timeInput = document.getElementById('calc-time-input');
    var cycleInput = document.getElementById('cycle-len-input');
    var fallInput = document.getElementById('fall-asleep-input');
    if (!resultsEl || !timeInput || !cycleInput || !fallInput) return;

    var mode = 'bedtime';
    var modeButtons = document.querySelectorAll('[data-calc-mode]');
    var timeLabel = document.getElementById('calc-time-label');
    var cycleValEl = document.getElementById('cycle-len-val');
    var fallValEl = document.getElementById('fall-asleep-val');
    var tipEl = document.getElementById('calc-tip');
    var summaryEl = document.getElementById('calc-results-summary');
    var nowBtn = document.getElementById('calc-now-btn');

    function render() {
      var parts = (timeInput.value || '06:30').split(':');
      var baseMinutes = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
      if (Number.isNaN(baseMinutes)) baseMinutes = 390;

      var cycleLen = parseInt(cycleInput.value, 10) || 90;
      var fallLen = parseInt(fallInput.value, 10);
      if (Number.isNaN(fallLen)) fallLen = 15;

      cycleValEl.textContent = cycleLen + ' min';
      fallValEl.textContent = fallLen + ' min';

      if (fallLen > 0) {
        tipEl.innerHTML =
          'You need <strong>' +
          fallLen +
          ' minutes</strong> to fall asleep. We included that time when calculating your results.';
      } else {
        tipEl.textContent = 'Fall asleep buffer is set to 0 minutes.';
      }

      var formattedBase = formatTime(baseMinutes);
      if (mode === 'bedtime') {
        timeLabel.textContent = 'Target wake-up time';
        summaryEl.innerHTML =
          'To wake up refreshed at <strong>' +
          formattedBase +
          '</strong>, aim to go to bed at one of these times:';
      } else {
        timeLabel.textContent = 'Planned bedtime';
        summaryEl.innerHTML =
          'If you sleep at <strong>' +
          formattedBase +
          '</strong>, aim to wake up at one of these times:';
      }

      var cycles = [6, 5, 4, 3];
      var html = cycles
        .map(function (count) {
          var sleepOnly = count * cycleLen;
          var totalSpan = sleepOnly + fallLen;
          var targetMinutes = mode === 'bedtime' ? baseMinutes - totalSpan : baseMinutes + totalSpan;
          var isSuggested = count === 6 || count === 5;
          var badge = isSuggested ? 'Suggested' : 'Shorter rest';

          return (
            '<div class="cycle-card' +
            (isSuggested ? ' is-suggested' : '') +
            '">' +
            '<span class="cycle-badge">' +
            badge +
            '</span>' +
            '<div class="cycle-time">' +
            formatTime(targetMinutes) +
            '</div>' +
            '<div class="cycle-meta">' +
            '<span>' +
            count +
            ' sleep cycles</span>' +
            '<strong>' +
            formatDuration(totalSpan) +
            '</strong>' +
            '</div>' +
            '</div>'
          );
        })
        .join('');

      resultsEl.innerHTML = html;
    }

    modeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextMode = btn.getAttribute('data-calc-mode');
        if (nextMode === mode) return;
        mode = nextMode;
        modeButtons.forEach(function (b) {
          b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
        });
        if (mode === 'wakeup' && timeInput.value === '06:30') {
          timeInput.value = '22:30';
        } else if (mode === 'bedtime' && timeInput.value === '22:30') {
          timeInput.value = '06:30';
        }
        render();
      });
    });

    if (nowBtn) {
      nowBtn.addEventListener('click', function () {
        var now = new Date();
        timeInput.value =
          String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
        render();
      });
    }

    timeInput.addEventListener('input', render);
    cycleInput.addEventListener('input', render);
    fallInput.addEventListener('input', render);

    render();
  }

  function initSoundPlayer() {
    var list = document.getElementById('sound-list');
    if (!list) return;

    var audio = new Audio();
    var activeRow = null;
    var playIcon = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"></path></svg>';
    var pauseIcon = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"></path></svg>';

    function formatAudioTime(seconds) {
      if (!Number.isFinite(seconds)) return '0:00';
      var mins = Math.floor(seconds / 60);
      var secs = Math.floor(seconds % 60);
      return mins + ':' + String(secs).padStart(2, '0');
    }

    function resetRow(row) {
      if (!row) return;
      row.classList.remove('is-playing');
      var btn = row.querySelector('.play-btn');
      var timeEl = row.querySelector('.sound-time');
      if (btn) btn.innerHTML = playIcon;
      if (timeEl) timeEl.textContent = '0:00';
    }

    list.addEventListener('click', function (e) {
      var btn = e.target.closest('.play-btn');
      if (!btn) return;
      var row = btn.closest('.sound-row');
      var src = row && row.getAttribute('data-sound-src');
      if (!src) return;

      if (activeRow === row && !audio.paused) {
        audio.pause();
        row.classList.remove('is-playing');
        btn.innerHTML = playIcon;
        return;
      }

      if (activeRow && activeRow !== row) {
        resetRow(activeRow);
      }

      if (activeRow !== row) {
        audio.src = src;
      }

      activeRow = row;
      audio.play().then(function () {
        row.classList.add('is-playing');
        btn.innerHTML = pauseIcon;
      }).catch(function () {
        resetRow(row);
      });
    });

    audio.addEventListener('timeupdate', function () {
      if (!activeRow) return;
      var timeEl = activeRow.querySelector('.sound-time');
      if (timeEl) {
        timeEl.textContent = formatAudioTime(audio.currentTime);
      }
    });

    audio.addEventListener('ended', function () {
      resetRow(activeRow);
      activeRow = null;
    });
  }

  function initGalleryAndLightbox() {
    var tabButtons = document.querySelectorAll('[data-gallery-tab]');
    var phoneGallery = document.getElementById('gallery-phone');
    var foldableGallery = document.getElementById('gallery-foldable');

    if (tabButtons.length && phoneGallery && foldableGallery) {
      tabButtons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var target = btn.getAttribute('data-gallery-tab');
          tabButtons.forEach(function (b) {
            b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
          });
          phoneGallery.hidden = target !== 'phone';
          foldableGallery.hidden = target !== 'foldable';
        });
      });
    }

    var lightbox = document.getElementById('lightbox');
    var lbImg = document.getElementById('lightbox-img');
    var lbCaption = document.getElementById('lightbox-caption');
    var lbClose = document.getElementById('lightbox-close');
    if (!lightbox || !lbImg || !lbCaption || !lbClose) return;

    var lastFocused = null;

    function closeLightbox() {
      lightbox.hidden = true;
      lbImg.src = '';
      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus();
      }
    }

    document.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-lightbox-src]');
      if (!trigger) return;
      lastFocused = trigger;
      lbImg.src = trigger.getAttribute('data-lightbox-src');
      lbImg.alt = trigger.getAttribute('data-lightbox-title') || 'Smart Sleep screenshot';
      lbCaption.textContent = trigger.getAttribute('data-lightbox-title') || '';
      lightbox.hidden = false;
      lbClose.focus();
    });

    lbClose.addEventListener('click', closeLightbox);

    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !lightbox.hidden) {
        closeLightbox();
      }
    });
  }

  initThemeToggle();
  initMobileMenu();
  initSleepCalculator();
  initSoundPlayer();
  initGalleryAndLightbox();
})();
