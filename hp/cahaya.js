// Pendar: gambar dibuat dengan terang tanpa batas, bagian yang sangat terang disebar, lalu semuanya dipadatkan ke layar.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const VERT = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}'
const pass = (uniforms, fragmentShader, more) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, ...more }))
const STEPS = 5
// Tingkat ketajaman: skala sisi gambar. Semua ukurannya disiapkan sekali, jadi berpindah tingkat di tengah lagu tidak membekukan layar.
export const LEVEL = [1, .82, .68, .56, .46]

export class Glow {
  constructor(renderer, light = false) {
    this.r = renderer; const rt = o => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o })
    this.sets = LEVEL.map((k, i) => ({ k, base: rt({ depthBuffer: true, samples: light ? i < 3 ? 2 : 0 : 4 }), mips: Array.from({ length: STEPS }, () => rt()) })); this.use(0)
    this.down = pass({ map: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } }, `varying vec2 u;uniform sampler2D map;uniform vec2 px;uniform float cut;
      vec3 s(vec2 o){vec3 c=min(texture2D(map,u+o*px).rgb,vec3(12.));if(cut>0.){float m=max(c.r,max(c.g,c.b));c*=smoothstep(cut,cut+.7,m);}return c;}
      void main(){gl_FragColor=vec4(s(vec2(0.))*.4+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.15,1.);}`)
    this.up = pass({ map: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, `varying vec2 u;uniform sampler2D map;uniform vec2 px;uniform float k;
      void main(){vec3 c=texture2D(map,u).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i<2?1.:-1.,mod(float(i),2.)<.5?1.:-1.);c+=texture2D(map,u+d*px).rgb;c+=texture2D(map,u+vec2(d.x*step(mod(float(i),2.),.5),d.x*step(.5,mod(float(i),2.)))*px).rgb*2.;}gl_FragColor=vec4(c/16.*k,1.);}`, { blending: THREE.AdditiveBlending, transparent: true })
    this.last = pass({ map: { value: null }, glow: { value: null }, amount: { value: .5 }, kick: { value: 0 }, tint: { value: new THREE.Color() } }, `varying vec2 u;uniform sampler2D map,glow;uniform float amount,kick;uniform vec3 tint;
      void main(){vec2 d=u-.5;float e=dot(d,d),k=kick*.02*e*4.;vec3 c=vec3(texture2D(map,u+d*k).r,texture2D(map,u).g,texture2D(map,u-d*k).b)+texture2D(glow,u).rgb*amount;
      c+=tint*kick*smoothstep(.16,.6,e)*.16;c*=1.-smoothstep(.2,.75,e)*.45;
      float m=max(c.r,max(c.g,c.b));if(m>.75){float n=.75+.25*(1.-exp(-(m-.75)/.6));c*=n/m;c=mix(c,vec3(n),smoothstep(1.4,5.,m)*.75);}
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`)
  }
  use(i) { this.at = i; this.base = this.sets[i].base; this.mips = this.sets[i].mips }
  size(w, h) {
    for (const { k, base, mips } of this.sets) {
      const W = Math.round(w * k), H = Math.round(h * k); base.setSize(W, H); let x = W / 2, y = H / 2 // mulai seperempat: empat ketukan sampelnya pas menutup 4x4 titik
      for (const m of mips) { x = Math.max(2, Math.round(x / 2)); y = Math.max(2, Math.round(y / 2)); m.setSize(x, y) }
      for (const t of [base, ...mips]) { this.r.setRenderTarget(t); this.r.clear() }
    }
    this.r.setRenderTarget(null)
  }
  render(scene, camera, { kick = 0, amount = .3, tint } = {}) {
    const r = this.r, clear = r.autoClear, put = (quad, to, from, set = {}) => { const u = quad.material.uniforms; u.map.value = from.texture; u.px?.value.set(1 / from.width, 1 / from.height); for (const k in set) u[k].value = set[k]; r.setRenderTarget(to); quad.render(r) }
    r.setRenderTarget(this.base); r.render(scene, camera)
    this.mips.forEach((m, i) => put(this.down, m, i ? this.mips[i - 1] : this.base, { cut: i ? 0 : 1 }))
    r.autoClear = false; for (let i = STEPS - 1; i > 0; i--) put(this.up, this.mips[i - 1], this.mips[i], { k: .85 }); r.autoClear = clear
    if (tint) this.last.material.uniforms.tint.value.copy(tint); put(this.last, null, this.base, { glow: this.mips[0].texture, amount, kick })
  }
}
