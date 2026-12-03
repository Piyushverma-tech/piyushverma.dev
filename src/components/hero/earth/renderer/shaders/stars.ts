/** Star pass: point sprites with tails that smear when the light is held. */
export const STAR_VERTEX = `
precision highp float;
attribute vec4 star;
attribute float tail;
uniform vec2 resolution;
uniform vec2 center;
uniform vec2 drift;
uniform float radius;
uniform float angle;
uniform float charge;
uniform float clock;
uniform float pulse;
uniform float pulseAngle;
uniform float still;
varying vec3 tint;
varying float alpha;
varying float sharp;
varying vec2 location;
mat2 rotate(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
void main() {
  vec2 p = star.xy * vec2(resolution.x / resolution.y, 1.);
  p += drift * (.003 + star.w * .009) * (1. - still);
  vec2 sun = center + vec2(cos(angle), sin(angle)) * (radius - .007);
  vec2 delta = p - sun;
  float attraction = exp(-dot(delta, delta) / .40);
  float c = max(0., charge - tail * .026) * (1. - still);
  p = sun + rotate(c * .46 * attraction) * delta * (1. - c * .20 * attraction);
  float e = max(pulse, 0.);
  vec2 eventDelta = p - (center + vec2(cos(pulseAngle), sin(pulseAngle)) * (radius - .007));
  float impulse = exp(-pow((length(eventDelta) - e * .32) / .07, 2.)) * (1. - smoothstep(2., 4.8, e)) * step(0., pulse) * (1. - still);
  p += (eventDelta / max(length(eventDelta), .0001)) * impulse * .004;
  location = p;
  gl_Position = vec4(p.x / (resolution.x / resolution.y) * 2. - 1., 1. - p.y * 2., 0., 1.);
  sharp = step(.988, star.w);
  gl_PointSize = mix(star.z, 20. + star.w * 8., sharp) * max(1., resolution.y / 900.);
  float twinkle = .82 + .18 * sin(clock * (.45 + star.w) + star.w * 123.);
  alpha = (.24 + star.w * .58 + sharp * .55) * twinkle;
  alpha *= tail < .5 ? 1. : charge * (1. - tail / 7.) * .19 * (1. - still);
  alpha *= 1. + impulse * .8;
  tint = mix(vec3(.49, .70, 1.), vec3(1., .69, .49), smoothstep(.32, .90, fract(star.w * 13.7)));
  tint = mix(tint, vec3(.93, .77, 1.), step(.87, fract(star.w * 7.)));
}
`;

export const STAR_FRAGMENT = `
precision highp float;
uniform vec2 center;
uniform float radius;
varying vec3 tint;
varying float alpha;
varying float sharp;
varying vec2 location;
void main() {
  float sky = smoothstep(.001, .004, length(location - center) - radius);
  vec2 p = gl_PointCoord - .5;
  float r = length(p);
  float ordinary = exp(-r * r * 23.);
  float core = exp(-r * r * 2100.);
  float rays = exp(-abs(p.x) * 260. - abs(p.y) * 13.) + exp(-abs(p.y) * 260. - abs(p.x) * 13.);
  float jewel = core * 2. + rays * .65 + exp(-r * r * 55.) * .035;
  gl_FragColor = vec4(tint * mix(ordinary, jewel, sharp), alpha * sky);
}
`;
