import * as T from "three";
import { createTrayPassport } from "./passportModel";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// The reference is a fixed product shot. Model in millimetre-like units matching
// its pixels. Z points toward the front rail and Y points up from the conveyor.
const WIDTH = 1487,
  TOP = 454,
  HEIGHT = 604;
const pitch = Math.asin(0.35);
const cos = Math.cos(pitch),
  sin = Math.sin(pitch);
const elevation = (row: number, z: number) => (850 + z * sin - row) / cos;
const ramp = (t: number, from: number, to: number) => T.MathUtils.smoothstep(t, from, to);
const tau = Math.PI * 2;

export function createMachine(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  cover: HTMLImageElement,
  spread: HTMLImageElement,
) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true });
  if (!gl) throw new Error("WebGL 2 unavailable");
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0, WIDTH, 850 - TOP, 850 - TOP - HEIGHT, 1, 4000);
  camera.position.set(0, 2000 * sin, 2000 * cos);
  camera.rotation.x = -pitch;
  camera.updateMatrixWorld();
  scene.background = new T.Color(0xe3e8fd);
  const studio = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const reflections = pmrem.fromScene(studio, 0.025);
  scene.environment = reflections.texture;
  scene.environmentIntensity = 1.06;
  pmrem.dispose();
  studio.dispose();

  const key = new T.DirectionalLight(0xfff5eb, 2.1);
  key.position.set(-4, 8, 3);
  const rim = new T.DirectionalLight(0xe7f1ee, 2);
  rim.position.set(4, 3, -7);
  scene.add(key, rim, new T.HemisphereLight(0xffffff, 0x9e98ff, 0.35));

  function mesh<G extends T.BufferGeometry, M extends T.Material>(
    g: G,
    m: M,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = scene,
  ) {
    const part = new T.Mesh(g, m);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }
  const paint = (color: number, metalness = 0, roughness = 0.45) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const steel = paint(0x696579, 0.96, 0.17);
  const orange = paint(0xdf4000, 0.36, 0.32);
  const navy = paint(0x101059, 0.55, 0.3);
  const ink = paint(0x1e1ab0, 0.42, 0.24);
  const box = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);

  // Use the supplied finish as a camera-projected texture. Capture UVs once,
  // before any movement, so the printed details stay fixed to their surfaces.
  const finish = new T.Texture(image);
  finish.colorSpace = T.SRGBColorSpace;
  finish.needsUpdate = true;
  const enamel = new T.MeshBasicMaterial({ map: finish });
  function project(object: T.Mesh) {
    object.updateWorldMatrix(true, false);
    const { position, uv } = object.geometry.attributes;
    const point = new T.Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld).project(camera);
      uv.setXY(i, (point.x + 1) / 2, (point.y + 1) / 2);
    }
    uv.needsUpdate = true;
  }
  // Each casing has a front elevation and depth measured back from the camera.
  function panel(
    left: number,
    top: number,
    right: number,
    bottom: number,
    front: number,
    depth: number,
    radius = 3,
  ) {
    const part = mesh(
      box(right - left, (bottom - top) / cos, depth, radius),
      enamel,
      (left + right) / 2,
      elevation((top + bottom) / 2, front),
      front - depth / 2,
    );
    project(part);
    return part;
  }

  // Shadowed studio floor, chassis, rails and four adjustable metal feet.
  panel(-420, 946, WIDTH + 420, 1058, -290, 3, 0);
  for (const x of [130, 461, 1073, 1405]) {
    const foot = mesh(new T.CylinderGeometry(34, 34, 15, 48), enamel, x, elevation(1003, 142), 142);
    project(foot);
    panel(x - 16, 943, x + 16, 1000, 155, 30);
  }
  panel(55, 905, 1472, 945, 189, 26, 10);
  panel(92, 942, 1430, 961, 121, 20);
  panel(390, 904, 1134, 978, 211, 58, 8);
  // Keep the fixed rail free of the bookmark that moves with the book.
  const rail = panel(1240, 896, 1274, 922, 192, 5);
  const railUV = rail.geometry.attributes.uv;
  for (let i = 0; i < railUV.count; i++) railUV.setX(i, railUV.getX(i) - 85 / WIDTH);
  mesh(box(1320, 36, 310, 10), navy, 764, -43, 0);
  // A bright strip and a dark card are reflected in each brushed-steel shaft.
  // Each travelling sheet softens the roller reflections below it. The
  // third component controls how much light reaches the metal.
  const contacts = Array.from({ length: 6 }, () => new T.Vector3());
  const metallic = new T.ShaderMaterial({
    uniforms: { contacts: { value: contacts } },
    vertexShader: `
      varying vec3 n;
      varying vec3 p;
      varying vec3 world;
      void main() {
        n = normalMatrix * normal;
        p = position;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 p;
      varying vec3 world;
      uniform vec3 contacts[6];

      void main() {
        float x=normalize(n).x;
        float v=.15+.13*cos(5.*x)+.65*exp(-26.*pow(abs(x+.27),2.))+
                .5*exp(-27.*pow(abs(x-.69),2.));
        v*=.22+.78*smoothstep(-146.,124.,p.y);
        v+=.008*sin(p.z*1.4)+.004*cos(p.y*6.);
        vec3 tint=mix(vec3(.87,.79,1.),vec3(1.,.82,.64),smoothstep(.29,.82,x));
        // Broad contact shadow from the bound stack over the steel.
        vec2 delta=vec2(world.x-1288.-.19*world.z,world.z-8.);
        vec2 edge=abs(delta)-vec2(85.,112.);
        float shadow=1.-smoothstep(-8.,30.,max(edge.x,edge.y));
        float shade = .71 * shadow;
        if(world.x<1120.){
          for(int i=0;i<6;i++){
            vec3 page=contacts[i];
            vec2 d=abs(world.xz-vec2(page.x,4.))-vec2(page.y,77.);
            shade=max(shade,page.z*(1.-smoothstep(-12.,24.,max(d.x,d.y))));
          }
        }
        gl_FragColor=vec4(v*tint*(1.-shade),1.);
        #include <colorspace_fragment>
      }`,
  });
  const shafts: T.Mesh[] = [];
  const shaftGeometry = new T.CylinderGeometry(19.6, 19.6, 292, 40);
  const capGeometry = new T.CylinderGeometry(14, 14, 8, 32);
  for (let x = 99; x < 1450; x += 40) {
    const roll = mesh(shaftGeometry, metallic, x, -8, 0);
    roll.rotation.x = Math.PI / 2;
    // Conveyor sides taper towards the back of the machine.
    roll.matrixAutoUpdate = false;
    shafts.push(roll);
    mesh(capGeometry, steel, x, -8, 148).rotation.x = Math.PI / 2;
  }
  for (const x of [55, 1470]) {
    const rim = mesh(box(17, 42, 293, 8), steel, x, -24, 0);
    rim.rotation.y = x < 700 ? -0.22 : 0.22;
    rim.position.x += x < 700 ? 28 : -30;
  }
  // Rear wall, roof, chrome return pipe and amber indicator.
  const wall = panel(396, 722, 1011, 835, -142, 30);
  const wallUV = wall.geometry.attributes.uv;
  for (let i = 0; i < wallUV.count; i++) {
    const row = 1058 - wallUV.getY(i) * HEIGHT;
    wallUV.setY(i, (1058 - Math.min(row, 745)) / HEIGHT);
  }
  panel(294, 682, 1106, 699, 74, 245, 16);
  panel(388, 688, 800, 745, -80, 72);
  panel(980, 639, 1093, 698, -12, 154, 19);

  panel(477, 878, 995, 897, 183, 10);
  panel(422, 699, 1032, 742, 193, 330, 22);
  panel(503, 573, 976, 648, -20, 75, 18);
  const pipePoints = [
    [467, 631],
    [467, 546],
    [471, 524],
    [486, 510],
    [510, 506],
    [547, 506],
    [565, 512],
    [578, 525],
    [581, 558],
  ];
  const pipe = new T.CatmullRomCurve3(pipePoints.map(([x, y]) => new T.Vector3(x, elevation(y, -47), -47)));
  project(mesh(new T.TubeGeometry(pipe, 64, 22, 24), enamel, 0, 0, 0));
  panel(431, 591, 502, 634, -10, 32, 8);
  panel(559, 543, 603, 565, -16, 14);
  panel(871, 552, 934, 566, -35, 14);
  const beacon = mesh(new T.CylinderGeometry(22, 23, 48, 36), enamel, 902, elevation(528, -62), -62);
  project(beacon);
  const pulse = mesh(
    new T.CylinderGeometry(22.5, 23.5, 49, 36),
    new T.MeshBasicMaterial({ color: 0xffdd75, transparent: true }),
    902,
    beacon.position.y,
    -62,
  );

  // Exit arch, its orange lining and the window frame in front of the belt.
  // Keep the lining behind the full sweep of the cover and page corners.
  const rear = -290;
  mesh(box(79, 133, 25, 14), new T.MeshBasicMaterial({ color: 0x651508 }), 1153, elevation(732, rear), rear);
  // The front of the arch hides the leaves while they rise from the belt.
  panel(1018, 546, 1131, 905, 238, 12, 1);
  panel(1026, 733, 1119, 979, 208, 327, 18);
  panel(1107, 732, 1131, 918, 185, 105, 10);
  panel(1090, 585, 1209, 720, -244, 12, 1);
  mesh(box(31, 120, 20, 12), new T.MeshBasicMaterial({ color: 0x6e1a00 }), 1187, elevation(708, rear), rear);
  mesh(box(5, 121, 25, 2), ink, 1203, elevation(706, rear), rear);
  panel(1130, 720, 1176, 803, -244, 17);
  panel(1026, 732, 1117, 904, 210, 40);
  panel(991, 694, 1028, 893, 219, 26);
  panel(389, 720, 431, 906, 190, 55, 10);
  panel(424, 704, 468, 904, 205, 24, 7);
  panel(991, 695, 1030, 904, 206, 26, 8);
  panel(470, 888, 1002, 906, 204, 20);
  panel(466, 707, 998, 738, 204, 25);
  const acrylic = new T.MeshPhysicalMaterial({
    color: 0x9682ff,
    transparent: true,
    opacity: 0.12,
    roughness: 0.22,
    clearcoat: 0.35,
    depthWrite: false,
    side: T.DoubleSide,
  });
  mesh(box(567, 213, 8, 4), acrylic, 737, elevation(797, 198), 198);
  const divider = new T.MeshPhysicalMaterial({
    color: 0x7651d5,
    roughness: 0.19,
    transparent: true,
    opacity: 0.47,
    clearcoat: 0.8,
    depthWrite: false,
    side: T.DoubleSide,
  });
  for (let x = 616; x <= 840; x += 74) {
    const fin = mesh(box(10, 160, 214, 5), divider, x + 29, 93, 0);
    fin.rotation.y = -0.27;
    const edge = mesh(box(4, 151, 4, 2), paint(0x9888eb, 0.55), x + 1, 92, 103);
    edge.rotation.x = 0.015;
  }
  // Two opposed feed drums on a shared axle line. The grooves turn with the rubber.
  const drums = [-1, 1].map((direction) => {
    const bracket = new T.Group();
    bracket.position.set(299, 78 + direction * 45, 0);
    bracket.rotation.y = -0.315;
    scene.add(bracket);
    const rubber = paint(0xec4c00, 0.15, 0.62);
    const drum = mesh(new T.CylinderGeometry(44, 44, 188, 64), rubber, 0, 0, 0, bracket);
    drum.rotation.set(0, 0, Math.PI / 2, "ZYX");
    mesh(new T.CylinderGeometry(25, 25, 226, 36), steel, 0, 0, 0, drum);
    for (const y of [-91, 91]) mesh(new T.CylinderGeometry(32, 32, 12, 40), navy, 0, y, 0, drum);
    const rib = paint(0xd64904, 0.16);
    for (let k = 0; k < 12; k++) {
      const a = (k * tau) / 12;
      mesh(new T.CylinderGeometry(0.35, 0.35, 179, 6), rib, 44 * Math.cos(a), 0, 44 * Math.sin(a), drum);
    }
    return drum;
  });

  const maps: T.Texture[] = [finish];
  function statement(label: string) {
    const sheet = document.createElement("canvas");
    sheet.width = 320;
    sheet.height = 512;
    const ctx = sheet.getContext("2d")!;
    ctx.fillStyle = "#fff0df";
    ctx.fillRect(0, 0, 320, 512);
    ctx.fillStyle = "#042621";
    ctx.font = "bold 51px Arial";
    label.split(" ").forEach((word, i) => ctx.fillText(word, 24, 62 + i * 49));
    ctx.fillStyle = "#8a9982";
    for (let i = 0; i < 11; i++) {
      ctx.fillRect(24, 150 + i * 30, i % 3 === 0 ? 265 : 104 + (i % 4) * 15, label ? 3 : 7);
      if (i % 3) ctx.fillRect(234, 150 + i * 30, 55, 3);
    }
    const texture = new T.CanvasTexture(sheet);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    maps.push(texture);
    return new T.MeshStandardMaterial({
      color: 0xbebeb5,
      map: texture,
      side: T.DoubleSide,
      roughness: 0.92,
      emissive: 0x060903,
    });
  }
  // Bend a segmented, double-sided sheet along its feed path. Rows follow one
  // another through the pinch point, then unfold onto the common roller bed.
  const stock = statement("");
  stock.emissive.setHex(0x554936);
  const queue = Array.from({ length: 6 }, (_, i) => {
    const g = new T.PlaneGeometry(108, 292, 6, 32);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const u = 1 - g.attributes.uv.getY(v);
      const across = pos.getX(v);
      const angle = 1.75 * u + i * 2.45;
      pos.setXYZ(
        v,
        u * (243 + 12 * (i % 3)) + across * 0.24,
        across * 0.62 * Math.cos(angle) + 56 * Math.sin(u * 6 + i * 1.75),
        across * Math.sin(angle) + u * 68,
      );
    }
    g.computeVertexNormals();
    return mesh(g, stock, -126, 269 - 59 * i, -206 - i * 30);
  });
  const records = ["Bank Statement", "GST Filing", "Invoice"].map((name, i) => ({
    material: statement(name),
    arrival: 4.95 + i * 0.67,
  }));
  // The binding shares the conveyor clock and camera, including when paused.
  const tray = createTrayPassport(
    cover,
    spread,
    records.map(({ material, arrival }) => ({ map: material.map!, arrival })),
  );
  maps.push(tray.leather, tray.print);
  const output = new T.Group();
  // Align the projected book with the center of the rollers in depth.
  const originZ = tray.pivot.position.y * sin;
  output.position.set(WIDTH / 2, elevation(TOP, originZ), originZ);
  output.rotation.x = -pitch;
  output.add(tray.pivot);
  scene.add(output);
  const receipts = records.map(({ material, arrival }, i) => {
    const paper = mesh(new T.PlaneGeometry(112, 174, 10, 36), material, 0, 0, 0);
    paper.frustumCulled = false;
    const at = (x: number, row: number, z: number) => new T.Vector3(x, elevation(row, z), z);
    const path = new T.CatmullRomCurve3([
      at(-180, [511, 561, 719][i], -38),
      at([81, 272, 48][i], [450, 532, 644][i], -25),
      at([116, 230, 112][i], [571, 658, 758][i], i * 36 - 20),
      at([165, 194, 211][i], [698, 769, 780][i], i * 28 - 41),
      new T.Vector3(300, 78, 0),
      new T.Vector3(410, 66, 0),
      new T.Vector3(539, 22, 0),
      new T.Vector3(762, 17 + 4 * i, 0),
      new T.Vector3(1095, 17 + 4 * i, 0),
    ]);
    const length = path.getLength();
    const center = path.getLengths(200)[50]; // Third of nine control points
    const pos = paper.geometry.attributes.position;
    const pt = new T.Vector3();
    return (t: number) => {
      // Ease into the pinch point, then carry the paper through the arch
      // at belt speed instead of braking to a stop in the window.
      const start = 1 + i * 0.59;
      const uFeed = T.MathUtils.clamp((t - start) / (arrival - start), 0, 1);
      const feed = uFeed * uFeed * (2 - uFeed);
      const reset = ramp(t, 5.52 + i * 0.6, 7.45 + i * 0.43);
      const progress = reset > 0 ? -99 + (center + 99) * reset : center + (length - center) * feed;
      const flat = ramp(progress, center + 55, center + 180);
      const curl = 1 - ramp(feed, 0.8, 0.99);
      const liftScale = flat * curl;
      for (let row = 0; row <= 36; row++) {
        const u = row / 36;
        const distance = progress + (u - 0.5) * 174;
        path.getPointAt(T.MathUtils.clamp(distance / length, 0, 1), pt);
        if (distance < 0) pt.x += distance;
        if (distance > length) pt.x += distance - length;
        const turn = ramp(distance, center + 65, center + 159);
        for (let col = 0; col <= 10; col++) {
          const across = (col / 10 - 0.5) * 108;
          const wave = (1 - flat) * Math.sin(u * 5 + (tau * t) / 3 + i) * 6;
          const lift = liftScale * (7 * Math.sin(7 * u + t * 4.8) + 9 + 6 * (across / 54) ** 2);
          pos.setXYZ(
            row * 11 + col,
            pt.x + across * (1 - turn) + wave,
            pt.y + lift + across * (i === 1 ? -0.32 : 0.22) * (1 - turn),
            pt.z + across * turn * 1.42,
          );
        }
      }
      pos.needsUpdate = true;
      paper.geometry.computeVertexNormals();
      paper.visible = feed < 1 || reset > 0;
      const mid = 18 * 11 + 5;
      contacts[i].set(pos.getX(mid) + 4, 85, paper.visible ? 0.56 * flat * (1 - ramp(pos.getY(mid), 27, 100)) : 0);
    };
  });

  // Interior pages are queued across the four sorting bays. They advance
  // before the named receipts, leaving room for those sheets to join the stack.
  const insertMaterial = statement("");
  insertMaterial.color.setHex(0xaca998);
  const inserts = [562, 716, 882].map((x, i) => {
    const sheet = mesh(new T.PlaneGeometry(112, 188, 8, 18), insertMaterial, x, 31, 0);
    sheet.frustumCulled = false;
    const { position, uv } = sheet.geometry.attributes;
    return (t: number) => {
      const load = ramp(t, 6.65, 8.88);
      const advance = ramp(t, 0.25 + i * 0.13, 3.5 - i * 0.25);
      sheet.visible = t < 3.5 - i * 0.25 || load > 0;
      sheet.position.x = load > 0 ? 295 + (x - 295) * load : x + (1080 - x) * advance;
      contacts[i + 3].set(sheet.position.x + 5, 60, sheet.visible ? 0.4 * ramp(sheet.position.x, 300, 520) : 0);
      sheet.position.y = 23 + i * 4 + 60 * (1 - ramp(sheet.position.x, 299, 543));
      for (let n = 0; n < position.count; n++) {
        const u = uv.getX(n),
          v = uv.getY(n);
        const bend = (1 - advance + load) * Math.sin(u * 4.7 + (t * tau) / 3 + i) * 9;
        position.setXYZ(n, (u - 0.5) * 114 + (v - 0.5) * 36, bend + 6 * Math.sin(v * 5 + i), (0.5 - v) * 184);
      }
      position.needsUpdate = true;
      sheet.geometry.computeVertexNormals();
    };
  });

  let proximity = 0,
    target = 0;
  const hover = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  function approach(event: PointerEvent) {
    if (!hover.matches || event.pointerType === "touch") return;
    const x = event.offsetX / canvas.clientWidth,
      y = event.offsetY / canvas.clientHeight;
    target = 1 - ramp(Math.hypot(x - 0.44, (y - 0.59) * 0.5), 0.2, 0.58);
  }
  function leave() {
    target = 0;
  }
  canvas.addEventListener("pointermove", approach);
  canvas.addEventListener("pointerleave", leave);
  function draw(t: number) {
    const travel = tau * 44 * Math.min(4, (t * 4) / 7.85);
    shafts.forEach((roll) => {
      roll.rotation.y = -travel / 19.6;
      roll.updateMatrix();
      roll.matrix.elements[4] = (roll.position.x - 770) / 3000;
      roll.matrixWorldNeedsUpdate = true;
    });
    drums.forEach((roll, i) => {
      roll.rotation.y = ((i ? -1 : 1) * travel) / 44;
      roll.position.y = (i ? 1 : -1) * proximity * 2.3;
    });
    pulse.material.opacity = 0.06 + proximity * 0.24 + 0.6 * Math.pow(Math.sin((t * tau * 7) / 9), 4);
    queue.forEach((sheet, i) => {
      sheet.position.x = -126 + 10 * Math.sin((t * tau) / 3 + i);
      sheet.rotation.z = 0.1 * Math.sin((t * tau) / 3 + i);
    });
    inserts.forEach((feed) => feed(t));
    receipts.forEach((feed) => feed(t));
    tray.bind(t);
    renderer.render(scene, camera);
  }

  let frame = 0,
    elapsed = 0,
    previous = 0,
    visible = false,
    paused = false;
  // Skip redundant frames on high-refresh displays.
  const frameInterval = 1000 / 60 - 1;
  function animate(now: number) {
    if (previous && now - previous < frameInterval) {
      frame = requestAnimationFrame(animate);
      return;
    }
    if (previous) {
      const dt = Math.min(0.25, (now - previous) / 1000);
      proximity = T.MathUtils.damp(proximity, hover.matches ? target : 0, 7, dt);
      elapsed += dt * (1 + 0.13 * proximity);
    }
    previous = now;
    draw(elapsed % 9);
    frame = requestAnimationFrame(animate);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    previous = 0;
    if (!paused && visible && !document.hidden) frame = requestAnimationFrame(animate);
  }
  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const width = Math.max(1, Math.min(2100, Math.round(canvas.clientWidth * devicePixelRatio)));
    // Extend the stage on wide screens without stretching the model.
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const extra = Math.max(0, (aspect * HEIGHT - WIDTH) / 2);
    camera.left = -extra;
    camera.right = WIDTH + extra;
    camera.updateProjectionMatrix();
    renderer.setSize(width, Math.round(width / aspect), false);
    draw(elapsed % 9);
  }
  const bounds = new ResizeObserver(resize);
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  resize();
  bounds.observe(canvas);
  view.observe(canvas);
  document.addEventListener("visibilitychange", schedule);
  return {
    pause(value: boolean) {
      paused = value;
      schedule();
    },
    dispose() {
      cancelAnimationFrame(frame);
      view.disconnect();
      canvas.removeEventListener("pointermove", approach);
      canvas.removeEventListener("pointerleave", leave);
      bounds.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      const materials = new Set<T.Material>();
      const geometries = new Set<T.BufferGeometry>();
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          geometries.add(obj.geometry);
          for (const material of [obj.material].flat()) materials.add(material);
        }
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      maps.forEach((map) => map.dispose());
      reflections.dispose();
      renderer.dispose();
    },
  };
}
