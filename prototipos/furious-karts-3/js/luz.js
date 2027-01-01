// Sombras suaves y dispersión subsuperficial, las dos a partir del mismo mapa de
// sombras del sol.
import * as THREE from 'three';

const PROF = 399; // metros entre el plano cercano y el lejano de la cámara del sol (1 a 400)

// Cambia el filtro de sombras de three.js (vale para todos los materiales). Hay que
// llamarla antes del primer cuadro. `ancho` son los metros que cubre el mapa.
//   alta: PCSS. Primero busca qué tapa el sol y a qué distancia está; la penumbra
//         crece con ella: nítida en el contacto, difusa al pie de un edificio alto.
//   baja: radio fijo, 9 lecturas (el filtro PCF original hace 17).
export function instalarSombras(alta, ancho) {
  const trozo = THREE.ShaderChunk.shadowmap_pars_fragment;
  const i = trozo.indexOf('float getShadow('), j = trozo.indexOf('vec2 cubeToUV(');
  if (i < 0 || j < 0) { console.warn('three.js cambió: se usan sus sombras normales.'); return; }
  const filtro = alta ? `
      float tapan = 0.0, dist = 0.0;
      for (int k = 0; k < 12; k++) {
        // 5 lecturas pegadas al punto (contacto) y 7 en un disco ancho. Un obstáculo
        // apartado solo cuenta si está bastante más cerca del sol: si no, una carrocería
        // curva se haría sombra a sí misma.
        vec2 o = (k < 5 ? fkDisco(k, 5.0, giro) * 0.14 : fkDisco(k - 5, 7.0, giro) * 1.1) / FK_ANCHO;
        float b = unpackRGBAToDepth(texture2D(shadowMap, p.xy + o)), z = p.z + dot(pend, o) - length(o) * 4.0 * FK_ANCHO / FK_PROF * step(4.5, float(k));
        if (b < z) { tapan += 1.0; dist += z - b; }
      }
      if (tapan < 0.5) return 1.0;
      if (tapan > 11.5) return 0.0;
      float radio = clamp(dist / tapan * FK_PROF * 0.035, 0.09, 1.1) / FK_ANCHO;
      float luz = 0.0;
      for (int k = 0; k < 20; k++) {
        vec2 o = fkDisco(k, 20.0, giro) * radio;
        luz += texture2DCompare(shadowMap, p.xy + o, p.z + dot(pend, o) - length(o) * 1.2 * FK_ANCHO / FK_PROF);
      }
      return luz / 20.0;` : `
      float luz = 0.0;
      for (int k = 0; k < 9; k++) {
        vec2 o = fkDisco(k, 9.0, giro) * (0.24 / FK_ANCHO);
        luz += texture2DCompare(shadowMap, p.xy + o, p.z + dot(pend, o) - length(o) * 0.8 * FK_ANCHO / FK_PROF);
      }
      return luz / 9.0;`;
  THREE.ShaderChunk.shadowmap_pars_fragment = trozo.slice(0, i) + `
    #define FK_ANCHO ${ancho.toFixed(1)}
    #define FK_PROF ${PROF.toFixed(1)}
    // Puntos repartidos en un disco, girados en cada píxel: el escalón se vuelve grano fino.
    vec2 fkDisco(int k, float n, float giro) { float a = float(k) * 2.3999632 + giro; return sqrt((float(k) + 0.5) / n) * vec2(cos(a), sin(a)); }
    float fkGiro() { return 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
    float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
      vec3 p = shadowCoord.xyz / shadowCoord.w;
      // Pendiente de la superficie vista desde el sol: sin ella, un radio grande haría
      // que el suelo inclinado se sombreara a sí mismo.
      vec3 dx = dFdx(p), dy = dFdy(p);
      float det = dx.x * dy.y - dx.y * dy.x;
      vec2 pend = abs(det) > 1e-16 ? vec2(dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z) / det : vec2(0.0);
      float tope = 3.0 * FK_ANCHO / FK_PROF, l = length(pend);
      if (l > tope) pend *= tope / l;
      if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
      p.z += shadowBias;
      float giro = fkGiro();
      ${filtro}
    }
    // Metros de materia entre la cara por donde entra el sol y este punto.
    float fkGrosor() {
      #if NUM_DIR_LIGHT_SHADOWS > 0
        vec3 p = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
        float borde = max(abs(p.x - 0.5), abs(p.y - 0.5)), s = 0.0, giro = fkGiro();
        if (borde > 0.5) return 1.0;
        for (int k = 0; k < 4; k++) s += max(0.0, p.z - unpackRGBAToDepth(texture2D(directionalShadowMap[0], p.xy + fkDisco(k, 4.0, giro) * (0.3 / FK_ANCHO))));
        return mix(s * 0.25 * FK_PROF, 1.0, smoothstep(0.42, 0.5, borde));
      #else
        return 1.0;
      #endif
    }
  ` + trozo.slice(j);
}

// Cómo atraviesa la luz cada materia. Entran N (normal), S (hacia el sol), V (hacia
// la cámara), g (grosor en metros) y luz (color del sol); sale `pasa`.
const MATERIAS = {
  // Copa: masa de hojas. Brilla a contraluz por los bordes, donde hay poco que
  // atravesar, y la cara en sombra recibe algo de luz difundida por dentro.
  copa: `float queda = exp(-g / 1.3);
    float contra = pow(saturate(dot(V, -normalize(S + N * 0.35))), 3.0);
    float vuelve = saturate((dot(N, S) + 0.7) / 1.7) - saturate(dot(N, S));
    pasa = vec3(1.15, 1.25, 0.35) * queda * (0.55 * vuelve + 1.5 * contra);`,
  // Lámina fina (hoja de palma, lona): la cara de abajo recibe el sol de la de arriba.
  hoja: `float contra = pow(saturate(dot(V, -S)), 4.0);
    pasa = vec3(1.1, 1.2, 0.4) * exp(-max(g - 0.25, 0.0) / 0.6) * saturate(-dot(N, S)) * (0.6 + 0.8 * contra);`,
  lona: `float contra = pow(saturate(dot(V, -S)), 4.0);
    pasa = vec3(1.0, 0.92, 0.8) * exp(-max(g - 0.25, 0.0) / 0.5) * saturate(-dot(N, S)) * (0.5 + 0.6 * contra);`,
  // Piel: la luz se corre hacia la sombra, sobre todo la roja.
  piel: `vec3 w = vec3(0.45, 0.16, 0.08);
    pasa = (saturate((dot(N, S) + w) / (1.0 + w)) - saturate(dot(N, S))) * vec3(1.0, 0.75, 0.6) * exp(-max(g - 0.5, 0.0) / 0.5);`,
};

export function conDispersion(mat, materia) {
  const antes = mat.onBeforeCompile, clave = Object.hasOwn(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => {
    antes.call(mat, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { vec3 N = normal, S = directionalLights[0].direction, V = geometryViewDir, pasa = vec3(0.0);
        #ifdef USE_SHADOWMAP
          float g = fkGrosor();
        #else
          float g = 1.0;
        #endif
        ${MATERIAS[materia]}
        reflectedLight.directDiffuse += pasa * directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb);
      }
      #endif`);
  };
  mat.customProgramCacheKey = () => `${clave}|sss-${materia}`;
  return mat;
}
