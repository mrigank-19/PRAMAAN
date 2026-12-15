import * as T from "three";

// Position, height above the paper and twist of the woven strip, in CSS pixels and radians.
export type Knot = [number, number, number, number];
const steps = 80;
const columns = 10;

// Sweep a gently cupped cross section along a cubic path. A changing roll
// exposes the shaded underside at the two folds in the bookmark.
export function satin(scene: T.Scene) {
  const geometry = new T.PlaneGeometry(1, 1, columns, steps);
  const position = geometry.attributes.position as T.BufferAttribute;
  const uv = geometry.attributes.uv;
  position.setUsage(T.DynamicDrawUsage);
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 fabric;
      varying vec3 face;
      void main(){
        face = normalMatrix * normal;
        fabric = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 fabric;
      varying vec3 face;
      void main(){
        vec3 n = normalize(face);
        if(n.z < 0.) n = -n;
        vec3 light = normalize(vec3(-.46,.60,.67));
        float sheen = pow(max(dot(n,normalize(light+vec3(0.,0.,1.))),0.),12.);
        float edge = min(fabric.x,1.-fabric.x);
        float threads = .038*cos(64.*fabric.x+4.*fabric.y)*sin(4.*fabric.y);
        float satin = .27 + .92*max(0.,dot(n,light)) + threads;
        vec3 orange = vec3(1.08,.134,.006)*satin;
        orange += vec3(.54,.25,.068)*sheen;
        orange *= .54 + .46*smoothstep(.0,.065,edge);
        orange += vec3(.52,.29,.105)*(1.-smoothstep(.0,.047,abs(edge-.062)));
        gl_FragColor=vec4(orange,1.);
        #include <colorspace_fragment>
      }`,
  });
  const strip = new T.Mesh(geometry, material);
  strip.frustumCulled = false;
  scene.add(strip);

  const point = new T.Vector4();
  const tangent = new T.Vector4();
  return (knots: Knot[], width: number) => {
    const points = knots.map((values) => new T.Vector4(...values));
    const curves = (points.length - 1) / 3;
    let length = 0;
    for (let row = 0; row <= steps; row++) {
      const fraction = (row / steps) * curves;
      const index = Math.min(curves - 1, Math.floor(fraction));
      const [a, b, c, d] = points.slice(index * 3, index * 3 + 4);
      const t = fraction - index,
        u = 1 - t;
      point
        .copy(a)
        .multiplyScalar(u * u * u)
        .addScaledVector(b, 3 * u * u * t)
        .addScaledVector(c, 3 * u * t * t)
        .addScaledVector(d, t * t * t);
      tangent
        .copy(a)
        .multiplyScalar(-u * u)
        .addScaledVector(b, u * u - 2 * u * t)
        .addScaledVector(c, 2 * u * t - t * t)
        .addScaledVector(d, t * t);
      const magnitude = Math.max(0.001, Math.hypot(tangent.x, tangent.y));
      length += (3 * magnitude * curves) / steps;
      for (let col = 0; col <= columns; col++) {
        const s = col / columns - 0.5;
        const offset = width * s * Math.cos(point.w);
        const rise = width * (s * Math.sin(point.w) - s * s * 0.34);
        const i = row * (columns + 1) + col;
        position.setXYZ(
          i,
          point.x - (tangent.y / magnitude) * offset,
          -point.y - (tangent.x / magnitude) * offset,
          point.z + rise,
        );
        uv.setXY(i, s + 0.5, length / 1.35);
      }
    }
    position.needsUpdate = true;
    uv.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}
