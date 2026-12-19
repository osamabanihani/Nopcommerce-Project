/**
 * "Find your Madar": real-time 3D configurator bound to catalog products.
 * The 3D library is only downloaded when the stage approaches the viewport,
 * frames are only drawn while the stage is visible, and the static image stays
 * in place when WebGL is unavailable.
 */
const root = document.querySelector('[data-finder]');
if (root) init();

function init() {
  const ar = document.documentElement.lang.startsWith('ar');
  const watches = JSON.parse(document.getElementById('mz-variants').textContent);
  const stage = root.querySelector('[data-watch-stage]');
  const fallback = stage.querySelector('[data-stage-fallback]');
  const hint = stage.querySelector('[data-stage-hint]');
  const pauseButton = stage.querySelector('[data-stage-pause]');
  const buy = root.querySelector('[data-buy]');

  const LABELS = {
    finish: { steel: ['فولاذي', 'Steel'], gold: ['ذهبي', 'Gold tone'], rose: ['ذهبي وردي', 'Rose-gold tone'], black: ['أسود', 'Black'] },
    dial: {
      ivory: ['عاجي', 'Ivory'], silver: ['فضي', 'Silver'], champagne: ['شمبانيا', 'Champagne'], black: ['أسود', 'Black'],
      navy: ['كحلي', 'Navy'], green: ['أخضر', 'Green'], burgundy: ['خمري', 'Burgundy'], slate: ['رمادي', 'Slate']
    },
    strap: {
      bracelet: ['معدني', 'Bracelet'], 'leather-brown': ['جلد بني', 'Brown leather'], 'leather-black': ['جلد أسود', 'Black leather'],
      'leather-burgundy': ['جلد خمري', 'Burgundy leather'], 'leather-green': ['جلد أخضر', 'Green leather'],
      'leather-navy': ['جلد كحلي', 'Navy leather'], 'leather-tan': ['جلد عسلي', 'Tan leather'],
      'rubber-black': ['مطاط أسود', 'Black rubber'], 'rubber-navy': ['مطاط كحلي', 'Navy rubber']
    }
  };
  const SWATCH = {
    steel: '#c9cbce', gold: '#d2ae66', rose: '#d29a83', ivory: '#eee5d2', silver: '#d6d8d8', champagne: '#d8c093', black: '#201e1d',
    navy: '#203454', green: '#1f4a3c', burgundy: '#6e2235', slate: '#6a6f75', bracelet: 'repeating-linear-gradient(90deg,#c9cbce 0 5px,#8f9296 5px 6px)',
    'leather-brown': '#5a3521', 'leather-black': '#1d1b1b', 'leather-burgundy': '#571a2a', 'leather-green': '#203c30',
    'leather-navy': '#1c2a45', 'leather-tan': '#8e5f36', 'rubber-black': '#141517', 'rubber-navy': '#1b2942'
  };
  const label = (kind, value) => LABELS[kind]?.[value]?.[ar ? 0 : 1] ?? value;
  const KEYS = ['finish', 'dial', 'strap'];

  if (!watches.length) {
    root.querySelector('.mz-config').hidden = true;
    return;
  }

  let current = watches[0];
  let viewer = null;

  /** The watch in the same collection that shares the most attributes with the request. */
  function closest(key, value) {
    const pool = watches.filter(w => (key === 'category' ? w.category === value : w.category === current.category && w[key] === value));
    const score = w => KEYS.reduce((total, k) => total + (w[k] === current[k] ? (k === 'finish' ? 3 : k === 'dial' ? 2 : 1) : 0), 0);
    return pool.slice().sort((a, b) => score(b) - score(a))[0];
  }

  function swatches() {
    KEYS.forEach(key => {
      const box = root.querySelector(`[data-option="${key}"] .mz-swatches`);
      const values = [...new Set(watches.filter(w => w.category === current.category).map(w => w[key]))];
      box.replaceChildren(...values.map(value => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.value = value;
        button.style.setProperty('--swatch', SWATCH[value]);
        button.title = label(key, value);
        button.setAttribute('aria-label', label(key, value));
        return button;
      }));
    });
  }

  function paint() {
    root.querySelectorAll('[data-option="category"] button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === current.category)));
    KEYS.forEach(key => {
      const set = root.querySelector(`[data-option="${key}"]`);
      set.querySelector('[data-current]').textContent = label(key, current[key]);
      set.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === current[key])));
    });
    root.querySelector('[data-name]').textContent = current.name;
    root.querySelector('[data-size]').textContent = ar ? `قطر الهيكل ${current.size} مم` : `${current.size} mm case`;
    root.querySelector('[data-price]').textContent = current.price;
    root.querySelector('[data-details]').href = current.url;
    buy.disabled = !current.cart;
  }

  function select(next) {
    if (!next) return;
    const collectionChanged = next.category !== current.category;
    current = next;
    if (collectionChanged) swatches();
    paint();
    if (viewer) viewer.show(current);
    else fallback.src = `/Themes/Madar/Content/media/tile-${current.style}.webp`;
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('[data-option] button');
    if (button) select(closest(button.closest('[data-option]').dataset.option, button.dataset.value));
  });
  buy.addEventListener('click', () => {
    if (current.cart) window.AjaxCart?.addproducttocart_catalog(current.cart);
  });

  swatches();
  paint();

  const observer = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    observer.disconnect();
    createViewer().then(created => {
      viewer = created;
      viewer.show(current);
    }).catch(() => {
      stage.dataset.failed = 'true';
    });
  }, { rootMargin: '600px' });
  observer.observe(stage);

  async function createViewer() {
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2'))) throw new Error('WebGL 2 is unavailable');
    const model = await import('./watch-model.js');
    const { THREE } = model;
    await model.loadFonts();

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const renderer = model.createRenderer({ alpha: true, maxPixelRatio: 1.75 });
    const canvas = renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.tabIndex = 0;
    const scene = new THREE.Scene();
    scene.environment = model.createEnvironment(renderer);
    const key = new THREE.DirectionalLight(0xfff1e2, 0.9);
    key.position.set(-3, 4, 6);
    scene.add(key);
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
    const pivot = new THREE.Group();
    scene.add(pivot);

    const HOME = { x: -0.16, y: -0.5 };
    let watch = null, rotation = { ...HOME }, target = { ...HOME }, drag = null;
    let paused = reduced.matches, visible = false, frame = 0, last = 0, clock = 0;

    function draw() {
      pivot.rotation.set(rotation.x, rotation.y + (paused || drag ? 0 : Math.sin(clock * 0.45) * 0.16), 0);
      renderer.render(scene, camera);
    }

    function loop(now) {
      frame = 0;
      const delta = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (!paused) {
        clock += delta;
        watch?.tick(clock);
      }
      const k = reduced.matches ? 1 : 1 - Math.exp(-delta * 9);
      rotation.x += (target.x - rotation.x) * k;
      rotation.y += (target.y - rotation.y) * k;
      draw();
      const settling = Math.abs(target.x - rotation.x) + Math.abs(target.y - rotation.y) > 0.001;
      if (visible && !document.hidden && (!paused || settling || drag)) schedule();
    }

    function schedule() {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(loop);
    }

    function resize() {
      const width = stage.clientWidth, height = stage.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.set(0, 0, Math.max(12.6, 9.4 / camera.aspect));
      camera.updateProjectionMatrix();
      draw();
      schedule();
    }

    stage.prepend(canvas);
    fallback.hidden = true;
    hint.hidden = false;
    pauseButton.hidden = false;
    stage.dataset.ready = 'true';

    const syncPause = () => {
      pauseButton.setAttribute('aria-pressed', String(paused));
      pauseButton.firstElementChild.textContent = paused ? pauseButton.dataset.play : pauseButton.dataset.pause;
    };
    pauseButton.addEventListener('click', () => {
      paused = !paused;
      syncPause();
      stage.dataset.paused = String(paused);
      draw();
      schedule();
    });
    reduced.addEventListener('change', () => {
      if (reduced.matches) paused = true;
      syncPause();
      schedule();
    });
    syncPause();

    canvas.addEventListener('pointerdown', event => {
      drag = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      // Freeze the idle sway where it is so the watch does not jump under the pointer.
      if (!paused) {
        const sway = Math.sin(clock * 0.45) * 0.16;
        rotation.y += sway;
        target.y = rotation.y;
      }
      schedule();
    });
    canvas.addEventListener('pointermove', event => {
      if (!drag) return;
      target.y += (event.clientX - drag.x) * 0.009;
      target.x = Math.max(-1.3, Math.min(1.1, target.x + (event.clientY - drag.y) * 0.007));
      drag = { x: event.clientX, y: event.clientY };
      schedule();
    });
    const release = () => { drag = null; schedule(); };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('dblclick', () => { target = { ...HOME }; schedule(); });
    canvas.addEventListener('keydown', event => {
      const step = { ArrowLeft: [0, -0.25], ArrowRight: [0, 0.25], ArrowUp: [-0.2, 0], ArrowDown: [0.2, 0] }[event.key];
      if (!step && event.key !== 'Home') return;
      event.preventDefault();
      if (step) {
        target.x = Math.max(-1.3, Math.min(1.1, target.x + step[0]));
        target.y += step[1];
      } else target = { ...HOME };
      schedule();
    });
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      frame = 0;
      canvas.hidden = true;
      fallback.hidden = false;
      stage.dataset.failed = 'true';
    });
    canvas.addEventListener('webglcontextrestored', () => {
      canvas.hidden = false;
      fallback.hidden = true;
      delete stage.dataset.failed;
      resize();
    });

    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(stage);
    const visibilityObserver = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      stage.dataset.visible = String(visible);
      if (visible) { last = performance.now(); schedule(); }
      else { cancelAnimationFrame(frame); frame = 0; }
    });
    visibilityObserver.observe(stage);
    const onVisibility = () => schedule();
    document.addEventListener('visibilitychange', onVisibility);
    addEventListener('pagehide', event => {
      if (event.persisted) return;
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      watch?.dispose();
      scene.environment.dispose();
      renderer.dispose();
    });

    return {
      show(spec) {
        const next = model.createWatch(spec, { textureSize: 1024 });
        next.group.position.z = 1.0 * next.group.scale.z;
        next.tick(clock);
        if (watch) {
          pivot.remove(watch.group);
          watch.dispose();
        }
        watch = next;
        pivot.add(watch.group);
        canvas.setAttribute('aria-label', `${spec.name}. ${ar ? 'مجسم ثلاثي الأبعاد قابل للتدوير' : 'Rotatable 3D model'}`);
        draw();
        schedule();
      }
    };
  }
}
