/** Baked once into a texture so the animation only samples it. */
export const NEBULA_FRAGMENT = `
precision highp float;
uniform vec2 resolution;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p) {
  float f = 0., a = .5;
  for (int i = 0; i < 6; i++) { f += a * noise(p); p = mat2(.8, -.6, .6, .8) * p * 2.07 + 17.3; a *= .5; }
  return f;
}
void main() {
  vec2 uv = vec2(gl_FragCoord.x / resolution.x, 1. - gl_FragCoord.y / resolution.y);
  vec2 p = uv * vec2(2.1, 1.);
  vec2 warp = vec2(fbm(p * 3.1), fbm(p * 3.1 + 9.7));
  float gas = fbm(p * 7. + warp * 4.);
  float lace = fbm(p * 23. + warp * 7.);
  float rift = abs(uv.y - (.58 - uv.x * .65 + .065 * sin(uv.x * 7.)) + (gas - .5) * .19);
  float band = exp(-pow(rift / .15, 2.));
  float dust = smoothstep(.28, .68, fbm(p * 11. + warp * 5. + 30.));
  float clouds = pow(gas, 2.3) * (.28 + lace * 1.1) * band;
  vec3 cold = mix(vec3(.018, .13, .26), vec3(.28, .045, .16), smoothstep(.14, .80, warp.x));
  cold = mix(cold, vec3(.022, .22, .18), smoothstep(.47, .66, warp.y) * .65);
  vec3 col = cold * clouds * (1. - dust * .82) * 2.4;
  col += vec3(.08, .10, .15) * pow(lace, 4.) * band * .50;
  col += vec3(.005, .007, .014) * pow(fbm(p * 4. + 80.), 2.);
  float speck = pow(hash(gl_FragCoord.xy), 34.) * band * .029;
  col += vec3(.7, .8, 1.) * speck;
  gl_FragColor = vec4(col, 1.);
}
`;
