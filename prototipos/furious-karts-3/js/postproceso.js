// Postproceso: filtros sobre la imagen ya dibujada. Usa las piezas oficiales de
// three.js r160 (vendor/addons, copiadas tal cual del paquete de la misma versión).
//   alta (escritorio): sombreado de contacto (GTAO) + brillo (bloom) + color + SMAA
//   baja (táctil):     brillo a media resolución + color + FXAA
//   no:                sin postproceso (se dibuja directo, como antes)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

// Color de tarde, en espacio lineal y antes del tone mapping: algo más de
// saturación, sombras hacia el azul, luces hacia el ámbar y bordes oscurecidos.
const ColorTarde = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.12 }, uVig: { value: 0.32 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat; uniform float uVig; varying vec2 vUv;
    void main(){
      vec4 t = texture2D(tDiffuse, vUv); vec3 c = t.rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      float k = smoothstep(0.0, 1.2, l);
      c *= mix(vec3(0.94, 0.98, 1.06), vec3(1.05, 1.0, 0.93), k);
      vec2 d = vUv - 0.5; float v = 1.0 - uVig * smoothstep(0.25, 0.85, length(d * vec2(1.25, 1.0)));
      gl_FragColor = vec4(c * v, t.a);
    }`,
};

export function crearPostproceso(renderer, scene, camera, { calidad = 'alta', ocultarEnAO = () => [] } = {}) {
  if (calidad === 'no') {
    return { calidad, render() { renderer.render(scene, camera); }, setSize() {} };
  }
  const alta = calidad === 'alta';
  const comp = new EffectComposer(renderer); // destino HalfFloat: el brillo ve valores por encima de 1
  comp.setPixelRatio(renderer.getPixelRatio());
  comp.setSize(innerWidth, innerHeight);
  comp.addPass(new RenderPass(scene, camera));

  if (alta) {
    const w = innerWidth * renderer.getPixelRatio(), h = innerHeight * renderer.getPixelRatio();
    const ao = new GTAOPass(scene, camera, w, h);
    ao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.5, thickness: 2.5, scale: 1.0, samples: 12 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    ao.blendIntensity = 0.9;
    // El cielo, el humo y las marcas no deben recibir ni dar sombra de contacto.
    const render = ao.render.bind(ao);
    ao.render = (...a) => {
      const ocultos = ocultarEnAO().filter(o => o.visible);
      for (const o of ocultos) o.visible = false;
      ao.overrideVisibility(); ao.renderOverride(a[0], ao.normalMaterial, ao.normalRenderTarget, 0x7777ff, 1.0); ao.restoreVisibility();
      for (const o of ocultos) o.visible = true;
      ao._renderGBuffer = false; render(...a); ao._renderGBuffer = true;
    };
    comp.addPass(ao);
  }

  const escala = alta ? 1 : 0.5;
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.5, 2.6);
  comp.addPass(bloom);
  const pr = renderer.getPixelRatio();
  bloom.setSize(innerWidth * pr * escala, innerHeight * pr * escala);
  comp.addPass(new ShaderPass(ColorTarde));
  comp.addPass(new OutputPass()); // tone mapping (ACES) y paso a sRGB

  let aa;
  if (alta) aa = new SMAAPass(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());
  else { aa = new ShaderPass(FXAAShader); }
  comp.addPass(aa);
  const ajustarFXAA = () => {
    if (aa.material && aa.material.uniforms.resolution) aa.material.uniforms.resolution.value.set(1 / (innerWidth * renderer.getPixelRatio()), 1 / (innerHeight * renderer.getPixelRatio()));
  };
  ajustarFXAA();

  return {
    calidad, comp,
    render(dt) { comp.render(dt); },
    setSize(w, h) {
      comp.setSize(w, h);
      bloom.setSize(w * renderer.getPixelRatio() * escala, h * renderer.getPixelRatio() * escala);
      ajustarFXAA();
    },
  };
}
