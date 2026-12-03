const CAVE_REFINING = Object.freeze({
 goldOre:{raw:'Quặng vàng thô',product:'Hợp kim vàng',icon:'gold_ore',seconds:25,veins:8,quantity:2},
 diamond:{raw:'Kim cương thô',product:'Kim cương',icon:'diamond',seconds:40,veins:3,quantity:1},
 krystal:{raw:'Quặng Krystal',product:'Krystal',icon:'krystal',seconds:30,veins:5,quantity:2},
 mothball:{raw:'Quặng băng phiến',product:'Băng phiến',icon:'mothball',seconds:10,veins:4,quantity:3},
 oil:{raw:'Quặng dầu',product:'Dầu hỏa',icon:'oil_ore',seconds:20,veins:5,quantity:2}
});
/* A deterministic connected rock labyrinth, isolated below every existing biome. */
async function installUndergroundNetwork(){
 const group=new THREE.Group();group.name='LunarDeepCaveNetwork';scene.add(group);
 const half=window.whiteSea?.half??worldExpansion.half;
 const cell=15,n=15,spacing=(half-230)/7,tiles=new Map(),legacyTiles=new Map(),nodes=[],links=[],entrances=[],chunks=[],deposits=[],chests=[],bats=[],torchSites=[];
 let seed=761237,time=0,activeLast=false,previousMask=1,previousBackground=null,oldLightIntensity=18,oldShadowMask=1,lastProfile='';
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),key=(x,z)=>x+','+z;
 const depthZone=(x,z,y)=>y< -105&&Math.max(Math.abs(x),Math.abs(z))<=half;
 const atDepth=p=>depthZone(p.x,p.z,p.y),inside=(p=playerGroup.position)=>atDepth(p)||Boolean(window.caveAccess?.inside(p)),
       owns=(x,z,y)=>depthZone(x,z,y)||Boolean(window.caveAccess?.owns(x,z,y));
 // Warp the same rock lattice for rendering and physics: no rectangular tunnel walls.
 const warp=(x,z)=>new THREE.Vector2(x+Math.sin(z/39+x/91)*3.1+Math.sin(z/13)*.55,z+Math.sin(x/43-z/97)*3+Math.cos(x/17)*.55);
 function unwarp(x,z){let a=x,b=z;for(let i=0;i<6;i++){const p=warp(a,b);a+=x-p.x;b+=z-p.y;}return {x:a,z:b};}
 const rawFloor=(x,z)=>-140+Math.sin(x/110)*3.5+Math.cos(z/140)*3+Math.sin((x+z)/45)*1.8+Math.sin(x/19)*Math.cos(z/23)*.9+Math.abs(Math.sin(x/75+z/90))*1.5+Math.sin(x/3.4)*Math.cos(z/2.7)*.18;
 const rawRoof=(x,z)=>rawFloor(x,z)+8.2+Math.sin(x/51+z/77)*1.4+Math.cos(z/33-x/67)*.8;
 function surface(x,z,ceiling=false){const q=unwarp(x,z),gx=Math.floor(q.x/5)*5,gz=Math.floor(q.z/5)*5,p=[[gx,gz],[gx+5,gz],[gx,gz+5],[gx+5,gz+5]].map(([a,b])=>{const w=warp(a,b);return {x:w.x,z:w.y,y:(ceiling?rawRoof:rawFloor)(w.x,w.y)};});
  for(const ids of [[0,2,1],[1,2,3]]){const [a,b,c]=ids.map(i=>p[i]),den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z),u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den,v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den;if(u>=-.0001&&v>=-.0001&&u+v<=1.0001)return u*a.y+v*b.y+(1-u-v)*c.y;}return (ceiling?rawRoof:rawFloor)(x,z);
 }
 const floor=(x,z)=>surface(x,z),roof=(x,z)=>surface(x,z,true);
 const formations=[],formationCells=new Map();
 for(let z=0;z<n;z++)for(let x=0;x<n;x++)nodes.push(new THREE.Vector3((x-7)*spacing+Math.sin(z*2+x)*70,0,(z-7)*spacing+Math.cos(x*2-z)*70));
 const visited=new Set([0]),stack=[0],edgeSet=new Set();
 function connect(a,b){const id=[a,b].sort((x,y)=>x-y).join(':');if(edgeSet.has(id))return;edgeSet.add(id);links.push({a,b});}
 while(stack.length){const a=stack.at(-1),x=a%n,z=Math.floor(a/n),options=[[x-1,z],[x+1,z],[x,z-1],[x,z+1]].filter(([x,z])=>x>=0&&x<n&&z>=0&&z<n).map(([x,z])=>z*n+x).filter(i=>!visited.has(i));if(!options.length){stack.pop();continue;}const b=options[Math.floor(random()*options.length)];connect(a,b);visited.add(b);stack.push(b);}
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){const a=z*n+x;if(x<n-1&&random()<.36)connect(a,a+1);if(z<n-1&&random()<.36)connect(a,a+n);}
 function carve(x,z,r=29){for(const [map,size,radius]of [[tiles,cell,r*.49],[legacyTiles,28,r]]){const gx=Math.floor(x/size),gz=Math.floor(z/size);for(let ix=gx-1;ix<=gx+1;ix++)for(let iz=gz-1;iz<=gz+1;iz++)if(Math.hypot((ix+.5)*size-x,(iz+.5)*size-z)<radius+size*.55)map.set(key(ix,iz),{x:ix,z:iz});}}
 const deadEnds=[];
 for(const link of links){if(gameBoot.shouldYield())await gameBoot.yield();const a=nodes[link.a],b=nodes[link.b],d=a.distanceTo(b),side=new THREE.Vector3(b.z-a.z,0,a.x-b.x).normalize(),curve=new THREE.CatmullRomCurve3([a,a.clone().lerp(b,.3).addScaledVector(side,(random()-.5)*220),a.clone().lerp(b,.7).addScaledVector(side,(random()-.5)*200),b]);for(let i=0,m=Math.ceil(d/12);i<=m;i++){const p=curve.getPoint(i/m);carve(p.x,p.z);}}
 for(let i=0;i<84;i++){const node=nodes[(i*17)%nodes.length],angle=random()*Math.PI*2,len=130+random()*180;for(let d=0;d<=len;d+=10)carve(node.x+Math.sin(angle)*d,node.z+Math.cos(angle)*d,22);deadEnds.push(new THREE.Vector3(node.x+Math.sin(angle)*len,0,node.z+Math.cos(angle)*len));}
 const occupied=(x,z)=>{const p=unwarp(x,z);return tiles.has(key(Math.floor(p.x/cell),Math.floor(p.z/cell)));};
 function stairTop(x,z,y=Infinity){return -Infinity;}

 function blocked(x,z,y,r=PLAYER_RADIUS){const a=window.caveAccess?.blocked(x,z,y,r);if(a!==null&&a!==undefined)return a;if(!depthZone(x,z,y))return false;for(const [dx,dz]of [[0,0],[r+1.5,0],[-r-1.5,0],[0,r+1.5],[0,-r-1.5]])if(!occupied(x+dx,z+dz))return true;for(const f of formationCells.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[])if(!f.disabled&&y<f.y+f.h&&y+PLAYER_HEIGHT>f.y&&Math.hypot(x-f.x,z-f.z)<f.r+r)return true;return y<floor(x,z)-.35||y+PLAYER_HEIGHT>roof(x,z)-.03;}
 function ground(x,z,y){const h=window.caveAccess?.ground(x,z,y);return h!==null&&h!==undefined?h:depthZone(x,z,y)?floor(x,z):null;}
 function ceiling(x,z,a,b){const h0=window.caveAccess?.ceiling(x,z,a,b);if(h0!==null&&h0!==undefined)return h0;if(!depthZone(x,z,Math.min(a,b)))return b;const h=roof(x,z);if(b+PLAYER_HEIGHT>h)b=h-PLAYER_HEIGHT-.02;return Math.max(floor(x,z),b);}
 function clipCamera(origin,desired){
  const delta=desired.clone().sub(origin),length=delta.length();
  const count=Math.max(1,Math.ceil(length/.12)),point=new THREE.Vector3();
  for(let i=1;i<=count;i++){
   point.copy(origin).addScaledVector(delta,i/count);
   const shaft=window.caveAccess?.cameraVolume(point);
   const valid=shaft??(atDepth(point)&&occupied(point.x,point.z)&&
      point.y>floor(point.x,point.z)+.12&&point.y<roof(point.x,point.z)-.15&&
      !blocked(point.x,point.z,point.y-.15,.17));
   if(!valid)return origin.clone().addScaledVector(delta,(i-1)/count);
  }
  return desired;
 }
 function clipView(player, desired){
  const origin=player.clone().add(new THREE.Vector3(0,PLAYER_HEIGHT*.8,0));
  if(inside(player))return clipCamera(origin,desired);
  const near=entrances.some(e=>Math.hypot(player.x-e.spot.x,player.z-e.spot.z)<45);
  if(!near)return desired;
  const d=desired.clone().sub(origin),n=Math.max(1,Math.ceil(d.length()/.2)),point=new THREE.Vector3();
  for(let i=1;i<=n;i++){
   point.copy(origin).addScaledVector(d,i/n);
   const terrain=point.y<worldSurface.height(point.x,point.z)+.08;
   const rock=point.y<(window.caveAccess?.portalTop(point.x,point.z)??-Infinity)-.07;
   if((terrain||rock)&&window.caveAccess?.cameraVolume(point)!==true)return origin.clone().addScaledVector(d,(i-1)/n);
  }
  return desired;
 }
 const terrainSeed=seed;const rockCanvas=document.createElement('canvas');rockCanvas.width=rockCanvas.height=256;const paint=rockCanvas.getContext('2d'),pixels=paint.createImageData(256,256);
 for (let y=0; y<256; y++) for (let x=0; x<256; x++) {
  const i=(y*256+x)*4;
  const strata=Math.sin(y*.132+Math.sin(x*.038)*2.8+Math.cos(x*.013+y*.02));
  const vein=Math.pow(Math.max(0,strata),13);
  const cloud=Math.sin(x*.039+y*.019)*Math.cos(y*.048-x*.019);
  const grain=(random()-.5)*23+Math.sin(x*.89+y*.74)*5;
  pixels.data[i]=136+cloud*19+strata*13+vein*36+grain;
  pixels.data[i+1]=145+cloud*15+strata*10+vein*26+grain;
  pixels.data[i+2]=150+cloud*12+strata*8+vein*13+grain;
  pixels.data[i+3]=255;
 }
 paint.putImageData(pixels,0,0);
 paint.strokeStyle='#222e3759';
 paint.lineWidth=1.2;
 for(let k=0;k<16;k++){
  let x=random()*256,y=random()*256;
  paint.beginPath();paint.moveTo(x,y);
  for(let j=0;j<9;j++){x+=10+random()*15;y+=(random()-.5)*12;paint.lineTo(x,y);}
  paint.stroke();
 }
 seed=terrainSeed;
 const rockTexture=new THREE.CanvasTexture(rockCanvas);
 rockTexture.wrapS=rockTexture.wrapT=THREE.RepeatWrapping;
 const stone=new THREE.MeshStandardMaterial({color:0x9fa4a1,roughness:.97,side:THREE.DoubleSide,map:rockTexture,bumpMap:rockTexture,bumpScale:.18,flatShading:true});
 // Only survey mouth placement; the deep graph itself never changes with surface art.
 function dry(x,z){
  if(Math.max(Math.abs(x),Math.abs(z))>half-35||window.constructionZones?.contains?.(x,z,18))return false;
  const h=worldSurface.height(x,z);
  for(const [dx,dz] of [[0,0],[0,8],[0,13],[-5,8],[5,8],[-7,0],[7,0],[-7,-8],[7,-8],[-4,-15],[4,-15],[0,-19]]){
   const px=x+dx,pz=z+dz,y=worldSurface.height(px,pz),limit=dz>=8?1.3:2.5;
   if(!Number.isFinite(y)||Math.abs(y-h)>limit||riverBoat.waterAt(px,pz)||moonRailway.infrastructureAt(px,pz)||checkCollision(px,pz,y,2.35))return false;
  }
  return true;
 }
 function part(root,geo,mat,x,y,z,sx,sy,sz){const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);root.add(o);return o;}
 const innerEntrances=[1,7,12,18,25,30,36,40,45,50,57,62,68,73,79]
  .map(i=>(Math.floor(i/9)+3)*n+i%9+3);
 const outerEntrances=[[1,1],[7,1],[13,1],[1,7],[13,7],[1,13],[7,13],[13,13]]
  .map(([x,z])=>z*n+x);
 for(const [i,index] of [...innerEntrances,...outerEntrances].entries()){
  if(gameBoot.shouldYield())await gameBoot.yield();
  const target=nodes[index];let spot=null;
  for(let r=40;r<=520&&!spot;r+=40)for(let k=0;k<16&&!spot;k++){const a=k*Math.PI/8+i*.4,x=target.x+Math.sin(a)*r,z=target.z+Math.cos(a)*r;if(dry(x,z))spot=new THREE.Vector3(x,worldSurface.height(x,z),z);}
  if(!spot)continue;
  const mouth=createVipMineModel('quarryPortal');
  mouth.name='QuarryCaveEntrance_'+i;
  const shell=mouth.children[0];
  mouth.add(createVipMineModel('quarryDetails'));
  stationAccessSign(mouth,'MỎ '+String(i+1).padStart(2,'0'),'Hang mỏ liên vùng',new THREE.Vector3(0,4.9,.846)).scale.set(.55,.45,1);
  const lantern=new THREE.PointLight(0xffaf63,2.4,12,1.35);
  lantern.position.set(0,3.6,.62);lantern.visible=false;mouth.add(lantern);
  mouth.position.copy(spot);
  scene.add(mouth);
  const entry={id:'deep_cave_entry_'+i,type:'deep_cave_walkin',pos:spot.clone().add(new THREE.Vector3(0,0,6))},landing=target.clone();landing.y=floor(landing.x,landing.z);
  const start=new THREE.Vector3(spot.x,worldSurface.height(spot.x,spot.z+8),spot.z+8);
  const descentPoints=mineDescentPoints(spot,start,floor(spot.x,spot.z-16));
  mouth.traverse(o=>o.layers.enable(3));entrances.push({entry,spot,landing,index,mouth,shell,lantern,descentPoints});
  landmarksData.push({id:entry.id,name:'Hang Mỏ Liên Vùng '+(i+1),x:spot.x,z:spot.z,color:'#b8a27b',icon:'⛏'});
 }
 const connectorCells=new Set();
 for(const e of entrances){
  e.connectorRoute=mineConnectorRoute(e.spot,e.landing);
  for(let j=1;j<e.connectorRoute.length;j++){
   const a=e.connectorRoute[j-1],b=e.connectorRoute[j],steps=Math.ceil(a.distanceTo(b)/4);
   for(let i=0;i<=steps;i++){
    const p=a.clone().lerp(b,i/steps),q=unwarp(p.x,p.z);
    carve(q.x,q.z,24);
    const gx=Math.floor(q.x/cell),gz=Math.floor(q.z/cell);
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)connectorCells.add(key(gx+dx,gz+dz));
   }
  }
 }
 // The spiral physically passes through the ceiling of the deep network. Cut
 // the intersecting roof faces so the last bend opens directly into the mine.
 const roofPassages=new Map();
 for(const {descentPoints} of entrances){
  for(let i=1;i<descentPoints.length;i++){
   const a=descentPoints[i-1],b=descentPoints[i],mid=a.clone().lerp(b,.5);
   const q=unwarp(mid.x,mid.z),roofY=roof(mid.x,mid.z);
   if(mid.y>roofY+2||mid.y<roofY-6.5)continue;
   for(let x=Math.floor((q.x-5)/cell);x<=Math.floor((q.x+5)/cell);x++)
    for(let z=Math.floor((q.z-5)/cell);z<=Math.floor((q.z+5)/cell);z++){
     const k=key(x,z);
     if(!roofPassages.has(k))roofPassages.set(k,[]);
     roofPassages.get(k).push({a,b});
    }
  }
 }
 function openShaft(points,segments){
  const x=(points[0][0]+points[1][0]+points[2][0])/3;
  const z=(points[0][2]+points[1][2]+points[2][2])/3;
  const y=(points[0][1]+points[1][1]+points[2][1])/3;
  return segments.some(({a,b})=>{
   const dx=b.x-a.x,dz=b.z-a.z,t=THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
   const rise=y-THREE.MathUtils.lerp(a.y,b.y,t);
   return rise>-.42&&rise<4.48&&Math.hypot(x-a.x-dx*t,z-a.z-dz*t)<1.83;
  });
 }
 const bins=new Map();function bin(t){const k=key(Math.floor(t.x/6),Math.floor(t.z/6));if(!bins.has(k))bins.set(k,{x:Math.floor(t.x/6)*cell*6+cell*3,z:Math.floor(t.z/6)*cell*6+cell*3,p:[],uv:[],i:[]});return bins.get(k);}
 function quad(b,a,c,d,e,flip=false,wall=false){const j=b.p.length/3,verticalAxis=Math.abs(c[0]-a[0])<Math.abs(c[2]-a[2]);for(const p of [a,c,d,e]){b.p.push(...p);b.uv.push((wall&&verticalAxis?p[2]:p[0])/4,(wall?p[1]:p[2])/4);}b.i.push(...(flip?[j,j+1,j+2,j+1,j+3,j+2]:[j,j+2,j+1,j+1,j+2,j+3]));}
 function rockPoint(x,z,ratio){const p=warp(x,z),bulge=Math.sin(ratio*Math.PI);return [p.x+Math.sin(x/13+z/9)*1.4*bulge,rawFloor(p.x,p.y)+(rawRoof(p.x,p.y)-rawFloor(p.x,p.y))*ratio,p.y+Math.cos(z/15-x/11)*1.4*bulge];}

 const nearJunction=new Set();
 for(const node of nodes){
  const x=Math.floor(node.x/cell),z=Math.floor(node.z/cell);
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)nearJunction.add(key(x+dx,z+dz));
 }
 for(const t of tiles.values()){
  if(gameBoot.shouldYield())await gameBoot.yield();
  const b=bin(t),x=t.x*cell,z=t.z*cell;
  (b.tiles??=[]).push(t);
  const edge=[[-1,0],[1,0],[0,-1],[0,1]].some(([dx,dz])=>!tiles.has(key(t.x+dx,t.z+dz)));
  const hash=Math.abs(Math.imul(t.x,374761393)^Math.imul(t.z,668265263));
  if(hash%5===0&&edge&&!connectorCells.has(key(t.x,t.z))&&!nearJunction.has(key(t.x,t.z))){const p=warp(x+cell/2+(hash%2?4.9:-4.9),z+cell/2+(hash%3?4.9:-4.9)),f={x:p.x,z:p.y,y:floor(p.x,p.y),r:1.2+(hash%13)*.09,h:1.4+(hash%17)*.13};formations.push(f);if(!b.formations)b.formations=[];b.formations.push(f);for(let ix=Math.floor((f.x-f.r-1)/cell);ix<=Math.floor((f.x+f.r+1)/cell);ix++)for(let iz=Math.floor((f.z-f.r-1)/cell);iz<=Math.floor((f.z+f.r+1)/cell);iz++){const k=key(ix,iz);if(!formationCells.has(k))formationCells.set(k,[]);formationCells.get(k).push(f);}}
 }
 const boulderGeometry=new THREE.IcosahedronGeometry(1,1),stalactiteGeometry=new THREE.ConeGeometry(1,1,7),formationDummy=new THREE.Object3D();
 for(const b of bins.values()){b.mesh=null;chunks.push(b);}
 function buildChunk(b){
  for(const t of b.tiles){
   const x=t.x*cell,z=t.z*cell;
  const passage=roofPassages.get(key(t.x,t.z));
  for(let ix=0;ix<cell/5;ix++)for(let iz=0;iz<cell/5;iz++){
   const x0=x+ix*5,z0=z+iz*5,corners=[[x0,z0],[x0+5,z0],[x0,z0+5],[x0+5,z0+5]];
   quad(b,...corners.map(([u,v])=>rockPoint(u,v,0)));
   const vertices=corners.map(([u,v])=>rockPoint(u,v,1));
   if(!passage){quad(b,...vertices,true);continue;}
   const v=vertices.map(p=>new THREE.Vector3(...p));
   for(const indices of [[0,1,2],[1,3,2]]){
    const [a,c,d]=indices.map(i=>v[i]);
    const sample=(u,w)=>a.clone().addScaledVector(c.clone().sub(a),u).addScaledVector(d.clone().sub(a),w).toArray();
    function roofFace(...points){
     if(openShaft(points,passage))return;
     const j=b.p.length/3;
     for(const p of points){b.p.push(...p);b.uv.push(p[0]/4,p[2]/4);}
     b.i.push(j,j+1,j+2);
    }
    for(let u=0;u<4;u++)for(let w=0;w<4-u;w++){
     const p=sample(u/4,w/4),q=sample((u+1)/4,w/4),r=sample(u/4,(w+1)/4);
     roofFace(p,q,r);
     if(u+w<3)roofFace(q,sample((u+1)/4,(w+1)/4),r);
    }
   }
  }

  for(const [dx,dz,ax,az,bx,bz]of [[-1,0,x,z,x,z+cell],[1,0,x+cell,z+cell,x+cell,z],[0,-1,x+cell,z,x,z],[0,1,x,z+cell,x+cell,z+cell]])if(!tiles.has(key(t.x+dx,t.z+dz))){for(let k=0;k<cell/5;k++){const u=k/(cell/5),v=(k+1)/(cell/5),xx=ax+(bx-ax)*u,zz=az+(bz-az)*u,xx1=ax+(bx-ax)*v,zz1=az+(bz-az)*v;for(let h=0;h<4;h++)quad(b,rockPoint(xx,zz,h/4),rockPoint(xx1,zz1,h/4),rockPoint(xx,zz,(h+1)/4),rockPoint(xx1,zz1,(h+1)/4),false,true);}}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));g.setIndex(b.i);g.computeVertexNormals();g.computeBoundingSphere();const root=new THREE.Group(),mesh=new THREE.Mesh(g,stone);mesh.name='SealedCaveRockChunk';root.add(mesh);
  if(b.formations?.length){const rocks=new THREE.InstancedMesh(boulderGeometry,stone,b.formations.length),teeth=new THREE.InstancedMesh(stalactiteGeometry,stone,b.formations.length);rocks.name='CaveRockOutcrops';teeth.name='CaveStalactites';rocks.frustumCulled=teeth.frustumCulled=false;for(let i=0;i<b.formations.length;i++){const f=b.formations[i];f.rockMesh=rocks;f.toothMesh=teeth;f.instance=i;formationDummy.position.set(f.x,f.y+f.h*.45,f.z);formationDummy.rotation.set(.1,Math.sin(f.x),.15);formationDummy.scale.set(f.r,f.h*.55,f.r*.85);formationDummy.updateMatrix();rocks.setMatrixAt(i,formationDummy.matrix);formationDummy.position.y=roof(f.x,f.z)-f.h*.65;formationDummy.rotation.set(Math.PI,0,.12);formationDummy.scale.set(f.r*.75,f.h*1.3,f.r*.65);formationDummy.updateMatrix();teeth.setMatrixAt(i,formationDummy.matrix);}root.add(rocks,teeth);}
  root.traverse(o=>{o.layers.set(3);if(o.isMesh)o.castShadow=o.receiveShadow=true;});root.visible=false;group.add(root);b.mesh=root;b.p=[];b.uv=[];b.i=[];
 }
 const saveKey='tsuventure_deep_caves_v1',oreStock={},rawStock={};
 let claimed=new Set(),savedVeins={},savedIndustry={};
 for(const id of Object.keys(CAVE_REFINING)){oreStock[id]=0;rawStock[id]=0;}
 try{
  const s=JSON.parse(localStorage.getItem(saveKey)||'{}');
  claimed=new Set(Array.isArray(s.claimed)?s.claimed:[]);savedVeins=s.veins??{};
  savedIndustry=s.industry??{};
  for(const [source,target] of [[s.stock,oreStock],[s.rawStock,rawStock]]){
   for(const id of Object.keys(target))if(Number.isSafeInteger(source?.[id])&&source[id]>=0)target[id]=source[id];
  }
 }catch{}
 const save=()=>localStorage.setItem(saveKey,JSON.stringify({version:3,claimed:[...claimed],stock:oreStock,
  rawStock,industry:savedIndustry,veins:Object.fromEntries(deposits.map(d=>[d.item.id,{site:d.site,availableAt:d.availableAt}]))}));
 function saveIndustry(state){savedIndustry=state;save();}
 function spendOre(kind,amount){
  if(!Object.hasOwn(oreStock,kind)||!Number.isSafeInteger(amount)||amount<=0||oreStock[kind]<amount)return false;
  oreStock[kind]-=amount;save();render();return true;
 }
 const oreKinds=Object.entries(CAVE_REFINING),rows={},rawRows={};
 for(const [id,recipe] of oreKinds)for(const raw of [false,true]){
  const row=document.createElement('article');
  row.className='backpack-item';row.id=(raw?'cave-raw-':'cave-resource-')+id;row.dataset.category='materials';
  row.innerHTML='<img class="blender-item-icon" alt=""><div><h3></h3><p></p><strong></strong></div>';
  row.querySelector('img').src='features/inventory/assets/blender/'+(raw?'raw_'+id:recipe.icon)+'.png';
  row.querySelector('h3').textContent=raw?recipe.raw:recipe.product;
  row.querySelector('p').textContent=raw?'Nung tại Trụ Sở Công Nghệ · '+recipe.seconds+' giây / đơn vị':
   id==='krystal'?'Khoáng vật đã tinh luyện, dùng để sửa Đôi Cánh Pha Lê.':
   id==='oil'?'Dùng 1 dầu hỏa tại bàn chế tạo để đóng 1 can cho Xe Mặt Trăng.':'Nguyên liệu đã tinh luyện từ quặng hang mỏ.';
  inventoryLayout.grid.append(row);(raw?rawRows:rows)[id]=row;
 }
 const render=()=>{
  for(const [stock,items] of [[oreStock,rows],[rawStock,rawRows]]){
   for(const [id,row] of Object.entries(items))row.querySelector('strong').textContent='Số lượng: '+stock[id];
  }
 };
 render();
 const caveTiles=[...tiles.values()],tileList=[...legacyTiles.values()].sort((a,b)=>a.x-b.x||a.z-b.z);
 function lootPoint(t,offset=0) {
  const x=(t.x+.5)*28+offset,z=(t.z+.5)*28;
  if(!blocked(x,z,floor(x,z),.5))return {x,z};
  const q=unwarp(x,z),gx=Math.floor(q.x/cell),gz=Math.floor(q.z/cell);
  for(let reach=1;reach<=12;reach++){
   let best=null;
   for(let i=gx-reach;i<=gx+reach;i++)for(let j=gz-reach;j<=gz+reach;j++){
    if(!tiles.has(key(i,j)))continue;
    const w=warp((i+.5)*cell,(j+.5)*cell);
    const distance=Math.hypot(w.x-x,w.y-z);
    if((!best||distance<best.distance)&&!blocked(w.x,w.y,floor(w.x,w.y),.5))best={x:w.x,z:w.y,distance};
   }
   if(best)return best;
  }
  return {x:nodes[0].x,z:nodes[0].z};
 }
 const sides=[[-1,0],[1,0],[0,-1],[0,1]];
 const wallTiles=caveTiles.filter(tile=>sides.some(([dx,dz])=>!tiles.has(key(tile.x+dx,tile.z+dz))));
 const oreSites=[];
 for(let i=0;i<wallTiles.length;i+=19){
  if(gameBoot.shouldYield())await gameBoot.yield();
  const t=wallTiles[i];
  if(connectorCells.has(key(t.x,t.z)))continue;
  const [dx,dz]=sides.find(([dx,dz])=>!tiles.has(key(t.x+dx,t.z+dz)));
  const p=warp((t.x+.5)*cell+dx*4.5,(t.z+.5)*cell+dz*4.5);
  const site=new THREE.Vector3(p.x,floor(p.x,p.y),p.y);
  if(blocked(site.x,site.z,site.y,.5)||oreSites.some(other=>other.distanceToSquared(site)<45**2))continue;
  oreSites.push(site);
 }
 function placeVein(d,site){
  d.site=site;d.item.pos.copy(oreSites[site]);d.root.position.copy(d.item.pos);
 }
 for(const [kind,recipe] of oreKinds)for(let j=0;j<recipe.veins*3&&deposits.length<oreSites.length;j++){
  const id='vein_'+kind+'_'+j,stored=savedVeins[id];
  let site=Number.isInteger(stored?.site)?stored.site:-1;
  if(!oreSites[site]||deposits.some(d=>d.site===site)){
   site=Math.floor(random()*oreSites.length);
   while(deposits.some(d=>d.site===site))site=(site+1)%oreSites.length;
  }
  const root=createIcePalaceArt('raw_'+kind);
  root.rotation.y=random()*Math.PI*2;root.traverse(o=>o.layers.set(3));group.add(root);
  const availableAt=Number.isFinite(stored?.availableAt)?Math.min(stored.availableAt,Date.now()+90000):0;
  const item={id,type:'deep_cave_ore',kind,quantity:recipe.quantity,pos:new THREE.Vector3(),radius:3,
   prompt:'E · Dùng Cuốc Sắt khai thác '+recipe.raw,collected:availableAt>Date.now()};
  const d={item,root,site,availableAt};placeVein(d,site);deposits.push(d);interactables.push(item);
 }
 function relocate(d){
  const from=d.item.pos,valid=oreSites.flatMap((p,i)=>i!==d.site&&p.distanceToSquared(from)>240**2&&
    !deposits.some(other=>other.site===i)&&!chests.some(c=>c.item.pos.distanceToSquared(p)<20)?[i]:[]);
  if(!valid.length)return false;
  placeVein(d,valid[Math.floor(random()*valid.length)]);
  d.availableAt=Date.now()+45000+Math.floor(random()*45000);d.item.collected=true;
  return true;
 }
 const chestSpots=[];
 function nearWall(tile) {
  const from=lootPoint(tile,5),cellX=Math.floor(from.x/cell),cellZ=Math.floor(from.z/cell);
  let best=null;
  for(let x=cellX-6;x<=cellX+6;x++)for(let z=cellZ-6;z<=cellZ+6;z++){
   const t=tiles.get(key(x,z));
   if(!t)continue;
   for(const [dx,dz] of sides){
    if(tiles.has(key(t.x+dx,t.z+dz)))continue;
    for(const offset of [-4.5,0,4.5]){
     const x0=(t.x+.5)*cell+dx*(cell/2-2.45)-dz*offset;
     const z0=(t.z+.5)*cell+dz*(cell/2-2.45)+dx*offset;
     const p=warp(x0,z0),approach=warp(x0-dx*1.7,z0-dz*1.7);
     const distance=Math.hypot(p.x-from.x,p.y-from.z);
     if(best&&distance>=best.distance)continue;
     if(blocked(p.x,p.y,floor(p.x,p.y),.55)||blocked(approach.x,approach.y,floor(approach.x,approach.y),.35))continue;
     if(chestSpots.some(q=>Math.hypot(q.x-p.x,q.z-p.y)<3.2)||deposits.some(d=>Math.hypot(d.item.pos.x-p.x,d.item.pos.z-p.y)<2.4))continue;
     best={x:p.x,z:p.y,yaw:Math.atan2(-dx,-dz),distance};
    }
   }
  }
  return best||from;
 }
 const elixirChance=.58;
 for(let i=0;i<tileList.length;i+=43){
  if(gameBoot.shouldYield())await gameBoot.yield();
  const t=tileList[i],spot=nearWall(t),{x,z}=spot,id='cache_'+t.x+'_'+t.z;
  const model=createTreasuryModel(i%3===0?'chest_cavern':'chest_basic');
  model.position.set(x,floor(x,z),z);
  model.rotation.y=spot.yaw??0;
  model.traverse(o=>o.layers.set(3));
  group.add(model);
  const item={id,type:'deep_cave_chest',pos:model.position.clone(),radius:3,prompt:'E · Mở rương trong hang',collected:claimed.has(id)};
  const loot=[[['iron','wood','meat','silicon','uranium','bandage'][Math.floor(random()*6)],3+Math.floor(random()*8)],['goldCoin',1+Math.floor(random()*3)]];
  const roll=((Math.imul(t.x+327,0x45d9f3b)^Math.imul(t.z+911,0x27d4eb2d))>>>0)%1000;
  if(roll<elixirChance*1000)loot.push(['elixir',1+roll%3]);
  chestSpots.push(spot);
  chests.push({item,model,loot,wall:spot.yaw!==undefined});
  interactables.push(item);
 }
 const flameGeometry=new THREE.ConeGeometry(.17,.54,6),flameMaterial=new THREE.MeshBasicMaterial({color:0xffad54});
 const ironBracket=new THREE.MeshStandardMaterial({color:0x49484a,metalness:.48,roughness:.59});
 const woodHandle=new THREE.MeshStandardMaterial({color:0x77523a,roughness:.90});
 for(let i=0;i<wallTiles.length;i+=45){
  const t=wallTiles[i];
  const edge=[[-1,0],[1,0],[0,-1],[0,1]].find(([dx,dz])=>!tiles.has(key(t.x+dx,t.z+dz)));
  const [dx,dz]=edge;
  const x=(t.x+.5+dx*.5)*cell,z=(t.z+.5+dz*.5)*cell;
  const point=rockPoint(x,z,.31),base=new THREE.Vector3(...point);
  const wall=new THREE.Vector3(...rockPoint(x,z,.33)),interior=warp(x-dx*2,z-dz*2);
  const normal=new THREE.Vector3(interior.x-wall.x,0,interior.y-wall.z).normalize();
  const torch=new THREE.Group();torch.name='WallMountedMineTorch';torch.position.copy(base);
  torch.rotation.y=Math.atan2(normal.x,normal.z);
  part(torch,new THREE.BoxGeometry(.29,.44,.25),ironBracket,0,0,0,1,1,1);
  const arm=part(torch,new THREE.CylinderGeometry(.064,.079,.70,7),woodHandle,0,.26,.29,1,1,1);arm.rotation.x=.68;
  part(torch,new THREE.CylinderGeometry(.126,.073,.20,7),ironBracket,0,.54,.51,1,1,1);
  const flame=part(torch,flameGeometry,flameMaterial,0,.85,.52,1,1,1);
  torch.traverse(o=>o.layers.set(3));group.add(torch);torch.updateMatrixWorld(true);
  const site=flame.getWorldPosition(new THREE.Vector3());site.fixture=torch;site.anchor=base;torch.visible=false;torchSites.push(site);
 }
 const lights=Array.from({length:2},()=>{const l=new THREE.PointLight(0xffc184,1.6,48,1.5);l.layers.set(3);l.visible=false;group.add(l);return l;});
 for(let i=0;i<2;i++){
  const {root,rig}=creatureArt.create('cave_bat');
  root.scale.setScalar(.7);
  root.traverse(o=>o.layers.set(3));
  group.add(root);
  bats.push({root,rig,home:new THREE.Vector3(),phase:i*2.4});
 }
 function previewBat(){return creatureArt.create('cave_bat').root;}
 let mining=null;
 function interact(item){if(!['deep_cave_ore','deep_cave_chest'].includes(item?.type))return false;if(!gameState.isPlaying||gameState.inDialogue||!inside()||item.pos.distanceTo(playerGroup.position)>item.radius+.1||item.collected)return false;
  if(item.type==='deep_cave_ore'){
   if(mining?.item===item)return true;
   const pick=Boolean(window.gearSystem?.pickEquipped);
   if(!pick){showNotification('Hãy cầm Cuốc Sắt để khai thác quặng.');return true;}
   mining={item,remaining:.85};
   heroMotion.miningSwing();
   showNotification('Đang đào bằng Cuốc Sắt');
  }
  else {
   const chest=chests.find(c=>c.item===item);
   let elixirs=0;
   for(const [kind,count] of chest.loot) {
    if(kind==='elixir'||kind==='bandage'){
     const amount=Math.min(count,99999-templeSupplies.counts[kind]);
     if(amount>0&&templeSupplies.add(kind,amount)&&kind==='elixir')elixirs+=amount;
    } else if(kind==='wood')riverBoat.addWood(count);
    else monsterCamps.add(kind,count);
   }
   claimed.add(item.id);item.collected=true;render();save();window.itemReceipts?.scan();
   showNotification('Đã mở rương hang mỏ'+(elixirs?' · Thuốc Tiên Minh Quang ×'+elixirs:' · Nhận vật phẩm tiếp tế và xu vàng'));
  }
  return true;
 }
 function updateMining(dt,active){
  const now=Date.now();
  for(const d of deposits)if(d.item.collected&&d.availableAt<=now)d.item.collected=false;
  if(!mining)return;
  const {item}=mining;
  if(!active||gameState.inDialogue||!window.gearSystem?.pickEquipped||item.pos.distanceTo(playerGroup.position)>item.radius+.1){mining=null;return;}
  mining.remaining-=dt;
  if(mining.remaining>0)return;
  const d=deposits.find(d=>d.item===item);
  mining=null;
  if(rawStock[item.kind]+item.quantity>99999||!relocate(d))return;
  rawStock[item.kind]+=item.quantity;
  gearSystem.wear('pickaxe',10);
  render();save();window.itemReceipts?.scan();
 }
 const visionAmbient=new THREE.HemisphereLight(0xd5eee0,0x46516a,.85);visionAmbient.layers.set(3);visionAmbient.visible=false;scene.add(visionAmbient);
 const stoneFill=new THREE.HemisphereLight(0xd3ddd9,0x594d45,.44);
 stoneFill.layers.set(3);stoneFill.visible=false;scene.add(stoneFill);
 function environment(){const active=gameState.isPlaying&&inside();if(active&&!activeLast){previousMask=camera.layers.mask;previousBackground=scene.background;playerGroup.traverse(o=>o.layers.enable(3));solarFlashlight.held.traverse(o=>o.layers.enable(3));solarFlashlight.light.layers.enable(3);oldLightIntensity=solarFlashlight.light.intensity;oldShadowMask=solarFlashlight.light.shadow.camera.layers.mask;solarFlashlight.light.shadow.camera.layers.set(3);solarFlashlight.light.intensity=3.5;}
  if(active){for(const o of [playerGroup,weaponSystem.model,gearSystem.ironModel,gearSystem.pickModel,volcanicValley.heldSword])o?.traverse(n=>n.layers.enable(3));const shallow=window.caveAccess?.surfaceVisible(playerGroup.position);
   camera.layers.set(3);
   if(shallow){camera.layers.mask|=previousMask;scene.background=previousBackground;}
   else{scene.background=new THREE.Color(0);scene.fog.color.setHex(0);scene.fog.density=templeSupplies.visionActive?.0035:.012;}document.getElementById('landmark-current-name').textContent='Hang Mỏ Sâu · Mạng hang liên vùng';}
  else if(activeLast){camera.layers.mask=previousMask;scene.background=previousBackground;solarFlashlight.light.layers.disable(3);solarFlashlight.light.intensity=oldLightIntensity;solarFlashlight.light.shadow.camera.layers.mask=oldShadowMask;}stoneFill.visible=active;visionAmbient.visible=active&&templeSupplies.visionActive;activeLast=active;return active;
 }
 function update(dt){dt=Math.min(.1,dt);time+=dt;const active=gameState.isPlaying&&inside(),p=playerGroup.position,range=currentProfileKey==='low'?210:currentProfileKey==='ultra'?530:350;
  updateMining(dt,active);
  for(const c of chunks){
   const distance=active?Math.hypot(c.x-p.x,c.z-p.z):Infinity;
   const visible=distance<range+120;
   if(visible&&!c.mesh)buildChunk(c);
   if(c.mesh)c.mesh.visible=visible;
   if(c.mesh&&active&&distance>Math.max(900,range+450)){
    c.mesh.traverse(o=>{if(o.isMesh&&o.geometry!==boulderGeometry&&o.geometry!==stalactiteGeometry)o.geometry.dispose();if(o.isInstancedMesh)o.dispose();});
    group.remove(c.mesh);c.mesh=null;
   }
  }
  for(const d of deposits)d.root.visible=active&&!d.item.collected&&d.root.position.distanceTo(p)<range;
  for(const c of chests){c.model.visible=active&&c.model.position.distanceTo(p)<range;if(c.model.userData.lid)c.model.userData.lid.rotation.x=c.item.collected?-1.25:0;}
  const near=active?torchSites.filter(t=>t.distanceTo(p)<range):[];for(const t of torchSites)t.fixture.visible=active&&t.distanceTo(p)<range;near.sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p));for(let i=0;i<lights.length;i++){lights[i].visible=!!near[i];if(near[i])lights[i].position.copy(near[i]);}
  let habitats=[];
  if(active&&atDepth(p)){
   const q=unwarp(p.x,p.z),cx=Math.floor(q.x/cell),cz=Math.floor(q.z/cell);
   for(let x=cx-3;x<=cx+3;x++)for(let z=cz-3;z<=cz+3;z++){
    const hash=(Math.imul(x,374761393)^Math.imul(z,668265263))>>>0;
    if(hash%19!==0||!tiles.has(key(x,z)))continue;
    const w=warp((x+.5)*cell,(z+.5)*cell);
    const distance=Math.hypot(w.x-p.x,w.y-p.z);
    if(distance<34)habitats.push({x:w.x,z:w.y,distance});
   }
   habitats.sort((a,b)=>a.distance-b.distance);
  }
  for(let i=0;i<bats.length;i++){
   const bat=bats[i],home=habitats[i];
   bat.root.visible=Boolean(home)&&!window.worldWeather?.wildlifeDown(bat);
   if(!bat.root.visible||window.relicSkills?.blocksCombat(bat.root))continue;
   const blood=window.worldWeather?.kind==='bloodMoon'&&bat.root.position.distanceToSquared(p)<30**2;
   const angle=time*.55+bat.phase;
   const x=(blood?p.x:home.x)+Math.sin(angle)*(blood?1.18:2.6),z=(blood?p.z:home.z)+Math.cos(angle)*(blood?1.18:2.6);
   const y=floor(x,z)+(blood?1.45:3.7)+Math.sin(time+bat.phase)*.55;
   if(blocked(x,z,y,.25)){bat.root.visible=false;continue;}
   if(blood)bat.root.position.lerp(new THREE.Vector3(x,y,z),Math.min(1,dt*2.8));
   else bat.root.position.set(x,y,z);
   bat.root.rotation.y=angle+Math.PI/2;
   if(blood)worldWeather.wildlifeAttack(bat,bat.root.position,4);
   const phase=time*12+bat.phase;
   const flap=Math.sin(phase)*.54+Math.sin(phase*2)*.09;
   bat.rig.wing_L.rotation.z=-flap;
   bat.rig.wing_R.rotation.z=flap;
   if(bat.root.position.distanceTo(p)<28)window.fieldGuide?.record('cave_bat');
  }
 }
 const travel=(index=0)=>{const e=entrances[index];if(e){const p=e.walkPoints?.[0]??e.entry.pos;fastTravelTo(p.x,p.z+3,'Hang Mỏ Liên Vùng',worldSurface.height(p.x,p.z+3));}};const button=document.createElement('button');button.className='tour-btn';button.textContent='⛏ Hang Mỏ Liên Vùng';button.onclick=()=>{gameHUD.closePanels();travel();};document.querySelector('#hud-travel .hud-destinations').append(button);
 window.undergroundNetwork={addRaw(id,n){if(!Object.hasOwn(rawStock,id)||!Number.isSafeInteger(n)||n<=0||rawStock[id]+n>99999)return false;rawStock[id]+=n;save();render();return true;},grantStock(n=9999){for(const stock of [oreStock,rawStock])for(const k of Object.keys(stock))stock[k]=Math.max(stock[k],n);render();save();},travel,group,cell,stoneMaterial:stone,legacyTiles,visionAmbient,owns,warp,unwarp,rawFloor,rawRoof,formations,stairTop,nodes,links,deadEnds,tiles,entrances,chunks,deposits,chests,bats,torchSites,lights,elixirChance,stoneFill,oreStock,rawStock,saveIndustry,get industryState(){return savedIndustry;},oreSites,spendOre,rows,render,inside,atDepth,floor,roof,occupied,blocked,ground,ceiling,clipCamera,clipView,interact,environment,update,previewBat,get claimed(){return new Set(claimed);}};update(0);
}
