import { MeshDepthMaterial, RGBADepthPacking } from 'three';

const patterns = {
  islandGround: `
    vec2 p = worldPoint.xz;
    float broad = islandNoise(p * 0.56);
    float fine = islandNoise(p * 3.1 + 5.6);
    float cover = texture2D(islandGroundCover, clamp(p / 32.0, 0.0, 1.0)).r;
    float turf = smoothstep(0.21, 0.77, cover + (broad - 0.5) * 0.45 + (fine - 0.5) * 0.11);
    float aboveWater = smoothstep(2.04, 3.15, worldPoint.y + broad * 0.23);
    float sloped = smoothstep(0.15, 0.78, face.y);
    float grassWeight = turf * aboveWater * sloped;
    vec3 dune = mix(vec3(0.30, 0.24, 0.126), vec3(0.61, 0.49, 0.28), aboveWater);
    vec3 soil = vec3(0.211, 0.133, 0.069) * (0.83 + fine * 0.32);
    vec3 grass = mix(vec3(0.071, 0.143, 0.030), vec3(0.159, 0.292, 0.057), broad);
    float grains = islandNoise(surface * 24.0) - 0.5;
    float detail = 1.0 - smoothstep(0.05, 0.21, max(length(dFdx(surface)), length(dFdy(surface))));
    diffuseColor.rgb = mix(mix(dune, soil, turf * aboveWater * (1.0 - sloped)), grass, grassWeight)
      * (0.91 + fine * 0.14 + grains * detail * 0.24);
  `,
  expansionGround: `
    vec2 p = worldPoint.xz;
    float patches = islandNoise(p * 0.61);
    float grain = islandNoise(p * 9.7);
    vec3 rgb = diffuseColor.rgb;
    float cover = smoothstep(0.035, 0.22, rgb.g - rgb.r);
    float damp = 1.0 - smoothstep(2.1, 3.4, worldPoint.y + patches * 0.24);
    float closeGrain = 1.0 - smoothstep(0.07, 0.30, max(length(dFdx(p)), length(dFdy(p))));
    diffuseColor.rgb *= (0.92 + patches * 0.17 + (grain - 0.5) * closeGrain * 0.12)
      * mix(vec3(1.0), vec3(0.73, 0.77, 0.77), damp);
    diffuseColor.rgb = mix(diffuseColor.rgb, rgb * vec3(0.91, 0.82, 0.68),
      cover * smoothstep(0.66, 0.88, patches) * 0.28);
  `,
  airportPanels: `
    float seams = smoothstep(0.028, 0.078, abs(fract(surface.x * 1.8 + 0.5) - 0.5));
    float wear = islandNoise(surface * 14.0) * 0.11 + islandNoise(surface * 4.2) * 0.09;
    diffuseColor.rgb *= (0.82 + wear) * mix(0.62, 1.0, seams);
  `,
  airportStone: `
    float aggregate = islandNoise(surface * 23.0) * 0.21;
    float slab = smoothstep(0.018, 0.049, abs(fract(surface.x * 2.5 + 0.5) - 0.5));
    diffuseColor.rgb *= (0.88 + aggregate) * (0.83 + slab * 0.17);
  `,
  volcanoLava: `
    float crust = islandNoise(surface * 1.6) * islandNoise(surface * 3.2);
    diffuseColor.rgb *= mix(vec3(1.0, 0.65, 0.39), vec3(0.33, 0.12, 0.035), smoothstep(0.23, 0.56, crust));
  `,
  volcanicGround: `
    vec2 p = worldPoint.xz;
    float ash = islandNoise(p * 0.078 + 8.3) * 0.68 + islandNoise(p * 0.41) * 0.32;
    float folded = worldPoint.y * 1.48 + islandNoise(p * 0.32) * 2.5;
    float layers = smoothstep(0.69, 0.89, sin(folded) * 0.5 + 0.5) * (1.0 - face.y);
    float grit = islandNoise(surface * 11.0);
    float fine = 1.0 - smoothstep(0.035, 0.19, max(length(dFdx(surface)), length(dFdy(surface))));
    vec3 profile = mix(vec3(0.54, 0.60, 0.65), vec3(1.21, 0.98, 0.79), smoothstep(0.20, 0.73, ash));
    diffuseColor.rgb *= profile * (0.89 + grit * fine * 0.21 - layers * 0.31);
  `,
  coastalGround: `
    vec2 p = worldPoint.xz;
    float meadow = islandNoise(p * 0.087) * 0.66 + islandNoise(p * 0.29 + 5.1) * 0.34;
    float soil = smoothstep(0.52, 0.75, meadow) * smoothstep(0.6, 3.2, worldPoint.y);
    float moss = 1.0 - smoothstep(0.16, 0.43, meadow + islandNoise(p * 0.71) * 0.13);
    float freckles = islandNoise(surface * 17.0);
    float bladeFade = 1.0 - smoothstep(0.035, 0.17, max(length(dFdx(surface)), length(dFdy(surface))));
    float sand = 1.0 - smoothstep(0.14, 0.95, worldPoint.y);
    vec3 greens = mix(vec3(0.65, 0.84, 0.55), vec3(1.11, 1.02, 0.77), meadow);
    diffuseColor.rgb *= mix(greens, vec3(0.79, 0.83, 0.77), sand) * (0.93 + freckles * bladeFade * 0.19);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.21, 0.137, 0.071) * (0.78 + freckles * 0.32), soil * face.y * 0.74);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.69, 0.82, 0.61), moss * (1.0 - sand));
  `,
  flightSnow: `
    float drift = islandNoise(worldPoint.xz * 0.115) * 0.72 + islandNoise(surface * 0.46) * 0.28;
    float wind = sin(surface.x * 2.9 + surface.y * 1.3 + drift * 5.0);
    float powder = islandNoise(surface * 18.0);
    float closeSnow = 1.0 - smoothstep(0.034, 0.17, max(length(dFdx(surface)), length(dFdy(surface))));
    diffuseColor.rgb *= mix(vec3(0.77, 0.84, 0.91), vec3(1.09, 1.08, 1.05), drift)
      * (1.0 + (powder - 0.5) * closeSnow * 0.22 + wind * drift * 0.058);
    float exposed = (1.0 - smoothstep(0.46, 0.71, face.y)) * smoothstep(0.33, 0.61, drift);
    float ice = (1.0 - smoothstep(0.16, 2.8, worldPoint.y)) * smoothstep(0.39, 0.66, drift);
    float outcrop = smoothstep(0.49, 0.75, islandNoise(worldPoint.xz * 0.18 + worldPoint.y * 0.12));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.45, 0.53, 0.64), max(exposed, outcrop * exposed * 1.65));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.68, 0.89, 1.07), ice);
  `,
  snowCanopy: `
    float flakes = islandNoise(surface * 26.0) * 0.45 + islandNoise(surface * 7.5) * 0.55;
    diffuseColor.rgb *= 0.84 + 0.29 * flakes;
  `,
  flightLake: `
    float ripple = sin(surface.x * 4.4 + surface.y * 1.4 + islandNoise(surface * 0.61) * 1.6);
    float fine = sin(surface.x * 1.6 - surface.y * 3.9) * 0.022;
    diffuseColor.rgb *= 0.93 + 0.15 * islandNoise(surface * 0.26) + ripple * 0.068 + fine;
  `,
  bark: `
    float warp = islandNoise(surface * vec2(3.4, 1.1));
    float ridge = surface.x * 14.0 + warp * 1.7;
    float grain = fract(ridge);
    float groove = 1.0 - smoothstep(0.04, 0.22 + fwidth(ridge), grain);
    float ridgeLight = smoothstep(0.16, 0.36, grain) * (1.0 - smoothstep(0.42, 0.71, grain));
    float mottling = islandNoise(surface * vec2(10.0, 2.1));
    float side = 0.70 + mottling * 0.45 + ridgeLight * 0.28 - groove * 0.26;
    // Horizontal cut faces show rings, while the upright faces follow the trunk.
    float rings = sin(length(fract(surface) - 0.5) * 49.0 + warp * 2.1);
    diffuseColor.rgb *= mix(side, 1.05 + 0.16 * rings, face.y);
  `,
  branchBark: `
    float drift = islandNoise(surface * vec2(3.8, 1.3));
    float barkRidge = surface.x * 19.0 + 1.8 * drift;
    float ridge = fract(barkRidge);
    float fineBark = 1.0 - smoothstep(0.21, 0.9, fwidth(barkRidge));
    float crack = 1.0 - smoothstep(0.04, 0.20, min(ridge, 1.0 - ridge));
    float flake = islandNoise(surface * vec2(11.0, 4.8));
    float lichen = smoothstep(0.72, 0.9, islandNoise(surface * vec2(7.0, 5.5)));
    diffuseColor.rgb *= (0.72 + 0.44 * flake - 0.32 * crack * fineBark)
      * mix(vec3(1.04, 0.96, 0.87), vec3(0.82, 1.07, 0.74), lichen);
  `,
  canopy: `
    float patches = islandNoise(surface * 2.9 + vec2(worldPoint.y * 0.2, 5.6));
    float grains = islandNoise(surface * 13.0);
    vec2 leaf = surface * vec2(20.0, 16.0);
    leaf.x += floor(leaf.y) * 0.39;
    float leafSeed = islandHash(floor(leaf));
    vec2 edge = abs(fract(leaf) - 0.5);
    float glimmer = (1.0 - smoothstep(0.20, 0.48, max(edge.x, edge.y))) * leafSeed;
    float fine = 1.0 - smoothstep(0.20, 0.75, max(fwidth(leaf.x), fwidth(leaf.y)));
    vec3 tint = mix(vec3(0.62, 0.81, 0.68), vec3(1.58, 1.26, 0.82), patches);
    diffuseColor.rgb *= tint * (0.83 + grains * 0.3 + glimmer * fine * 0.42);
  `,
  grass: `
    float groundPatch = islandNoise(worldPoint.xz * 0.72);
    vec2 blades = surface * vec2(26.0, 19.0);
    blades.x += floor(blades.y) * 0.37;
    float bladeSeed = islandHash(floor(blades));
    vec2 tip = abs(fract(blades) - 0.5);
    float blade = (1.0 - smoothstep(0.13, 0.35, tip.x + 0.38 * tip.y)) * bladeSeed;
    float closeDetail = 1.0 - smoothstep(0.18, 0.86, max(fwidth(blades.x), fwidth(blades.y)));
    vec3 turf = diffuseColor.rgb * mix(vec3(0.58, 0.70, 0.63), vec3(1.18, 1.11, 0.68), groundPatch);
    turf *= 0.88 + islandNoise(surface * 7.0) * 0.25 + blade * closeDetail * 0.35;
    float lip = smoothstep(0.50, 0.95, fract(worldPoint.y) + islandNoise(surface * 6.4) * 0.17);
    vec3 earth = vec3(0.16, 0.118, 0.068) * (0.75 + islandNoise(surface * 8.0) * 0.65);
    diffuseColor.rgb = mix(earth, turf, max(lip, smoothstep(0.22, 0.78, face.y)));
  `,
  sand: `
    float dunes = islandNoise(surface * 1.8);
    float speckle = islandNoise(surface * 15.0 + 7.0);
    vec2 grains = surface * 39.0;
    float nearGrains = 1.0 - smoothstep(0.21, 0.95, max(fwidth(grains.x), fwidth(grains.y)));
    float grit = (islandHash(floor(grains)) - 0.5) * nearGrains * 0.26;
    vec2 gravel = surface * 8.0;
    float stoneSeed = islandHash(floor(gravel));
    vec2 stoneOffset = fract(gravel) - vec2(0.32 + 0.33 * stoneSeed, 0.51);
    float stone = (1.0 - smoothstep(0.12, 0.23, length(stoneOffset * vec2(0.86, 1.18))))
      * step(0.79, stoneSeed);
    float shoreHeight = worldPoint.y + dunes * 0.19;
    float wet = 1.0 - smoothstep(2.12, 2.76, shoreHeight);
    float wash = sin(shoreHeight * 34.0 + speckle * 1.9) * 0.045 * wet;
    vec3 sandTint = mix(vec3(1.01, 0.95, 0.83), vec3(0.49, 0.55, 0.54), wet);
    float sandRelief = (speckle * 0.008 + islandNoise(surface * 28.0) * 0.003) * nearGrains;
    diffuseColor.rgb *= sandTint * (0.85 + dunes * 0.18 + speckle * 0.15 + grit + wash);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.68 + 0.62 * stoneSeed),
      stone * nearGrains);
  `,
  stone: `
    vec2 tile = surface * vec2(3.1, 3.6);
    tile += vec2(islandNoise(surface * 3.7), islandNoise(surface * 4.1 + 4.0)) * 0.34;
    tile.x += floor(tile.y) * 0.5;
    vec2 edge = abs(fract(tile) - 0.5);
    float mortar = smoothstep(0.35, 0.46, length(pow(edge, vec2(2.0))) * 1.95);
    float stoneColor = islandHash(floor(tile));
    float chip = islandNoise(surface * 24.0);
    vec3 tint = mix(vec3(0.76, 0.82, 0.91), vec3(1.09, 1.02, 0.83), stoneColor);
    diffuseColor.rgb *= tint * (0.77 + chip * 0.34 + stoneColor * 0.18) * (1.0 - 0.46 * mortar);
  `,
};

export function detailIslandSurface(material, kind, groundCover) {
  material.customProgramCacheKey = () => 'island-surface-' + kind;
  material.onBeforeCompile = shader => {
    if (groundCover) shader.uniforms.islandGroundCover = { value: groundCover };
    shader.vertexShader = `
      varying vec3 islandSurfacePosition;
      varying vec3 islandSurfaceNormal;
      ${kind === 'branchBark' ? 'varying vec2 islandBarkUv;' : ''}
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      islandSurfacePosition = position;
      islandSurfaceNormal = normal;
      ${kind === 'branchBark' ? 'islandBarkUv = uv;' : ''}
    `);
    shader.fragmentShader = `
      ${groundCover ? 'uniform sampler2D islandGroundCover;' : ''}
      varying vec3 islandSurfacePosition;
      varying vec3 islandSurfaceNormal;
      ${kind === 'branchBark' ? 'varying vec2 islandBarkUv;' : ''}

      float islandHash(vec2 cell) {
        vec3 p = fract(vec3(cell.xyx) * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float islandNoise(vec2 p) {
        vec2 cell = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(islandHash(cell), islandHash(cell + vec2(1, 0)), f.x),
          mix(islandHash(cell + vec2(0, 1)), islandHash(cell + vec2(1, 1)), f.x),
          f.y
        );
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 face = abs(normalize(islandSurfaceNormal));
      vec3 worldPoint = islandSurfacePosition;
      vec2 surface = ${kind === 'branchBark' ? 'islandBarkUv' :
        'face.y > 0.5 ? worldPoint.xz : vec2(face.x > 0.5 ? worldPoint.z : worldPoint.x, worldPoint.y)'};
      ${patterns[kind]}
    `);
    if (kind === 'sand') {
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor *= mix(1.0, 0.58, wet);
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec3 sandDx = -dFdx(vViewPosition);
        vec3 sandDy = -dFdy(vViewPosition);
        vec3 sandU = cross(sandDy, normal);
        vec3 sandV = cross(normal, sandDx);
        float sandJacobian = dot(sandDx, sandU);
        vec3 sandGradient = sign(sandJacobian)
          * (dFdx(sandRelief) * sandU + dFdy(sandRelief) * sandV);
        normal = normalize(max(abs(sandJacobian), 0.0000001) * normal - sandGradient);
      `);
    }
  };
}

export function animateIslandCanopy(mesh, time) {
  const sway = shader => {
    shader.uniforms.islandCanopyTime = time;
    shader.vertexShader = 'uniform float islandCanopyTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        float slowWind = sin(islandCanopyTime * 1.7 + position.x * 0.69 + position.z * 0.51);
        float flutter = sin(islandCanopyTime * 4.1 + position.y * 2.23 + position.z * 0.8);
        float tipWeight = smoothstep(5.6, 11.2, position.y);
        transformed.x += (slowWind * 0.032 + flutter * 0.009) * tipWeight;
        transformed.z += (slowWind * 0.014 - flutter * 0.006) * tipWeight;
      `,
    );
  };
  const surface = mesh.material.onBeforeCompile;
  mesh.material.onBeforeCompile = shader => {
    surface(shader);
    sway(shader);
  };
  mesh.customDepthMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  mesh.customDepthMaterial.onBeforeCompile = sway;
}
