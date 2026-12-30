import * as THREE from 'three';
import { NOISE } from '../render/noise.glsl.js';

/** Draws the entrance mosaic one tessera per pixel: stepped squares linked by a double border. */
function mosaicTexture() {
  const W = 286, H = 78, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff';
  const line = (x0, y0, x1, y1, t = 2) => g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + t, Math.abs(y1 - y0) + t);
  const stepped = (cx, cy, R, n, s) => {
    const q = []; for (let k = 0; k <= n; k++) { q.push([R - k * s, R - (n - k) * s]); if (k < n) q.push([R - (k + 1) * s, R - (n - k) * s]); }
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let i = 0; i + 1 < q.length; i++) line(cx + sx * q[i][0], cy + sy * q[i][1], cx + sx * q[i + 1][0], cy + sy * q[i + 1][1]);
    const a = R - n * s; line(cx - a, cy - R, cx + a, cy - R); line(cx - a, cy + R, cx + a, cy + R); line(cx - R, cy - a, cx - R, cy + a); line(cx + R, cy - a, cx + R, cy + a);
  };
  line(3, 3, W - 6, 3); line(3, H - 6, W - 6, H - 6); line(3, 3, 3, H - 6); line(W - 6, 3, W - 6, H - 6);
  for (let k = 0; k < 5; k++) { const cx = 32 + k * 55, cy = 38; stepped(cx, cy, 27, 2, 7); stepped(cx, cy, 17, 1, 5); stepped(cx, cy, 13, 1, 4); if (k < 4) { line(cx + 27, cy - 5, cx + 28, cy - 5); line(cx + 27, cy + 5, cx + 28, cy + 5); } }
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; return t;
}

const PAVING = /* glsl */`uniform sampler2D uMos;
      vec3 ground(vec3 w){
        vec2 p=w.xz; gN=vec3(0.,1.,0.); float big=fbm(p*.9+3.), pud=smoothstep(.52,.66,fbm(p*.55+11.)); vec3 c; float px=length(fwidth(p));
        if(p.y<1.72 && p.x>-3.6 && p.x<2.69){
          vec2 t=(p-vec2(-3.6,0.))/.022, id=floor(t), f=fract(t); float r=h21(id);
          float on=texture2D(uMos,(id+.5)/vec2(286.,78.)).r;
          c=mix(vec3(.018,.019,.022),vec3(.56,.53,.46),on)*(.72+.5*r);
          float gr=min(min(f.x,1.-f.x),min(f.y,1.-f.y)), keep=1.-smoothstep(.006,.03,px);
          float g=mix(.86,groove(gr,.12),keep); c=mix(vec3(.05,.047,.042),c,g);
          gN=normalize(vec3((h21(id+7.)-.5)*.10*keep,1.,(h21(id+19.)-.5)*.10*keep)); gRough=mix(.75,.20+.18*r,g); gWet=.55*g;
        } else if(p.y<1.72){ vec2 q=(p+vec2(0.,.1))/.30; q=mat2(.7071,-.7071,.7071,.7071)*q; vec2 id=floor(q),f=fract(q); float ck=mod(id.x+id.y,2.); c=mix(vec3(.035,.038,.045),vec3(.34,.33,.31),ck)*(.7+.4*h21(id)); c*=mix(.4,1.,groove(min(min(f.x,1.-f.x),min(f.y,1.-f.y)),.03)); gRough=.35; gWet=.45;
        } else if(p.y<1.83){ c=vec3(.42,.40,.36)*(.7+.5*fbm(p*14.)); gRough=.5; gWet=.35;
        } else if(p.y<4.5){
          vec2 q=vec2(p.x/.92,(p.y-1.83)/.667); q.x+=.5*mod(floor(q.y),2.)+h11(floor(q.y))*.3; vec2 id=floor(q), f=fract(q); float r=h21(id+3.);
          float d=min(min(f.x,1.-f.x)*.92,min(f.y,1.-f.y)*.667), g=groove(d,.012);
          float gran=vnoise(p*260.)*.5+vnoise(p*90.)*.5;
          c=mix(vec3(.105,.112,.125),vec3(.175,.178,.185),r)*(.62+.55*big)*(.82+.32*gran); c=mix(vec3(.018),c,g);
          gN=normalize(vec3((h21(id)-.5)*.018+(vnoise(p*60.)-.5)*.05,1.,(h21(id+9.)-.5)*.018+(vnoise(p*60.+40.)-.5)*.05));
          gRough=mix(.62,.40,big); gWet=mix(.34,.95,pud)*mix(.35,1.,g); gN=normalize(mix(gN,vec3(0.,1.,0.),pud*.8)); c*=mix(1.,.62,pud);
        } else if(p.y<4.68){ float f=fract(p.x/.9); c=vec3(.23,.23,.235)*(.6+.6*fbm(p*20.))*groove(min(f,1.-f)*.9,.01); gRough=.55; gWet=.35;
        } else {
          float gran=vnoise(p*170.)*.6+vnoise(p*60.)*.4; c=vec3(.040,.042,.047)*(.55+.9*gran);
          float ly=min(abs(p.y-4.98),abs(p.y-5.20)); float paint=(1.-smoothstep(.045,.055,ly))*smoothstep(.22,.42,fbm(p*vec2(9.,26.))+.12);
          c=mix(c,vec3(.62,.40,.05)*(.6+.5*gran),paint*.9);
          gN=normalize(vec3((vnoise(p*110.)-.5)*.26,1.,(vnoise(p*110.+30.)-.5)*.26)); gRough=.55; gWet=mix(.42,1.,pud); gN=normalize(mix(gN,vec3(0.,1.,0.),pud*.85));
        }
        return c;
      }`;

/** Renders the world upside down from below the ground, for wet streets to show. */
export function makeMirror(res) {
  const target = new THREE.WebGLRenderTarget(res[0], res[1], { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), texMat = new THREE.Matrix4();
  const mc = new THREE.PerspectiveCamera(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  const pos = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(), clip = new THREE.Vector4(), q = new THREE.Vector4(), pl = new THREE.Plane();
  function reflect(renderer, scene, cam, mesh) {
    cam.updateMatrixWorld(); pos.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(dir); up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    mc.position.set(pos.x, -pos.y, pos.z); mc.up.set(up.x, -up.y, up.z); mc.lookAt(pos.x + dir.x, -(pos.y + dir.y), pos.z + dir.z); mc.updateMatrixWorld(); mc.projectionMatrix.copy(cam.projectionMatrix);
    texMat.copy(bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    pl.set(new THREE.Vector3(0, 1, 0), 0).applyMatrix4(mc.matrixWorldInverse); clip.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const p = mc.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); clip.multiplyScalar(2 / clip.dot(q)); p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1 - .002; p[14] = clip.w;
    mesh.visible = false; const old = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, mc); renderer.setRenderTarget(old); mesh.visible = true;
  }
  return { texture: target.texture, matrix: texMat, reflect };
}

/** A damp surface that mirrors whatever stands on it. glsl must define vec3 ground(vec3 w) and set gRough, gWet, gN. */
export function wetFloor({ glsl, uniforms = {}, size = [90, 44], at = [-14, 0, 8], res = [1024, 640] }) {
  const mirror = makeMirror(res), texMat = mirror.matrix, U = { uMax: { value: 6 }, uMir: { value: mirror.texture }, uMat: { value: texMat }, uWet: { value: 1 }, ...uniforms };
  const mat = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1 });
  mat.customProgramCacheKey = () => 'wet' + glsl;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec4 vM; uniform mat4 uMat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz; vM=uMat*vec4(vW,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      varying vec3 vW; varying vec4 vM; uniform sampler2D uMir; uniform float uWet,uMax; ${NOISE}
      float gRough,gWet; vec3 gN;
      float groove(float d,float w){ return smoothstep(0.,w,d); }
      ${glsl}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb=ground(vW);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(gRough,.16,gWet*uWet*.6);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <opaque_fragment>', /* glsl */`{
        vec3 V=normalize(cameraPosition-vW); float fr=.035+.965*pow(1.-max(V.y,0.),5.); float wet=gWet*uWet;
        vec2 uv=vM.xy/vM.w+gN.xz*vec2(.10,.22); float spread=mix(.050,.008,wet), lod=mix(4.6,.8,wet); vec3 r=vec3(0.); float tot=0.;
        float jit=h21(gl_FragCoord.xy)-.5;
        for(int i=-4;i<=4;i++){ float k=(float(i)+jit)/4.; float w=exp(-k*k*1.8); r+=min(textureLod(uMir,uv+vec2(0.,k*spread),lod).rgb,vec3(uMax))*w; tot+=w; }
        outgoingLight=outgoingLight*mix(1.,.72,wet)+r/tot*fr*mix(.4,2.1,wet); }
        #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1], 1, 1), mat); mesh.rotation.x = -Math.PI / 2; mesh.position.set(...at); mesh.receiveShadow = true;

  return { mesh, reflect: (r, scene, cam) => mirror.reflect(r, scene, cam, mesh), U };
}

/** Forecourt mosaic, flagstones, kerb and road outside Supernova. */
export const makeFloor = () => wetFloor({ glsl: PAVING, uniforms: { uMos: { value: mosaicTexture() } } });
