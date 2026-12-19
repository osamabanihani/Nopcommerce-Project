import * as THREE from './vendor/three.module.js';
const host=document.querySelector('[data-watch-stage]');
if(host){try{
const params=new URLSearchParams(location.search),variant=Number(params.get('variant')||0),studio=params.has('studio');
const scene=new THREE.Scene();scene.background=new THREE.Color(studio?'#f5f1eb':'#211b19');
const camera=new THREE.PerspectiveCamera(32,1,.1,100);camera.position.set(0,0,10);
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:studio});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(studio?'#f5f1eb':'#211b19');host.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','Interactive 3D Madar watch');renderer.domElement.setAttribute('role','img');
scene.add(new THREE.HemisphereLight(0xffffff,0x554438,3));
for(const [x,y,z,power] of [[3,4,6,85],[-4,1,3,60],[0,-4,2,35]]){const l=new THREE.PointLight(0xffeee0,power);l.position.set(x,y,z);scene.add(l)}
const watch=new THREE.Group();scene.add(watch);
const metal=new THREE.MeshStandardMaterial({color:[0xc8c5bf,0xc39b59,0xd5b2a0][variant%3],metalness:.85,roughness:.24});
const face=new THREE.MeshStandardMaterial({color:[0xf2e8d7,0x183b40,0x242a37,0x6f2736,0xc9b99b][variant%5],metalness:.2,roughness:.5});
const strap=new THREE.MeshStandardMaterial({color:[0x3c2820,0x202329,0x715b43,0x263d37][variant%4],roughness:.8});
function cylinder(radius,depth,material,z){const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,depth,96),material);mesh.rotation.x=Math.PI/2;mesh.position.z=z;watch.add(mesh);return mesh}
function box(w,h,d,mat,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);watch.add(m);return m}
cylinder(1.25,.24,metal,0);cylinder(1.12,.08,face,.17);
const bezel=new THREE.Mesh(new THREE.TorusGeometry(1.16,.055,16,96),metal);bezel.position.z=.24;watch.add(bezel);
for(const sign of [-1,1]){box(.9,1.6,.14,strap,0,sign*1.95,-.08);for(const side of [-1,1])box(.16,.55,.19,metal,side*.49,sign*1.22,0);for(let j=0;j<6;j++){const stitch=new THREE.Mesh(new THREE.SphereGeometry(.018,6,4),metal);stitch.position.set(.37,sign*(1.35+j*.2),.005);watch.add(stitch)}}
for(let i=0;i<12;i++){const a=i*Math.PI/6,m=box(.035,i%3===0?.17:.11,.025,metal,Math.sin(a)*.94,Math.cos(a)*.94,.25);m.rotation.z=-a}
for(let i=0;i<60;i++){const a=i*Math.PI/30,m=box(.012,.035,.012,metal,Math.sin(a)*1.035,Math.cos(a)*1.035,.25);m.rotation.z=-a}
const handMat=new THREE.MeshStandardMaterial({color:variant%5===0?0x233036:0xf4e7cb,metalness:.6,roughness:.25});
const hour=box(.055,.56,.03,handMat,-.18,.15,.29);hour.rotation.z=-1.05;
const minute=box(.035,.82,.025,handMat,.26,.25,.32);minute.rotation.z=-.8;
const seconds=box(.013,1.1,.018,new THREE.MeshBasicMaterial({color:0x9b283e}),.03,-.14,.35);seconds.rotation.z=.2;
cylinder(.075,.05,metal,.37);
const crown=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.24,24),metal);crown.rotation.z=Math.PI/2;crown.position.set(1.34,0,0);watch.add(crown);
const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,512,512);ctx.fillStyle=variant%5===0?'#42372c':'#e5d8bd';ctx.textAlign='center';ctx.font='36px Georgia';ctx.fillText('MADAR',256,180);ctx.font='14px Georgia';ctx.fillText('MAISON DU TEMPS',256,205);ctx.fillText('AUTOMATIC',256,350);
const label=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false}));label.position.z=.27;watch.add(label);
let drag=0,start=0,held=false,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;const reduced=paused;
renderer.domElement.style.touchAction='pan-y';renderer.domElement.addEventListener('pointerdown',e=>{held=true;start=e.clientX;renderer.domElement.setPointerCapture(e.pointerId)});renderer.domElement.addEventListener('pointermove',e=>{if(held){drag+=(e.clientX-start)*.008;start=e.clientX}});renderer.domElement.addEventListener('pointerup',()=>held=false);
const toggle=document.querySelector('[data-watch-pause]');if(toggle)toggle.addEventListener('click',()=>{paused=!paused;toggle.setAttribute('aria-pressed',String(paused))});
function size(){const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.position.z=w<550?12:10;camera.updateProjectionMatrix()}new ResizeObserver(size).observe(host);size();
function render(t){const progress=Math.max(0,Math.min(1,-host.getBoundingClientRect().top/innerHeight));watch.rotation.y=studio?-.23:drag+(reduced?-.25:progress*1.6-.4);watch.rotation.x=studio?.18:reduced?.15:.18+progress*.4;watch.rotation.z=studio?-.22:-.18;if(!paused&&!studio)watch.position.y=Math.sin(t*.0005)*.045;renderer.render(scene,camera);requestAnimationFrame(render)}requestAnimationFrame(render);host.dataset.ready='true';
}catch(e){host.dataset.failed='true';host.querySelector('img')?.removeAttribute('hidden');}}
