import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { getQuality } from './quality.js';

const SKY_RADIUS = 200;

const skyVertex = `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const skyFragment = `
  varying vec3 vDirection;
  uniform float night;
  uniform float time;
  uniform float twilight;
  uniform vec3 sunDirection;
  uniform vec3 horizonColor;
  uniform vec3 zenithColor;
  uniform vec3 cloudLight;
  uniform vec3 cloudShade;
  uniform vec3 twilightColor;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 blend = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), blend.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), blend.x), blend.y);
  }

  float cloudDensity(vec2 p) {
    return noise(p) * 0.52 + noise(p * 2.03) * 0.27
      + noise(p * 4.17) * 0.14 + noise(p * 8.31) * 0.07;
  }

  float hash3(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    vec3 blend = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1.0, 0.0, 0.0)), blend.x),
          mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), blend.x), blend.y),
      mix(mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), blend.x),
          mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), blend.x), blend.y),
      blend.z);
  }

  float cloudDensity3(vec3 p) {
    return noise3(p) * 0.52 + noise3(p * 2.03) * 0.27
      + noise3(p * 4.17) * 0.14 + noise3(p * 8.31) * 0.07;
  }

  vec3 nightDetail(vec3 direction) {
    float height = direction.y;
    float arc = dot(direction, normalize(vec3(0.23, 0.83, 0.51)));
    float curl = noise3(direction * 3.1 + vec3(9.4, 6.0, 2.2));
    float band = exp(-abs(arc * 8.0 + (curl - 0.5) * 1.5) * 0.82);
    float dust = cloudDensity3(direction * 3.8 + vec3(4.0, 1.0, 7.0));
    float lanes = cloudDensity3(direction * 7.4 + vec3(0.0, 13.0, 5.0));
    float knots = pow(clamp(dust * 1.38 - lanes * 0.18, 0.0, 1.0), 3.8);
    vec3 coolGas = vec3(0.12, 0.27, 0.62);
    vec3 warmGas = vec3(0.68, 0.17, 0.29);
    vec3 nebula = mix(coolGas, warmGas, smoothstep(0.30, 0.66, curl));
    nebula = nebula * knots * band * 0.83;
    nebula += vec3(1.0, 0.67, 0.39) * pow(knots, 2.9) * band * band * 0.71;

    vec3 grid = direction * 230.0;
    vec3 cell = floor(grid);
    float seed = hash3(cell);
    vec3 center = vec3(hash3(cell + 3.1), hash3(cell + 19.9), hash3(cell + 7.3)) * 0.66 + 0.17;
    vec3 delta = fract(grid) - center;
    float radius = length(delta);
    float pixel = max(max(fwidth(grid.x), fwidth(grid.y)), fwidth(grid.z));
    float spark = 1.0 - smoothstep(0.035, 0.105 + min(0.16, pixel * 0.12), radius);
    spark *= step(0.964 - 0.17 * band * dust, seed);
    spark *= (1.0 - smoothstep(0.55, 1.20, pixel)) * (0.64 + 0.36 * sin(time * 1.1 + seed * 90.0));
    vec3 stellar = mix(vec3(0.44, 0.68, 1.0), vec3(1.0, 0.78, 0.59), curl);
    return (nebula + stellar * spark * 0.62) * smoothstep(-0.015, 0.16, height);
  }

  void main() {
    vec3 direction = normalize(vDirection);
    float height = max(0.0, direction.y);
    vec3 sky = mix(horizonColor, zenithColor, smoothstep(0.0, 0.78, height));
    float daylight = 1.0 - night;
    float sunFacing = max(0.0, dot(direction, sunDirection));
    float sunsetGlow = pow(sunFacing, 5.0) * (1.0 - smoothstep(0.05, 0.65, height));
    sky += vec3(0.29, 0.18, 0.08) * pow(sunFacing, 12.0) * daylight
      + twilightColor * sunsetGlow * twilight * 0.63;
    vec2 p = direction.xz * 2.5 / (height + 0.30) + vec2(11.0, 5.0)
      + time * vec2(0.009, 0.003);
    float scale = cloudDensity(p);
    float bank = smoothstep(0.47, 0.59, scale) * smoothstep(0.018, 0.18, height);
    float towardSun = cloudDensity(p + sunDirection.xz * 0.19);
    float lighting = clamp(0.47 + (scale - towardSun) * 4.0, 0.0, 1.0);
    vec3 cloud = mix(cloudShade, cloudLight, lighting);
    cloud = mix(cloud, twilightColor, twilight * (0.27 + 0.37 * sunFacing));
    sky = mix(sky, cloud, bank * mix(0.98, 0.27, night));
    float aboveSea = smoothstep(-0.12, 0.027, sunDirection.y);
    float rim = pow(sunFacing, 185.0) * (0.15 + twilight * 0.62);
    float disc = smoothstep(0.99913, 0.99943, sunFacing);
    sky += (twilightColor * rim + vec3(1.0, 0.88, 0.58) * disc * 1.45)
      * aboveSea * (1.0 - bank * 0.87) * smoothstep(-0.012, 0.025, direction.y);
    if (night > 0.48) {
      sky += nightDetail(direction) * smoothstep(0.48, 0.98, night) * (1.0 - bank * 0.5);
    }
    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }`;

const PALETTE = {
  horizon: [new T.Color(0xc6e6ef), new T.Color(0x202941)],
  zenith: [new T.Color(0x438fc9), new T.Color(0x080d22)],
  light: [new T.Color(0xfff6df), new T.Color(0x57637b)],
  shade: [new T.Color(0xadcadb), new T.Color(0x2f3853)],
};
const DAWN = new T.Color(0xffbd77);
const DUSK = new T.Color(0xff965d);

function surroundingSea(bounds, material, y) {
  const { min, max } = bounds;
  const oceanEdge = Math.max(Math.abs(min.x), Math.abs(min.z), Math.abs(max.x), Math.abs(max.z));
  const extent = Math.max(950, oceanEdge + 1050);
  const strips = [
    [-extent, -extent, min.x, extent],
    [max.x, -extent, extent, extent],
    [min.x, -extent, max.x, min.z],
    [min.x, max.z, max.x, extent],
  ];
  const positions = [];
  for (const [left, back, right, front] of strips) {
    positions.push(left, y, back, left, y, front, right, y, front,
      left, y, back, right, y, front, right, y, back);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return new T.Mesh(geometry, material);
}

function animatedWater(material, skyUniforms, reflection, shore) {
  const water = material.clone();
  water.customProgramCacheKey = () => 'island-water-' + Boolean(reflection) + '-' + Boolean(shore);
  water.onBeforeCompile = shader => {
    shader.uniforms.islandTime = skyUniforms.time;
    shader.uniforms.islandNight = skyUniforms.night;
    shader.uniforms.islandSun = skyUniforms.sunDirection;
    shader.uniforms.islandSky = skyUniforms.horizonColor;
    shader.uniforms.islandTwilight = skyUniforms.twilight;
    shader.uniforms.islandTwilightColor = skyUniforms.twilightColor;
    if (reflection) {
      shader.uniforms.seaReflection = { value: reflection.getRenderTarget().texture };
      shader.uniforms.seaProjection = reflection.material.uniforms.textureMatrix;
      shader.uniforms.seaToMirror = { value: reflection.matrixWorld.clone().invert() };
    }
    if (shore) {
      shader.uniforms.nearShore = { value: shore.texture };
      shader.uniforms.shoreExtent = { value: shore.extent };
      shader.uniforms.waterLevel = { value: shore.waterLevel };
    }
    shader.vertexShader = 'varying vec3 seaPosition;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nseaPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    );
    shader.fragmentShader = `
      varying vec3 seaPosition;
      uniform float islandTime;
      uniform float islandNight;
      uniform vec3 islandSun;
      uniform vec3 islandSky;
      uniform float islandTwilight;
      uniform vec3 islandTwilightColor;
      ${reflection ? `
        uniform sampler2D seaReflection;
        uniform mat4 seaProjection;
        uniform mat4 seaToMirror;
      ` : ''}
      ${shore ? `
        uniform sampler2D nearShore;
        uniform vec4 shoreExtent;
        uniform float waterLevel;
      ` : ''}
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 p = seaPosition.xz;
      float swell = sin(dot(p, vec2(0.37, 0.29)) - islandTime * 0.32);
      float a = p.x * 2.4 + p.y * 1.2 + islandTime * 1.2 + swell * 1.15;
      float b = p.x * -1.4 + p.y * 4.1 - islandTime * 1.6 - swell * 0.7;
      float c = p.x * 7.7 - p.y * 4.4 + islandTime * 2.3 + swell * 0.55;
      float detail = 1.0 - smoothstep(18.0, 65.0, distance(cameraPosition, seaPosition));
      vec3 waves = cos(vec3(a, b, c)) * (1.0 - smoothstep(vec3(0.45), vec3(2.6), fwidth(vec3(a, b, c))));
      vec3 seaNormal = normalize(vec3(
        dot(waves, vec3(0.12, -0.075, 0.045)) * detail, 1.0,
        dot(waves, vec3(0.05, 0.14, -0.025)) * detail
      ));
      vec3 view = normalize(cameraPosition - seaPosition);
      float fresnel = pow(1.0 - clamp(dot(seaNormal, view), 0.0, 1.0), 3.0);
      float halfAngle = max(dot(seaNormal, normalize(islandSun + view)), 0.0);
      float glint = pow(halfAngle, 72.0);
      float bronze = pow(halfAngle, 21.0) * islandTwilight;
      float sunVisible = smoothstep(-0.07, 0.13, islandSun.y);
      vec3 deep = outgoingLight * (0.62 + 0.07 * sin(a + sin(b)) * detail);
      vec3 mirror = islandSky * 0.8;
      ${reflection ? `
        vec4 projected = seaProjection * seaToMirror * vec4(seaPosition, 1.0);
        vec2 uv = projected.xy / max(projected.w, 0.0001);
        vec2 edge = smoothstep(vec2(0.01), vec2(0.09), min(uv, 1.0 - uv));
        uv += seaNormal.xz * vec2(0.09, 0.045);
        vec3 reflected = texture2D(seaReflection, clamp(uv, 0.0, 1.0)).rgb;
        mirror = mix(mirror, reflected, edge.x * edge.y);
      ` : ''}
      outgoingLight = mix(deep, mirror, 0.18 + 0.70 * fresnel)
        + (vec3(1.0, 0.78, 0.48) * glint * (0.62 + islandTwilight * 0.83)
          + islandTwilightColor * bronze * 0.29) * sunVisible * (1.0 - islandNight) * detail;
      diffuseColor.a = ${reflection ? 'mix(diffuseColor.a, 0.97, fresnel)' : '1.0'};
      ${shore ? `
        vec2 shoreUV = (p - shoreExtent.xy) / shoreExtent.z;
        if (all(greaterThan(shoreUV, vec2(0.0))) && all(lessThan(shoreUV, vec2(1.0)))
          && abs(seaPosition.y - waterLevel) < 0.02) {
          float distanceFromSand = texture2D(nearShore, shoreUV).r * shoreExtent.w;
          float shallows = 1.0 - smoothstep(0.0, 1.75, distanceFromSand);
          float drift = sin(p.x * 2.5 + p.y * 1.7 + islandTime * 0.6) * 0.09;
          float crest = exp(-abs(distanceFromSand - 0.17 - drift - sin(islandTime * 1.1) * 0.08) * 17.0);
          float breakUp = smoothstep(-0.72, 0.81, sin(a + cos(b * 0.45)));
          vec3 aqua = mix(vec3(0.12, 0.35, 0.35), islandSky * 0.38, islandNight);
          vec3 foam = mix(vec3(0.73, 0.83, 0.72), islandSky * 0.65, islandNight);
          outgoingLight = mix(outgoingLight, aqua, shallows * (1.0 - fresnel) * 0.56);
          outgoingLight = mix(outgoingLight, foam, crest * breakUp * 0.48);
          diffuseColor.a = mix(diffuseColor.a, 0.58, shallows * (1.0 - fresnel) * 0.45);
        }
      ` : ''}
      #include <opaque_fragment>
    `);
  };
  return water;
}

/** Painted sky and decorative sea beyond the playable water. */
export function createIslandHorizon(scene, reflections = true) {
  const fitSkyToCamera = getQuality().tier === 'low';
  const uniforms = {
    night: { value: 0 },
    time: { value: 0 },
    twilight: { value: 0 },
    sunDirection: { value: new T.Vector3(0.4, 0.8, 0.2).normalize() },
    horizonColor: { value: new T.Color() },
    zenithColor: { value: new T.Color() },
    cloudLight: { value: new T.Color() },
    cloudShade: { value: new T.Color() },
    twilightColor: { value: DAWN.clone() },
  };
  const sky = new T.Mesh(new T.SphereGeometry(SKY_RADIUS, 40, 20), new T.ShaderMaterial({
    uniforms, vertexShader: skyVertex, fragmentShader: skyFragment,
    side: T.BackSide, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  sky.name = 'painted-island-sky';
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  scene.add(sky);
  const extensions = new Map();
  let islandReflection;

  function addWater(world, water, seabed, shore) {
    if (!water || extensions.has(world)) return;
    const bounds = new T.Box3().setFromObject(water);
    const extension = new T.Group();
    extension.name = 'distant-sea-' + world;
    if (seabed) extension.add(surroundingSea(bounds, seabed.material, 0));
    let mirror;
    if (world === 'blender' && reflections) {
      mirror = new Reflector(new T.PlaneGeometry(1, 1), {
        textureWidth: 640, textureHeight: 360, multisample: 0, clipBias: 0.002,
      });
      mirror.position.y = bounds.max.y;
      mirror.rotation.x = -Math.PI / 2;
      mirror.updateMatrixWorld();
    }
    water.material = animatedWater(water.material, uniforms, mirror, shore);
    water.castShadow = false;
    const distantWater = surroundingSea(bounds, water.material, bounds.max.y);
    extension.add(distantWater);
    if (mirror) islandReflection = { mirror, water, distantWater, initialized: false };
    extension.visible = false;
    extensions.set(world, extension);
    scene.add(extension);
  }

  function update(camera, night, world, dt, solarDirection) {
    sky.visible = world === 'blender' || world === 'flight';
    for (const [name, extension] of extensions) extension.visible = name === world;
    if (!sky.visible) return;
    sky.position.copy(camera.position);
    // A clipped dome exposes the flat scene background through a circular opening.
    // Uniform scaling leaves the sky shader's local directions intact.
    if (fitSkyToCamera) sky.scale.setScalar(Math.min(1, camera.far * 0.95 / SKY_RADIUS));
    uniforms.night.value = night;
    uniforms.time.value += dt;
    if (solarDirection) uniforms.sunDirection.value.copy(solarDirection);
    const altitude = uniforms.sunDirection.value.y;
    const twilight = T.MathUtils.smoothstep(altitude, -0.13, 0.035)
      * (1 - T.MathUtils.smoothstep(altitude, 0.06, 0.46));
    uniforms.twilight.value = twilight;
    uniforms.twilightColor.value.copy(uniforms.sunDirection.value.x > 0 ? DAWN : DUSK);
    uniforms.horizonColor.value.lerpColors(...PALETTE.horizon, night);
    uniforms.horizonColor.value.lerp(uniforms.twilightColor.value, twilight * 0.71);
    uniforms.zenithColor.value.lerpColors(...PALETTE.zenith, night);
    uniforms.cloudLight.value.lerpColors(...PALETTE.light, night);
    uniforms.cloudShade.value.lerpColors(...PALETTE.shade, night);
    if (scene.fog) scene.fog.color.copy(uniforms.horizonColor.value);
  }

  function renderReflection(renderer, camera, world) {
    if (world !== 'blender' || !islandReflection) return;
    const { mirror, water, distantWater } = islandReflection;
    if (camera.position.y <= mirror.position.y) return;
    if (!islandReflection.initialized) {
      if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) {
        mirror.getRenderTarget().texture.type = T.UnsignedByteType;
      }
      islandReflection.initialized = true;
    }
    camera.updateMatrixWorld();
    const waterWasVisible = water.visible;
    const distanceWasVisible = distantWater.visible;
    water.visible = false;
    distantWater.visible = false;
    try {
      mirror.onBeforeRender(renderer, scene, camera);
    } finally {
      water.visible = waterWasVisible;
      distantWater.visible = distanceWasVisible;
    }
  }

  function removeWater(world) {
    const extension = extensions.get(world);
    if (!extension) return;
    extension.removeFromParent();
    for (const mesh of extension.children) mesh.geometry.dispose();
    extensions.delete(world);
  }

  return { addWater, removeWater, update, renderReflection };
}
