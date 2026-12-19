/**
 * Reference model viewer: assembles a watch from separately authored glTF components (head + one strap) and
 * shows it in real time. Everything model-specific comes from the JSON config named by data-model-config:
 * asset paths, which _id belongs to which part, texture orientation, colours and variants. The page renders
 * this section only for the local reference-preview profile; it carries no price and no cart action.
 *
 * Performance: Three.js and the loaders are fetched only when the section approaches the viewport; frames are
 * drawn on demand (drag, spring-back, fade, a once-per-second clock tick) and never while the section is
 * offscreen or the tab is hidden. Strap textures are fetched the first time that strap is chosen and cached.
 */
const root = document.querySelector('[data-model-viewer]');
if (root) boot();

function boot() {
  const ar = document.documentElement.lang.startsWith('ar');
  const stage = root.querySelector('[data-model-stage]');
  const fallback = stage.querySelector('[data-model-fallback]');
  const status = root.querySelector('[data-model-status]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let started = false;

  const near = new IntersectionObserver(entries => {
    if (started || !entries.some(e => e.isIntersecting)) return;
    started = true;
    near.disconnect();
    start().catch(error => fail(error));
  }, { rootMargin: '600px 0px' });
  near.observe(root);

  function say(text) { if (status) status.textContent = text; }
  function fail(error) {
    console.warn('Reference model viewer unavailable:', error);
    root.classList.remove('is-loading');
    root.classList.add('is-static');
    say(ar ? 'تعذّر عرض المجسّم ثلاثي الأبعاد على هذا الجهاز، فتظهر صورة ثابتة.' : 'The 3D model could not be shown on this device, so a still image is shown.');
  }

  async function start() {
    const config = await (await fetch(root.dataset.modelConfig, { credentials: 'same-origin' })).json();
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('WebGL unavailable');
    root.classList.add('is-loading');
    say(ar ? 'جارٍ تحميل المجسّم…' : 'Loading the model…');
    const v = config.vendor;
    const [THREE, { GLTFLoader }, { DRACOLoader }, { KTX2Loader }, { RoomEnvironment }] = await Promise.all([
      import(v + 'three.module.js'),
      import(v + 'addons/loaders/GLTFLoader.js'),
      import(v + 'addons/loaders/DRACOLoader.js'),
      import(v + 'addons/loaders/KTX2Loader.js'),
      import(v + 'addons/environments/RoomEnvironment.js')
    ]);
    const viewer = createViewer({ THREE, GLTFLoader, DRACOLoader, KTX2Loader, RoomEnvironment, config });
    await viewer.ready;
    root.classList.remove('is-loading');
    root.classList.add('is-live');
    fallback.hidden = true;
    say('');
  }

  function createViewer({ THREE, GLTFLoader, DRACOLoader, KTX2Loader, RoomEnvironment, config }) {
    const base = config.base;
    const mobile = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = config.toneMapping === 'aces' ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    const canvas = renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.tabIndex = 0;
    stage.prepend(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera((config.camera && config.camera.fov) || 24, 1, 0.05, 20);
    const pivot = new THREE.Group();       // rotated by the user (yaw about world Y, pitch about world X)
    const watch = new THREE.Group();       // authored model space, turned dial-to-camera, 12 o'clock up
    watch.rotation.x = Math.PI / 2;
    pivot.add(watch);
    scene.add(pivot);

    const draco = new DRACOLoader().setDecoderPath(config.vendor + 'addons/libs/draco/');
    const gltfLoader = new GLTFLoader().setDRACOLoader(draco);
    const textureLoader = new THREE.TextureLoader();
    const textures = new Map();
    const straps = new Map();
    const parts = config.parts;

    function texture(name) {
      if (textures.has(name)) return textures.get(name);
      const spec = config.textures[name];
      const promise = textureLoader.loadAsync(base + spec.file).then(t => {
        t.flipY = spec.flipY;
        t.colorSpace = spec.color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        if (spec.wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        t.needsUpdate = true;
        return t;
      });
      textures.set(name, promise);
      return promise;
    }

    /* ---------- geometry: split one Draco mesh into material groups by its per-vertex _id ---------- */
    function splitByRole(geometry, roleOf, roles) {
      const ids = geometry.attributes._id;
      const index = geometry.index ? geometry.index.array : null;
      const triangles = index ? index.length / 3 : geometry.attributes.position.count / 3;
      const buckets = roles.map(() => []);
      for (let t = 0; t < triangles; t++) {
        const a = index ? index[t * 3] : t * 3;
        const role = roleOf(Math.round(ids.getX(a)), a);
        const slot = roles.indexOf(role);
        if (slot < 0) continue;
        buckets[slot].push(index ? index[t * 3] : t * 3, index ? index[t * 3 + 1] : t * 3 + 1, index ? index[t * 3 + 2] : t * 3 + 2);
      }
      const result = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(geometry.attributes)) {
        if (!name.startsWith('_')) result.setAttribute(name, attribute);
      }
      const merged = [];
      buckets.forEach((bucket, slot) => {
        if (!bucket.length) return;
        result.addGroup(merged.length, bucket.length, slot);
        for (const i of bucket) merged.push(i);
      });
      result.setIndex(merged);
      result.boundingBox = geometry.boundingBox;
      result.boundingSphere = geometry.boundingSphere;
      return result;
    }

    /* ---------- brushed metal: a second UV set that runs the brushing lines along the length of each face ----------
       Like the reference, the lines follow the 12-6 axis (z) on the case flanks. The projection is chosen per vertex from
       its normal: sides (x) use z/y, top and bottom faces (y) use z/x, faces turned along the band (z) use y/x. */
    function brushUv(geometry) {
      if (!config.brushed) return;
      const pos = geometry.attributes.position, nor = geometry.attributes.normal;
      if (!nor) geometry.computeVertexNormals();
      const n = geometry.attributes.normal, [su, sv] = config.brushed.scale;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
        let u, v;
        if (ax >= ay && ax >= az) { u = z; v = y; } else if (ay >= az) { u = z; v = x; } else { u = y; v = x; }
        uv[i * 2] = u * su; uv[i * 2 + 1] = v * sv;
      }
      geometry.setAttribute('uv2', new THREE.BufferAttribute(uv, 2));
    }
    async function brushMaps() {
      if (!config.brushed) return;
      const b = config.brushed;
      const [rough, normal] = await Promise.all([texture('brushRough'), b.normalScale ? texture('brushNormal') : null]);
      rough.channel = 2; if (normal) normal.channel = 2;
      for (const role of b.roles) {
        const m = M[role]; if (!m) continue;
        m.roughnessMap = rough; m.roughness = b.roughness;
        if (b.normalScale) { m.normalMap = normal; m.normalScale.set(b.normalScale, b.normalScale); }
        if (b.anisotropy && 'anisotropy' in m) m.anisotropy = b.anisotropy;
        m.needsUpdate = true;
      }
    }

    /* ---------- materials ---------- */
    const color = hex => new THREE.Color(hex);
    const metal = (roughness, extra = {}) => new THREE.MeshPhysicalMaterial({ metalness: 1, roughness, color: 0xffffff, ...extra });
    const M = {
      case: metal(0.3),
      crown: metal(0.2),
      bezel: metal(0.17),
      screws: metal(0.2),
      inner: metal(0.45),
      dial: new THREE.MeshPhysicalMaterial({ roughness: 0.5, metalness: 0, envMapIntensity: 2.4 }),
      date: new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 }),
      hands: metal(0.2),
      lume: new THREE.MeshStandardMaterial({ color: 0xecebe2, roughness: 0.55, metalness: 0 }),
      seconds: metal(0.2),
      crystal: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0, transparent: true, opacity: 0.12, depthWrite: false, envMapIntensity: 1.4, clearcoat: 1 }),
      centre: metal(0.16),
      outer: metal(0.34),
      clasp: metal(0.28),
      fitting: metal(0.28),
      leatherOutside: new THREE.MeshPhysicalMaterial({ roughness: 0.55, metalness: 0, sheen: 0.4, sheenRoughness: 0.6 }),
      leatherInside: new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }),
      stitchTop: new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0 }),
      stitchBottom: new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0 }),
      rubber: new THREE.MeshPhysicalMaterial({ roughness: 0.9, metalness: 0.09 })
    };
    M.date.polygonOffset = true; M.date.polygonOffsetFactor = -1;

    /* ---------- head: case parts + three hands as their own meshes, so they can show the time ---------- */
    const HEAD_ROLES = ['case', 'crown', 'bezel', 'screws', 'inner', 'dial', 'date'];
    const hands = {};
    async function loadHead() {
      const gltf = await gltfLoader.loadAsync(base + config.head.file);
      let body = null, crystal = null;
      gltf.scene.traverse(o => { if (o.isMesh) { if (o.name === config.head.crystal) crystal = o; else body = o; } });
      const g = body.geometry;
      const pos = g.attributes.position;
      const roleOf = (id, vertex) => {
        const role = parts.head[id];
        return role === 'case' && pos.getX(vertex) >= config.head.crownMinX ? 'crown' : role;
      };
      const mainGeometry = splitByRole(g, roleOf, HEAD_ROLES);
      brushUv(mainGeometry);
      const main = new THREE.Mesh(mainGeometry, HEAD_ROLES.map(r => M[r]));
      watch.add(main);
      for (const [hand, roles] of [['hour', ['hour', 'hourLume']], ['minute', ['minute', 'minuteLume']], ['seconds', ['seconds']]]) {
        const handGeometry = splitByRole(g, id => parts.head[id], roles);
        const mesh = new THREE.Mesh(handGeometry, roles.map(r => (r.endsWith('Lume') ? M.lume : M[hand === 'seconds' ? 'seconds' : 'hands'])));
        watch.add(mesh);
        hands[hand] = mesh;
      }
      crystal.material = M.crystal;
      crystal.renderOrder = 2;
      watch.add(crystal);
    }

    async function loadStrap(kind) {
      if (straps.has(kind)) return straps.get(kind);
      const promise = (async () => {
        const gltf = await gltfLoader.loadAsync(base + config.straps[kind].file);
        let source = null;
        gltf.scene.traverse(o => { if (o.isMesh) source = o; });
        const map = parts[kind];
        const roles = [...new Set(Object.values(map))];
        const strapGeometry = splitByRole(source.geometry, id => map[id], roles);
        brushUv(strapGeometry);
        const mesh = new THREE.Mesh(strapGeometry, roles.map(r => M[r]));
        mesh.visible = false;
        watch.add(mesh);
        if (kind === 'leather') {
          const [n, r] = await Promise.all([texture('leatherNormal'), texture('leatherRough')]);
          M.leatherOutside.normalMap = n; M.leatherOutside.roughnessMap = r; M.leatherOutside.needsUpdate = true;
        } else if (kind === 'rubber') {
          const [n, r] = await Promise.all([texture('rubberNormal'), texture('rubberRough')]);
          M.rubber.normalMap = n; M.rubber.normalScale.set(0.35, 0.35); M.rubber.roughnessMap = r; M.rubber.needsUpdate = true;
        }
        await renderer.compileAsync(scene, camera);
        return mesh;
      })();
      straps.set(kind, promise);
      return promise;
    }

    /* ---------- dial: compose colour + metal/roughness maps from the part masks (R metal, B numerals, G print) ---------- */
    const dialCache = new Map();
    let dialSource = null;
    async function dialMaps(key) {
      if (dialCache.has(key)) return dialCache.get(key);
      const p = config.dials[key];
      if (!dialSource) {
        const t = await texture('dialParts');
        const img = t.image;
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0);
        dialSource = x.getImageData(0, 0, c.width, c.height);
      }
      const { width, height, data } = dialSource;
      const colourCanvas = document.createElement('canvas'), mrCanvas = document.createElement('canvas');
      colourCanvas.width = mrCanvas.width = width; colourCanvas.height = mrCanvas.height = height;
      const colourData = new ImageData(width, height), mrData = new ImageData(width, height);
      const rgb = h => { const c = color(h); c.convertLinearToSRGB(); return [c.r * 255, c.g * 255, c.b * 255]; };
      const baseC = rgb(p.base), metalC = rgb(p.metal), printC = rgb(p.print), numC = rgb(p.numerals);
      const out = colourData.data, mr = mrData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i] / 255, gch = data[i + 1] / 255, b = data[i + 2] / 255;
        for (let k = 0; k < 3; k++) {
          let v = baseC[k];
          v += (metalC[k] - v) * r;
          v += (numC[k] - v) * b;
          v += (printC[k] - v) * gch;
          out[i + k] = v;
        }
        out[i + 3] = 255;
        mr[i] = 0; mr[i + 1] = (0.5 - 0.32 * r) * 255; mr[i + 2] = r * 255; mr[i + 3] = 255;
      }
      colourCanvas.getContext('2d').putImageData(colourData, 0, 0);
      mrCanvas.getContext('2d').putImageData(mrData, 0, 0);
      const flip = config.textures.dialParts.flipY;
      const colourMap = new THREE.CanvasTexture(colourCanvas); colourMap.colorSpace = THREE.SRGBColorSpace; colourMap.flipY = flip;
      const mrMap = new THREE.CanvasTexture(mrCanvas); mrMap.colorSpace = THREE.NoColorSpace; mrMap.flipY = flip;
      for (const t of [colourMap, mrMap]) t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const result = { colourMap, mrMap };
      dialCache.set(key, result);
      return result;
    }

    /* ---------- apply a selection ---------- */
    const state = { variant: config.variants[0].key, strap: 'metal' };
    let shownStrap = null;
    async function prepare(sel) {
      const variant = config.variants.find(x => x.key === sel.variant);
      const [strapMesh, maps] = await Promise.all([loadStrap(sel.strap), dialMaps(variant.dial)]);
      return () => {
        const m1 = color(config.metals[variant.metal1]), m2 = color(config.metals[variant.metal2]);
        const d = config.dials[variant.dial];
        M.case.color.copy(m1); M.inner.color.copy(m1); M.screws.color.copy(m1);
        M.crown.color.copy(m2); M.bezel.color.copy(m2);
        M.outer.color.copy(m1); M.clasp.color.copy(m1); M.fitting.color.copy(m1);
        M.centre.color.copy(m2);
        M.hands.color.set(d.hands); M.seconds.color.set(d.seconds);
        M.date.color.set(0xffffff);
        M.dial.map = maps.colourMap; M.dial.roughnessMap = maps.mrMap; M.dial.metalnessMap = maps.mrMap; M.dial.metalness = 1; M.dial.needsUpdate = true;
        const leather = config.leathers[variant.leather];
        M.leatherOutside.color.set(leather.outside); M.leatherInside.color.set(leather.inside);
        M.stitchTop.color.set(leather.stitchTop); M.stitchBottom.color.set(leather.stitchBottom);
        M.rubber.color.set(config.rubber.color);
        if (shownStrap && shownStrap !== strapMesh) shownStrap.visible = false;
        strapMesh.visible = true;
        shownStrap = strapMesh;
      };
    }

    /* ---------- shared textures for the head ---------- */
    async function headTextures() {
      const [normal, ao, ring] = await Promise.all([texture('dialNormal'), texture('dialAo'), texture('dateRing')]);
      M.dial.normalMap = normal; M.dial.normalScale.set(0.6, 0.6);
      M.dial.aoMap = ao; M.dial.aoMapIntensity = 0.85;
      ring.center.set(0.5, 0.5);
      M.date.map = ring;
    }

    /* ---------- environment: KTX2 HDR when the GPU can take it, a generated studio room otherwise ---------- */
    async function environment() {
      const pmrem = new THREE.PMREMGenerator(renderer);
      try {
        const ktx2 = new KTX2Loader().setTranscoderPath(config.vendor + 'addons/libs/basis/').detectSupport(renderer);
        const hdr = await ktx2.loadAsync(base + config.environment.file);
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        const groups = config.environment.groups;
        if (groups) {
          // each part gets its own reflection angle and strength, as the reference does
          for (const [key, g] of Object.entries(groups)) {
            if (key.startsWith('_')) continue;
            for (const role of g.roles) {
              const m = M[role]; if (!m) continue;
              m.envMap = hdr; m.envMapIntensity = g.intensity;
              m.envMapRotation.set(g.rotation[0], g.rotation[1], g.rotation[2]);
              m.needsUpdate = true;
            }
          }
        } else {
          scene.environment = hdr;
          scene.environmentIntensity = config.environment.intensity;
        }
        root.dataset.environment = 'ktx2';
        ktx2.dispose();
      } catch (error) {
        console.info('KTX2 environment unavailable, using a generated studio room instead.', error);
        scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        root.dataset.environment = 'room';
      }
      pmrem.dispose();
    }

    /* ---------- framing: fit the assembled watch (head + widest strap) once, keep it for every strap ---------- */
    const frameBox = new THREE.Box3();
    function frame() {
      const box = new THREE.Box3();
      watch.updateMatrixWorld(true);
      watch.traverse(o => { if (o.isMesh && o.visible) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
      frameBox.copy(box);
      const centre = box.getCenter(new THREE.Vector3());
      watch.position.sub(centre);              // pivot sits at the centre of the assembled watch
      fit();
    }
    function fit() {
      const w = stage.clientWidth || 1, h = stage.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const size = frameBox.getSize(new THREE.Vector3());
      const radius = 0.5 * Math.max(size.x, size.y, size.z) * 1.45;   // margin close to the reference framing
      const vfov = THREE.MathUtils.degToRad(camera.fov);
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
      const distance = radius / Math.sin(Math.min(vfov, hfov) / 2);
      // the camera orbits to the reference angle (theta about the vertical, phi from the top); the user's drag turns the watch
      const cam = config.camera || {};
      const theta = THREE.MathUtils.degToRad(cam.theta || 0), phi = THREE.MathUtils.degToRad(cam.phi == null ? 90 : cam.phi);
      camera.position.setFromSphericalCoords(distance, phi, theta);
      camera.near = distance / 20; camera.far = distance * 4;
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      invalidate();
    }

    /* ---------- clock: the hands show local time, like the reference ---------- */
    let clockPaused = false;
    function setTime(now = new Date()) {
      const s = now.getSeconds(), m = now.getMinutes() + s / 60, h = (now.getHours() % 12) + m / 60;
      // the dial faces +Y with 12 o'clock at -Z; seen from the dial side, clockwise is a negative turn about +Y
      // (checked against rendered times: 3:00, 7:45:45 and 10:10:30)
      hands.hour.rotation.y = -h / 12 * Math.PI * 2;
      hands.minute.rotation.y = -m / 60 * Math.PI * 2;
      if (!clockPaused && !reduced.matches) hands.seconds.rotation.y = -s / 60 * Math.PI * 2;
      const day = now.getDate();
      // 31 numerals evenly spaced (11.6 degrees) on the ring texture; turning it by -day steps puts that day in the
      // window (checked for days 1, 20 and 31). dateRingOffset, in days, is there for another ring texture.
      if (M.date.map) M.date.map.rotation = -(day + (config.dateRingOffset || 0)) / 31 * Math.PI * 2;
    }

    /* ---------- render loop: on demand only ---------- */
    let visible = false, frameRequested = false;
    const view = { yaw: config.home.yaw, pitch: config.home.pitch, vy: 0, vp: 0, target: null };
    function invalidate() {
      if (frameRequested || !visible || document.hidden) return;
      frameRequested = true;
      requestAnimationFrame(tick);
    }
    let last = performance.now();
    function tick(now) {
      frameRequested = false;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      let moving = false;
      if (view.target && !dragging) {
        // critically damped spring back to the home pose (about 1.4 s)
        const k = 22, c = 2 * Math.sqrt(k);
        for (const axis of [['yaw', 'vy'], ['pitch', 'vp']]) {
          const [p, vel] = axis;
          const goal = view.target[p];
          const a = -k * (view[p] - goal) - c * view[vel];
          view[vel] += a * dt; view[p] += view[vel] * dt;
          if (Math.abs(view[p] - goal) > 0.0005 || Math.abs(view[vel]) > 0.0005) moving = true;
          else { view[p] = goal; view[vel] = 0; }
        }
        if (!moving) view.target = null;
      }
      pivot.rotation.set(view.pitch, view.yaw, 0, 'XYZ');
      renderer.render(scene, camera);
      if (moving) invalidate();
    }

    /* ---------- interaction ---------- */
    let dragging = false, lastX = 0, lastY = 0, pointerId = null;
    const SPEED = 0.0052;                       // ~0.3 rad per 60 px, close to the reference's feel
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      dragging = true; pointerId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
      view.target = null;
    });
    canvas.addEventListener('pointermove', e => {
      if (!dragging || e.pointerId !== pointerId) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
      view.yaw += dx * SPEED;
      if (e.pointerType === 'mouse') view.pitch = THREE.MathUtils.clamp(view.pitch + dy * SPEED, -1.1, 1.1);
      invalidate();
    });
    const release = e => {
      if (!dragging || (e && e.pointerId !== pointerId)) return;
      dragging = false; pointerId = null;
      springHome();
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    function springHome() {
      // wrap yaw so the spring takes the short way round
      const turn = Math.PI * 2;
      view.yaw = ((view.yaw - config.home.yaw + Math.PI) % turn + turn) % turn - Math.PI + config.home.yaw;
      view.target = { yaw: config.home.yaw, pitch: config.home.pitch };
      if (reduced.matches) { view.yaw = config.home.yaw; view.pitch = config.home.pitch; view.vy = view.vp = 0; view.target = null; }
      invalidate();
    }
    canvas.addEventListener('keydown', e => {
      const step = Math.PI / 12;
      const keys = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (e.key === 'Home' || e.key === 'Escape') { springHome(); e.preventDefault(); return; }
      const k = keys[e.key];
      if (!k) return;
      e.preventDefault();
      view.target = null;
      view.yaw += (ar ? -1 : 1) * k[0];
      view.pitch = THREE.MathUtils.clamp(view.pitch + k[1], -1.1, 1.1);
      invalidate();
    });
    root.querySelector('[data-model-reset]')?.addEventListener('click', springHome);

    /* ---------- selection controls ---------- */
    // `wanted` takes every click at once, so a strap chosen just before a colour is not lost; only the newest
    // request is applied, so a slow earlier load can never replace a later choice
    let token = 0;
    const wanted = { ...state };
    async function select(next) {
      Object.assign(wanted, next);
      const sel = { ...wanted };
      const mine = ++token;
      for (const b of root.querySelectorAll('[data-model-variant]')) b.setAttribute('aria-pressed', String(b.dataset.modelVariant === sel.variant));
      for (const b of root.querySelectorAll('[data-model-strap]')) b.setAttribute('aria-pressed', String(b.dataset.modelStrap === sel.strap));
      root.setAttribute('aria-busy', 'true');
      const fadeMs = reduced.matches ? 0 : 420;
      canvas.style.transition = `opacity ${fadeMs}ms cubic-bezier(.5, 0, .1, 1)`;
      canvas.style.opacity = '0';
      let apply;
      try { [apply] = await Promise.all([prepare(sel), wait(fadeMs)]); }
      catch (error) { if (mine === token) { canvas.style.opacity = '1'; root.removeAttribute('aria-busy'); say(ar ? 'تعذّر تحميل هذا الخيار.' : 'This option could not be loaded.'); reflect(); } console.warn(error); return; }
      if (mine !== token) return;               // a newer choice arrived while this one loaded
      apply();
      Object.assign(state, sel);
      reflect();
      invalidate();
      requestAnimationFrame(() => { canvas.style.transition = `opacity ${reduced.matches ? 0 : 620}ms cubic-bezier(.5, 0, .1, 1)`; canvas.style.opacity = '1'; });
      root.removeAttribute('aria-busy');
    }
    const wait = ms => new Promise(r => setTimeout(r, ms));
    function reflect() {
      for (const b of root.querySelectorAll('[data-model-variant]')) b.setAttribute('aria-pressed', String(b.dataset.modelVariant === state.variant));
      for (const b of root.querySelectorAll('[data-model-strap]')) b.setAttribute('aria-pressed', String(b.dataset.modelStrap === state.strap));
      const variant = config.variants.find(x => x.key === state.variant);
      const strap = config.strapOptions.find(x => x.key === state.strap);
      root.querySelector('[data-model-current="variant"]').textContent = variant.label[ar ? 'ar' : 'en'];
      root.querySelector('[data-model-current="strap"]').textContent = strap.label[ar ? 'ar' : 'en'];
      canvas.setAttribute('aria-label', (config.ariaLabel ? config.ariaLabel[ar ? 'ar' : 'en'] : (ar ? 'مجسّم ساعة' : 'Watch model')) + ': ' + variant.label[ar ? 'ar' : 'en'] + (ar ? '، ' : ', ') + strap.label[ar ? 'ar' : 'en']);
    }
    function buildControls() {
      const variants = root.querySelector('[data-model-variants]');
      for (const v of config.variants) {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.modelVariant = v.key; b.setAttribute('aria-pressed', 'false');
        b.setAttribute('aria-label', v.label[ar ? 'ar' : 'en']); b.title = v.label[ar ? 'ar' : 'en'];
        b.style.setProperty('--swatch', v.swatch);
        b.addEventListener('click', () => select({ variant: v.key }));
        variants.append(b);
      }
      const strapsBox = root.querySelector('[data-model-straps]');
      for (const s of config.strapOptions) {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.modelStrap = s.key; b.setAttribute('aria-pressed', 'false');
        b.textContent = s.label[ar ? 'ar' : 'en'];
        b.addEventListener('click', () => select({ strap: s.key }));
        strapsBox.append(b);
      }
    }

    /* ---------- pause: stops the only thing that moves by itself, the second hand ---------- */
    const pause = root.querySelector('[data-model-pause]');
    function reflectPause() {
      if (!pause) return;
      const still = clockPaused || reduced.matches;
      pause.setAttribute('aria-pressed', String(still));
      pause.classList.toggle('is-playing', !still);
      pause.querySelector('span').textContent = still ? pause.dataset.play : pause.dataset.pause;
      pause.disabled = reduced.matches;
    }
    pause?.addEventListener('click', () => { clockPaused = !clockPaused; reflectPause(); setTime(); invalidate(); });
    reduced.addEventListener?.('change', () => { reflectPause(); setTime(); invalidate(); });

    let clockTimer = 0;
    function runClock() {
      clearTimeout(clockTimer);
      if (!visible || document.hidden) return;
      setTime(); invalidate();
      const now = Date.now();
      clockTimer = setTimeout(runClock, (clockPaused || reduced.matches) ? 60000 - (now % 60000) + 20 : 1000 - (now % 1000) + 10);
    }

    /* ---------- lifecycle ---------- */
    const onScreen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) { invalidate(); runClock(); } else clearTimeout(clockTimer); }, { rootMargin: '100px 0px' });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { invalidate(); runClock(); } else clearTimeout(clockTimer); });
    const resize = new ResizeObserver(() => { if (frameBox.isEmpty()) return; fit(); });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); clearTimeout(clockTimer); fallback.hidden = false; root.classList.add('is-static'); say(ar ? 'توقّف العرض ثلاثي الأبعاد؛ أعد تحميل الصفحة لإعادته.' : '3D rendering stopped; reload the page to restore it.'); });

    const ready = (async () => {
      await Promise.all([loadHead(), environment(), headTextures(), brushMaps()]);
      const apply = await prepare(state);
      apply();
      // the three straps share one authored frame and nearly identical bounds (within 2 %), so framing the head
      // with the first strap holds for all of them and switching straps never re-frames the watch
      frame();
      buildControls(); reflect(); reflectPause();
      setTime();
      await renderer.compileAsync(scene, camera);
      onScreen.observe(stage); resize.observe(stage);
      visible = true; invalidate(); runClock();
    })();

    window.__modelViewer = { state, select, view, M, scene, camera, renderer, config, get frameBox() { return frameBox; }, setTime, hands };
    return { ready };
  }
}
