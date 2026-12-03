/* Blender underground maze. No lights, emissive materials, or exposed burrowing worm. */
/* Cooperative initializer: keep gameplay callbacks synchronous. */
async function installEvilCavern(){
    prepareEvilCavernAccess(EVIL_CAVERN_DATA);
    const data=EVIL_CAVERN_DATA,group=new THREE.Group();group.name='EvilGodCavern';scene.add(group);
    const D=data,t=D.tunnel,materials={},cameraObstacles=[],dynamicColliders=[];
    for(const [name,rgb] of Object.entries(D.materials)){if(window.gameBoot.shouldYield())await window.gameBoot.yield();materials[name]=new THREE.MeshStandardMaterial({color:new THREE.Color(...rgb),map:name==='moonrock'||name==='cutstone'?moonTexture:null,roughness:name==='diamond'?.27:.94,metalness:name==='iron'?.35:0});}
    const stoneTexture=cavernStoneTexture();for(const name of ['moonrock','cutstone']){if(window.gameBoot.shouldYield())await window.gameBoot.yield();materials[name].map=stoneTexture;materials[name].bumpMap=stoneTexture;materials[name].bumpScale=name==='moonrock'?.075:.035;materials[name].roughness=.83;}
    materials.diamond=new THREE.MeshPhysicalMaterial({color:0xaccfdf,roughness:.18,metalness:.18,clearcoat:.8,flatShading:true});
    const cut={left:t.x-t.width/2,right:t.x+t.width/2,near:t.z0+.1,far:t.z0-20};
    // The dressed portal continues into a closed gallery that tapers back to grade.
    const upperDescent=name=>name==='Descent_RockRoof'||name==='Descent_RockWall';
    const coverHalf=t.width/2+1.05,wallThickness=.32,archBack=t.z0-1.6;
    function coverTop(x,z){
        const run=THREE.MathUtils.clamp((z-cut.far)/(archBack-.1-cut.far),0,1);
        const cross=Math.min(1,Math.abs(x-t.x)/3.8),crown=Math.sqrt(1-cross*cross);
        const ground=realmTerrainHeight(x,z)+.08;
        return Math.max(ground+(3.72+3.77*crown)*run*run,stairY(z)+PLAYER_HEIGHT+.65);
    }
    const underCover=(x,z)=>Math.abs(x-t.x)<=coverHalf&&z>=cut.far&&z<=cut.near;
    const upperStructure=part=>upperDescent(part.name)&&part.vertices.some(v=>v[2]>cut.far);
    const bins=new Map();for(const p of D.parts){if(upperStructure(p)||p.name==='LunarStoneEntranceArch')continue;if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(!bins.has(p.material))bins.set(p.material,{vertices:[],indices:[]});const b=bins.get(p.material),offset=b.vertices.length/3;b.vertices.push(...p.vertices.flat());b.indices.push(...p.indices.map(i=>i+offset));}
    for(const [name,b] of bins){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(b.vertices,3));geo.setIndex(b.indices);geo.computeVertexNormals();const mesh=new THREE.Mesh(cavernSurfaceGeometry(geo),materials[name]);mesh.name='EvilCavern_'+name;mesh.layers.enable(2);mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh);cameraObstacles.push(mesh);}
    for(const c of D.colliders){if(upperDescent(c.name)&&c.z+c.depth/2>cut.far)continue;if(window.gameBoot.shouldYield())await window.gameBoot.yield();addBoxCollider(c.x,c.z,c.width,c.depth,c.minY,c.maxY,c.standable);Object.assign(colliders.at(-1),{name:c.name,stepHeight:MAX_STEP_HEIGHT});}
    // Clip the original triangles at the actual opening, preserving the texture
    // coordinates, slope and exact edge heights on the surrounding lunar ground.
    const position=groundGeo.attributes.position,uv=groundGeo.attributes.uv,index=groundGeo.index;
    const verts=Array.from(position.array),tex=Array.from(uv.array),faces=[];
    function halfPlane(poly,coordinate,threshold,sign){
        const result=[];
        for(let i=0;i<poly.length;i++){
            const a=poly[i],b=poly[(i+1)%poly.length],d=(a[coordinate]-threshold)*sign,e=(b[coordinate]-threshold)*sign;
            if(d>=0)result.push(a);
            if((d>=0)!==(e>=0))result.push(a.map((value,k)=>value+(b[k]-value)*d/(d-e)));
        }
        return result;
    }
    function append(poly){
        if(poly.length<3)return;
        const offset=verts.length/3;
        for(const [x,z,y,u,v] of poly){verts.push(x,-z,y);tex.push(u,v);}
        for(let i=1;i<poly.length-1;i++)faces.push(offset,offset+i,offset+i+1);
    }
    for(let i=0;i<index.count;i+=3){
        if(gameBoot.shouldYield())await gameBoot.yield();
        const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2),ids=[a,b,c];
        if(Math.max(position.getX(a),position.getX(b),position.getX(c))<=cut.left||
            Math.min(position.getX(a),position.getX(b),position.getX(c))>=cut.right||
            -Math.min(position.getY(a),position.getY(b),position.getY(c))<=cut.far||
            -Math.max(position.getY(a),position.getY(b),position.getY(c))>=cut.near){faces.push(a,b,c);continue;}
        const poly=ids.map(j=>[position.getX(j),-position.getY(j),position.getZ(j),uv.getX(j),uv.getY(j)]);
        append(halfPlane(poly,0,cut.left,-1));append(halfPlane(poly,0,cut.right,1));
        const strip=halfPlane(halfPlane(poly,0,cut.left,1),0,cut.right,-1);
        append(halfPlane(strip,1,cut.far,-1));append(halfPlane(strip,1,cut.near,1));
    }
    groundGeo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    groundGeo.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
    groundGeo.deleteAttribute('normal');groundGeo.setIndex(faces);groundGeo.computeVertexNormals();
    const wallVerts=[],wallFaces=[],roofVerts=[],roofFaces=[];
    function quad(vertices,faces,a,b,c,d){
        const k=vertices.length/3;
        vertices.push(...a,...b,...c,...d);faces.push(k,k+1,k+2,k,k+2,k+3);
    }
    const rows=32,columns=10;
    const sections=[cut.near,archBack-.1,...Array.from({length:rows-1},(_,i)=>
        THREE.MathUtils.lerp(archBack-.1,cut.far,(i+1)/(rows-1)))];
    const across=Array.from({length:columns+1},(_,i)=>THREE.MathUtils.lerp(t.x-coverHalf,t.x+coverHalf,i/columns));
    const point=(x,z,inset=0)=>[x,coverTop(x,z)-inset,z];
    for(let i=0;i<rows;i++){
        const front=sections[i],back=sections[i+1];
        for(let j=0;j<columns;j++){
            const x=across[j],next=across[j+1];
            quad(roofVerts,roofFaces,point(x,front),point(next,front),point(next,back),point(x,back));
            quad(roofVerts,roofFaces,point(x,front,wallThickness),point(x,back,wallThickness),
                point(next,back,wallThickness),point(next,front,wallThickness));
        }
        for(const side of [-1,1]){
            const outer=t.x+side*coverHalf,inner=t.x+side*t.width/2;
            quad(wallVerts,wallFaces,[outer,realmTerrainHeight(outer,front)-.15,front],
                [outer,realmTerrainHeight(outer,back)-.15,back],point(outer,back),point(outer,front));
            quad(wallVerts,wallFaces,[inner,stairY(front)-.22,front],
                [inner,stairY(back)-.22,back],point(inner,back,wallThickness),point(inner,front,wallThickness));
            const x=t.x+side*(t.width/2+coverHalf)*.5;
            addBoxCollider(x,(front+back)*.5,coverHalf-t.width/2,front-back+.015,
                Math.min(stairY(front),stairY(back))-.24,Math.min(coverTop(outer,front),coverTop(outer,back)),false);
            colliders.at(-1).name='CavernPortalGalleryWall';
        }
    }
    for(let j=0;j<columns;j++){
        const x=across[j],next=across[j+1];
        quad(roofVerts,roofFaces,point(x,cut.near),point(x,cut.near,wallThickness),
            point(next,cut.near,wallThickness),point(next,cut.near));
        quad(roofVerts,roofFaces,point(x,cut.far),point(next,cut.far),
            point(next,cut.far,wallThickness),point(x,cut.far,wallThickness));
    }
    function galleryMesh(vertices,faces,name){
        const geo=new THREE.BufferGeometry();
        geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
        geo.setIndex(faces);geo.computeVertexNormals();
        const mesh=new THREE.Mesh(cavernSurfaceGeometry(geo),new THREE.MeshStandardMaterial({
            color:0x626977,map:stoneTexture,roughness:.92,side:THREE.DoubleSide}));
        mesh.name=name;mesh.receiveShadow=true;mesh.layers.enable(2);group.add(mesh);cameraObstacles.push(mesh);return mesh;
    }
    const mouthWalls=galleryMesh(wallVerts,wallFaces,'CavernPortalGalleryWalls');
    const mouthRoof=galleryMesh(roofVerts,roofFaces,'CavernPortalGalleryRoof');
    const arch=new THREE.Group();arch.name='CavernClosedArch';arch.position.set(t.x,t.top+3.7,archBack);group.add(arch);
    for(let i=0;i<15;i++){
        const a=i*Math.PI/15+.002,b=(i+1)*Math.PI/15-.002,shape=new THREE.Shape();
        shape.moveTo(3.8*Math.cos(a),3.8*Math.sin(a));
        shape.lineTo(5.6*Math.cos(a),5.6*Math.sin(a));
        shape.lineTo(5.6*Math.cos(b),5.6*Math.sin(b));
        shape.lineTo(3.8*Math.cos(b),3.8*Math.sin(b));shape.closePath();
        const geo=new THREE.ExtrudeGeometry(shape,{depth:3.2,bevelEnabled:true,bevelSegments:1,bevelSize:.024,bevelThickness:.024});
        const block=new THREE.Mesh(cavernSurfaceGeometry(geo),materials.cutstone);
        block.layers.enable(2);block.castShadow=block.receiveShadow=true;arch.add(block);cameraObstacles.push(block);
    }
    const overlapsMouth=(x,z,width=0,depth=0)=>x+width>cut.left&&x<cut.right&&z+depth>cut.far&&z<cut.near;
    function inMaze(x,z){return x>=D.x0&&x<=D.x0+D.size&&z>=D.z0&&z<=D.z0+D.size;}
    function stairY(z){const q=THREE.MathUtils.clamp((t.z0-z)/(t.z0-t.z1),0,1);return t.top-Math.min(t.steps,Math.floor(q*t.steps)+1)*(t.top-t.bottom)/t.steps;}
    function inStairs(x,z){return Math.abs(x-t.x)<=t.width/2+.05&&z>=t.z1-.1&&z<=t.z0+.2;}
    function inside(p=playerGroup.position){return (inMaze(p.x,p.z)&&p.y<D.floor+12.7)||(inStairs(p.x,p.z)&&p.y<t.top-2&&p.y<stairY(p.z)+6);}
    function ground(x,z,y){
        if(underCover(x,z)){
            const top=coverTop(x,z);
            if(y>=top-MAX_STEP_HEIGHT-.02)return top;
            if(!inStairs(x,z))return null;
        }
        if(inMaze(x,z)&&y<D.floor+12.7)return D.floor;if(inStairs(x,z)&&y<stairY(z)+5.5)return stairY(z);return null;}
    function cellAt(x,z){return inMaze(x,z)?Math.min(D.n-1,Math.floor((z-D.z0)/D.step))*D.n+Math.min(D.n-1,Math.floor((x-D.x0)/D.step)):-1;}
    function center(cell){return new THREE.Vector3(D.x0+(cell%D.n+.5)*D.step,D.floor,D.z0+(Math.floor(cell/D.n)+.5)*D.step);}
    function roomAt(x,z){const cell=cellAt(x,z);return D.room.includes(cell);}
    function ceiling(x,z,previous,next){let limit=null;if(inMaze(x,z))limit=D.floor+(roomAt(x,z)?11: D.height);else if(underCover(x,z))limit=coverTop(x,z)-wallThickness;else if(inStairs(x,z))limit=stairY(z)+6;if(limit!==null&&previous+PLAYER_HEIGHT<=limit+.01&&next+PLAYER_HEIGHT>limit)return limit-PLAYER_HEIGHT-.002;return next;}
    function clipCamera(origin,desired){const delta=desired.clone().sub(origin),length=delta.length();if(length<.01)return desired;const hits=new THREE.Raycaster(origin,delta.normalize(),.02,length).intersectObjects(cameraObstacles,false);return hits.length?origin.clone().addScaledVector(delta,Math.max(.05,hits[0].distance-.18)):desired;}
    const wallGrid=new Map();for(const wall of D.walls){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const minX=wall.x-wall.width/2,maxX=wall.x+wall.width/2,minZ=wall.z-wall.depth/2,maxZ=wall.z+wall.depth/2;for(let x=Math.floor(minX/10);x<=Math.floor(maxX/10);x++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(let z=Math.floor(minZ/10);z<=Math.floor(maxZ/10);z++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const key=x+','+z;if(!wallGrid.has(key))wallGrid.set(key,[]);wallGrid.get(key).push(wall);}}}
    function blocked(x,z,r=.2){if(!inMaze(x,z))return true;for(let gx=Math.floor((x-r)/10);gx<=Math.floor((x+r)/10);gx++)for(let gz=Math.floor((z-r)/10);gz<=Math.floor((z+r)/10);gz++)for(const c of wallGrid.get(gx+','+gz)||[])if(Math.abs(x-c.x)<c.width/2+r&&Math.abs(z-c.z)<c.depth/2+r)return true;return false;}
    function lineClear(a,b){const n=Math.ceil(a.distanceTo(b)/.35);for(let i=1;i<n;i++){const q=a.clone().lerp(b,i/n);if(blocked(q.x,q.z,.05))return false;}return true;}
    function path(from,to){if(from<0||to<0)return [];const queue=[from],previous=new Map([[from,-1]]);for(let i=0;i<queue.length&&!previous.has(to);i++)for(const next of D.links[queue[i]])if(!previous.has(next)){previous.set(next,queue[i]);queue.push(next);}if(!previous.has(to))return [];const route=[];for(let at=to;at!==-1;at=previous.get(at))route.push(at);return route.reverse();}
    function model(kind){const spec=D.models[kind],root=new THREE.Group(),joints={},bins=new Map();for(const [key,pivot] of Object.entries(spec.joints)){const joint=new THREE.Group();joint.position.fromArray(pivot);joints[key]=joint;root.add(joint);}for(const p of spec.pieces){const key=p.joint+':'+p.material;if(!bins.has(key))bins.set(key,{joint:p.joint,material:p.material,vertices:[],indices:[]});const b=bins.get(key),offset=b.vertices.length/3,pivot=spec.joints[p.joint];for(const v of p.vertices)b.vertices.push(...v.map((n,i)=>n-pivot[i]));b.indices.push(...p.indices.map(i=>i+offset));}for(const b of bins.values()){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(b.vertices,3));geo.setIndex(b.indices);geo.computeVertexNormals();joints[b.joint].add(new THREE.Mesh(geo,materials[b.material]));}root.traverse(o=>o.layers.enable(2));return {group:root,joints};}
    const guards=D.guards.map((p,i)=>{const a=model('warrior');a.group.name='CavernSentinel_'+i;a.group.position.fromArray(p);a.group.traverse(o=>o.layers.set(0));scene.add(a.group);addCylinderCollider(p[0],p[2],.6,p[1],p[1]+3,false);colliders.at(-1).name='cavern-sentinel';interactables.push({id:'cavern_guard_'+i,type:'cavern_guard',pos:new THREE.Vector3(...p),radius:3,prompt:'Hỏi cận vệ về Hang Tà Thần'});return a;});
    const warriors=D.warriorSpawns.map(p=>{const a={...model('warrior'),id:'cursed_warrior',health:1800,maxHealth:1800,state:'patrol',timer:0,cooldown:1,specialCooldown:5+Math.random()*5,destination:null,repath:0};a.group.position.fromArray(p);group.add(a.group);addCylinderCollider(p[0],p[2],.5,D.floor,D.floor+2.8,false);a.collider=colliders.at(-1);Object.assign(a.collider,{name:'cavern-cursed-warrior',dynamicLakeMonster:true});dynamicColliders.push(a.collider);return a;});
    const worm={...model('worm'),id:'giant_stone_worm',health:5200,maxHealth:5200,state:'burrow',timer:0,cooldown:5,biteCooldown:0,destination:center(D.entry),target:null};worm.group.visible=false;worm.group.position.copy(center(D.middle)).y-=8;group.add(worm.group);
    addCylinderCollider(0,0,1.25,D.floor,D.floor+5.4,false);worm.collider=colliders.at(-1);Object.assign(worm.collider,{name:'cavern-stone-worm',dynamicLakeMonster:true,disabled:true});dynamicColliders.push(worm.collider);
    const projectiles=[];let slow=0,immunity=0,pending=null,time=0,wasInside=false,cameraMask=camera.layers.mask,previousBackground=scene.background;
    const sense=document.createElement('div');sense.id='cavern-sense';sense.hidden=true;sense.setAttribute('role','status');gameHud.append(sense);
    const combat=document.createElement('section');combat.id='cavern-combat';combat.hidden=true;combat.innerHTML='<strong></strong><div class="lake-boss-bar" role="progressbar" aria-label="Máu quái vật trong hang"><div></div></div><small></small>';gameHud.append(combat);
    interactables.push({id:'cavern_sealed_treasure',type:'cavern_treasure',pos:new THREE.Vector3(...D.chest),radius:3,prompt:'Kiểm tra rương kho báu niêm phong'});
    const active=()=>gameState.isPlaying&&inside()&&!gameState.inDialogue&&!document.querySelector('.modal-overlay.active')&&!window.moonRailway?.aboard;
    function sync(a){const p=a.group.position;Object.assign(a.collider,{x:p.x,z:p.z,minY:D.floor,maxY:D.floor+(a===worm?5.4:2.8),disabled:a.health<=0||(a===worm&&a.state!=='exposed')});}
    function move(a,target,speed,dt){const delta=target.clone().sub(a.group.position);delta.y=0;const distance=delta.length();if(distance<.08)return;const n=Math.max(1,Math.ceil(Math.min(distance,speed*dt)/.1));delta.normalize().multiplyScalar(Math.min(distance,speed*dt)/n);for(let i=0;i<n;i++){const x=a.group.position.x+delta.x,z=a.group.position.z+delta.z;a.collider.disabled=true;const valid=!blocked(x,z,.5)&&!checkCollision(x,z,D.floor,.5);sync(a);if(!valid)break;a.group.position.set(x,D.floor,z);a.group.rotation.y=Math.atan2(delta.x,delta.z);}sync(a);}
    function hurt(amount,curse=false,special=curse,source=null){
        if(!active()||immunity>0)return false;
        const deaths=playerLife.deaths;
        if(!playerLife.hitMonster(amount,curse?'cave_curse':'cave_guard',{special,counter:source?n=>hit(source,n,true):null}))return false;
        if(playerLife.deaths===deaths){
            immunity=.5;
            if(curse)slow=4;
        }
        return true;
    }
    function pause(){slow=0;pending=null;sense.hidden=true;combat.hidden=true;for(const p of projectiles)group.remove(p.mesh);projectiles.length=0;for(const a of warriors)if(a.health>0){a.state='patrol';a.timer=0;a.cooldown=Math.max(a.cooldown,1);}if(worm.health>0){worm.state='burrow';worm.timer=0;worm.cooldown=Math.max(3,worm.cooldown);worm.group.visible=false;sync(worm);}}
    function hit(a,amount,direct=false){if(!active()||a.health<=0||!Number.isFinite(amount)||amount<=0||(a===worm&&a.state!=='exposed'))return false;a.health=Math.max(0,a.health-heroOutgoingDamage(amount,a.health,direct));window.fieldGuide?.record(a.id,a.health===0);if(a.health===0){a.state='dead';a.group.rotation.z=Math.PI/2;sync(a);}return true;}
    function attack(hero){const range=hero==='rabbit'?22:3.2,candidates=[...warriors,...(worm.state==='exposed'?[worm]:[])].filter(a=>a.health>0&&a.group.position.distanceTo(playerGroup.position)<range&&lineClear(playerGroup.position,a.group.position)).sort((a,b)=>a.group.position.distanceTo(playerGroup.position)-b.group.position.distanceTo(playerGroup.position));return candidates[0]?hit(candidates[0],hero==='rabbit'?110:145):false;}
    function startWorm(){if(!active()||!inMaze(playerGroup.position.x,playerGroup.position.z)||worm.health<=0||worm.state!=='burrow'||worm.cooldown>0)return false;worm.state='warning';worm.timer=0;worm.target=playerGroup.position.clone();sfx.playTone(48,'sine',.8,.15);return true;}
    function startCurse(a){if(!active()||a.health<=0||a.specialCooldown>0||!lineClear(a.group.position,playerGroup.position))return false;a.state='curse';a.timer=0;a.target=playerGroup.position.clone();sfx.playTone(125,'triangle',.25,.1);return true;}
    function environment(){const now=gameState.isPlaying&&inside();if(now&&!wasInside){cameraMask=camera.layers.mask;previousBackground=scene.background;window.crystalWings?.stopFlight();window.fieldGuide?.record('place_7');}if(now){camera.layers.set(2);scene.background=new THREE.Color(0);scene.fog.color.setHex(0);scene.fog.density=(window.solarFlashlight?.enabled&&window.solarFlashlight?.equipped)?.015:.08;document.getElementById('landmark-current-name').textContent=roomAt(playerGroup.position.x,playerGroup.position.z)?'Phòng Kim Cương — Rương niêm phong':'Hang Tà Thần — Mê cung dưới lòng đất';}else if(wasInside){camera.layers.mask=cameraMask;scene.background=previousBackground;pause();}document.body.classList.toggle('in-evil-cavern',now);wasInside=now;return now;}
    function update(dt){
        dt=THREE.MathUtils.clamp(dt,0,.1);if(!active()){if(!inside())pause();return;}time+=dt;slow=Math.max(0,slow-dt);immunity=Math.max(0,immunity-dt);
        if(pending){pending.time-=dt;if(pending.time<=0){attack(pending.hero);pending=null;}}
        const p=playerGroup.position,maze=inMaze(p.x,p.z);worm.timer+=dt;worm.cooldown=Math.max(0,worm.cooldown-dt);worm.biteCooldown=Math.max(0,worm.biteCooldown-dt);
        if(worm.health>0&&maze&&!window.relicSkills?.blocksCombat(worm.group)){
            if(worm.state==='burrow'){worm.group.visible=false;const delta=worm.destination.clone().sub(worm.group.position);delta.y=0;if(delta.length()<1||worm.timer>9){const wall=D.walls[Math.floor(Math.random()*D.walls.length)];worm.destination.set(wall.x,D.floor-8,wall.z);worm.timer=0;}else worm.group.position.addScaledVector(delta.normalize(),Math.min(delta.length(),8*dt));worm.group.position.y=D.floor-8;if(worm.cooldown===0)startWorm();}
            else if(worm.state==='warning'&&worm.timer>=1.8){worm.state='exposed';worm.timer=0;worm.group.position.copy(worm.target);worm.group.position.y=D.floor;worm.group.visible=true;sync(worm);window.fieldGuide?.record(worm.id);if(p.distanceTo(worm.target)<4.2){hurt(46,false,true,worm);const away=p.clone().sub(worm.target);away.y=0;if(away.length()>.1){away.normalize();movePlayerWithCollisions(away.x*1.4,away.z*1.4);}}}
            else if(worm.state==='exposed'){for(let i=0;i<9;i++)worm.joints['segment'+i].rotation.z=Math.sin(time*2-i*.5)*.09;if(worm.timer>1&&p.distanceTo(worm.group.position)<3&&worm.biteCooldown===0){hurt(18,false,false,worm);worm.biteCooldown=2;}if(worm.timer>=4){worm.state='burrow';worm.timer=0;worm.cooldown=12;worm.group.visible=false;worm.group.position.y=D.floor-8;sync(worm);}}
        }
        if(!inside()){pause();return;}
        for(const a of warriors){if(a.health<=0||window.relicSkills?.blocksCombat(a.group))continue;a.timer+=dt;a.cooldown=Math.max(0,a.cooldown-dt);a.specialCooldown=Math.max(0,a.specialCooldown-dt);a.repath-=dt;const distance=p.distanceTo(a.group.position),eligible=maze&&distance<26;
            if(distance<11&&maze)window.fieldGuide?.record(a.id);
            if(a.state==='curse'&&a.timer>=1.25){const origin=a.group.position.clone().add(new THREE.Vector3(0,.65,0)),delta=a.target.clone().add(new THREE.Vector3(0,.35,0)).sub(origin).normalize();const mesh=new THREE.Mesh(new THREE.OctahedronGeometry(.23),materials.cloth);mesh.layers.enable(2);mesh.position.copy(origin);group.add(mesh);projectiles.push({mesh,velocity:delta.multiplyScalar(12),remaining:2,source:a});a.state='recover';a.timer=0;a.specialCooldown=11;}
            else if(a.state==='slash'&&a.timer>=.65){if(distance<2.8&&lineClear(a.group.position,p))hurt(14,false,false,a);a.state='recover';a.timer=0;a.cooldown=2;}
            else if(a.state==='recover'&&a.timer>.8){a.state='patrol';a.timer=0;}
            else if(a.state==='patrol'||a.state==='pursue'){
                if(eligible&&distance<14&&a.specialCooldown===0&&lineClear(a.group.position,p)){startCurse(a);continue;}
                if(eligible&&distance<2.1&&a.cooldown===0){a.state='slash';a.timer=0;continue;}
                if(eligible){a.state='pursue';if(a.repath<=0){const route=path(cellAt(a.group.position.x,a.group.position.z),cellAt(p.x,p.z));a.destination=route.length>1?center(route[1]):p.clone();a.repath=.7;}if(a.destination)move(a,a.destination,3.1,dt);}
                else{a.state='patrol';if(!a.destination||a.group.position.distanceTo(a.destination)<.6||a.timer>8){const cell=cellAt(a.group.position.x,a.group.position.z),neighbors=D.links[cell]||[D.entry];a.destination=center(neighbors[Math.floor(Math.random()*neighbors.length)]);a.timer=0;}move(a,a.destination,1.6,dt);}
            }
            a.joints.armR.rotation.x=a.state==='slash'?-Math.sin(Math.min(1,a.timer/.65)*Math.PI)*1.5:0;for(const [key,phase] of [['legL',0],['legR',Math.PI]])a.joints[key].rotation.x=['patrol','pursue'].includes(a.state)?Math.sin(time*6+phase)*.35:0;
        }
        for(let i=projectiles.length-1;i>=0;i--){const a=projectiles[i];if(!a)continue;const previous=a.mesh.position.clone();a.mesh.position.addScaledVector(a.velocity,dt);a.remaining-=dt;const next=a.mesh.position;if(!lineClear(previous,next))a.remaining=0;else{const delta=next.clone().sub(previous),q=THREE.MathUtils.clamp(p.clone().add(new THREE.Vector3(0,.35,0)).sub(previous).dot(delta)/(delta.lengthSq()||1),0,1);if(previous.clone().addScaledVector(delta,q).distanceTo(p.clone().add(new THREE.Vector3(0,.35,0)))<.6){hurt(28,true,true,a.source);a.remaining=0;}}if(a.remaining<=0){group.remove(a.mesh);projectiles.splice(i,1);}}
        if(!inside()){pause();return;}
        const caster=warriors.find(a=>a.state==='curse');sense.hidden=false;sense.textContent=worm.state==='warning'?'Đá dưới chân rung mạnh — giun đá sắp trồi lên! Hãy rời vị trí!':caster?'Chiến binh đang niệm Ấn Xích Hồn — né hoặc nấp sau vách đá!':slow>0?'Ấn Xích Hồn · Di chuyển chậm 50% · '+slow.toFixed(1)+' giây':(window.solarFlashlight?.enabled&&window.solarFlashlight?.equipped?'Đèn Pin Mặt Trời · Xoay camera để soi · L: tắt đèn':window.templeSupplies?.visionActive?'Thuốc Tiên Minh Quang · Tỏa sáng xung quanh':'Hang Tà Thần · Không có nguồn sáng · Tìm đèn tại Đền Trung Tâm');
        const enemy=worm.state==='exposed'?worm:warriors.find(a=>a.health>0&&a.group.position.distanceTo(p)<12);combat.hidden=!enemy;if(enemy){combat.querySelector('strong').textContent=enemy===worm?'Giun Đá Khổng Lồ':'Chiến Binh Bị Nguyền Rủa';const bar=combat.querySelector('[role=progressbar]');bar.setAttribute('aria-valuenow',enemy.health);bar.setAttribute('aria-valuemax',enemy.maxHealth);bar.firstElementChild.style.width=enemy.health/enemy.maxHealth*100+'%';combat.querySelector('small').textContent=enemy.health+' / '+enemy.maxHealth;}
    }
    function travel(){const z=t.z0+7;fastTravelTo(t.x,z,'Hang Tà Thần — Hai cận vệ',realmTerrainHeight(t.x,z));camYaw=0;camDistance=5;environment();}
    function interact(item){if(item.type==='cavern_guard'){showNotification('Cận vệ: Hang không có ánh sáng. Nghe tiếng đá rung để né giun; vách đá có thể chặn Ấn Xích Hồn.');window.fieldGuide?.record('cavern_sentinels');return true;}if(item.type==='cavern_treasure'){showNotification('Phòng Kim Cương: Rương vẫn niêm phong. Kho báu sẽ được bổ sung sau.');return true;}return false;}
    for(const [i,warrior] of warriors.entries())monsterRevivals.track('cursed_warrior_'+i,warrior,()=>sync(warrior));
    monsterRevivals.track('giant_stone_worm',worm,()=>{worm.group.visible=false;sync(worm);});
    window.evilCavern={data,group,cut,overlapsMouth,mouthWalls,mouthRoof,coverTop,cameraObstacles,dynamicColliders,guards,warriors,worm,projectiles,sense,combat,inMaze,inside,ground,stairY,ceiling,clipCamera,blocked,lineClear,cellAt,center,path,model,update,environment,pause,travel,interact,hit,startWorm,startCurse,beginPlayerAttack(hero){if(active())pending={hero,time:.18};},get slow(){return slow;},get speedMultiplier(){return slow>0?.5:1;}};
}
