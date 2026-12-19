(function () {
  'use strict';
  if (customElements.get('vet-video')) return;

  const CSS = `
    :host{
      --vv-radius:16px;
      display:block;
      width:100%;
      max-width:1280px;
      margin-inline:auto;
      color:inherit;
      font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;
    }
    /* vertical: 9:16 → 1280 px tall == 720 px wide, also capped by viewport height */
    :host([orientation="vertical"]){ max-width:min(720px, 85vh * 9 / 16); }
    *,*::before,*::after{box-sizing:border-box}

    .card{display:flex;flex-direction:column;gap:.75rem}

    .stage{
      position:relative;width:100%;
      aspect-ratio:16/9;
      background:#0b1220;border-radius:var(--vv-radius);
      overflow:hidden;isolation:isolate;cursor:pointer;
    }
    :host([orientation="vertical"]) .stage{aspect-ratio:9/16}

    .poster,.poster img{
      position:absolute;inset:0;width:100%;height:100%;
      object-fit:cover;object-position:center;display:block;
    }
    .poster img{transition:transform .5s ease}
    .stage:hover .poster img{transform:scale(1.03)}

    .preview{
      position:absolute;inset:0;width:100%;height:100%;
      object-fit:cover;opacity:0;pointer-events:none;
      transition:opacity .25s ease;
    }
    .stage.is-previewing .preview{opacity:1}

    .main{
      position:absolute;inset:0;width:100%;height:100%;
      object-fit:contain;background:#000;
    }

    .play{
      position:absolute;inset:0;margin:auto;
      width:76px;height:76px;border:0;border-radius:50%;
      display:grid;place-items:center;cursor:pointer;
      background:rgba(255,255,255,.92);color:#0b1220;
      box-shadow:0 10px 30px rgba(0,0,0,.35);
      transition:transform .2s ease,background .2s ease;
    }
    .play:hover{transform:scale(1.06);background:#fff}
    .play:focus-visible{outline:3px solid #16a34a;outline-offset:4px}
    .play svg{width:34px;height:34px;margin-left:4px;fill:currentColor}

    .time{
      position:absolute;right:10px;bottom:10px;
      padding:.2rem .55rem;border-radius:999px;
      background:rgba(0,0,0,.68);color:#fff;
      font-size:.78rem;font-weight:600;letter-spacing:.02em;
      font-variant-numeric:tabular-nums;pointer-events:none;
      backdrop-filter:blur(4px);
    }

    .stage.is-playing{cursor:default}
    .stage.is-playing .play,
    .stage.is-playing .preview,
    .stage.is-playing .poster,
    .stage.is-playing .time{display:none}

    .meta{display:flex;flex-direction:column;gap:.4rem}
    .name{margin:0;font-size:1.05rem;line-height:1.3;font-weight:700}
    .desc{margin:0;font-size:.925rem;line-height:1.55;color:#64748b}
    .tags{display:flex;flex-wrap:wrap;gap:.35rem;margin:.15rem 0 0;padding:0;list-style:none}
    .tags li{
      font-size:.72rem;font-weight:600;letter-spacing:.02em;
      padding:.22rem .55rem;border-radius:999px;
      background:#f0fdf4;color:#15803d;border:1px solid #bbf7d0;
    }

    @media (prefers-reduced-motion:reduce){
      .poster img,.preview,.play{transition:none}
      .stage:hover .poster img{transform:none}
    }

    .meta {
      position: absolute;
      top: 10px;
      padding: .2rem .55rem;
      border-radius: 10px;
      background: rgba(0,0,0,.68);
      color: #fff;
      font-size: .78rem;
      font-weight: 600;
      letter-spacing: .02em;
      font-variant-numeric: tabular-nums;
      pointer-events: none;
      backdrop-filter: blur(4px);
      width: fit-content;
      margin: 0 10px
    }
    // .stage.is-playing .meta {
    //   top: -900px;
    //   bottom: inherit;
    // }
  `;

  const esc = s => String(s == null ? '' : s)
    .replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const fmtTime = v => {
    if (!v) return '';
    v = v.trim();
    if (/^\d+(\.\d+)?$/.test(v)) {                 // seconds → m:ss
      const t = Math.round(parseFloat(v));
      return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    }
    return v;                                      // already "2:41"
  };

  class VetVideo extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._started = false;
      this._previewLoaded = false;
    }

    connectedCallback() {
      if (this._built) return;
      this._built = true;
      this._build();
    }

    _build() {
      const a = n => this.getAttribute(n) || '';
      const vertical = a('orientation').toLowerCase() === 'vertical';
      if (vertical) this.setAttribute('orientation', 'vertical');

      const name  = a('name');
      const desc  = a('description');
      const time  = fmtTime(a('playtime'));
      const tags  = a('tags').split(',').map(t => t.trim()).filter(Boolean);

      const posterWebp = a('poster-webp');
      const posterJpg  = a('poster-jpg');
      const prevWebm   = a('preview-webm');
      const prevMp4    = a('preview-mp4');

      this.shadowRoot.innerHTML = `
        <style>${CSS}</style>
        <article class="card">
          <div class="stage">
            <picture class="poster">
              ${posterWebp ? `<source type="image/webp" srcset="${esc(posterWebp)}">` : ''}
              <img src="${esc(posterJpg)}" alt="${esc(name)}" loading="lazy" decoding="async">
            </picture>

            <video class="preview" muted loop playsinline preload="none"
                   tabindex="-1" aria-hidden="true">
              ${prevWebm ? `<source type="video/webm" src="${esc(prevWebm)}">` : ''}
              ${prevMp4  ? `<source type="video/mp4"  src="${esc(prevMp4)}">`  : ''}
            </video>

            <button class="play" type="button" aria-label="Play video: ${esc(name)}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
            </button>

            ${time ? `<span class="time">${esc(time)}</span>` : ''}
          </div>

          <div class="meta">
            ${name ? `<h3 class="name">${esc(name)}</h3>` : ''}
            ${desc ? `<p class="desc">${esc(desc)}</p>` : ''}
            ${tags.length ? `<ul class="tags">${tags.map(t => `<li>#${esc(t)}</li>`).join('')}</ul>` : ''}
          </div>
        </article>`;

      this._wire();
    }

    _wire() {
      const sr      = this.shadowRoot;
      const stage   = sr.querySelector('.stage');
      const preview = sr.querySelector('.preview');
      const btn     = sr.querySelector('.play');
      const reduce  = matchMedia('(prefers-reduced-motion: reduce)');
      const touch   = matchMedia('(hover: none)');

      const startPreview = () => {
        if (this._started || reduce.matches) return;
        if (!this._previewLoaded) {
          this._previewLoaded = true;
          preview.load();                       // file is fetched only now
        }
        try { preview.currentTime = 0; } catch (e) {}
        const p = preview.play();
        if (p && p.catch) p.catch(() => {});
        stage.classList.add('is-previewing');
      };

      const stopPreview = () => {
        if (!this._previewLoaded) return;
        preview.pause();
        try { preview.currentTime = 0; } catch (e) {}
        stage.classList.remove('is-previewing');
      };

      if (!touch.matches) {                     // hover devices only
        stage.addEventListener('pointerenter', startPreview);
        stage.addEventListener('pointerleave', stopPreview);
        btn.addEventListener('focus', startPreview);
        btn.addEventListener('blur', stopPreview);
      }

      stage.addEventListener('click', () => this._play());
    }

    _play() {
      if (this._started) return;
      this._started = true;

      const stage   = this.shadowRoot.querySelector('.stage');
      const preview = this.shadowRoot.querySelector('.preview');
      if (preview) preview.pause();

      const v = document.createElement('video');
      v.className   = 'main';
      v.controls    = true;
      v.autoplay    = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.preload = 'auto';
      const poster = this.getAttribute('poster-jpg');
      if (poster) v.poster = poster;

      const webm = this.getAttribute('src-webm');
      const mp4  = this.getAttribute('src-mp4');
      if (webm) { const s = document.createElement('source'); s.type = 'video/webm'; s.src = webm; v.appendChild(s); }
      if (mp4)  { const s = document.createElement('source'); s.type = 'video/mp4';  s.src = mp4;  v.appendChild(s); }

      stage.classList.add('is-playing');
      stage.appendChild(v);
      const p = v.play();
      if (p && p.catch) p.catch(() => {});

      /* analytics hook */
      this.dispatchEvent(new CustomEvent('vetvideo:play', {
        bubbles: true, composed: true,
        detail: { name: this.getAttribute('name') || '' }
      }));
    }
  }

  customElements.define('vet-video', VetVideo);
})();
