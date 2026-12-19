/**
 * "Find your Madar": configurator bound to catalog products. The selected watch's photograph is
 * raised into a 3D relief from its depth map (photos/<id>-depth.png) and can be tilted by drag or keys.
 * Three.js is only downloaded when the stage approaches the viewport, frames are only drawn while the
 * stage is visible, and the plain photograph stays in place when WebGL is unavailable.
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
    dial: { white: ['أبيض', 'White'], silver: ['فضي', 'Silver'], black: ['أسود', 'Black'], green: ['أخضر', 'Green'], brown: ['بني', 'Brown'] },
    strap: {
      bracelet: ['حلقات فولاذية', 'Steel links'], 'bracelet-gold': ['حلقات ذهبية', 'Gold-tone links'], 'bracelet-rose': ['حلقات ذهبية وردية', 'Rose-gold-tone links'],
      mesh: ['شبكي معدني', 'Steel mesh'], 'leather-brown': ['جلد بني', 'Brown leather'], 'leather-black': ['جلد أسود', 'Black leather'],
      'leather-tan': ['جلد عسلي', 'Tan leather'], 'leather-white': ['جلد أبيض', 'White leather']
    }
  };
  const SWATCH = {
    steel: '#c9cbce', gold: '#d2ae66', rose: '#d29a83', black: '#201e1d',
    white: '#f4f3f0', silver: '#d6d8d8', green: '#1f5a4c', brown: '#7a4a2e',
    bracelet: 'repeating-linear-gradient(90deg,#c9cbce 0 5px,#8f9296 5px 6px)',
    'bracelet-gold': 'repeating-linear-gradient(90deg,#d2ae66 0 5px,#9c7c3e 5px 6px)',
    'bracelet-rose': 'repeating-linear-gradient(90deg,#d29a83 0 5px,#9c6a55 5px 6px)',
    mesh: 'repeating-linear-gradient(45deg,#9a9da1 0 2px,#5f6266 2px 3px)',
    'leather-brown': '#5a3521', 'leather-black': '#1d1b1b', 'leather-tan': '#a06b3a', 'leather-white': '#ece8e0'
  };
  const label = (kind, value) => kind === 'size' ? (ar ? `${value} مم` : `${value} mm`) : LABELS[kind]?.[value]?.[ar ? 0 : 1] ?? value;
  const KEYS = ['finish', 'dial', 'strap', 'size'];
  const WEIGHT = { finish: 3, dial: 2, strap: 1, size: 0.5 };
  const PHOTOS = '/Themes/Madar/Content/photos/';
  const VERSION = '?v=hd1'; // keep in step with `mv` in Views/Home/Index.cshtml

  if (!watches.length) {
    root.querySelector('.mz-config').hidden = true;
    return;
  }

  let current = watches[0];
  let viewer = null;

  /** The watch in the same collection that shares the most attributes with the request. */
  function closest(key, value) {
    const pool = watches.filter(w => (key === 'category' ? w.category === value : w.category === current.category && String(w[key]) === value));
    const score = w => KEYS.reduce((total, k) => total + (w[k] === current[k] ? WEIGHT[k] : 0), 0);
    return pool.slice().sort((a, b) => score(b) - score(a))[0];
  }

  function swatches() {
    KEYS.forEach(key => {
      const box = root.querySelector(`[data-option="${key}"] .mz-swatches`);
      const values = [...new Set(watches.filter(w => w.category === current.category).map(w => w[key]))].sort((a, b) => key === 'size' ? a - b : 0);
      box.replaceChildren(...values.map(value => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.value = value;
        if (key === 'size') button.textContent = value;
        else button.style.setProperty('--swatch', SWATCH[value]);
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
      set.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === String(current[key]))));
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
    fallback.src = `${PHOTOS}${current.photo}.webp${VERSION}`;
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
    const THREE = await import('./vendor/three.module.js');

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const canvas = renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.tabIndex = 0;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
    const pivot = new THREE.Group();
    scene.add(pivot);

    // The photograph as a finely divided plane, pushed forward by its depth map: the watch head stands out of the table.
    const material = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { map: { value: null }, depth: { value: null }, relief: { value: 0.2 } },
      vertexShader: `
        uniform sampler2D depth; uniform float relief; varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position + vec3(0.0, 0.0, texture2D(depth, uv).r * relief);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D map; varying vec2 vUv;
        void main() {
          vec2 e = min(vUv, 1.0 - vUv);
          float edge = smoothstep(0.0, 0.035, min(e.x, e.y));
          gl_FragColor = vec4(texture2D(map, vUv).rgb, edge);
          #include <colorspace_fragment>
        }`
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 192, 192), material);
    pivot.add(plane);

    const loader = new THREE.TextureLoader();
    const textures = new Map();
    function texturesFor(id) {
      if (!textures.has(id)) {
        const load = (url, srgb) => loader.loadAsync(url).then(texture => {
          if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 4;
          return texture;
        });
        textures.set(id, Promise.all([load(`${PHOTOS}${id}.webp${VERSION}`, true), load(`${PHOTOS}${id}-depth.png${VERSION}`, false)]));
      }
      return textures.get(id);
    }

    const HOME = { x: -0.12, y: 0.18 };
    const LIMIT = { x: 0.45, y: 0.6 };
    let rotation = { ...HOME }, target = { ...HOME }, drag = null;
    let paused = reduced.matches, visible = false, frame = 0, last = 0, clock = 0, shown = null;
    const clamp = (v, m) => Math.max(-m, Math.min(m, v));

    function draw() {
      const sway = paused || drag ? 0 : Math.sin(clock * 0.45) * 0.14;
      pivot.rotation.set(rotation.x + (paused || drag ? 0 : Math.sin(clock * 0.31) * 0.05), rotation.y + sway, 0);
      renderer.render(scene, camera);
    }

    function loop(now) {
      frame = 0;
      const delta = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (!paused) clock += delta;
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
      const fit = 0.5 / 0.74 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.set(0, 0, camera.aspect < 1 ? fit / camera.aspect : fit);
      camera.updateProjectionMatrix();
      draw();
      schedule();
    }

    stage.prepend(canvas);
    hint.hidden = false;
    pauseButton.hidden = false;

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
      // Freeze the idle sway where it is so the photo does not jump under the pointer.
      if (!paused) {
        rotation.y += Math.sin(clock * 0.45) * 0.14;
        rotation.x += Math.sin(clock * 0.31) * 0.05;
        target = { ...rotation };
      }
      schedule();
    });
    canvas.addEventListener('pointermove', event => {
      if (!drag) return;
      target.y = clamp(target.y + (event.clientX - drag.x) * 0.006, LIMIT.y);
      target.x = clamp(target.x + (event.clientY - drag.y) * 0.005, LIMIT.x);
      drag = { x: event.clientX, y: event.clientY };
      schedule();
    });
    const release = () => { drag = null; schedule(); };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('dblclick', () => { target = { ...HOME }; schedule(); });
    canvas.addEventListener('keydown', event => {
      const step = { ArrowLeft: [0, -0.15], ArrowRight: [0, 0.15], ArrowUp: [-0.12, 0], ArrowDown: [0.12, 0] }[event.key];
      if (!step && event.key !== 'Home') return;
      event.preventDefault();
      if (step) {
        target.x = clamp(target.x + step[0], LIMIT.x);
        target.y = clamp(target.y + step[1], LIMIT.y);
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
      textures.forEach(p => p.then(list => list.forEach(t => t.dispose())));
      plane.geometry.dispose();
      material.dispose();
      renderer.dispose();
    });

    return {
      async show(spec) {
        shown = spec.photo;
        const [map, depth] = await texturesFor(spec.photo);
        if (shown !== spec.photo) return; // a newer choice arrived while loading
        material.uniforms.map.value = map;
        material.uniforms.depth.value = depth;
        canvas.setAttribute('aria-label', `${spec.name}. ${ar ? 'صورة توضيحية بعمق ثلاثي الأبعاد، اسحب لإمالتها' : 'Illustrative photo in 3D relief; drag to tilt'}`);
        if (!stage.dataset.ready) {
          fallback.hidden = true;
          stage.dataset.ready = 'true';
        }
        draw();
        schedule();
      }
    };
  }
}
