    const icePalaceMaterials={};
    const nightGlow={lava_glow:1.1,lava:.28,ice:.23,silver:.32,deep:.11,blue:.19,floor:.12,snow:.23,glow:.84,banner:.10,violet:.29};
    function createIcePalaceArt(kind){
        const result=new THREE.Group();
        result.name='BlenderIcePalace_'+kind;
        result.userData.source='Blender';
        for(const [id,data] of Object.entries(ICE_PALACE_ART.models[kind])){
            const [color,roughness,metalness]=ICE_PALACE_ART.palette[id];
            icePalaceMaterials[id]??=new THREE.MeshStandardMaterial({
                color:'#'+color,roughness,metalness,flatShading:true,side:THREE.DoubleSide,
                emissive:'#'+color,emissiveIntensity:nightGlow[id]??.06
            });
            const geometry=new THREE.BufferGeometry();
            geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.p,3));
            geometry.setIndex(data.i);geometry.computeVertexNormals();geometry.computeBoundingSphere();
            const mesh=new THREE.Mesh(geometry,icePalaceMaterials[id]);mesh.receiveShadow=true;
            result.add(mesh);
        }
        return result;
    }
/* The walkable palace uses material batches exported by Blender. */
async function installIcePalace(){
    const name='Cung Điện Băng',sea=whiteSea,key='tsuventure_ice_palace_v1';
    const candidates=[[1910,3610],[1560,3610],[2170,3600],[2470,3610],[1680,3710]];
    const apron={west:-158,east:158,north:-82,south:125};
    const site=candidates.find(([x,z])=>{
        for(let dx=apron.west;dx<=apron.east;dx+=12)for(let dz=apron.north;dz<=apron.south;dz+=9)
            if(sea.height(x+dx,z+dz)===null||sea.waterAt(x+dx,z+dz))return false;
        return true;
    });
    if(!site)throw Error('Cung Điện Băng cần nền tuyết khô');
    const [x,z]=site,level=sea.height(x,z),center=new THREE.Vector3(x,level,z);
    const positions=sea.terrain.geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
        if(gameBoot.shouldYield())await gameBoot.yield();
        const dx=positions.getX(i)-x,dz=positions.getZ(i)-z;
        if(dx<apron.west||dx>apron.east||dz<apron.north||dz>apron.south)continue;
        const strength=1-Math.max(THREE.MathUtils.smoothstep(Math.abs(dx),138,apron.east),
            THREE.MathUtils.smoothstep(dz,101,apron.south),1-THREE.MathUtils.smoothstep(dz,apron.north,-61));
        positions.setY(i,THREE.MathUtils.lerp(positions.getY(i),level-.03,strength));
    }
    positions.needsUpdate=true;sea.terrain.geometry.computeVertexNormals();
    const group=createIcePalaceArt('palace');group.position.copy(center);scene.add(group);
    const solids=[],roofs=[];
    function solid(label,dx,dz,width,depth,bottom,top,stand=false,ceiling=false){
        addBoxCollider(x+dx,z+dz,width,depth,level+bottom,level+top,stand);
        const collider=colliders.at(-1);
        collider.name='ice-palace-'+label;
        if(stand)collider.stepHeight=MAX_STEP_HEIGHT;
        solids.push(collider);
        if(ceiling)roofs.push(collider);
    }
    solid('foundation',0,-8,63,88,-.2,4,true);
    solid('forecourt',0,72,108,44,-.1,.24,true);
    for(let i=0;i<16;i++)solid('stair',0,36+(i+.5)*1.25,25+i*.18,1.25,0,4-i*.25,true);
    for(const side of [-1,1]){
        solid('facade',side*20,30,27,3,4,24.8);
        solid('side-wall',side*31,-31.5,3,37,4,30);
        solid('side-wall',side*31,12.5,3,35,4,30);
        solid('side-lintel',side*31,-12,3,8,14,30,false,true);
        solid('sanctuary-wall',side*17,-28,23,2,4,20);
        for(const dz of [-23,-9,5,19])solid('nave-column',side*16,dz,1.9,1.9,4,19.5);
    }
    solid('end-wall',0,-47,62,3,4,39);
    solid('reliquary',0,-40,3.3,3.3,4,5.92,true);
    solid('portal-head',0,30,13.7,3,15.35,21.45,false,true);
    solid('high-facade',0,30,60,4,23,39);
    solid('sanctuary-head',0,-28,57,2,16,20,false,true);
    solid('roof',0,-10,63,76,28.45,30.55,true,true);
    for(const collider of ICE_PALACE_ART.wingColliders)solid(...collider);
    for(const room of ICE_PALACE_ART.rooms){
        const north=room.z<0;
        const sign=stationAccessSign(group,room.name,'CUNG ĐIỆN BĂNG',
            new THREE.Vector3(room.x,12.4,room.door+(north?.86:-.86)));
        sign.scale.set(1,.65,1);
        if(!north)sign.rotation.y=Math.PI;
    }
    function ceiling(px,pz,previous,next){
        for(const c of roofs)if(px>c.minX&&px<c.maxX&&pz>c.minZ&&pz<c.maxZ&&
            previous+PLAYER_HEIGHT<=c.minY+.02&&next+PLAYER_HEIGHT>c.minY)next=Math.min(next,c.minY-PLAYER_HEIGHT);
        return next;
    }
    function clipCamera(origin,desired){
        if(Math.abs(origin.x-x)>145||Math.abs(origin.z-z)>106)return desired;
        const delta=desired.clone().sub(origin);
        for(let i=1;i<=24;i++){
            const p=origin.clone().addScaledVector(delta,i/24);
            if(solids.some(c=>p.x>c.minX&&p.x<c.maxX&&p.z>c.minZ&&p.z<c.maxZ&&p.y>c.minY&&p.y<c.maxY))
                return origin.clone().addScaledVector(delta,(i-1)/24);
        }
        return desired;
    }
    const saved={};
    try{Object.assign(saved,JSON.parse(localStorage.getItem(key)||'{}'));}catch{}
    const treasureNames={star:'Ngôi Sao Pha Lê'};
    const treasureDescriptions={star:'Dùng 1 ngôi sao và 500 kim cương tinh luyện để chế tạo Đôi Cánh Pha Lê.'};
    const relics={};
    function store(){
        localStorage.setItem(key,JSON.stringify(Object.fromEntries(Object.entries(relics).map(([kind,r])=>
            [kind,{owned:r.owned,claimed:r.claimed}]))));
    }
    for(const [kind,dx] of [['star',0]]){
        const art=createIcePalaceArt(kind);art.position.set(dx,7.12,-40);art.scale.setScalar(1.45);group.add(art);
        const claimed=saved[kind]?.claimed===true||saved[kind]?.owned===true;
        const item={id:'ice_palace_'+kind,type:'ice_palace_relic',prompt:'E · Nhận '+treasureNames[kind],
            pos:center.clone().add(new THREE.Vector3(dx,4,-37.7)),radius:2.6,collected:claimed};
        interactables.push(item);
        const light=new THREE.PointLight(0x7bdcff,22,15,2);
        light.position.set(dx,8.2,-40);group.add(light);
        relics[kind]={art,item,light,claimed,owned:saved[kind]?.owned===true,row:null};
    }
    if(Object.hasOwn(saved,'heart'))store();
    for(const dz of [18,-11]){
        const light=new THREE.PointLight(0x81d8ff,64,40,2);
        light.position.set(0,13,dz);group.add(light);
    }
    function render(){
        for(const r of Object.values(relics)){
            r.art.visible=r.light.visible=!r.claimed;
            r.item.collected=r.claimed;
            if(r.row)r.row.querySelector('strong').textContent='Số lượng: '+Number(r.owned)+' / 1';
        }
    }
    function grant(kind){
        const r=relics[kind];
        if(!r||r.owned)return false;
        r.owned=true;r.claimed=true;store();render();
        return true;
    }
    function interact(item){
        const kind=Object.keys(relics).find(kind=>relics[kind].item===item);
        if(!kind)return false;
        if(gameState.isPlaying&&!gameState.inDialogue&&!document.querySelector('.modal-overlay.active')&&
            !item.collected&&playerGroup.position.distanceTo(item.pos)<=item.radius&&grant(kind)){
            sfx.pickup();inventoryLayout.render();
        }
        return true;
    }
    const wingCost={star:1,diamond:500};
    function installInventory(){
        for(const [kind,r] of Object.entries(relics)){
            const row=document.createElement('article');
            row.className='backpack-item';row.id='ice-palace-'+kind;row.dataset.category='materials';
            row.innerHTML='<img alt="" src="features/inventory/assets/blender/crystal_'+kind+'.png"><div><h3></h3><p></p><strong></strong></div>';
            row.querySelector('h3').textContent=treasureNames[kind];
            row.querySelector('p').textContent=treasureDescriptions[kind];
            inventoryLayout.grid.append(row);r.row=row;
        }
        const card=document.createElement('article');
        card.innerHTML='<h3>Đôi Cánh Pha Lê</h3><p>Lấy ngôi sao tại Cung Điện Băng.</p>'+
            '<p class="recipe-stock"></p><button type="button">Chế tạo cánh</button>';
        const button=card.querySelector('button');
        const allowed=()=>gameState.isPlaying&&!gameState.inDialogue&&riverBoat.modal.classList.contains('active')&&
            playerGroup.position.distanceTo(technologyBase.bench.pos)<=technologyBase.bench.radius&&!crystalWings.owned&&
            relics.star.owned&&undergroundNetwork.oreStock.diamond>=wingCost.diamond;
        button.onclick=()=>{
            if(!allowed()||!undergroundNetwork.spendOre('diamond',wingCost.diamond))return;
            relics.star.owned=false;store();render();
            crystalWings.grant();gearSystem.reset('wings');inventoryLayout.render();workshopUI.render();
            showNotification('Đã chế tạo Đôi Cánh Pha Lê. Trang bị trong Balo rồi nhấn F để bay.');
        };
        workshopUI.addRecipe({id:'crystalWings',name:'Đôi Cánh Pha Lê',image:'crystal_wings.png',card,cost:wingCost,render(){
            card.querySelector('.recipe-stock').textContent='Ngôi sao pha lê '+Number(relics.star.owned)+' / 1 · Kim cương '+
                undergroundNetwork.oreStock.diamond+' / '+wingCost.diamond;
            button.disabled=!allowed();button.textContent=crystalWings.owned?'Đã sở hữu':'Chế tạo cánh';
        }});
        render();
    }
    const travel=()=>fastTravelTo(x,z+89,name,level+.24);
    const button=document.createElement('button');
    button.className='tour-btn';button.textContent='❄ '+name;
    button.onclick=()=>{gameHUD.closePanels();travel();};
    document.querySelector('#hud-travel .hud-destinations').append(button);
    landmarksData.push({id:'ice_palace',name,x,z,color:'#d4edff',icon:'♜',
        guide:'Cung điện Gothic bằng băng với hai cánh, tám phòng và thánh điện giữ Ngôi Sao Pha Lê.'});
    window.icePalace={group,center,solids,relics,rooms:ICE_PALACE_ART.rooms,installInventory,interact,grant,travel,ceiling,clipCamera};
    render();
}
