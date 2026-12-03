/** Main pass: baked nebula, sun glow, atmospheric rim, aurora and the lit Earth surface. */
export const EARTH_FRAGMENT = `
precision highp float;
uniform vec2 resolution;
uniform vec2 center;
uniform float radius;
uniform float angle;
uniform float reveal;
uniform float galaxyBrightness;
uniform float surfaceBrightness;
uniform vec4 auroraColor;
uniform vec4 backgroundColor;
uniform float illumination;
uniform float auroraPreview;
uniform float viewAngle;
uniform float clock;
uniform float charge;
uniform float pulse;
uniform float pulseAngle;
uniform float still;
uniform float globeFlip;
uniform vec2 drift;
uniform sampler2D earth;
uniform sampler2D cosmos;
const float PI = 3.141592653589793;

float gauss(float x, float width) { return exp(-x * x / (width * width)); }
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
mat2 rotate(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }

vec3 orientGlobe(vec2 xy) {
  vec3 n = vec3(xy.x, -xy.y, sqrt(max(0., 1. - dot(xy, xy))));
  // Keep Europe in the illuminated region on both wide and portrait screens.
  n.xy = rotate(-2.30267 - viewAngle) * n.xy;
  n.xz = rotate(-2.70) * n.xz;
  n.xy = rotate(-.08) * n.xy;
  return n;
}
vec2 geography(vec3 n) {
  return vec2(atan(-n.z, n.x), asin(clamp(n.y, -1., 1.)));
}
float litMeridian() {
  // Longitude (as a texture u) at the lit patch of the limb in its resting position.
  vec2 sunDirection = vec2(cos(viewAngle), sin(viewAngle));
  return .5 + geography(orientGlobe(sunDirection * (1. - .04 / radius))).x / (2. * PI);
}
vec3 recolor(vec3 source, vec4 tint) {
  return mix(source, tint.rgb * max(source.r, max(source.g, source.b)), tint.a);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y) / resolution.y;
  vec2 q = p - center;
  float distanceToCenter = length(q);
  float d = distanceToCenter - radius;
  float pixel = 1. / resolution.y;
  vec2 radial = vec2(cos(angle), sin(angle));
  vec2 tangent = vec2(-radial.y, radial.x);
  vec2 sun = center + radial * (radius - .007);
  vec2 delta = p - sun;
  float along = dot(delta, tangent);
  float across = dot(delta, radial);
  float angleDistance = acos(clamp(dot(q / max(distanceToCenter, .0001), radial), -1., 1.)) * radius;
  float space = smoothstep(-pixel, pixel, d);
  float inside = 1. - space;
  float verticalFade = smoothstep(.005, .13, p.y) * (1. - smoothstep(.86, 1.02, p.y));
  float rimLocal = gauss(angleDistance, .34);

  // Holding the light bends the distant nebula, while the planet stays still.
  float event = max(pulse, 0.);
  float bloom = smoothstep(0., .32, event) * (1. - smoothstep(1.4, 4.8, event)) * step(0., pulse);
  bloom = max(max(bloom, charge * still * .65), auroraPreview * .75);
  vec2 sky = p - drift * .007;
  vec2 lens = sky - sun;
  float bend = charge * exp(-dot(lens, lens) / .32) * (1. - still);
  sky = sun + rotate(-bend * .46) * lens / (1. - bend * .20);
  vec2 skyUV = vec2(sky.x / (resolution.x / resolution.y), 1. - sky.y);
  vec3 color = recolor(texture2D(cosmos, skyUV).rgb, backgroundColor) * galaxyBrightness * space * (1. + charge * .45 + bloom * .5);

  // Scattering stays on the sky side of the occluding planet.
  vec3 halo = vec3(.105, .026, .065) * gauss(along, .23) * gauss(across, .11);
  halo += vec3(.21, .066, .072) * gauss(along, .12) * gauss(across, .061);
  halo += vec3(.29, .16, .125) * gauss(along, .057) * gauss(across, .033);
  halo += vec3(.57, .48, .40) * gauss(along, .025) * gauss(across, .020);
  color += halo * illumination * space * (1. + charge * 1.4 + bloom * .65);

  // A thin cool atmosphere transitions to warm white beside the hidden sun.
  float line = gauss(d, max(.00042, pixel * .66));
  vec3 rim = mix(vec3(.105, .135, .18), vec3(.85, .64, .48), rimLocal);
  color += rim * illumination * line * verticalFade;
  color += vec3(.20, .078, .06) * illumination * gauss(d, .003) * rimLocal * verticalFade;
  color += vec3(.034, .057, .092) * illumination * exp(-max(d, 0.) / .007) * space * verticalFade * (.2 + .8 * rimLocal);

  // A released solar pulse travels along the limb and awakens auroral curtains.
  vec2 eventRadial = vec2(cos(pulseAngle), sin(pulseAngle));
  vec2 eventSun = center + eventRadial * (radius - .007);
  float eventDistance = acos(clamp(dot(q / max(distanceToCenter, .0001), eventRadial), -1., 1.)) * radius;
  float sweep = gauss(eventDistance - event * .31, .14);
  sweep = max(sweep, auroraPreview * .8);
  float curtainPhase = atan(q.y, q.x);
  float pleats = .5 + .5 * sin(curtainPhase * 185. + 3. * sin(curtainPhase * 37.) + clock * .23);
  float ceiling = .021 + .020 * sin(curtainPhase * 23. + clock * .11);
  float curtain = exp(-abs(d - ceiling) / .025) * (.25 + .75 * pleats);
  vec3 aurora = mix(vec3(.065, .54, .40), vec3(.36, .13, .59), .5 + .5 * sin(curtainPhase * 12.));
  color += recolor(aurora, auroraColor) * curtain * bloom * (.20 + sweep * .70) * verticalFade;
  color += recolor(vec3(.22, .55, .63), auroraColor) * gauss(d, .0025) * sweep * bloom * verticalFade;

  float waveRadius = .025 + event * .32;
  float wave = gauss(length(p - eventSun) - waveRadius, .010 + event * .004);
  color += recolor(mix(vec3(.20, .36, .57), vec3(.36, .16, .33), .5 + .5 * sin(atan(delta.y, delta.x) * 3.)), auroraColor) * wave * bloom * .25 * space * (1. - still);

  if (d < 0.) {
    vec3 normal = orientGlobe(q / radius);
    vec2 geo = geography(normal);
    vec2 uv = vec2(.5) + geo / vec2(2. * PI, PI);
    // The canvas is mirrored by CSS, which would also mirror the continents. Reflecting the
    // longitude about the lit meridian first makes the two flips cancel on the globe.
    if (globeFlip > .5) uv.x = fract(2. * litMeridian() - uv.x);
    vec3 tex = texture2D(earth, uv).rgb;
    float depth = -d;
    float grazing = smoothstep(.002, .033, depth) * exp(-depth / .19);
    float pool = max(gauss(angleDistance, .37), bloom * gauss(eventDistance, .65)) * grazing;
    vec3 surface = mix(tex, vec3(dot(tex, vec3(.2126, .7152, .0722))), .32);
    surface *= vec3(.61, .74, 1.);
    color += surface * pool * (.045 + reveal * .24 + bloom * .20 + charge * .045) * inside * surfaceBrightness * illumination;
    color += vec3(.010, .018, .032) * pool * (reveal + bloom) * inside * surfaceBrightness * illumination;
  }

  // One static sub-byte dither prevents bands without making black space noisy.
  float light = max(color.r, max(color.g, color.b));
  color += (grain(gl_FragCoord.xy) - .5) / 255. * smoothstep(.001, .015, light);
  gl_FragColor = vec4(clamp(color, 0., 1.), 1.);
}
`;
