/* Physical exploration: open cave descent, sealed treasury, elder canopy and camera. */
const flavorInteractionTypes=new Set(['colosseum','mercury_lake','lunar_unicorn','dragon_display','crypt_relic','cavern_guard','desert_treasure','lunar_resident','tree','npc']);
const flavorInteractionIds=new Set(['castle_shelter_bunker','castle_dungeon_cell','castle_dungeon_treasury','castle_attic_core','castle_balcony_fl2','castle_balcony_fl3']);
function isUsefulInteraction(item){
    if(!item)return false;
    if(item.type==='solar_flashlight'&&window.solarFlashlight?.owned)return false;
    if(item.type==='arena_ticket'&&window.romanArena?.hasTicket)return false;
    if(item.type==='arena_vip_gate'&&window.romanArena?.details.gateCollider.disabled)return false;
    if(item.type==='cavern_treasure'&&window.caveTreasury?.claimed&&window.explorationUpdate?.mapOwned)return false;
    if(item.id==='castle_throne'&&window.explorationUpdate&&crownGroup.visible)return false;
    return !flavorInteractionTypes.has(item.type)&&!flavorInteractionIds.has(item.id);
}
function prepareEvilCavernAccess(D){
    if(D.treasuryBypass)return;
    const xs=D.room.map(i=>i%D.n),zs=D.room.map(i=>Math.floor(i/D.n)),x0=Math.min(...xs)-1,x1=Math.max(...xs)+1,z0=Math.min(...zs)-1,z1=Math.max(...zs)+1,ring=[];
    for(let x=x0;x<=x1;x++)ring.push(z0*D.n+x);for(let z=z0+1;z<=z1;z++)ring.push(z*D.n+x1);for(let x=x1-1;x>=x0;x--)ring.push(z1*D.n+x);for(let z=z1-1;z>z0;z--)ring.push(z*D.n+x0);
    const openings=[];for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];if(D.links[a].includes(b))continue;D.links[a].push(b);D.links[b].push(a);openings.push({x:D.x0+((a%D.n+b%D.n)/2+.5)*D.step,z:D.z0+((Math.floor(a/D.n)+Math.floor(b/D.n))/2+.5)*D.step});}
    const opened=(x,z)=>openings.some(p=>Math.abs(p.x-x)<.05&&Math.abs(p.z-z)<.05);
    D.parts=D.parts.filter(p=>{if(!p.name.startsWith('MazeWall_'))return true;const min=[0,1,2].map(k=>Math.min(...p.vertices.map(v=>v[k]))),max=[0,1,2].map(k=>Math.max(...p.vertices.map(v=>v[k])));return !opened((min[0]+max[0])/2,(min[2]+max[2])/2);});
    D.colliders=D.colliders.filter(c=>!c.name.startsWith('MazeWall_')||!opened(c.x,c.z));D.walls=D.walls.filter(c=>!opened(c.x,c.z));D.treasuryBypass=openings;
}
/* Cooperative initializer: keep gameplay callbacks synchronous. */
async function installExplorationUpdate(){
    const removedInteractions=[];for(let i=interactables.length-1;i>=0;i--){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(!isUsefulInteraction(interactables[i]))removedInteractions.push(...interactables.splice(i,1));}
    const cave=evilCavern,D=cave.data,t=D.tunnel,root=new THREE.Group();root.name='ExplorationAccessAndTreasury';scene.add(root);
    const stone=new THREE.MeshStandardMaterial({color:0x555866,roughness:.9,map:moonTexture}),gold=new THREE.MeshStandardMaterial({color:0xb49962,metalness:.65,roughness:.45}),wood=new THREE.MeshStandardMaterial({color:0x47382c,roughness:.85});
    function box(name,x,y,z,w,h,d,material=stone,underground=false){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.name=name;m.position.set(x,y,z);if(underground)m.layers.enable(2);root.add(m);return m;}
    // Later terrain repairs previously filled the excavated entrance again. Clip
    // triangles against the exact rectangular opening, retaining all bank soil.
    const opening={x0:cave.cut.left,x1:cave.cut.right,z0:cave.cut.far,z1:cave.cut.near};
    function clip(poly,axis,limit,keepLess){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(limit-a[axis])*(keepLess?1:-1),db=(limit-b[axis])*(keepLess?1:-1);if(da>=-1e-8)out.push(a);if((da>=0)!==(db>=0))out.push(a.clone().lerp(b,da/(da-db)));}return out;}
    let removedTriangles=0;
    for(const mesh of [...new Set([ground,cave.group.getObjectByName('CavernMouthLunarGround'),scene.getObjectByName('CavernMouthLunarGround'),...terrainContinuity.sources,terrainContinuity.terrain,riverRealm.terrain])].filter(Boolean)){if(window.gameBoot.shouldYield())await window.gameBoot.yield();
        const g=mesh.geometry;if(!g?.index)continue;mesh.updateWorldMatrix(true,false);const p=g.attributes.position,keep=[],newVertices=[],attrs={};for(const [name,a] of Object.entries(g.attributes)){if(window.gameBoot.shouldYield())await window.gameBoot.yield();attrs[name]=Array.from(a.array);}
        const inverse=mesh.matrixWorld.clone().invert();
        for(let n=0;n<g.index.count;n+=3){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const ids=[0,1,2].map(k=>g.index.getX(n+k)),v=ids.map(i=>new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld));if(Math.max(...v.map(q=>q.x))<=opening.x0||Math.min(...v.map(q=>q.x))>=opening.x1||Math.max(...v.map(q=>q.z))<=opening.z0||Math.min(...v.map(q=>q.z))>=opening.z1||Math.max(...v.map(q=>q.y))<-8){keep.push(...ids);continue;}
            removedTriangles++;let remaining=v;const pieces=[];for(const [axis,limit,less] of [['x',opening.x0,true],['x',opening.x1,false],['z',opening.z0,true],['z',opening.z1,false]]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const outside=clip(remaining,axis,limit,less);if(outside.length>=3)pieces.push(outside);remaining=clip(remaining,axis,limit,!less);if(remaining.length<3)break;}
            for(const poly of pieces){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const off=attrs.position.length/3;for(const world of poly){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const local=world.clone().applyMatrix4(inverse),bary=THREE.Triangle.getBarycoord(world,...v,new THREE.Vector3());for(const [name,a] of Object.entries(g.attributes)){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(name==='position'){attrs[name].push(local.x,local.y,local.z);continue;}for(let k=0;k<a.itemSize;k++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();attrs[name].push(ids.reduce((s,id,j)=>s+a.array[id*a.itemSize+k]*bary.getComponent(j),0));}}}for(let k=1;k<poly.length-1;k++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();keep.push(off,off+k,off+k+1);}}
        }
        for(const [name,a] of Object.entries(g.attributes)){if(window.gameBoot.shouldYield())await window.gameBoot.yield();g.setAttribute(name,new THREE.BufferAttribute(new a.array.constructor(attrs[name]),a.itemSize,a.normalized));}g.setIndex(keep);g.computeVertexNormals();g.computeBoundingSphere();
    }
    for(let z=t.z0-4;z>t.z1;z-=12){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const y=cave.stairY(z);for(const side of [-1,1]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();box('DescentHandrail',t.x+side*2.8,y+1,z,.1,1.7,.1,gold,true);const lamp=new THREE.Mesh(new THREE.SphereGeometry(.14,8,6),new THREE.MeshBasicMaterial({color:0xffc578}));lamp.position.set(t.x+side*2.75,y+1.6,z);lamp.layers.enable(2);root.add(lamp);}const light=new THREE.PointLight(0xffc983,.9,18,1.6);light.layers.enable(2);light.position.set(t.x,y+2.4,z);root.add(light);}
    const room=new Set(D.room),entryRoute=cave.path(D.entry,D.middle),first=entryRoute.findIndex(i=>room.has(i)),outside=entryRoute[first-1],inside=entryRoute[first];
    const roomWalls=[],a=cave.center(outside),b=cave.center(inside),doorCenter=a.clone().lerp(b,.5),horizontal=Math.abs(a.z-b.z)<.1;
    function wallAt(pos,w,h,d,name){const m=box(name,pos.x,D.floor+h/2,pos.z,w,h,d,stone,true);roomWalls.push(new THREE.Box3().setFromObject(m));cave.cameraObstacles.push(m);return m;}
    for(const i of D.room){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(const j of [...D.links[i]]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(!room.has(j)){
        const c=cave.center(i),e=cave.center(j),mid=c.clone().lerp(e,.5),alongX=Math.abs(c.z-e.z)<.1;
        if(i===inside&&j===outside){const width=3;for(const sign of [-1,1]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const q=mid.clone();q[alongX?'z':'x']+=sign*(D.step+width)/4;wallAt(q,alongX?.7:(D.step-width)/2,11,alongX?(D.step-width)/2:.7,'TreasuryDoorJamb');}const lintel=box('TreasuryDoorLintel',mid.x,D.floor+7.5,mid.z,alongX?.7:D.step,7,alongX?D.step:.7,stone,true);roomWalls.push(new THREE.Box3().setFromObject(lintel));}
        else {wallAt(mid,alongX?.7:D.step,11,alongX?D.step:.7,'SealedTreasuryPartition');D.links[i]=D.links[i].filter(k=>k!==j);D.links[j]=D.links[j].filter(k=>k!==i);}
    }}}
    const door=box('TreasuryDoor',doorCenter.x,D.floor+2,doorCenter.z,horizontal?.35:3,4,horizontal?3:.35,wood,true),doorBox=new THREE.Box3().setFromObject(door);let doorOpen=false;
    for(const sign of [-1,1]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const band=box('TreasuryDoorGoldBand',doorCenter.x+(horizontal?sign*.19:0),D.floor+2,doorCenter.z+(horizontal?0:sign*.19),horizontal?.06:2.85,.13,horizontal?2.85:.06,gold,true);door.attach(band);}
    const doorItem={id:'treasury_door',type:'treasury_door',pos:doorCenter.clone(),radius:3,prompt:'E · Mở / đóng cửa kho báu'};interactables.push(doorItem);
    // Fill the raised chamber's 6.4–11 m perimeter gap, which allowed flying
    // through the attic into the outside soil despite the horizontal roof.
    const center=new THREE.Vector3(...D.center);
    for(const side of [-1,1]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(const axis of ['x','z']){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const q=center.clone();q[axis]+=side*15;const m=box('TreasuryUpperSeal',q.x,D.floor+8.7,q.z,axis==='x'?.8:30,4.8,axis==='z'?.8:30,stone,true);roomWalls.push(new THREE.Box3().setFromObject(m));cave.cameraObstacles.push(m);}}
    const originalBlocked=cave.blocked;cave.blocked=(x,z,r=.2)=>originalBlocked(x,z,r)||roomWalls.some(q=>x+r>q.min.x&&x-r<q.max.x&&z+r>q.min.z&&z-r<q.max.z)||!doorOpen&&doorBox.distanceToPoint(new THREE.Vector3(x,D.floor+1,z))<r;
    // Inventory items retain ownership across reloads and remain distinct from
    // the consumable Nakat meteorite in the same chest.
    let mapOwned=localStorage.getItem('tsuventure_cave_map_v1')==='true',beanOwned=localStorage.getItem('tsuventure_magic_bean_v1')==='true';
    function row(id,title,description,icon,action){const el=document.createElement('article');el.id=id;el.className='backpack-item';el.dataset.category='materials';el.innerHTML='<div class="camp-item-icon">'+icon+'</div><div><h3>'+title+'</h3><p>'+description+'</p><strong></strong><button type="button">'+(action?'Xem đường ra':'Vật phẩm hiếm duy nhất')+'</button></div>';document.querySelector('#modal-backpack .backpack-hint').before(el);el.querySelector('button').onclick=()=>{if(action&&mapOwned){closeModal('modal-backpack');caveTreasury.open();}};return el;}
    const mapRow=row('backpack-cavern-exit-map','Bản đồ lối ra Hang Tà Thần','Bản đồ trực tiếp từ phòng kho báu tới cầu thang. K để xem trong hang.','🗺',true),beanRow=row('backpack-magic-bean','Hạt đậu thần','Kho báu hiếm duy nhất trên ngọn Đại Cổ Thụ. Công dụng sẽ cập nhật sau.','🌱',false);
    function renderItems(){mapRow.querySelector('strong').textContent=mapOwned?'Sở hữu: 1 / 1':'Chưa tìm thấy';mapRow.querySelector('button').disabled=!mapOwned;beanRow.querySelector('strong').textContent=beanOwned?'Sở hữu: 1 / 1':'Chưa tìm thấy';beanRow.querySelector('button').disabled=true;}
    function grantMap(){if(mapOwned)return;mapOwned=true;localStorage.setItem('tsuventure_cave_map_v1','true');renderItems();}
    if(caveTreasury.claimed)grantMap();
    const elder=ANCIENT_GROVE_DATA.instances.find(i=>i.kind==='elder'),elderMesh=ancientGrove.batches.find(m=>m.name==='Grove_elder'),em=new THREE.Matrix4();elderMesh.getMatrixAt(0,em);elderMesh.updateWorldMatrix(true,false);em.premultiply(elderMesh.matrixWorld);
    const triangles=new Map(),treeTriangles=[],cell=8,triPoint=new THREE.Vector3();
    for(const part of ANCIENT_GROVE_DATA.prototypes.elder){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let i=0;i<part.indices.length;i+=3){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const points=part.indices.slice(i,i+3).map(id=>new THREE.Vector3(...part.vertices[id]).applyMatrix4(em)),triangle=new THREE.Triangle(...points),bounds=new THREE.Box3().setFromPoints(points),id=treeTriangles.push(triangle)-1;for(let x=Math.floor(bounds.min.x/cell);x<=Math.floor(bounds.max.x/cell);x++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let y=Math.floor(bounds.min.y/cell);y<=Math.floor(bounds.max.y/cell);y++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let z=Math.floor(bounds.min.z/cell);z<=Math.floor(bounds.max.z/cell);z++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const key=x+','+y+','+z;if(!triangles.has(key))triangles.set(key,[]);triangles.get(key).push(id);}}}}}
    const treeBase=new THREE.Vector3(elder.x,worldSurface.height(elder.x,elder.z),elder.z),treeTop=Math.max(...treeTriangles.map(t=>Math.max(t.a.y,t.b.y,t.c.y)));
    let climbing=null;
    let low=treeBase.clone().add(new THREE.Vector3(10,0,8));
    findAnchor:for(const radius of [10,12,14,16]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let i=0;i<16;i++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const angle=Math.PI/4+i*Math.PI/8,p=treeBase.clone().add(new THREE.Vector3(Math.cos(angle)*radius,0,Math.sin(angle)*radius));p.y=worldSurface.height(p.x,p.z);if(!checkCollision(p.x,p.z,p.y,.3)&&!blocked(p.x,p.z,p.y,.3)){low=p;break findAnchor;}}}
    const top=treeBase.clone().add(new THREE.Vector3(0,treeTop-treeBase.y+3,0)),gripHeight=.85;
    const vineCurve=new THREE.CatmullRomCurve3([low.clone().add(new THREE.Vector3(0,gripHeight,0)),treeBase.clone().add(new THREE.Vector3(48,18+gripHeight,18)),treeBase.clone().add(new THREE.Vector3(49,treeTop-treeBase.y-5+gripHeight,18)),top.clone().add(new THREE.Vector3(0,gripHeight,0))]);
    const vine=new THREE.Mesh(new THREE.TubeGeometry(vineCurve,160,.22,7,false),new THREE.MeshStandardMaterial({color:0x63833c,roughness:.9}));vine.name='DiscoveredAncientTreeVine';root.add(vine);
    const anchor=new THREE.Group();anchor.name='AncientVineGroundAnchor';anchor.position.copy(low);root.add(anchor);
    const anchorMat=new THREE.MeshStandardMaterial({color:0xbba46a,metalness:.5,roughness:.5});
    const anchorRing=new THREE.Mesh(new THREE.TorusGeometry(.7,.09,7,24),anchorMat);anchorRing.rotation.x=-Math.PI/2;anchorRing.position.y=.06;anchor.add(anchorRing);
    const grip=new THREE.Mesh(new THREE.TorusGeometry(.3,.06,7,18),anchorMat);grip.position.y=gripHeight;grip.rotation.y=Math.PI/2;anchor.add(grip);
    const riderGrip=new THREE.Mesh(new THREE.TorusGeometry(.19,.045,7,16),anchorMat);riderGrip.name='VinePassengerGrip';riderGrip.visible=false;root.add(riderGrip);
    const sling=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1,7),new THREE.MeshStandardMaterial({color:0x718d48}));sling.name='VinePassengerSling';sling.visible=false;root.add(sling);
    const landing=box('AncientTreeTreasureLanding',top.x,top.y-.15,top.z,6,.3,6,wood),chest=box('MagicBeanTreasureChest',top.x,top.y+.45,top.z-1.5,1.7,.9,1,wood);box('MagicBeanChestBand',top.x,top.y+.5,top.z-1.5,1.8,.15,1.05,gold);
    const seed=new THREE.Mesh(new THREE.SphereGeometry(.25,12,8),new THREE.MeshStandardMaterial({color:0x77e1a1,emissive:0x247044,emissiveIntensity:.6}));seed.scale.y=1.4;seed.position.copy(top).add(new THREE.Vector3(0,1.2,-1.5));root.add(seed);
    const vineItem={id:'ancient_tree_vine',type:'ancient_tree_vine',pos:low,radius:3.5,prompt:'E · Bám dây đu lên đỉnh cổ thụ'},downItem={id:'ancient_tree_vine_down',type:'ancient_tree_vine_down',pos:top.clone().add(new THREE.Vector3(2,0,1)),radius:2,prompt:'E · Bám dây trở xuống gốc cây'},treasure={id:'magic_bean_treasure',type:'magic_bean_treasure',pos:top.clone().add(new THREE.Vector3(0,0,-1.5)),radius:1.5,prompt:'E · Nhận Hạt đậu thần'};interactables.push(vineItem,downItem,treasure);
    function syncTree(){const found=ancientGrove.discovered;vine.visible=anchor.visible=landing.visible=chest.visible=found;seed.visible=found&&!beanOwned;vineItem.collected=downItem.collected=!found;treasure.collected=!found||beanOwned;}
    function endRide(){climbing=null;riderGrip.visible=sling.visible=false;heroMotion.reset();playerLife.resetFall();}
    function nearby(p=playerGroup.position){if(climbing)return null;return [vineItem,downItem,treasure].filter(i=>!i.collected&&p.distanceTo(i.pos)<=i.radius).sort((a,b)=>p.distanceToSquared(a.pos)-p.distanceToSquared(b.pos))[0]||null;}
    window.addEventListener('keydown',e=>{if(!climbing||gameState.inDialogue||document.querySelector('.modal-overlay.active')||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyC','KeyF','KeyQ','ShiftLeft','ShiftRight','ControlLeft','ControlRight'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();}},true);
    function vertical(dt){if(!climbing)return false;if(!gameState.isPlaying||gameState.health<=0||playerGroup.position.distanceTo(climbing.lastPosition)>8){endRide();return false;}if(gameState.inDialogue||document.querySelector('.modal-overlay.active'))return true;climbing.time=Math.min(1,climbing.time+Math.min(.1,Math.max(0,dt))/10);const q=climbing.down?1-climbing.time:climbing.time,ropePoint=vineCurve.getPointAt(q),tangent=vineCurve.getTangentAt(q);playerGroup.position.copy(ropePoint).y-=gripHeight;playerGroup.position.x+=.65*THREE.MathUtils.smoothstep(Math.min(q,1-q),0,.2);playerGroup.rotation.y=Math.atan2(tangent.x,tangent.z);riderGrip.visible=sling.visible=true;riderGrip.position.copy(ropePoint);riderGrip.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),tangent);const hands=playerGroup.position.clone().add(new THREE.Vector3(0,.78,0)),delta=ropePoint.clone().sub(hands);sling.position.copy(hands).lerp(ropePoint,.5);sling.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize());sling.scale.y=Math.max(.04,delta.length());climbing.lastPosition.copy(playerGroup.position);currentGroundY=playerGroup.position.y;isGrounded=true;jumpVelocityY=jumpY=0;playerLife.resetFall();if(climbing.time===1)endRide();return true;}
    function treeColumn(x,z,minY,maxY){const ids=new Set();for(let yy=Math.floor(minY/cell);yy<=Math.floor(maxY/cell);yy++)for(const id of triangles.get(Math.floor(x/cell)+','+yy+','+Math.floor(z/cell))||[])ids.add(id);return ids;}
    function triangleHeight(triangle,x,z){const {a,b,c}=triangle,den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);if(Math.abs(den)<1e-7)return null;const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den,v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den;if(u<0||v<0||u+v>1)return null;return a.y*u+b.y*v+c.y*(1-u-v);}
    function treeSupport(x,z,y){if(ancientGrove.discovered&&Math.abs(x-top.x)<3&&Math.abs(z-top.z)<3&&y>=top.y-MAX_STEP_HEIGHT-.01)return top.y;if(Math.abs(x-treeBase.x)>60||Math.abs(z-treeBase.z)>60||y<treeBase.y+1)return null;let best=-Infinity;for(const id of treeColumn(x,z,treeBase.y,y+MAX_STEP_HEIGHT)){const h=triangleHeight(treeTriangles[id],x,z);if(h!==null&&h<=y+MAX_STEP_HEIGHT+.001&&h>treeBase.y+.4)best=Math.max(best,h);}return Number.isFinite(best)?best:null;}
    function blocked(x,z,y,r=.35){const point=new THREE.Vector3(x,y+PLAYER_HEIGHT*.5,z);if(roomWalls.some(b=>x+r>b.min.x&&x-r<b.max.x&&z+r>b.min.z&&z-r<b.max.z&&y+PLAYER_HEIGHT>b.min.y&&y<b.max.y)||!doorOpen&&doorBox.intersectsBox(new THREE.Box3(new THREE.Vector3(x-r,y,z-r),new THREE.Vector3(x+r,y+PLAYER_HEIGHT,z+r))))return true;if(climbing)return false;if(Math.abs(x-treeBase.x)>65||Math.abs(z-treeBase.z)>65||y<treeBase.y-.5||y>treeTop+1)return false;const ids=new Set();for(let a=Math.floor((x-r)/cell);a<=Math.floor((x+r)/cell);a++)for(let b=Math.floor(y/cell);b<=Math.floor((y+PLAYER_HEIGHT)/cell);b++)for(let c=Math.floor((z-r)/cell);c<=Math.floor((z+r)/cell);c++)for(const id of triangles.get(a+','+b+','+c)||[])ids.add(id);for(const id of ids)for(const h of [.1,PLAYER_HEIGHT*.5,PLAYER_HEIGHT-.05]){point.y=y+h;treeTriangles[id].closestPointToPoint(point,triPoint);if(point.distanceToSquared(triPoint)<r*r)return true;}return false;}
    function ceiling(x,z,previous,next){if(cave.inMaze(x,z)&&previous<D.floor+12){const limit=D.floor+(room.has(cave.cellAt(x,z))?11:D.height)-PLAYER_HEIGHT-.01;if(next>previous)return Math.min(next,limit);}if(!climbing&&next>previous&&Math.abs(x-treeBase.x)<60&&Math.abs(z-treeBase.z)<60){for(const [dx,dz] of [[0,0],[.25,0],[-.25,0],[0,.25],[0,-.25]])for(const id of treeColumn(x+dx,z+dz,previous,next+PLAYER_HEIGHT)){const h=triangleHeight(treeTriangles[id],x+dx,z+dz);if(h!==null&&h>=previous+PLAYER_HEIGHT-.001&&h<=next+PLAYER_HEIGHT)next=Math.min(next,h-PLAYER_HEIGHT-.005);}}return next;}
    function interact(item){if(climbing)return item===vineItem||item===downItem;if(item===doorItem){if(playerGroup.position.distanceTo(doorCenter)>3)return false;doorOpen=!doorOpen;door.position[horizontal?'z':'x']=doorCenter[horizontal?'z':'x']+(doorOpen?3.6:0);return true;}if(item?.type==='cavern_treasure'){const done=caveTreasury.interact(item);if(caveTreasury.claimed)grantMap();return done;}if(item===vineItem||item===downItem){if(!ancientGrove.discovered||playerGroup.position.distanceTo(item.pos)>item.radius)return false;crystalWings.stopFlight();isSitting=false;resetGameplayInput({keepPointerLock:true});climbing={down:item===downItem,time:0,lastPosition:playerGroup.position.clone()};playerLife.resetFall();return true;}if(item===treasure){if(beanOwned||playerGroup.position.distanceTo(item.pos)>1.7)return false;beanOwned=true;localStorage.setItem('tsuventure_magic_bean_v1','true');renderItems();syncTree();sfx.pickup();return true;}return false;}
    let firstPerson=false,preferredFirstPerson=false,lastScroll=-Infinity;
    const fourthDistance=()=>window.lunarRover?.aboard?7:4.2;
    function scrollView(delta){
        if(!delta||performance.now()-lastScroll<240)return false;
        if(!toggleView())return false;
        lastScroll=performance.now();return true;
    }
    function toggleView(){
        if(!gameState.isPlaying||gameState.inDialogue||document.querySelector('.modal-overlay.active'))return false;
        if(moonRailway.aboard){showNotification('Góc nhìn trên tàu do hệ thống tàu điều khiển.');return false;}
        preferredFirstPerson=!preferredFirstPerson;
        updateCamera();showNotification(preferredFirstPerson?'Góc nhìn 1':'Góc nhìn 4');return true;
    }
    const viewButton=document.createElement('button');viewButton.id='btn-toggle-view';viewButton.type='button';viewButton.className='hud-action';viewButton.textContent='Góc nhìn 4 / 1';viewButton.title='Đổi góc nhìn 4 / 1 bằng cuộn chuột';viewButton.setAttribute('aria-label',viewButton.title);viewButton.setAttribute('aria-pressed','false');document.querySelector('.hud-actions').append(viewButton);viewButton.onclick=()=>{toggleView();viewButton.blur();renderer.domElement.focus({preventScroll:true});};
    function updateCamera(){
        syncTree();
        firstPerson=gameState.isPlaying&&!moonRailway.aboard&&preferredFirstPerson;
        if(gameState.isPlaying&&!moonRailway.aboard)camDistance=preferredFirstPerson?0:fourthDistance();
        viewButton.setAttribute('aria-pressed',String(firstPerson));
        if(gameState.isPlaying&&!moonRailway.aboard)playerGroup.visible=!firstPerson;
        if(!firstPerson)return;
        if(window.lunarRover?.aboard)lunarRover.driverEye(camera.position);
        else camera.position.copy(playerGroup.position).y+=PLAYER_HEIGHT*.88;
        camera.lookAt(camera.position.clone().add(castleLookDirection(camYaw,camPitch)));
        camera.near=.045;camera.updateProjectionMatrix();
    }
    window.explorationUpdate={root,opening,removedTriangles,removedInteractions,door,doorItem,doorCenter,roomWalls,treeTriangles,treeBase,treeTop,low,top,vine,vineCurve,vineItem,downItem,treasure,seed,anchor,riderGrip,gripHeight,mapRow,beanRow,nearby,interact,blocked,ceiling,treeSupport,vertical,updateCamera,toggleView,scrollView,fourthDistance,grantBean(){beanOwned=true;localStorage.setItem('tsuventure_magic_bean_v1','true');renderItems();},grantMap,get mapOwned(){return mapOwned;},get beanOwned(){return beanOwned;},get doorOpen(){return doorOpen;},get climbing(){return climbing;},get firstPerson(){return firstPerson;}};
    renderItems();syncTree();
}
