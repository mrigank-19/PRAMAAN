import * as T from "three";
import { satin, type Knot } from "./satin";

const width = 820;
const depth = 555;

function panel(thickness: number, inset = 0) {
  const w = width / 2 - inset,
    h = depth - inset;
  const shape = new T.Shape();
  shape.moveTo(-w, 0);
  shape.lineTo(w, 0);
  shape.lineTo(w, 34 - h);
  shape.quadraticCurveTo(w, -h, w - 34, -h);
  shape.lineTo(34 - w, -h);
  shape.quadraticCurveTo(-w, -h, -w, 34 - h);
  shape.closePath();
  return new T.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelSize: 2,
    bevelThickness: 1.6,
    bevelSegments: 3,
    curveSegments: 10,
  });
}

// One atlas for both printed pages. The outer gold stamp reads upright
// when the long binding is vertical, before the quarter turn.
function printedPanel(face: "cover" | "mill" | "profile" | "flyleaf") {
  const geometry = panel(face === "cover" ? 10 : face === "profile" ? 9 : 3);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / width + 0.5;
    const y = -position.getY(i) / depth;
    if (face === "cover") uv.setXY(i, y, x);
    else if (face === "flyleaf") uv.setXY(i, 0.21 + 0.58 * y, 0.52 + 0.45 * x);
    else {
      const top = face === "mill";
      const left = top ? 81 + 3 * y : 89 - 26 * y;
      const right = top ? 885 - 3 * y : 879 + 22 * y;
      uv.setXY(i, T.MathUtils.lerp(left, right, x) / 964, 1 - T.MathUtils.lerp(457, top ? 18 : 908, y) / 941);
    }
  }
  return geometry;
}

function texture(image: HTMLImageElement) {
  const map = new T.Texture(image);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

function passport(cover: T.Texture, print: T.Texture, onTray = false) {
  // The machinery has a bright chrome environment. Use a matte finish
  // here to keep the leather dark even as the cover passes the lights.
  const leather = onTray
    ? new T.MeshLambertMaterial({ map: cover, emissiveMap: cover, emissive: 0xffffff, emissiveIntensity: 0.18 })
    : new T.MeshStandardMaterial({ map: cover, roughness: 0.68, metalness: 0.04 });
  if (!onTray) {
    leather.bumpMap = cover;
    leather.bumpScale = 0.45;
  }
  // Enlarge the stamped mark without stretching the stitching around the perimeter.
  leather.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 coverNormal;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ncoverNormal = normalMatrix * normal;",
      );
    shader.fragmentShader =
      "varying vec3 coverNormal;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      vec2 stamp=vMapUv-vec2(.542,.619);
      float rim=smoothstep(.155,.36,length(stamp));
      vec4 grain=texture2D(map,vMapUv-.265*(1.-rim)*stamp);
      float foil=smoothstep(.07,.28,grain.r-grain.b);
      float reflection=stamp.x+.42*stamp.y-.27*coverNormal.y-.18*coverNormal.x+.2;
      float glint=exp(-240.*reflection*reflection);
      grain.rgb*=mix(1.08,.97,foil);
      grain.rgb+=vec3(.54,.38,.16)*glint*foil;
      diffuseColor*=grain;
    `,
      );
  };
  const binding = new T.MeshStandardMaterial({ color: 0x043934, roughness: 0.5 });
  const paper = onTray
    ? new T.MeshLambertMaterial({ color: 0xf5dfbd, emissive: 0x6d5d45 })
    : new T.MeshStandardMaterial({ color: 0xf2dfc3, roughness: 0.9 });
  const page = new T.MeshLambertMaterial({
    map: print,
    emissiveMap: print,
    emissive: 0xffffff,
    emissiveIntensity: 0.08,
  });
  // Ambient occlusion along the inner fold of the printed spread.
  if (!onTray)
    page.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\ndiffuseColor.rgb*=1.-.24*exp(-52.*abs(vMapUv.y-.5143));",
      );
    };
  const pivot = new T.Group();
  const book = new T.Group();
  const lid = new T.Group();
  pivot.add(book);
  book.add(lid);

  const backing = new T.Mesh(panel(9), binding);
  backing.position.z = -39;
  const pageBlock = new T.Group();
  pageBlock.add(backing);
  const stack = panel(2.9, 9);
  for (let i = 0; i < 4; i++) {
    const layer = new T.Mesh(stack, paper);
    layer.position.z = -28 + i * 5.6;
    pageBlock.add(layer);
  }
  const lower = new T.Mesh(printedPanel(onTray ? "flyleaf" : "profile"), [page, binding]);
  lower.position.z = onTray ? -5 : -11;
  const spine = new T.Mesh(new T.CylinderGeometry(15, 15, width - 6, 24), binding);
  spine.rotation.z = Math.PI / 2;
  spine.position.z = -18;
  book.add(pageBlock, lower, spine);

  const front = new T.Mesh(printedPanel("cover"), [leather, binding]);
  front.position.z = 7;
  const engraving = new T.Mesh(printedPanel("mill"), [onTray ? paper : page, binding]);
  engraving.position.z = 2;
  lid.add(front, engraving);
  book.position.y = depth / 2;
  pivot.rotation.z = Math.PI / 2;
  return { pivot, book, lid, pageBlock };
}

// This transform is shared by the output tray and the bookmark in the page overlay.
const trayAngle = new T.Euler(-1.04, 0.19, Math.PI / 2, "YXZ");
const trayScale = 187 / depth;
const trayCenter = new T.Vector3(545, -339, 0);

export function createTrayPassport(
  cover: HTMLImageElement,
  spread: HTMLImageElement,
  records: { map: T.Texture; arrival: number }[],
) {
  const leather = texture(cover);
  const print = texture(spread);
  const { pivot, book, lid } = passport(leather, print, true);
  pivot.rotation.copy(trayAngle);
  pivot.scale.setScalar(trayScale);
  pivot.position.copy(trayCenter);

  // Each receipt becomes a leaf of the book. Integrate the changing angle
  // down the page so the edge curls without stretching the paper.
  const segments = 28;
  const blank = new T.MeshLambertMaterial({ color: 0xffeed6, side: T.BackSide });
  const leaves = records.map(({ map, arrival }, index) => {
    const geometry = new T.PlaneGeometry(1, 1, segments, 1);
    const position = geometry.attributes.position as T.BufferAttribute;
    position.setUsage(T.DynamicDrawUsage);
    const shade = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
    geometry.setAttribute("color", shade);
    const leaf = new T.Mesh(
      geometry,
      new T.MeshLambertMaterial({
        map,
        vertexColors: true,
        emissiveMap: map,
        emissive: 0xffffff,
        emissiveIntensity: 0.17,
      }),
    );
    const back = new T.Mesh(geometry, blank);
    back.frustumCulled = false;
    leaf.add(back);
    leaf.frustumCulled = false;
    book.add(leaf);
    let previous = -1,
      previousShadow = -1;
    return (t: number) => {
      const progress = T.MathUtils.smoothstep(t, arrival + 0.07, arrival + 1);
      // The next leaf casts a moving shadow, broad while lifted and
      // narrow as its free edge settles against this sheet.
      const next = records[index + 1];
      const cast = next
        ? T.MathUtils.smoothstep(t, next.arrival + 0.07, next.arrival + 1)
        : T.MathUtils.smoothstep(t, 7.39, 8.65);
      if (progress === previous && cast === previousShadow) return;
      previousShadow = cast;
      previous = progress;
      leaf.visible = progress > 0;
      if (!leaf.visible) return;
      const reach = 1 - Math.cos(Math.PI * cast);
      const arc = Math.sin(Math.PI * progress);
      let across = 0;
      let height = 0.6 + index * 1.6;
      for (let col = 0; col <= segments; col++) {
        if (col > 0) {
          const bend = ((col - 0.5) / segments - 0.5) * 1.1 * arc;
          const angle = Math.PI * (1 - progress) + bend;
          across += (Math.cos(angle) * (depth - 23)) / segments;
          height += (Math.sin(angle) * (depth - 23)) / segments;
        }
        const u = col / segments;
        const light = 1 - 0.24 * Math.exp(-12 * u) - 0.33 * T.MathUtils.smoothstep(reach - u, 0.66, 1.1);
        shade.setXYZ(col, light, light, light);
        shade.setXYZ(col + segments + 1, light, light, light);
        position.setXYZ(col, width / 2 - 18, -across, height);
        position.setXYZ(col + segments + 1, 18 - width / 2, -across, height);
      }
      shade.needsUpdate = true;
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    };
  });
  function bind(t: number) {
    const open = T.MathUtils.smoothstep(t, 3.05, 4.77);
    const close = T.MathUtils.smoothstep(t, 7.39, 8.65);
    lid.rotation.x = -Math.PI * (open - close);
    leaves.forEach((update) => update(t));
  }
  return { pivot, bind, leather, print };
}

// The name is printed into a transparent layer on the cover so it follows
// the exact angle of the leather and can be updated without rebuilding the scene.
function emboss(lid: T.Group) {
  const surface = document.createElement("canvas");
  surface.width = 1024;
  surface.height = 430;
  const ctx = surface.getContext("2d")!;
  const map = new T.CanvasTexture(surface);
  map.colorSpace = T.SRGBColorSpace;
  const letters = new T.Mesh(new T.PlaneGeometry(480, 295), new T.MeshBasicMaterial({ map, transparent: true }));
  const sweep = { value: 1 };
  letters.material.onBeforeCompile = (shader) => {
    shader.uniforms.sweep = sweep;
    shader.fragmentShader =
      "uniform float sweep;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\nfloat d=vMapUv.x-.22*vMapUv.y+.4-1.8*sweep;\ndiffuseColor.rgb+=vec3(.9,.7,.35)*exp(-48.*d*d);",
      );
  };
  letters.rotation.z = -Math.PI / 2;
  letters.position.set(-136, -depth * 0.54, 20);
  lid.add(letters);
  return {
    map,
    stamp(progress: number) {
      sweep.value = progress;
      const press = Math.sin(Math.PI * progress);
      letters.position.z = 20 - 1.1 * press;
      letters.scale.setScalar(1 - 0.024 * press);
    },
    set(name: string) {
      ctx.clearRect(0, 0, surface.width, surface.height);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = "inherit";
      const chars = Array.from(name);
      ctx.font = '800 124px "Manrope Variable", sans-serif';
      const rows =
        ctx.measureText(name).width < 1550
          ? [name]
          : [
              chars.slice(0, Math.ceil(chars.length / 2)).join(""),
              chars.slice(Math.ceil(chars.length / 2)).join(""),
            ];
      const size = Math.min(124, (124 * 988) / Math.max(...rows.map((line) => ctx.measureText(line).width), 1));
      ctx.font = "800 " + size + 'px "Manrope Variable", sans-serif';
      ctx.shadowColor = "#130e08";
      ctx.shadowOffsetY = 7;
      ctx.shadowBlur = 7;
      const gold = ctx.createLinearGradient(0, 100, 0, 290);
      gold.addColorStop(0, "#edaa47");
      gold.addColorStop(0.48, "#fff1a6");
      gold.addColorStop(1, "#e7a741");
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#88521b";
      rows.forEach((row, i) => ctx.strokeText(row, 512, 218 + (i - (rows.length - 1) / 2) * size * 1.24, 995));
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = gold;
      rows.forEach((row, i) => ctx.fillText(row, 512, 215 + (i - (rows.length - 1) / 2) * size * 1.24, 995));
      map.needsUpdate = true;
    },
  };
}

type Rect = { x: number; y: number; w: number; h: number };
export type Layout = {
  width: number;
  height: number;
  tray: Rect;
  reader: Rect;
  board: Rect;
  end: Rect;
  mobile: boolean;
};

export function createScene(canvas: HTMLCanvasElement, cover: HTMLImageElement, spread: HTMLImageElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) throw new Error("WebGL 2 unavailable");
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0, 1, 0, -1, 0.1, 12000);
  camera.position.z = 6000;
  const key = new T.DirectionalLight(0xfffaf2, 1.9);
  key.position.set(-260, 460, 1150);
  const fill = new T.AmbientLight(0xffffff, 1.82);
  scene.add(key, fill);

  // Keep the long ribbons in page coordinates. Give the turning book its
  // own lens so the edge nearest the reader grows as the cover lifts.
  const readerScene = new T.Scene();
  const lens = new T.PerspectiveCamera(30, 1, 1, 30000);
  readerScene.add(key.clone(), fill.clone());
  renderer.autoClear = false;

  const leather = texture(cover);
  const print = texture(spread);
  const { pivot, book, lid, pageBlock } = passport(leather, print);
  const personal = pivot.clone();
  // The reader artwork already includes the sheets and stitched leather
  // edge. Only the tray and closed personalized book need a separate block.
  pageBlock.visible = false;
  const label = emboss(personal.children[0].children[0] as T.Group);
  readerScene.add(pivot);
  scene.add(personal);
  const lead = satin(scene),
    loop = satin(scene),
    bridge = satin(scene),
    tail = satin(scene);
  let layout: Layout;
  let buckle: T.Vector3;
  let ribbonWidth = 0;
  function setLayout(next: Layout) {
    layout = next;
    const { tray, board, end, width: w, height: h, mobile } = layout;
    const ratio = Math.min(
      devicePixelRatio,
      2,
      Math.sqrt(4200000 / (w * h)),
      renderer.capabilities.maxTextureSize / Math.max(w, h),
    );
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    camera.right = w;
    camera.bottom = -h;
    camera.updateProjectionMatrix();
    const { reader } = layout;
    const centerX = reader.x + reader.w * (mobile ? 0.5 : 0.465);
    const centerY = reader.y + reader.h * 0.466;
    const distance = reader.w * 9.5;
    lens.position.set(centerX, -centerY, distance);
    lens.fov = T.MathUtils.radToDeg(2 * Math.atan((h * 0.5) / distance));
    lens.far = distance * 2;
    lens.setViewOffset(w, h, w / 2 - centerX, h / 2 - centerY, w, h);
    lens.updateMatrixWorld();
    pivot.position.set(centerX, -centerY, 0);
    ribbonWidth = Math.max(7, Math.min(27, w * 0.016));
    const unit = tray.h / 604;
    buckle = new T.Vector3(-416, depth / 2 - 86, -20)
      .multiplyScalar(trayScale)
      .applyEuler(trayAngle)
      .add(trayCenter)
      .multiplyScalar(unit);
    buckle.x += tray.x + tray.w / 2;
    buckle.y -= tray.y;
    personal.position.set(end.x + end.w * 0.5, -end.y - end.h * 0.5, 1200);
    personal.scale.setScalar((end.w * 0.765) / depth);
    personal.rotation.set(-0.961, -0.195, Math.PI * 0.493, "YXZ");
    const bookmark = personal.children[0].localToWorld(new T.Vector3(-389, -99, -12));
    const dx = bookmark.x,
      dy = -bookmark.y;
    const bx = board.x + board.w * 0.92,
      by = board.y + board.h * 0.88;
    const channel = mobile ? w * 0.964 : w * 0.565;
    const bend = mobile ? w * 0.028 : w * 0.067;
    const slack = Math.min(end.w * 0.18, (dy - by) * 0.27);
    tail(
      mobile
        ? [
            [bx, by, 2, 0.1],
            [w * 0.987, by + 22, 7, 0.53],
            [channel - bend, by + slack, 18, 1.05],
            [channel, by + 3 * slack, 12, 0.38],
            [channel + bend * 0.5, dy - slack * 2, 7, -0.12],
            [w * 0.956, dy - slack * 0.42, 12, -0.89],
            [w * 0.79, dy, 3, -0.22],
            [w * 0.67, dy + slack * 0.32, 4, 0.32],
            [dx + slack, dy + slack, 5, 0.42],
            [dx, dy, 3, 0.16],
          ]
        : [
            [bx, by, 1, 0.18],
            [channel, by + 8, 6, 0.16],
            [channel + bend * 0.26, by + slack * 0.7, 19, 0.73],
            [channel, by + slack * 1.28, 17, 0.99],
            [channel - bend * 0.34, by + slack * 2, 6, 0.59],
            [channel - bend, dy - slack, 15, -0.62],
            [channel - bend * 0.5, dy, 10, -1.08],
            [channel - bend * 0.24, dy + slack * 0.54, 4, -0.59],
            [dx - slack * 0.4, dy + slack * 0.78, 6, 0.15],
            [dx, dy, 2, 0.08],
          ],
      ribbonWidth * 1.13,
    );
  }

  function draw(progress: number, effects: { x: number; y: number; stamp: number }) {
    label.stamp(effects.stamp);
    const { reader, board, width: w, mobile } = layout;
    const turn = T.MathUtils.smoothstep(progress, 0.055, 0.37);
    const open = T.MathUtils.smoothstep(progress, 0.41, 0.94);
    const settle = T.MathUtils.smoothstep(open, 0.64, 1);
    const tilt = 0.12 + 0.24 * turn + 0.51 * T.MathUtils.smoothstep(open, 0.03, 0.62);

    const hover = T.MathUtils.smoothstep(progress, 0.94, 1);
    pivot.rotation.set(-tilt + effects.y * hover * 0.033, -effects.x * hover * 0.064, (Math.PI / 2) * (1 - turn));
    // Center the spread on the projected edges, including the point where
    // the raised lid crosses the spine and starts extending above it.
    const tip = -Math.cos(tilt + Math.PI * open);
    const exposed = (tip + Math.sqrt(tip * tip + 0.005)) * 0.5;
    book.position.y = depth * 0.5 * (1 - exposed / Math.cos(tilt)) + 5 * settle;
    // Leave room for the corners during the turn, and for the full height
    // of the inside cover as it passes the camera.
    const widthScale = (reader.w / width) * (0.78 - 0.11 * Math.sin(Math.PI * turn) + 0.182 * settle);
    const heightScale = (reader.h * 0.922) / (depth * (Math.cos(tilt) + exposed) + 9);
    pivot.scale.setScalar(Math.min(widthScale, heightScale));
    lid.rotation.x = -Math.PI * open;
    const point = (x: number, y: number) => {
      const p = book.localToWorld(new T.Vector3(x, y, -10)).project(lens);
      return { x: ((p.x + 1) * w) / 2, y: ((p.y - 1) * layout.height) / 2 };
    };
    const edge = point(-403, -19);
    const x = edge.x,
      y = -edge.y;
    const radius = reader.w * (mobile ? 0.075 : 0.089);
    const outX = buckle.x,
      outY = -buckle.y;
    const cx = reader.x + reader.w * (0.58 + 0.06 * turn);
    const cy = reader.y + reader.h * (0.395 - 0.24 * settle);
    if (mobile) {
      const gutter = w * 0.972;
      lead(
        [
          [outX, outY, 4, 0],
          [outX + 10, outY + 45, 18, 0.38],
          [gutter, outY + 24, 4, 1],
          [gutter, outY + 88, 5, 0.36],
          [gutter, cy - 72, 3, -0.21],
          [gutter, cy - 18, 17, 0.94],
          [cx, cy, 3, 0.28],
        ],
        ribbonWidth,
      );
    } else {
      lead(
        [
          [outX, outY, 5, 0],
          [outX + radius * 0.56, outY + radius * 1.53, 18, -0.28],
          [outX + radius * 0.78, cy - radius * 1.83, 14, 1.09],
          [cx, cy, 2, 1.29],
        ],
        ribbonWidth,
      );
    }

    // Rotate the small loop in the same coordinate system as the spine.
    const local = (u: number, v: number, z: number, twist: number): Knot => {
      const a = (Math.PI / 2) * (1 - turn);
      return [
        x + radius * (u * Math.cos(a) + v * Math.sin(a)),
        y + radius * (v * Math.cos(a) - u * Math.sin(a)),
        z,
        twist,
      ];
    };
    loop(
      [
        local(0.2, 0, 12, 0),
        local(-0.74, -0.21, 24, -0.13),
        local(-1.12, 0.05, 20, 0.05),
        local(-1.08, 0.47, 16, 0.89),
        local(-1.05, 0.79, 12, 2.31),
        local(-0.45, 0.92, 5, 3.2),
        local(0.25, 1.09, 1, 3.35),
      ],
      ribbonWidth * 1.04,
    );
    const start = point(-343, -depth * 0.89);
    const tx = board.x + board.w * 0.565,
      ty = board.y + 25;
    const baseX = start.x,
      baseY = -start.y;
    const under = reader.y + reader.h * 0.93;
    if (mobile) {
      bridge(
        [
          [baseX, baseY, 1, 0.45],
          [baseX - radius * 2, under + radius * 3, 16, 0.84],
          [tx - radius * 0.9, ty - radius * 0.55, 8, -0.28],
          [tx, ty, 3, 0.51],
        ],
        ribbonWidth,
      );
    } else {
      bridge(
        [
          [baseX, baseY, 2, 0.74],
          [baseX - radius * 0.65, under + radius * 0.44, 10, 1.05],
          [tx + radius * 0.3, ty - radius * 2.28, 22, -0.12],
          [tx, ty, 4, 0.85],
        ],
        ribbonWidth,
      );
    }
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(readerScene, lens);
  }
  return {
    setLayout,
    draw,
    setName: label.set,
    dispose() {
      const geometries = new Set<T.BufferGeometry>();
      const materials = new Set<T.Material>();
      for (const root of [scene, readerScene])
        root.traverse((obj) => {
          if (obj instanceof T.Mesh) {
            geometries.add(obj.geometry);
            for (const material of [obj.material].flat()) materials.add(material);
          }
        });
      for (const item of [...geometries, ...materials, leather, print, label.map, renderer]) item.dispose();
    },
  };
}
