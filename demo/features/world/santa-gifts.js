/* Santa flies well above terrain; persistent supply chests fall and emit red smoke. */
/* Cooperative initializer: keep gameplay callbacks synchronous. */
async function installSantaGifts(){
    const key='tsuventure_santa_gifts_v1',rareChance=.05,interval=120000;let state={engines:0,nextDrop:Date.now()+15000,chests:[]};try{const s=JSON.parse(localStorage.getItem(key)||'{}');state.engines=Number.isSafeInteger(s.engines)?Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,s.engines)):0;state.nextDrop=Number.isFinite(s.nextDrop)?s.nextDrop:state.nextDrop;state.chests=Array.isArray(s.chests)?s.chests.filter(c=>typeof c.id==='string'&&Number.isFinite(c.x)&&Number.isFinite(c.z)&&c.expires>Date.now()).slice(-8):[];}catch{}
    const group=new THREE.Group();group.name='SantaFlyingReindeer';scene.add(group);const chestGroup=new THREE.Group();chestGroup.name='SantaMysteryChests';scene.add(chestGroup);const chests=[],mats={red:new THREE.MeshStandardMaterial({color:0xb13b4b}),gold:new THREE.MeshStandardMaterial({color:0xe2ba62,metalness:.35,roughness:.5}),white:new THREE.MeshStandardMaterial({color:0xebdfcf}),wood:new THREE.MeshStandardMaterial({color:0x73523d}),brown:new THREE.MeshStandardMaterial({color:0x89684a}),black:new THREE.MeshStandardMaterial({color:0x263344}),glow:new THREE.MeshBasicMaterial({color:0xff6a4a})},boxGeometry=new THREE.BoxGeometry(1,1,1),sphereGeometry=new THREE.SphereGeometry(1,10,7);
    function part(parent,p,s,mat,round=false){const m=new THREE.Mesh(round?sphereGeometry:boxGeometry,mats[mat]);m.position.set(...p);m.scale.set(...s);parent.add(m);return m;}
    part(group,[0,0,0],[5,1,8],'red');part(group,[0,1,2],[5,2,1],'red');for(const side of [-1,1]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();part(group,[side*3,-1,0],[.22,.25,10],'gold');part(group,[side*2.3,.7,0],[.25,1,8],'gold');}
    const santa=new THREE.Group(),reindeer=[];santa.name='SantaClaus';santa.position.set(0,.5,-1);group.add(santa);
    part(santa,[0,2,-1],[1.3,1.6,1.1],'red',true);part(santa,[0,3.4,-1],[.8,.8,.8],'white',true);part(santa,[0,3.6,-1.55],[.55,.5,.35],'brown',true);part(santa,[0,3,-1.85],[.65,.7,.15],'white',true);part(santa,[0,4.2,-1],[.8,.7,.75],'red',true);part(santa,[.6,4.5,-1],[.25,.25,.25],'white',true);part(santa,[0,1.5,-2.1],[1.8,.2,.25],'black');
    for(let i=0;i<4;i++){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const root=new THREE.Group();root.name='FlyingReindeer_'+i;reindeer.push(root);root.position.set(i%2?2.4:-2.4,.6,-10-Math.floor(i/2)*6);group.add(root);part(root,[0,1,0],[.7,.8,2.1],'brown',true);part(root,[0,2.1,-1.2],[.55,.7,.65],'brown',true);part(root,[0,2,-1.8],[.25,.2,.25],i===0?'glow':'black',true);for(const side of [-1,1]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();for(const z of [-.7,.7]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();part(root,[side*.45,0,z],[.17,1.5,.18],'brown');}part(root,[side*.4,3,-1.2],[.12,1.3,.12],'wood');part(root,[side*.65,3.3,-1.2],[.55,.1,.1],'wood');part(root,[side*.8,3.55,-1.2],[.1,.5,.1],'wood');}part(group,[root.position.x,.3,root.position.z+5],[.06,.06,8],'gold');}
    const route=new THREE.CatmullRomCurve3([[-2900,-2700],[0,-2800],[300,-500],[2900,-2400],[2800,0],[500,400],[2700,2800],[0,3000],[-600,1000],[-2900,2600],[-2900,0],[-400,-500]].map(([x,z])=>new THREE.Vector3(x,0,z)),true,'centripetal'),length=route.getLength();let progress=.1,scan=0,time=0;
    function save(){state.chests=chests.filter(c=>!c.claimed).map(c=>({...c.data}));try{localStorage.setItem(key,JSON.stringify(state));}catch{}}
    function safeSpot(x,z){if(voidReserved(x,z,20))return false;if(technologyBase.contains(x,z)||Math.abs(x-antarcticRealm.factory.x)<100&&Math.abs(z-antarcticRealm.factory.z)<95)return false;if(Math.abs(x)>EXPANDED_REALM_DATA.bound-80||Math.abs(z)>EXPANDED_REALM_DATA.bound-80||riverBoat.waterAt(x,z)||moonRailway.infrastructureAt(x,z)||inCastleEnvelope(x,z)||desertRealm.core(x,z)||evilCavern.inside(new THREE.Vector3(x,0,z)))return false;const y=worldSurface.height(x,z);return Number.isFinite(y)&&!checkCollision(x,z,y,.8)&&Math.max(...[[2,0],[-2,0],[0,2],[0,-2]].map(([a,b])=>Math.abs(worldSurface.height(x+a,z+b)-y)))<1.2;}
    function rollLoot(random=Math.random){const draw=()=>THREE.MathUtils.clamp(random(),0,.999999999),pool=['cordyceps','meat','wood','iron','rubber','silicon','elixir','chocolate','uranium'],loot=[];if(draw()<rareChance)loot.push({type:'engine',quantity:1});while(loot.length<2){const index=Math.floor(draw()*pool.length),type=pool.splice(index,1)[0];loot.push({type,quantity:1+Math.floor(draw()*5)});}return loot;}
    // Apply the new contents to unopened legacy chests once; retain location and landing state.
    for(const data of state.chests){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(data.lootVersion!==2){data.loot=rollLoot();data.lootVersion=2;}for(const loot of data.loot)if(loot.type==='engine')loot.quantity=1;}
    function create(data){const model=new THREE.Group();model.name='SantaMysteryChest';part(model,[0,.7,0],[2.2,1.4,2.2],'red');part(model,[0,1.45,0],[2.4,.2,2.4],'gold');part(model,[0,.7,0],[.26,1.5,2.3],'gold');part(model,[0,.7,0],[2.3,1.5,.26],'gold');model.position.set(data.x,data.y,data.z);chestGroup.add(model);const smoke=new THREE.Group();smoke.name='RedSupplySmoke';const material=new THREE.MeshBasicMaterial({color:0xf23e4e,transparent:true,opacity:.2,depthWrite:false});for(let i=0;i<14;i++){const puff=new THREE.Mesh(new THREE.SphereGeometry(1,8,5),material);smoke.add(puff);}smoke.visible=false;chestGroup.add(smoke);const item={type:'santa_gift',pos:model.position.clone(),radius:3,prompt:'Mở hòm quà bí ẩn · E'},chest={data,model,smoke,item,claimed:false};chests.push(chest);return chest;}
    for(const data of state.chests){if(window.gameBoot.shouldYield())await window.gameBoot.yield();create(data);}
    function drop(x=group.position.x,z=group.position.z,random=Math.random){for(let i=0;i<60;i++){const a=i*2.4,r=i*4,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;if(!safeSpot(px,pz))continue;const floor=worldSurface.height(px,pz),data={id:'gift-'+Date.now()+'-'+Math.floor(Math.random()*1e6),x:px,z:pz,y:Math.max(floor+80,group.position.y),floor,landed:false,loot:rollLoot(random),lootVersion:2,expires:Date.now()+30*60000};const c=create(data);while(chests.length>8){const old=chests.shift();chestGroup.remove(old.model,old.smoke);}save();showNotification('Ông già Noel vừa thả hòm quà! Tìm làn khói đỏ trên bản đồ.');return c;}return null;}
    function nearby(p){return chests.filter(c=>!c.claimed&&c.data.landed&&c.item.pos.distanceTo(p)<3).sort((a,b)=>a.item.pos.distanceToSquared(p)-b.item.pos.distanceToSquared(p))[0]?.item||null;}
    const row=document.createElement('article');row.className='backpack-item';row.id='perpetual-engine';row.dataset.category='materials';row.innerHTML='<div class="camp-item-icon">⚙</div><div><h3>Động cơ vĩnh cửu</h3><p>Tỉ lệ 5% từ hòm Noel · Chế tạo xe hoặc cấp điện vĩnh viễn cho lò nung. Có thể tích trữ nhiều.</p><strong></strong></div>';document.querySelector('#modal-backpack .backpack-hint').before(row);
    function render(){row.querySelector('strong').textContent='Số lượng: '+state.engines;}
    function addEngines(n){
        if(!Number.isSafeInteger(n)||n<=0||!Number.isSafeInteger(state.engines+n))return false;
        state.engines+=n;save();render();return true;
    }
    function spendEngines(n){
        if(!Number.isSafeInteger(n)||n<=0||state.engines<n)return false;
        state.engines-=n;save();render();return true;
    }
    function interact(item){
        if(item?.type!=='santa_gift')return false;
        const c=chests.find(c=>c.item===item);
        if(!c||c.claimed||!gameState.isPlaying||gameState.inDialogue||document.querySelector('.modal-overlay.active')||nearby(playerGroup.position)!==item)return true;
        c.claimed=true;c.model.visible=c.smoke.visible=false;
        for(const {type,quantity} of c.data.loot){
            if(type==='engine'){
                addEngines(quantity);
            }else if(type==='elixir')templeSupplies.add('elixir',quantity);
            else if(type==='chocolate')backpack.add(quantity);
            else if(type==='wood')riverBoat.addMaterials({[type]:quantity});
            else monsterCamps.add(type,quantity);
        }
        save();render();inventoryLayout.render();
        sfx.pickup();
        return true;
    }
    function update(dt){group.visible=gameState.isPlaying;chestGroup.visible=gameState.isPlaying;if(!gameState.isPlaying||gameState.inDialogue||document.querySelector('.modal-overlay.active'))return;time+=dt;progress=(progress+dt*38/length)%1;const p=route.getPointAt(progress),next=route.getPointAt((progress+.001)%1);p.y=Math.max(230,worldSurface.height(p.x,p.z)+150);group.position.copy(p);group.rotation.y=Math.atan2(-(next.x-p.x),-(next.z-p.z));group.position.y+=Math.sin(time)*1.2;for(const [i,deer] of reindeer.entries()){deer.position.y=.73+Math.sin(time*4+i*.65)*.17;deer.rotation.x=Math.sin(time*4+i*.65)*.07;}
        if(Date.now()>=state.nextDrop){drop();state.nextDrop=Date.now()+interval;save();}
        for(const c of chests){if(c.claimed)continue;if(c.data.expires<Date.now()){c.claimed=true;c.model.visible=c.smoke.visible=false;continue;}if(!c.data.landed){c.data.y=Math.max(c.data.floor,c.data.y-dt*19);c.model.position.y=c.data.y;if(c.data.y<=c.data.floor){c.data.landed=true;save();}}c.item.pos.copy(c.model.position);c.smoke.visible=c.data.landed;c.smoke.position.set(c.data.x,c.data.floor,c.data.z);for(let i=0;i<c.smoke.children.length;i++){const puff=c.smoke.children[i],h=(time*4+i*3)%44;puff.position.set(Math.sin(time+i)*h*.07,h+2,Math.cos(time*.6+i)*h*.07);puff.scale.setScalar(1.3+h*.13);}}
        scan+=dt;if(scan>5){scan=0;save();}
    }
    function drawMinimap(ctx,x,z,scale,cx,cy){for(const c of chests)if(!c.claimed&&c.data.landed){ctx.fillStyle='#ff4d59';ctx.fillRect(cx+c.data.x*scale-3,cy+c.data.z*scale-3,6,6);}}
    window.santaGifts={group,santa,reindeer,chests,route,row,drop,rollLoot,rareChance,interval,safeSpot,nearby,interact,update,drawMinimap,addEngines,spendEngines,pause(){},get engines(){return state.engines;}};render();
}
