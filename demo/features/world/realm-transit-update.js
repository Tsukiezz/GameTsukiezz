/* Shared two-way travel, crafting, atlas and combat presentation for the current realm. */
/* Cooperative initializer: keep gameplay callbacks synchronous. */
async function installRealmTransitUpdate(){
    const active=()=>gameState.isPlaying&&!gameState.inDialogue&&!document.querySelector('.modal-overlay.active')&&!window.moonRailway?.aboard;
    const group=new THREE.Group();group.name='RealmTravelAdditions';scene.add(group);
    const bridgeWidth=7.6,bridges=[],triangles=[],bridgeGrid=new Map(),cell=64;
    const steel=new THREE.MeshStandardMaterial({color:0x526979,roughness:.65,metalness:.35}),edge=new THREE.MeshStandardMaterial({color:0xa8b7bc,roughness:.7});
    function triangle(a,b,c){const den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);if(Math.abs(den)<1e-8)return;const t={a,b,c,den};triangles.push(t);for(let x=Math.floor(Math.min(a.x,b.x,c.x)/cell);x<=Math.floor(Math.max(a.x,b.x,c.x)/cell);x++)for(let z=Math.floor(Math.min(a.z,b.z,c.z)/cell);z<=Math.floor(Math.max(a.z,b.z,c.z)/cell);z++){const key=x+','+z;if(!bridgeGrid.has(key))bridgeGrid.set(key,[]);bridgeGrid.get(key).push(t);}}
    function support(x,z,y){let top=-Infinity;for(const platform of window.moonRailway?.reversePlatforms||[]){if(platform.grandTerminal)continue;const dx=x-platform.root.position.x,dz=z-platform.root.position.z,cs=Math.cos(platform.yaw),sn=Math.sin(platform.yaw),lx=dx*cs-dz*sn,lz=dx*sn+dz*cs,h=platform.root.position.y-.075;if(lx>=3.4&&lx<=13.4&&Math.abs(lz)<=32&&y>=h-MAX_STEP_HEIGHT-.02)top=Math.max(top,h);}for(const {a,b,c,den} of bridgeGrid.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[]){const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den,v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den,w=1-u-v;if(u>=-1e-6&&v>=-1e-6&&w>=-1e-6){const h=u*a.y+v*b.y+w*c.y;if(y>=h-MAX_STEP_HEIGHT-.025)top=Math.max(top,h);}}return top;}
    function walkRibbon(rows,width,parent,material){const v=[],ix=[];for(const {p,side} of rows)for(const s of [-1,1]){const q=p.clone().addScaledVector(side,width*s/2);v.push(q.x,q.y,q.z);}for(let i=0;i<rows.length-1;i++){const j=i*2;ix.push(j,j+2,j+1,j+1,j+2,j+3);const a=new THREE.Vector3(...v.slice(j*3,j*3+3)),b=new THREE.Vector3(...v.slice((j+1)*3,(j+1)*3+3)),c=new THREE.Vector3(...v.slice((j+2)*3,(j+2)*3+3)),d=new THREE.Vector3(...v.slice((j+3)*3,(j+3)*3+3));triangle(a,c,b);triangle(b,c,d);}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.setIndex(ix);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,material);mesh.material.side=THREE.DoubleSide;parent.add(mesh);return mesh;}
    // Opposite platform approaches meet dry land gently at each end.
    for(const [index,platform] of moonRailway.reversePlatforms.entries()){
        if(window.gameBoot.shouldYield())await window.gameBoot.yield();
        if(platform.grandTerminal)continue;
        const {position:p,yaw}=platform,{name,flushYard}=moonRailway.stations[index];
        const proxy={name,model:platform.root,platform:p,yaw,grounded:false,flushYard,reverse:flushYard||platform.infield||groundYardNames.has(name)};
        const height=moonRailway.terrainHeight;
        const direct=directStationAccess(proxy,height,group);
        if(direct){platform.access=direct;continue;}
        platform.access=buildRailwayAccess(proxy,height,moonRailway.obstacleSurvey,moonRailway.materials,group);
        if(p.y-worldSurface.height(p.x,p.z)>1.2){
            const deck=new THREE.Mesh(new THREE.BoxGeometry(4,.2,14),moonRailway.materials.stone);
            deck.position.set(7,-.175,36);platform.root.add(deck);
            platform.access.surfaces.push({minX:5,maxX:9,minZ:29,maxZ:43,minY:-.275,maxY:-.075});
        }
    }
    const oppositeStations=finishOppositeStations(moonRailway,group);
    const maximumBridgeGrade=.22;
    function levelBridgeApproach(rows) {
        // Spread the height needed at the riverbank over the approach in both directions.
        for(const direction of [1,-1]) {
            for(let i=direction>0?1:rows.length-2;i>=0&&i<rows.length;i+=direction) {
                const p=rows[i].p,previous=rows[i-direction].p;
                const run=Math.hypot(p.x-previous.x,p.z-previous.z);
                p.y=Math.max(p.y,previous.y-maximumBridgeGrade*run);
            }
        }
    }
    function bridgeRow(center,across,along,d,deckY,end,clearance) {
        const p=center.clone().addScaledVector(across,d);
        const land=worldSurface.height(p.x,p.z);
        p.y=THREE.MathUtils.lerp(land+.04,deckY,THREE.MathUtils.smoothstep(end,0,70));
        for(const side of [-1.4,0,1.4]){
            const x=p.x+along.x*side,z=p.z+along.z*side;
            const water=riverBoat.waterAt(x,z);
            p.y=Math.max(p.y,worldSurface.height(x,z)+.04,water?water.y+clearance:-Infinity);
        }
        return {p,side:along};
    }
    async function buildBridge(s,strait=false){
        const center=s.a.clone().lerp(s.b,.5);
        if(window.moonveilPalace?.affects(center.x,center.z)||!riverBoat.waterAt(center.x,center.z)||
            bridges.some(b=>Math.hypot(b.center.x-center.x,b.center.z-center.z)<380))return null;
        const along=s.b.clone().sub(s.a).setY(0).normalize();
        const across=new THREE.Vector3(-along.z,0,along.x),banks=[];
        const clearance=strait?12.5:6.5,firstBank=strait?Math.ceil(s.width)+10:110,lastBank=strait?firstBank+154:220;
        for(const sign of [-1,1]){
            let bank=null;
            for(let d=firstBank;d<=lastBank;d+=6){
                if(gameBoot.shouldYield())await gameBoot.yield();
                const p=center.clone().addScaledVector(across,sign*d),y=worldSurface.height(p.x,p.z);
                if(Math.max(Math.abs(p.x),Math.abs(p.z))<(strait?whiteSea.half-32:worldExpansion.half)&&
                    !riverBoat.waterAt(p.x,p.z)&&y>worldExpansion.waterY+.8){
                    p.y=y+.04;bank={p,d:sign*d};break;
                }
            }
            if(!bank)return null;
            banks.push(bank);
        }
        if(Math.abs(banks[0].p.y-banks[1].p.y)>16)return null;
        const deckY=Math.max(worldExpansion.waterY+clearance,...banks.map(b=>b.p.y)),rows=[];
        const start=banks[0].d,finish=banks[1].d;
        for(let d=start;d<=finish;d+=2)rows.push(bridgeRow(center,across,along,d,deckY,Math.min(d-start,finish-d),clearance));
        levelBridgeApproach(rows);
        for(const sign of [-1,1]){
            const bank=banks[sign<0?0:1];
            for(let extra=2;extra<=64;extra+=2){
                const tip=rows[sign<0?0:rows.length-1].p;
                if(tip.y-worldSurface.height(tip.x,tip.z)<.3)break;
                const row=bridgeRow(center,across,along,bank.d+sign*extra,deckY,0,clearance);
                row.p.y=Math.max(row.p.y,tip.y-2*maximumBridgeGrade);
                if(sign<0)rows.unshift(row);else rows.push(row);
            }
        }
        levelBridgeApproach(rows);
        for(const {p} of rows){
            if(window.gameBoot.shouldYield())await window.gameBoot.yield();
            if(window.moonveilPalace?.affects(p.x,p.z)||moonRailway.infrastructureAt(p.x,p.z)||
                checkCollision(p.x,p.z,p.y,3)||Math.max(Math.abs(p.x),Math.abs(p.z))>(strait?whiteSea.half:worldExpansion.half)-20)return null;
        }
        if(rows.length<3||strait&&[rows[0],rows.at(-1)].some(({p})=>riverBoat.waterAt(p.x,p.z)))return null;
        const root=new THREE.Group();root.name=strait?'TsukiezzStraitRoadBridge':'RiverFootbridge_'+bridges.length;
        group.add(root);walkRibbon(rows,bridgeWidth,root,steel);
        const details=finishRiverBridge(root,rows,along,center,bridgeWidth);
        const bridge={center,root,rows,width:bridgeWidth,deckY,details,strait};
        bridges.push(bridge);
        return bridge;
    }
    const candidates=worldExpansion.segments.filter((s,i)=>s.kind==='river'&&i%6===0);
    for(const s of candidates){
        if(gameBoot.shouldYield())await gameBoot.yield();
        if(bridges.length>=64)break;
        await buildBridge(s);
    }
    const straitCandidates=worldExpansion.segments.filter((s,i)=>s.kind==='strait'&&i%3===0&&s.a.x>2180&&s.a.x<4200)
        .sort((a,b)=>Math.abs(a.a.x-2450)-Math.abs(b.a.x-2450));
    let straitBridge=null;
    for(const s of straitCandidates){
        straitBridge=await buildBridge(s,true);
        if(straitBridge)break;
    }
    rebuildCollisionGrid();

    // Recipes consume the same persisted resource store used by monster and Santa loot.
    const commonStock={iron:0,diving:0};
    let equipment={legendaryOwned:false,legendaryEquipped:false,titanOwned:false,titanEquipped:false,samuraiOwned:false,samuraiEquipped:false,rageOwned:false,rageEquipped:false,ironOwned:false,ironEquipped:false,divingOwned:false,divingEquipped:false};
    try{const s=JSON.parse(localStorage.getItem('tsuventure_technology_equipment_v1')||'{}');for(const k of Object.keys(equipment)){if(window.gameBoot.shouldYield())await window.gameBoot.yield();equipment[k]=s[k]===true;}equipment.ironEquipped&&=equipment.ironOwned;equipment.divingEquipped&&=equipment.divingOwned;for(const id of Object.keys(commonStock)){const n=s.commonStock?.[id];commonStock[id]=Number.isSafeInteger(n)?THREE.MathUtils.clamp(n,0,9999):Number(equipment[id+'Owned']);equipment[id+'Owned']=commonStock[id]>0;equipment[id+'Equipped']&&=equipment[id+'Owned'];}}catch{}
    const save=()=>localStorage.setItem('tsuventure_technology_equipment_v1',JSON.stringify({...equipment,commonStock}));
    equipment.samuraiEquipped&&=equipment.samuraiOwned;equipment.rageEquipped&&=equipment.rageOwned;if(equipment.rageEquipped)equipment.samuraiEquipped=false;if(equipment.rageEquipped||equipment.samuraiEquipped)equipment.ironEquipped=false;
    const recipes={
        legendary:{name:'Giáp Huyền Thoại',cost:{ancientFragment:1,iron:40,silicon:100},owned:'legendaryOwned',equipped:'legendaryEquipped',description:'500 giáp · Phản lại 30% sát thương của đòn đánh vào chính kẻ tấn công.'},
        titan:{name:'Giáp Titan',cost:{sukas:1},owned:'titanOwned',equipped:'titanEquipped',description:'500 giáp · Lặn không mất ôxy, bơi và lặn nhanh.'},
        samurai:{name:'Giáp Samurai',cost:{eternalEmber:1,silicon:40,iron:20},owned:'samuraiOwned',equipped:'samuraiEquipped',description:'500 giáp · Giảm 80% sát thương rơi. Độ bền 3500; có thể sửa tại trụ sở công nghệ.'},rage:{name:'Giáp cuồng nộ',cost:{iron:50,uranium:20,nakat:1},owned:'rageOwned',equipped:'rageEquipped',description:'500 giáp. Khi chịu đòn của kẻ địch: tăng 30% sát thương trong 30 giây. Thiên thạch Nakat ở phòng kho báu Hang Tà Thần.'},iron:{name:'Giáp sắt',cost:{iron:50},owned:'ironOwned',equipped:'ironEquipped',description:'200 giáp · Độ bền 3500 · Có thể chế tạo bản dự phòng.'},diving:{name:'Đồ lặn',cost:{rubber:20,silicon:10},owned:'divingOwned',equipped:'divingEquipped',description:'Lặn sông, hồ không mất oxy. Tìm cao su và silicon từ hòm Noel và bãi quái.'}};
    const modal=riverBoat.modal,craftPanel=document.createElement('section');craftPanel.className='advanced-recipes';craftPanel.innerHTML='<h3>Trang bị thám hiểm</h3><p>Chế tạo tại bàn công nghệ. Giáp và đồ lặn được mang theo trong balo.</p>';modal.querySelector('#close-technology-craft').before(craftPanel);
    const rows={};for(const [id,r] of Object.entries(recipes)){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const card=document.createElement('article');card.innerHTML='<h3>'+r.name+'</h3><p>'+r.description+'</p><p class="recipe-stock"></p><button type="button">Chế tạo</button>';craftPanel.append(card);r.card=card;card.querySelector('button').onclick=()=>craft(id);const row=document.createElement('article');row.id='equipment-'+id;row.className='backpack-item';row.dataset.category='equipment';row.innerHTML='<div class="camp-item-icon">'+(id==='iron'?'🛡':'🤿')+'</div><div><h3>'+r.name+'</h3><p>'+r.description+'</p><strong></strong><button type="button"></button></div>';inventoryLayout.grid.append(row);row.querySelector('button').onclick=()=>equip(id,!equipment[r.equipped]);rows[id]=row;}
    const armorPools={iron:200,samurai:500,rage:500,legendary:500,titan:500};
    for(const id of Object.keys(armorPools))equipment[id+'Equipped']&&=equipment[id+'Owned'];
    const exclusive=(id)=>{for(const other of Object.keys(armorPools))if(other!==id)equipment[other+'Equipped']=false;};
    if(equipment.titanEquipped)exclusive('titan');else if(equipment.legendaryEquipped)exclusive('legendary');
    const relics={ancientFragment:window.mangroveRealm,sukas:window.bachKhuyet.relic};
    const stock=type=>Object.hasOwn(relics,type)?Number(relics[type].owned):monsterCamps.stock[type];
    const ingredientNames={ancientFragment:'Mảnh Vỡ Cổ Đại',sukas:'Thiên thạch Sukas',eternalEmber:'Hỏa Thạch Vĩnh Cửu',
        nakat:'Nakat',uranium:'Uranium',iron:'Sắt',rubber:'Cao su',silicon:'Silicon'};
    const equippedArmor=()=>Object.keys(armorPools).find(id=>equipment[id+'Equipped']);
    function armorStats(){
        const id=equippedArmor();
        gameState.maxArmor=armorPools[id]??0;
        gameState.armor=gameState.maxArmor*(window.gearSystem?.remainingFraction(id)??1);
        updatePlayerVitals();
    }
    const hasRoom=id=>Object.hasOwn(commonStock,id)?commonStock[id]<9999:!equipment[recipes[id].owned];
    function nearBench(){return gameState.isPlaying&&!gameState.inDialogue&&playerGroup.position.distanceTo(technologyBase.bench.pos)<=technologyBase.bench.radius&&modal.classList.contains('active');}
    function renderCraft(){window.playerExperience?.sync();for(const [id,r] of Object.entries(recipes)){r.card.querySelector('.recipe-stock').textContent=Object.entries(r.cost).map(([type,n])=>`${ingredientNames[type]}: ${stock(type)} / ${n}`).join(' · ');const b=r.card.querySelector('button');b.disabled=!hasRoom(id)||!nearBench()||Object.entries(r.cost).some(([type,n])=>stock(type)<n);b.textContent=!hasRoom(id)?'Đã có đủ':'Chế tạo '+r.name;const row=rows[id];row.querySelector('strong').textContent=Object.hasOwn(commonStock,id)&&commonStock[id]?'Số lượng: '+commonStock[id]+(equipment[r.equipped]?' · Đang trang bị':''):equipment[r.equipped]?'Đang trang bị':equipment[r.owned]?'Đã sở hữu':'Chưa chế tạo';row.querySelector('button').textContent=equipment[r.equipped]?'Tháo trang bị':'Trang bị';row.querySelector('button').disabled=!equipment[r.owned]||!gameState.isPlaying||Boolean(window.gearSystem?.broken(id));row.querySelector('button').setAttribute('aria-pressed',String(equipment[r.equipped]));}inventoryLayout.render();}
    function equip(id,value){const r=recipes[id];if(!r||!equipment[r.owned]||!gameState.isPlaying||value&&window.gearSystem?.broken(id))return false;equipment[r.equipped]=Boolean(value);if(value&&Object.hasOwn(armorPools,id))exclusive(id);armorStats();save();renderCraft();return true;}
    function craft(id){const r=recipes[id];if(!r||!nearBench()||!hasRoom(id)||Object.entries(r.cost).some(([type,n])=>stock(type)<n))return false;for(const [type,n] of Object.entries(r.cost)){if(Object.hasOwn(relics,type))relics[type].consume();else monsterCamps.spend(type,n);}if(Object.hasOwn(commonStock,id)&&++commonStock[id]>1){save();renderCraft();showNotification('Đã thêm bản dự phòng · '+r.name);return true;}equipment[r.owned]=true;equipment[r.equipped]=true;if(Object.hasOwn(armorPools,id))exclusive(id);window.gearSystem?.reset(id);armorStats();save();renderCraft();sfx.pickup();showNotification('Đã chế tạo và trang bị '+r.name);return true;}
    new MutationObserver(renderCraft).observe(modal,{attributes:true,attributeFilter:['class']});new MutationObserver(renderCraft).observe(document.getElementById('modal-backpack'),{attributes:true,attributeFilter:['class']});
    window.technologyCraft={consumeIron(){commonStock.iron=Math.max(0,commonStock.iron-1);if(!commonStock.iron)equipment.ironOwned=equipment.ironEquipped=false;save();renderCraft();return commonStock.iron>0;},breakEquipment(id,destroy=false){const r=recipes[id];if(!r)return false;equipment[r.equipped]=false;if(destroy)equipment[r.owned]=false;armorStats();save();renderCraft();return true;},recipes,rows,craft,equip,equippedArmor,armorPools,syncArmor:armorStats,render:renderCraft,
        get state(){return {...equipment};},get divingEquipped(){return equipment.divingEquipped;},get titanEquipped(){return equippedArmor()==='titan';},get divingProtected(){return equipment.divingEquipped||equippedArmor()==='titan';},
        grant(count=1){
            for(const id of Object.keys(recipes)){
                const r=recipes[id];
                if(Object.hasOwn(commonStock,id))commonStock[id]=Math.max(count,commonStock[id]);
                if(!equipment[r.owned]){
                    equipment[r.owned]=true;
                    if(id==='diving')equipment.divingEquipped=true;
                    window.gearSystem?.reset(id);
                }
            }
            if(gameState.isPlaying&&!equippedArmor()&&!window.gearSystem?.broken('rage'))equip('rage',true);
            armorStats();save();renderCraft();
        }
    };armorStats();renderCraft();

    const atlas=document.createElement('div');atlas.id='modal-world-atlas';atlas.className='modal-overlay';
    atlas.innerHTML='<section class="world-atlas-card"><header><h2>Bản đồ thế giới</h2><button type="button" data-close aria-label="Đóng bản đồ">×</button></header><div class="atlas-toolbar"><button type="button" data-zoom="-1">−</button><button type="button" data-zoom="1">+</button><button type="button" data-center>Vị trí của tôi</button><button type="button" data-all>Toàn bản đồ</button><button type="button" data-buildings aria-pressed="true">Công trình</button><output></output></div><canvas width="1100" height="850" aria-label="Bản đồ địa hình và công trình nhìn từ trên xuống. Nhấn để đánh dấu tọa độ."></canvas><p>Vàng · Đường sắt &nbsp; Xanh · Sông, eo biển và biển &nbsp; Trắng · Công trình</p><p>Cuộn để phóng to · Kéo để di chuyển · Rê qua công trình để xem tên · M / Esc đóng</p><p class="atlas-pin" role="status"></p></section>';
    document.body.append(atlas);
    const canvas=atlas.querySelector('canvas'),ctx=canvas.getContext('2d');
    let zoom=1,center=new THREE.Vector2(),pin=null,drag=null,lastDraw=0,showBuildings=true,hovered=null;
    let hitAreas=[];
    const relief=document.createElement('canvas'),resolution=416,mapHalf=EXPANDED_REALM_DATA.mapSpan/2;
    relief.width=relief.height=resolution;
    const reliefCtx=relief.getContext('2d'),texture=reliefCtx.createImageData(resolution,resolution);
    const heights=new Float32Array(resolution*resolution),step=2*mapHalf/resolution;
    for(let z=0;z<resolution;z++){
        if(gameBoot.shouldYield())await gameBoot.yield();
        for(let x=0;x<resolution;x++)heights[z*resolution+x]=worldSurface.height((x+.5)*step-mapHalf,(z+.5)*step-mapHalf);
    }
    const smooth=THREE.MathUtils.smoothstep;
    for(let z=0;z<resolution;z++){
        if(gameBoot.shouldYield())await gameBoot.yield();
        for(let x=0;x<resolution;x++){
            const i=z*resolution+x,y=heights[i],wx=(x+.5)*step-mapHalf,wz=(z+.5)*step-mapHalf;
            const water=playerSurvival.surfaceAt(wx,wz),desert=window.whiteSea?.desertWeight(wx,wz)??0;
            let color;
            if(water!==null&&y<water){
                const depth=smooth(water-y,0,95);
                color=[120-83*depth,184-103*depth,196-69*depth];
            }else{
                const slope=(heights[Math.max(0,i-resolution)]-y+heights[i-(x>0?1:0)]-y)/step;
                const snow=worldExpansion.snowAt(wx,wz),rock=y>32&&wx<-2450?[133,91,77]:[84,112,118];
                const sand=[171,128,89],ice=[181,204,207];
                color=rock.map((base,c)=>THREE.MathUtils.lerp(THREE.MathUtils.lerp(base,sand[c],desert),ice[c],snow));
                const contour=y>20&&y%22<2.5?.88:1;
                const shade=THREE.MathUtils.clamp(1+slope*.32,.61,1.39)*contour;
                color=color.map(c=>c*shade);
            }
            texture.data.set([...color,255],i*4);
        }
    }
    reliefCtx.putImageData(texture,0,0);
    function drawTerrain(target,cx,cy,scale){
        const side=mapHalf*scale;
        target.drawImage(relief,cx-side,cy-side,side*2,side*2);
    }
    function buildingEntries(){
        const profiles={
            temple:[60,56,'temple'],roman_arena:[330,274,'arena'],moonveil_palace:[154,125,'palace'],
            technology_headquarters:[90,62,'hall'],candy_kingdom:[330,285,'palace'],
            desert_pyramid:[190,190,'pyramid'],snow_factory:[150,108,'hall'],snow_queen:[160,140,'arena'],
            ice_palace:[235,150,'palace'],void_district:[310,170,'towers']
        };
        const entries=landmarksData.filter(site=>!site.hidden).flatMap(site=>{
            const id=site.id??(site.name.includes('Đấu Trường')?'roman_arena':site.name.includes('Đền Thần Điện')?'temple':'');
            const dimensions=profiles[id]??(id.startsWith('highland_village_')?[126,108,'village']:null);
            if(!dimensions)return [];
            const [w,d,shape]=dimensions;
            return [{id,name:site.name,x:site.x,z:site.z,w,d,shape}];
        });
        const terminal=moonRailway.stations.find(s=>s.name.includes('Bến Xe Lửa Tsukiezz'));
        if(terminal)entries.push({id:'terminal',name:terminal.name,x:terminal.center?.x??terminal.platform.x,
            z:terminal.center?.z??terminal.platform.z,w:170,d:140,shape:'hall'});
        return entries;
    }
    function drawBuildings(cx,cy,scale){
        hitAreas=[];
        if(!showBuildings)return;
        ctx.save();
        ctx.lineWidth=1.2;
        if(straitBridge){
            const a=straitBridge.rows[0].p,b=straitBridge.rows.at(-1).p;
            ctx.strokeStyle='#dcf2f9';ctx.lineWidth=Math.max(2,straitBridge.width*scale);
            ctx.beginPath();ctx.moveTo(cx+a.x*scale,cy+a.z*scale);ctx.lineTo(cx+b.x*scale,cy+b.z*scale);ctx.stroke();
            ctx.lineWidth=1.2;
        }
        for(const site of buildingEntries()){
            const x=cx+site.x*scale,y=cy+site.z*scale,w=Math.max(11,site.w*scale),h=Math.max(9,site.d*scale);
            if(x+w<0||x-w>canvas.width||y+h<0||y-h>canvas.height)continue;
            hitAreas.push({...site,px:x,py:y,width:w,height:h});
            ctx.save();ctx.translate(x,y);
            ctx.fillStyle=site.id===hovered?'#ffffed':'#deedf6';ctx.strokeStyle='#24354a';
            const roof=(dx,dy,dw,dh)=>{ctx.fillRect(dx,dy,dw,dh);ctx.strokeRect(dx,dy,dw,dh);};
            if(site.shape==='arena'){
                ctx.beginPath();ctx.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);ctx.fill();ctx.stroke();
                ctx.fillStyle='#597081';ctx.beginPath();ctx.ellipse(0,0,w*.26,h*.24,0,0,Math.PI*2);ctx.fill();
            }else if(site.shape==='pyramid'){
                ctx.beginPath();ctx.moveTo(0,-h/2);ctx.lineTo(w/2,0);ctx.lineTo(0,h/2);ctx.lineTo(-w/2,0);ctx.closePath();ctx.fill();ctx.stroke();
                ctx.beginPath();ctx.moveTo(-w/2,0);ctx.lineTo(w/2,0);ctx.moveTo(0,-h/2);ctx.lineTo(0,h/2);ctx.stroke();
            }else if(site.shape==='towers'||site.shape==='village'){
                const n=site.shape==='towers'?4:3;
                for(const side of [-1,1])for(let i=0;i<n;i++)roof((i/n-.48)*w,side*h*.23-h*.13,w*.72/n,h*.27);
            }else{
                roof(-w/2,-h*.37,w,h*.74);
                if(site.shape==='palace'||site.shape==='temple'){
                    roof(-w*.20,-h*.50,w*.40,h);
                    for(const dx of [-.48,.31])for(const dy of [-.43,.23])roof(dx*w,dy*h,w*.17,h*.20);
                }else{
                    ctx.beginPath();ctx.moveTo(-w/2,0);ctx.lineTo(w/2,0);ctx.stroke();
                }
            }
            ctx.restore();
        }
        const focus=hitAreas.find(site=>site.id===hovered);
        if(focus){
            ctx.font='600 12px system-ui';ctx.textBaseline='middle';
            const width=ctx.measureText(focus.name).width+16,tx=Math.max(3,Math.min(canvas.width-width-3,focus.px-width/2));
            const ty=Math.max(3,focus.py-focus.height/2-25);
            ctx.fillStyle='#101b2cf2';ctx.fillRect(tx,ty,width,21);
            ctx.fillStyle='#e9f3f8';ctx.fillText(focus.name,tx+8,ty+11);
        }
        ctx.restore();
    }
    function drawAtlas(){
        if(!atlas.classList.contains('active'))return;
        const rect=canvas.getBoundingClientRect();
        if(rect.width>0&&rect.height>0&&(canvas.width!==Math.round(rect.width)||canvas.height!==Math.round(rect.height))){
            canvas.width=Math.round(rect.width);canvas.height=Math.round(rect.height);
        }
        const w=canvas.width,h=canvas.height,scale=Math.min(w,h)/(2*mapHalf)*zoom,cx=w/2-center.x*scale,cy=h/2-center.y*scale;
        ctx.fillStyle='#0b1725';ctx.fillRect(0,0,w,h);
        drawTerrain(ctx,cx,cy,scale);
        moonRailway.drawMinimap(ctx,cx,cy,scale,true);
        drawBuildings(cx,cy,scale);
        const p=playerGroup.position,px=cx+p.x*scale,py=cy+p.z*scale;
        ctx.strokeStyle='#06282d';ctx.lineWidth=3;ctx.fillStyle='#6dffe1';ctx.beginPath();ctx.arc(px,py,5.5,0,Math.PI*2);ctx.fill();ctx.stroke();
        if(pin){
            const x=cx+pin.x*scale,y=cy+pin.z*scale;ctx.strokeStyle='#ffbc59';ctx.lineWidth=2;ctx.beginPath();
            ctx.arc(x,y,9,0,Math.PI*2);ctx.moveTo(x-13,y);ctx.lineTo(x+13,y);ctx.moveTo(x,y-13);ctx.lineTo(x,y+13);ctx.stroke();
        }
        atlas.querySelector('output').textContent=`X ${p.x.toFixed(1)} · Z ${p.z.toFixed(1)} · Cao ${p.y.toFixed(1)} m · ${zoom.toFixed(1)}×`;
        santaGifts.drawMinimap?.(ctx,p.x,p.z,scale,cx,cy);
    }
    const buildingToggle=atlas.querySelector('[data-buildings]');
    buildingToggle.onclick=()=>{
        showBuildings=!showBuildings;hovered=null;
        buildingToggle.setAttribute('aria-pressed',String(showBuildings));drawAtlas();
    };
    canvas.addEventListener('pointermove',event=>{
        if(drag||!showBuildings)return;
        const rect=canvas.getBoundingClientRect();
        const x=(event.clientX-rect.left)*canvas.width/rect.width,y=(event.clientY-rect.top)*canvas.height/rect.height;
        const next=hitAreas.filter(site=>Math.abs(x-site.px)<=site.width/2+3&&Math.abs(y-site.py)<=site.height/2+3)
            .sort((a,b)=>Math.hypot(a.px-x,a.py-y)-Math.hypot(b.px-x,b.py-y))[0]?.id??null;
        if(hovered!==next){hovered=next;drawAtlas();}
    });
    canvas.addEventListener('pointerleave',()=>{hovered=null;drawAtlas();});
    const openAtlas=()=>{if(!gameState.isPlaying)return;if(moonRailway.aboard){center.set(playerGroup.position.x,playerGroup.position.z);zoom=4;}openModal(atlas.id);drawAtlas();};atlas.querySelector('[data-close]').onclick=()=>closeModal(atlas.id);atlas.querySelector('[data-center]').onclick=()=>{center.set(playerGroup.position.x,playerGroup.position.z);drawAtlas();};atlas.querySelector('[data-all]').onclick=()=>{center.set(0,0);zoom=1;drawAtlas();};for(const b of atlas.querySelectorAll('[data-zoom]')){if(window.gameBoot.shouldYield())await window.gameBoot.yield();b.onclick=()=>{zoom=THREE.MathUtils.clamp(zoom*Math.pow(1.5,Number(b.dataset.zoom)),1,12);drawAtlas();};}canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=THREE.MathUtils.clamp(zoom*(e.deltaY<0?1.2:1/1.2),1,12);drawAtlas();},{passive:false});canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,center:center.clone(),moved:false};};canvas.onpointermove=e=>{if(!drag)return;const r=canvas.getBoundingClientRect(),scale=Math.min(canvas.width,canvas.height)/EXPANDED_REALM_DATA.mapSpan*zoom,dx=(e.clientX-drag.x)*canvas.width/r.width,dy=(e.clientY-drag.y)*canvas.height/r.height;drag.moved ||= Math.hypot(dx,dy)>5;center.set(drag.center.x-dx/scale,drag.center.y-dy/scale);drawAtlas();};canvas.onpointerup=e=>{if(!drag)return;if(!drag.moved){const r=canvas.getBoundingClientRect(),scale=Math.min(canvas.width,canvas.height)/EXPANDED_REALM_DATA.mapSpan*zoom;pin={x:center.x+((e.clientX-r.left)*canvas.width/r.width-canvas.width/2)/scale,z:center.y+((e.clientY-r.top)*canvas.height/r.height-canvas.height/2)/scale};atlas.querySelector('.atlas-pin').textContent=`Đánh dấu: X ${pin.x.toFixed(1)} m · Z ${pin.z.toFixed(1)} m · Cách bạn ${Math.hypot(pin.x-playerGroup.position.x,pin.z-playerGroup.position.z).toFixed(0)} m`;}drag=null;drawAtlas();};
    const mapButton=document.createElement('button');mapButton.className='hud-action';mapButton.textContent='M · Bản đồ';mapButton.setAttribute('aria-keyshortcuts','M');mapButton.onclick=openAtlas;document.querySelector('.hud-actions').append(mapButton);
    function tickAtlas(dt){lastDraw+=dt;if(lastDraw>=.10){lastDraw=0;drawAtlas();}}
    window.worldAtlas={atlas,canvas,open:openAtlas,pan(dx,dz){center.x+=dx*120/zoom;center.y+=dz*120/zoom;drawAtlas();},
        draw:drawAtlas,drawTerrain,tick:tickAtlas,relief,buildingEntries,get visibleBuildings(){return [...hitAreas];},get pin(){return pin;}};

    // Bounded, reusable visual effects; enemy missiles aim at a position and can be dodged.
    const effects=new THREE.Group();effects.name='CombatEffects';scene.add(effects);const particles=[],shots=[],casts=[],cooldowns=new WeakMap(),seenAttacks=new WeakMap(),actorsByModel=new WeakMap();let scan=0,nearEnemies=[];
    const particleGeometry=new THREE.IcosahedronGeometry(1,0),slashGeometry=new THREE.TorusGeometry(1,.055,4,18,Math.PI*1.25);
    function burst(position,color=0xff7b4a,size=1){for(let i=0;i<8;i++){if(particles.length>=96)break;const mesh=new THREE.Mesh(particleGeometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.85,depthWrite:false}));mesh.position.copy(position);mesh.scale.setScalar(.1*size);effects.add(mesh);particles.push({mesh,velocity:new THREE.Vector3(Math.sin(i*2.4),.6+Math.random(),Math.cos(i*2.4)).multiplyScalar(size*2),life:.5,age:0});}}
    function slash(position,color,size=1){if(particles.length>=96)return;const mesh=new THREE.Mesh(slashGeometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide}));mesh.position.copy(position);mesh.rotation.set(.2,camYaw,.6);mesh.scale.setScalar(size);effects.add(mesh);particles.push({mesh,velocity:new THREE.Vector3(0,.25,0),life:.32,age:0,slash:true});}
    function receive(){if(!active())return;const target=playerGroup.position.clone().add(new THREE.Vector3(0,.7,0));burst(target,0xff665a,.55);slash(target,0xffbc87,.65);}
    function playerAttack(){if(!active())return;if(window.weaponSystem){weaponSystem.slash();return;}const lava=volcanicValley.equipped,forward=castleLookDirection(heroMotion.state.yaw,0),p=playerGroup.position.clone().add(new THREE.Vector3(0,.9,0)).addScaledVector(forward,1);slash(p,lava?0xff9b28:0xd8eef8,lava?1.7:.9);if(lava)burst(p,0xff501a,.9);}
    function enemies(){const entries=[];const add=(model,health,damage=12,color=0xe77d73,reach=95,ranged=true,counter=null)=>{if(model&&health>0&&model.visible&&model.parent?.visible!==false)entries.push({model,health,damage,color,reach,ranged,counter});};for(const a of monsterCamps.actors){actorsByModel.set(a.group,a);add(a.group,a.health,monsterCamps.specs[a.kind].damage,a.kind==='robot'?0x63e2e8:0xde8b93,70,window.worldWeather?.kind==='bloodMoon',n=>monsterCamps.hit(a,n,true));}for(const a of lakeMonsters.actors){actorsByModel.set(a.group,a);add(a.group,a.health,24,0x8aebd5,130,true,n=>lakeMonsters.hitMonster(a,n,true));}add(forestGuardian.group,forestGuardian.health,22,0x9be980,95,true,n=>forestGuardian.hit(n,true));add(bachKhuyet.tiger.group,bachKhuyet.tiger.health,18,0xe1b5ff,95,true,n=>bachKhuyet.hit(n,true));add(riverRealm.wolf.group,riverRealm.wolf.health,17,0x80bef4,95,true,n=>riverRealm.hitWolf(n,true));add(mangroveRealm.crocodile.group,mangroveRealm.crocodile.health,20,0xb3dd68,95,true,n=>mangroveRealm.hit(n,true));add(desertRealm.boss.group,desertRealm.boss.health,28,0xe4b785,150,true,n=>desertRealm.hit(n,true));for(const a of desertRealm.infestation.actors)add(a.group,a.health,8,0x99dc77,45,true,n=>desertRealm.infestation.hit(a,n,true));add(volcanicValley.dragon.group,volcanicValley.dragon.health,26,0xff7a2b,150,true,n=>volcanicValley.hit(n,true));for(const a of [...evilCavern.warriors,evilCavern.worm])add(a.group,a.health,16,0xc8a2ed,95,true,n=>evilCavern.hit(a,n,true));for(const a of monsterSkills.minions)add(a.group,a.health,9,0x8ddb8e,55,true,n=>monsterSkills.hitMinion(a,n,true));if(window.candyRealm)add(candyRealm.boss.group,candyRealm.boss.health,24,0xca89c7,90,true,n=>candyRealm.hit(n,true));if(!snowQueen.hidden)add(snowQueen.group,snowQueen.boss.health,24,0x97e5ff,130,true,n=>snowQueen.hit(n,true));const tournament=romanArena.tournament,opponent=tournament?.opponent;if(opponent?.state!=='caged'&&opponent)add(opponent.group,opponent.health,0,0xf6bc6e,35,false,n=>tournament.hit(n,true));return entries;}
    const occluders=()=>[ground,worldExpansion.terrain,riverRealm.terrain,desertRealm.terrain,...castlePhysics.cameraObstacles,...desertRealm.cameraObstacles,...antarcticRealm.cameraObstacles];
    function lineClear(a,b){const delta=b.clone().sub(a),length=delta.length();if(length<.2)return true;return !new THREE.Raycaster(a,delta.normalize(),.15,length-.1).intersectObjects(occluders(),false).length;}
    function launch(enemy,origin,target){const mesh=new THREE.Mesh(particleGeometry,new THREE.MeshBasicMaterial({color:enemy.color}));mesh.scale.setScalar(.3);mesh.position.copy(origin);effects.add(mesh);shots.push({mesh,velocity:target.clone().sub(origin).normalize().multiplyScalar(24),damage:enemy.damage,counter:enemy.counter,age:0});}
    function clearPlayerThreats(){for(const s of shots){effects.remove(s.mesh);s.mesh.material.dispose();}shots.length=0;casts.length=0;nearEnemies=[];scan=0;}
    window.combatEffects={enemies,burst,slash,receive,playerAttack,shots,casts,particles,enemies,clearPlayerThreats};
    let craftTick=0;
    function update(dt){group.visible=effects.visible=gameState.isPlaying;if(!active())return;dt=Math.min(.1,dt);craftTick+=dt;if(craftTick>1){craftTick=0;if(modal.classList.contains('active'))renderCraft();}scan+=dt;if(scan>.35){scan=0;nearEnemies=enemies().filter(a=>a.model.position.distanceTo(playerGroup.position)<a.reach).sort((a,b)=>a.model.position.distanceToSquared(playerGroup.position)-b.model.position.distanceToSquared(playerGroup.position)).slice(0,12);}
        for(const enemy of nearEnemies){const m=enemy.model;if(!m.visible||window.relicSkills?.blocksCombat(m))continue;const previous=seenAttacks.get(m)||0;let state='';if(m===snowQueen.group)state=snowQueen.boss.state;else if(m===volcanicValley.dragon.group)state=volcanicValley.dragon.state;else if(m===forestGuardian.group)state=forestGuardian.state;else{const actor=actorsByModel.get(m);state=actor?.state||'';}if(state!==previous&&/attack|windup|warning|casting|charge|breath|slam|lunge/.test(state)){const p=m.position.clone().add(new THREE.Vector3(0,1.2,0));slash(p,enemy.color,2);burst(p,enemy.color,1);}seenAttacks.set(m,state);const cooldown=Math.max(0,(cooldowns.get(m)||0)-dt);cooldowns.set(m,cooldown);if(!enemy.ranged||(!crystalWings.flying&&!(window.worldWeather?.kind==='bloodMoon'&&actorsByModel.get(m)?.camp))||cooldown>0||casts.length+shots.length>=6||m.position.distanceTo(playerGroup.position)>enemy.reach||Math.hypot(m.position.x-playerGroup.position.x,m.position.z-playerGroup.position.z)>65)continue;const origin=m.position.clone().add(new THREE.Vector3(0,Math.min(10,Math.max(1.2,new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).y*.6)),0)),target=playerGroup.position.clone().add(new THREE.Vector3(0,.6,0));if((crystalWings.flying&&target.y-origin.y<2)||!lineClear(origin,target))continue;casts.push({enemy,origin,target,time:.75});cooldowns.set(m,4.5);burst(origin,enemy.color,.8);if(casts.length===1)showNotification('Quái vật đang nhắm lên trời — di chuyển để né đòn!');}
        for(let i=casts.length-1;i>=0;i--){const c=casts[i];if(window.relicSkills?.blocksCombat(c.enemy.model))continue;c.time-=dt;if(c.time<=0){if(c.enemy.model.visible)launch(c.enemy,c.origin,c.target);casts.splice(i,1);}}
        for(let i=shots.length-1;i>=0;i--){const s=shots[i],before=s.mesh.position.clone();s.age+=dt;s.mesh.position.addScaledVector(s.velocity,dt);const target=playerGroup.position.clone().add(new THREE.Vector3(0,.65,0)),closest=new THREE.Line3(before,s.mesh.position).closestPointToPoint(target,true,new THREE.Vector3());const blocked=!lineClear(before,s.mesh.position),hit=closest.distanceTo(target)<.9;if(hit&&!blocked){playerLife.hitMonster(s.damage,'aerial',{special:true,counter:s.counter});burst(target,s.mesh.material.color.getHex(),.8);}if(hit||blocked||s.age>6){effects.remove(s.mesh);s.mesh.material.dispose();shots.splice(i,1);}}
        for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.age+=dt;p.mesh.position.addScaledVector(p.velocity,dt);p.mesh.material.opacity=Math.max(0,1-p.age/p.life);if(p.slash){p.mesh.rotation.z+=dt*8;p.mesh.scale.multiplyScalar(1+dt*2);}if(p.age>=p.life){effects.remove(p.mesh);p.mesh.material.dispose();particles.splice(i,1);}}
    }
    window.realmTransitUpdate={group,bridges,straitBridge,oppositeStations,triangles,support,update};
    constructionZones.refresh();
}
