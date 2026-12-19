(function () {
  const roots = Array.from(document.querySelectorAll('.vrail'))
  roots.forEach(root => {
    if (!root) return;
const track   = root.querySelector('.vrail__track');
  const prevBtn = root.querySelector('[data-dir="-1"]');
  const nextBtn = root.querySelector('[data-dir="1"]');
  const bar     = root.querySelector('.vrail__progress-bar');

  /* ---- helpers ---- */
  const cardStep = () => {
    const card = track.querySelector('.vcard');
    if (!card) return track.clientWidth * 0.8;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return card.getBoundingClientRect().width + gap;
  };

  const maxScroll = () => Math.max(0, track.scrollWidth - track.clientWidth);

  /* ---- arrows + progress ---- */
  function update() {
    const max = maxScroll();
    const x = track.scrollLeft;

    prevBtn.disabled = x <= 1;
    nextBtn.disabled = x >= max - 1;

    if (bar && track.scrollWidth > 0) {
      const size = Math.min(1, track.clientWidth / track.scrollWidth);
      bar.style.width = size * 100 + '%';
      bar.style.transform =
        'translateX(' + (max > 0 ? (x / max) * (100 / size - 100) : 0) + '%)';
    }
  }

  function pageStep() {
    const step = cardStep();
    const perView = Math.max(1, Math.round(track.clientWidth / step));
    return step * perView;                 // scroll roughly one full page of cards
  }

  const scrollPage = (dir) =>
    track.scrollBy({ left: dir * pageStep(), behavior: 'smooth' });

  prevBtn.addEventListener('click', () => scrollPage(-1));
  nextBtn.addEventListener('click', () => scrollPage(1));

  track.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);

  /* ---- mouse drag-to-scroll (touch uses native scrolling) ---- */
  let down = false, startX = 0, startLeft = 0, moved = 0;

  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    down = true;
    moved = 0;
    startX = e.clientX;
    startLeft = track.scrollLeft;
    track.classList.add('is-dragging');
    e.preventDefault();                    // no text selection / image ghost
  });

  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    moved = Math.max(moved, Math.abs(dx));
    track.scrollLeft = startLeft - dx;
  });

  const stopDrag = () => {
    if (!down) return;
    down = false;
    track.classList.remove('is-dragging');  // snap re-engages and settles
  };
  window.addEventListener('pointerup', stopDrag);
  window.addEventListener('pointercancel', stopDrag);

  // swallow the click that follows a drag, but keep real button clicks alive
  track.addEventListener('click', (e) => {
    if (moved > 6) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* ---- hover-to-play + play button ---- */
  root.querySelectorAll('.vcard').forEach((card) => {
    const video   = card.querySelector('video');
    const playBtn = card.querySelector('.vcard__play');
    if (!video) return;

    const play = () => { video.play().catch(() => {}); };   // silent no-op without a src
    const stopPlay = () => {
      video.pause();
      try { video.currentTime = 0; } catch (_) {}
    };

    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') play();
    });
    card.addEventListener('pointerleave', stopPlay);

    if (playBtn) {
      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        video.paused ? play() : stopPlay();
      });
    }
  });

  /* ---- init ---- */
  update();
  window.addEventListener('load', update);
  })
})();
