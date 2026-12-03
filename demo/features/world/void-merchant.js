/* Roaming merchants and the rare equipment they bring to the lunar world. */
function voidMerchantOffers(random=Math.random){
    const goods=[['meat','Thịt đùi',1],['cordyceps','Đông Trùng Hạ Thảo',10],['elixir','Thuốc Tiên Minh Quang',20],
        ['iron','Sắt',3],['silicon','Silicon',5],['uranium','Uranium',8],['wood','Gỗ',2],['rubber','Cao su',5],
        ['goldOre','Quặng vàng thô',10],['diamond','Kim cương thô',30],['mothball','Quặng băng phiến',30],
        ['oil','Quặng dầu',10],['krystal','Quặng Krystal',40],['bandage','Băng gạc',2]];
    const offers=random()<.1?[{id:'lamp',name:'Cây Đèn Thần',price:3000,quantity:1,sold:false,step:0}]:[];
    const step=Math.floor(random()*3);
    while(offers.length<4){
        const [id,name,price]=goods.splice(Math.floor(random()*goods.length),1)[0];
        offers.push({id,name,price,quantity:1+Math.floor(random()*12),sold:false,step});
    }
    return offers;
}

function installVoidMerchant(){
    const key='tsuventure_void_merchant_v1';
    let state={lamp:false,lampClaimed:false,timeSword:false,equipped:false};
    try{Object.assign(state,JSON.parse(localStorage.getItem(key)||'{}'));}catch{}
    state.lampClaimed ||= state.lamp;
    const save=()=>localStorage.setItem(key,JSON.stringify(state));
    const root=new THREE.Group();root.name='VoidMerchantCaravan';scene.add(root);root.visible=false;
    const materials=Object.fromEntries(Object.entries(VOID_CARAVAN_ART.colors).map(([id,rgb])=>
        [id,new THREE.MeshStandardMaterial({color:'#'+rgb,roughness:.77,metalness:id==='gold'?.48:.02})]));
    const legs=[],head={joint:null};
    for(const [name,joints] of Object.entries(VOID_CARAVAN_ART.actors)){
        const actor=new THREE.Group();actor.name='Blender'+name;
        if(name==='Camel')actor.position.set(1.9,0,1.2);
        root.add(actor);
        for(const [id,part] of Object.entries(joints)){
            const joint=new THREE.Group();joint.name=id;joint.position.fromArray(part.pivot);actor.add(joint);
            if(id.startsWith('Leg'))legs.push({joint,phase:part.pivot[0]*Math.PI+part.pivot[2]*4});
            if(id==='Head')head.joint=joint;
            for(const [material,batch] of Object.entries(part.bins)){
                const geo=new THREE.BufferGeometry();
                geo.setAttribute('position',new THREE.Float32BufferAttribute(batch.p,3));
                geo.setAttribute('normal',new THREE.Float32BufferAttribute(batch.n,3));
                geo.setIndex(batch.i);
                joint.add(new THREE.Mesh(geo,materials[material]));
            }
        }
    }
    const item={id:'void_roaming_merchant',type:'void_merchant',pos:root.position,radius:4.6,prompt:'E · Trao đổi với Thương Nhân Hư Vô',collected:true};
    interactables.push(item);
    const modal=document.createElement('div');modal.id='modal-void-merchant';modal.className='modal-overlay';
    modal.innerHTML='<section class="modal-content workshop-panel void-merchant-panel"><header><h2>Thương Nhân Hư Vô</h2><p>Chọn một trong bốn gói hàng của chuyến này.</p><strong data-coins></strong></header><div class="void-merchant-offers void-trade-list"></div><button type="button" data-close>Đóng</button></section>';
    document.body.append(modal);modal.querySelector('[data-close]').onclick=()=>closeModal(modal.id);
    const imageDir='blender/';
    function inventoryRow(id,title,description,image,equipment=false){
        const row=document.createElement('article');row.id=id;row.className='backpack-item';row.dataset.category=equipment?'equipment':'materials';
        row.innerHTML='<img alt="" src="features/inventory/assets/'+image+'"><div><h3>'+title+'</h3><p>'+description+'</p><strong></strong>'+
            (equipment?'<button type="button">Trang bị</button>':'')+'</div>';
        inventoryLayout.grid.append(row);return row;
    }
    const lampRow=inventoryRow('backpack-genie-lamp','Cây Đèn Thần','Bảo vật hiếm dùng chế tạo Thanh Kiếm Thời Gian.',imageDir+'genie_lamp.png');
    const row=inventoryRow('equipment-time-sword','Thanh Kiếm Thời Gian','Chuột phải · Ngưng đọng kẻ địch trong bán kính 15 m.',imageDir+'time_relic_sword.png',true);
    const model=buildHeldSword(createIcePalaceArt('time_relic_sword'),'EquippedTimeSword',0,1.02,.29);
    function refresh(){
        lampRow.querySelector('strong').textContent='Số lượng: '+Number(state.lamp)+' / 1';
        row.querySelector('strong').textContent=state.equipped?'Đang trang bị':state.timeSword?'Đã sở hữu':'Chưa chế tạo';
        const button=row.querySelector('button');button.disabled=!state.timeSword||gearSystem.broken('timeSword');
        button.textContent=state.equipped?'Tháo trang bị':'Trang bị';button.setAttribute('aria-pressed',String(state.equipped));
        inventoryLayout.render();
    }
    function equip(value){
        if(value&&(!gameState.isPlaying||!state.timeSword||gearSystem.broken('timeSword')))return false;
        state.equipped=Boolean(value);
        if(value){weaponSystem.equip(false);volcanicValley.setEquipped(false);gearSystem.unequipIron();gearSystem.unequipPick();}
        save();refresh();return true;
    }
    row.querySelector('button').onclick=()=>equip(!state.equipped);
    const cost={lamp:1,wood:10,diamond:30,iron:50},card=document.createElement('article');
    card.innerHTML='<h3>Thanh Kiếm Thời Gian</h3><p>1 Cây Đèn Thần · 10 gỗ · 30 kim cương tinh luyện · 50 sắt</p><p class="recipe-stock"></p><button type="button">Chế tạo</button>';
    const canCraft=()=>gameState.isPlaying&&!gameState.inDialogue&&riverBoat.modal.classList.contains('active')&&
        playerGroup.position.distanceTo(technologyBase.bench.pos)<=technologyBase.bench.radius&&!state.timeSword&&state.lamp&&
        riverBoat.stock.wood>=10&&undergroundNetwork.oreStock.diamond>=30&&monsterCamps.stock.iron>=50;
    function craft(){
        if(!canCraft())return false;
        undergroundNetwork.spendOre('diamond',30);riverBoat.spendWood(10);monsterCamps.spend('iron',50);
        state.lamp=false;state.timeSword=true;save();gearSystem.reset('timeSword');equip(true);
        workshopUI.render();sfx.pickup();return true;
    }
    card.querySelector('button').onclick=craft;
    workshopUI.addRecipe({id:'timeSword',name:'Thanh Kiếm Thời Gian',image:imageDir+'time_relic_sword.png',card,cost,render(){
        card.querySelector('.recipe-stock').textContent='Đèn '+Number(state.lamp)+' / 1 · Gỗ '+riverBoat.stock.wood+
            ' / 10 · Kim cương '+undergroundNetwork.oreStock.diamond+' / 30 · Sắt '+monsterCamps.stock.iron+' / 50';
        card.querySelector('button').disabled=!canCraft();
    }});
    let offers=[],clock=12,age=0,direction=0,reroute=0;
    const away=()=>moonRailway.aboard||riverBoat.aboard||window.lunarRover?.aboard||undergroundNetwork.inside()||evilCavern.inside();
    const active=()=>gameState.isPlaying&&!gameState.inDialogue&&!document.querySelector('.modal-overlay.active')&&!away();
    function grantLamp(fromGift=false){
        if(state.lamp||state.lampClaimed&&!fromGift)return false;
        state.lamp=state.lampClaimed=true;save();refresh();return true;
    }
    function grantSword(){if(!state.timeSword){state.timeSword=true;save();gearSystem.reset('timeSword');refresh();}}
    function valid(x,z,y){
        const h=worldSurface.height(x,z);
        return Number.isFinite(h)&&Math.abs(h-y)<1.4&&!riverBoat.waterAt(x,z)&&!constructionZones.contains(x,z,4)&&
            !moonRailway.infrastructureAt(x,z)&&!checkCollision(x,z,h,.65);
    }
    function spawn(random=Math.random){
        if(root.visible||random()>=.5)return false;
        const p=playerGroup.position;
        for(let i=0;i<48;i++){
            const angle=random()*Math.PI*2,r=24+random()*28,x=p.x+Math.sin(angle)*r,z=p.z+Math.cos(angle)*r;
            const y=worldSurface.height(x,z);
            if(!Number.isFinite(y)||Math.abs(y-p.y)>22||!valid(x,z,y))continue;
            root.position.set(x,y,z);root.visible=true;item.collected=false;
            direction=angle+Math.PI/2;age=reroute=0;offers=voidMerchantOffers(random);
            materials.indigo.color.offsetHSL((random()-.5)*.08,0,0);return true;
        }
        return false;
    }
    const near=()=>root.visible&&!away()&&playerGroup.position.distanceTo(root.position)<=item.radius;
    function total(offer){return offer.quantity*offer.price+offer.step*offer.quantity*(offer.quantity-1)/2;}
    function deliver(id,n){
        if(id==='lamp')return grantLamp();
        if(id==='wood')return riverBoat.addWood(n);
        if(id==='elixir'||id==='bandage')return templeSupplies.add(id,n);
        if(Object.hasOwn(undergroundNetwork.rawStock,id))return undergroundNetwork.addRaw(id,n);
        return monsterCamps.add(id,n);
    }
    function room(id){
        if(id==='lamp')return state.lampClaimed?0:1;
        if(id==='wood')return 99999-riverBoat.stock.wood;
        if(id==='elixir'||id==='bandage')return 99999-templeSupplies.counts[id];
        if(Object.hasOwn(undergroundNetwork.rawStock,id))return 99999-undergroundNetwork.rawStock[id];
        return 99999-monsterCamps.stock[id];
    }
    function buy(index){
        const offer=offers[index];
        if(!gameState.isPlaying||!modal.classList.contains('active')||!near()||!offer||offer.sold||
            offer.quantity>room(offer.id))return false;
        const price=total(offer);
        if(!monsterCamps.spend('goldCoin',price))return false;
        if(deliver(offer.id,offer.quantity)===false){monsterCamps.add('goldCoin',price);return false;}
        offer.sold=true;renderOffers();sfx.pickup();return true;
    }
    function renderOffers(){
        const coins=monsterCamps.stock.goldCoin;
        modal.querySelector('[data-coins]').textContent='Xu vàng trong Balo · '+coins.toLocaleString('vi-VN');
        const list=modal.querySelector('.void-merchant-offers');list.replaceChildren();
        offers.forEach((offer,i)=>{
            const card=document.createElement('article');card.classList.toggle('void-trade-rare',offer.id==='lamp');
            const details=document.createElement('div'),title=document.createElement('strong'),stock=document.createElement('small');
            title.textContent=offer.name;stock.textContent='Gói ×'+offer.quantity;details.append(title,stock);
            const rowId={lamp:'backpack-genie-lamp',wood:'inventory-wood',elixir:'supply-elixir',bandage:'supply-bandage'}[offer.id]??
                (Object.hasOwn(undergroundNetwork.rawStock,offer.id)?'cave-raw-'+offer.id:'camp-resource-'+offer.id);
            const row=document.getElementById(rowId),icon=row?.querySelector('img')?.cloneNode()??document.createElement('span');
            if(icon.tagName==='SPAN')icon.textContent=row?.querySelector('.camp-item-icon')?.textContent??'◆';
            icon.className='void-offer-icon';icon.setAttribute('aria-hidden','true');
            const button=document.createElement('button');button.type='button';
            const price=total(offer),space=room(offer.id);
            button.disabled=offer.sold||space<offer.quantity||coins<price;
            button.textContent=offer.sold?'Đã trao đổi':space<offer.quantity?
                (offer.id==='lamp'?'Đã nhận đèn thần':'Balo không đủ chỗ'):price.toLocaleString('vi-VN')+' xu';
            button.setAttribute('aria-label','Đổi '+offer.quantity+' '+offer.name+' lấy '+price+' xu');
            button.onclick=()=>buy(i);
            card.append(icon,details,button);list.append(card);
        });
    }
    function interact(target){
        if(target!==item)return false;
        if(active()&&near()){window.fieldGuide?.record('void_merchant');renderOffers();openModal(modal.id);}return true;
    }
    function update(dt){
        if(!gameState.isPlaying)return;
        if(root.visible&&(!near()&&(away()||playerGroup.position.distanceTo(root.position)>110))){
            root.visible=false;item.collected=true;clock=25;
        }
        if(!active())return;
        if(!root.visible){clock-=dt;if(clock<=0){clock=40;spawn();}return;}
        if(near())return;
        age+=dt;reroute-=dt;
        if(reroute<=0){reroute=8;direction+=(Math.random()-.5)*1.6;}
        const p=root.position,x=p.x+Math.sin(direction)*dt*2.1,z=p.z+Math.cos(direction)*dt*2.1;
        if(!valid(x,z,p.y)){direction+=.9;return;}
        p.set(x,worldSurface.height(x,z),z);root.rotation.y=direction+Math.PI;
        for(const {joint,phase} of legs)joint.rotation.x=Math.sin(age*5.5+phase)*.24;
        if(head.joint)head.joint.rotation.y=Math.sin(age*1.25)*.09;
    }
    window.voidMerchant={root,item,modal,spawn,update,interact,buy,total,grantLamp,grantSword,craft,equip,model,row,lampRow,
        get offers(){return offers;},get lamp(){return state.lamp;},get owned(){return state.timeSword;},get equipped(){return state.equipped;}};
    if(state.equipped&&gearSystem.broken('timeSword'))equip(false);
    refresh();
}
function installRelicSkills(){
    const cost=100,charge={time:0,lava:0,forest:0},zones=[],frozen=new WeakMap();
    const skills={
        time:{radius:15,life:5,color:0x63acff,name:'Thanh Kiếm Thời Gian',icon:'time_relic_sword'},
        lava:{radius:6,life:5,color:0xff5a18,name:'Thanh Kiếm Dung Nham',icon:'lava_relic_sword'},
        forest:{radius:8,life:1.2,color:0x53ea83,name:'Thanh Kiếm Rừng Xanh',icon:'forest_relic_sword'}
    };
    const hud=document.createElement('div');hud.className='relic-rage';hud.hidden=true;
    hud.innerHTML='<img alt=""><div><strong></strong><progress max="100" aria-label="Nộ kiếm"></progress><small></small></div>';
    const title=hud.querySelector('strong'),meter=hud.querySelector('progress'),hint=hud.querySelector('small');
    let shown=null,lastCharge=-1,noise;
    gameHud.append(hud);
    const groundRing=new THREE.RingGeometry(.86,1,64);
    const pool=new THREE.CircleGeometry(1,48),rootGeo=new THREE.ConeGeometry(.24,2,6);
    const mode=()=>window.inventoryWorkspace?.displayHeld||window.inventoryWorkspace?.heldRow?.id==='solar-flashlight-item'?null:weaponSystem.mode;
    function sound(id,power=false){
        if(!sfx.ctx||sfx.muted)return;
        const ctx=sfx.ctx,now=ctx.currentTime;
        const tones={time:[246,392,741],lava:[55,83,155],forest:[105,162,294]}[id];
        tones.forEach((frequency,i)=>setTimeout(()=>sfx.playTone(frequency,i===0?'triangle':'sine',
            (power?.42:.16)+i*.035,(power?.14:.09)/(1+i*.7)),i*(power?65:18)));
        if(!noise){
            noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.4),ctx.sampleRate);
            const data=noise.getChannelData(0);
            for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);
        }
        const hit=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
        hit.buffer=noise;filter.type='bandpass';filter.frequency.value={lava:320,forest:690,time:1550}[id];
        filter.Q.value=1.05;
        gain.gain.setValueAtTime(power?.37:.21,now);
        gain.gain.exponentialRampToValueAtTime(.001,now+(power?.36:.19));
        hit.connect(filter);filter.connect(gain);gain.connect(sfx.sfxGain);hit.start(now);
    }
    function soundSwing(){const id=mode();if(!Object.hasOwn(skills,id))return false;sound(id);return true;}
    function blocksCombat(model){return model&&(frozen.get(model)??0)>performance.now();}
    function registerHit(amount){
        const id=mode();if(Object.hasOwn(charge,id))charge[id]=Math.min(cost,charge[id]+Math.max(0,amount)*.09);
    }
    function targets(center,radius){
        return (window.combatEffects?.enemies()??[]).filter(a=>a.counter&&
            a.model.getWorldPosition(new THREE.Vector3()).distanceToSquared(center)<=radius*radius);
    }
    function cast(){
        const id=mode(),skill=skills[id];
        if(!skill||!gameState.isPlaying||gameState.inDialogue||document.querySelector('.modal-overlay.active')||
            moonRailway.aboard||riverBoat.aboard||lunarRover.aboard||window.crystalWings?.flying)return false;
        if(charge[id]<cost){showNotification('Chưa đủ nộ · '+Math.floor(charge[id])+' / '+cost);return true;}
        charge[id]=0;
        const center=playerGroup.position.clone(),forward=castleLookDirection(camYaw,0);
        if(id==='lava')center.addScaledVector(forward,4);
        center.y=getGroundElevation(center.x,center.z,playerGroup.position.y+1.5)+.08;
        const model=new THREE.Group();model.name='RelicSkill_'+id;model.position.copy(center);scene.add(model);
        const mat=new THREE.MeshBasicMaterial({color:skill.color,transparent:true,opacity:.8,
            depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
        const ring=new THREE.Mesh(id==='lava'?pool:groundRing,mat);ring.rotation.x=-Math.PI/2;
        ring.scale.setScalar(skill.radius);model.add(ring);
        if(id==='forest')for(let i=0;i<16;i++){
            const a=i*2.399,r=2+i%5,root=new THREE.Mesh(rootGeo,mat);
            root.position.set(r*Math.cos(a),-.7,r*Math.sin(a));root.rotation.z=.40*Math.sin(a);root.name='RisingRoot';model.add(root);
        }
        if(id==='time'){
            const until=performance.now()+skill.life*1000;
            worldWeather.affectWildlife(center,skill.radius,0,skill.life);
            if(window.worldWeather?.kind==='bloodMoon')for(const model of [
                ...livingWorld.actors.map(a=>a.group),...polarEcology.actors.map(a=>a.group),...undergroundNetwork.bats.map(a=>a.root)
            ]){
                if(model.visible&&model.position.distanceToSquared(center)<=skill.radius**2)frozen.set(model,until);
            }
            for(const enemy of targets(center,skill.radius))frozen.set(enemy.model,until);
        }else if(id==='forest'){
            window.heroMotion?.miningSwing?.();
            for(const enemy of targets(center,skill.radius))enemy.counter(420);
            worldWeather.affectWildlife(center,skill.radius,420);
        }
        else weaponSystem.slash();
        zones.push({id,center,model,mat,skill,age:0,tick:0});
        sound(id,true);
        return true;
    }
    function update(dt){
        const id=mode();
        hud.hidden=!gameState.isPlaying||!Object.hasOwn(charge,id)||moonRailway.aboard||riverBoat.aboard||lunarRover.aboard;
        if(!hud.hidden){
            if(shown!==id){
                shown=id;lastCharge=-1;hud.dataset.sword=id;title.textContent=skills[id].name;
                hud.querySelector('img').src='features/inventory/assets/blender/'+skills[id].icon+'.png';
            }
            const value=Math.floor(charge[id]);
            if(lastCharge!==value){
                lastCharge=value;meter.value=value;hud.classList.toggle('ready',value===cost);
                hint.textContent=value===cost?'100 / 100 · Chuột phải thi triển':value+' / 100 · Nộ kiếm';
            }
        }
        if(!gameState.isPlaying||document.querySelector('.modal-overlay.active'))return;
        for(let i=zones.length-1;i>=0;i--){
            const z=zones[i];z.age+=dt;
            if(z.age>=z.skill.life){scene.remove(z.model);z.mat.dispose();zones.splice(i,1);continue;}
            if(z.id==='lava'&&z.age>=z.tick){z.tick+=.8;for(const e of targets(z.center,z.skill.radius))e.counter(145);worldWeather.affectWildlife(z.center,z.skill.radius,145);}
            if(z.id==='forest')for(const root of z.model.children)if(root.name==='RisingRoot'){
                root.position.y=-.7+1.35*THREE.MathUtils.smoothstep(z.age,0,.4);
            }
            z.mat.opacity=.78*Math.min(1,(z.skill.life-z.age)*2);
        }
    }
    window.relicSkills={cast,update,soundSwing,hud,registerHit,blocksCombat,charge,zones};
}

function installTrainAudio(){
    let rolling=null,last=null,previousState=null,braking=false;
    function createRolling(){
        const ctx=sfx.ctx,source=ctx.createOscillator(),bass=ctx.createOscillator(),volume=ctx.createGain();
        source.type='triangle';bass.type='sine';volume.gain.value=0;
        source.connect(volume);bass.connect(volume);volume.connect(sfx.sfxGain);source.start();bass.start();
        return {source,bass,volume};
    }
    function update(){
        if(!sfx.ctx)return;
        const p=playerGroup.position;
        let distance=75,train=null;
        if(gameState.isPlaying&&!sfx.muted)for(const t of moonRailway.physicalTrains){
            const engine=t.vehicles[0];if(!engine)continue;
            const d=engine.position.distanceTo(p);if(d<distance){distance=d;train=t;}
        }
        if(!rolling&&train)rolling=createRolling();
        if(!rolling)return;
        const now=sfx.ctx.currentTime,speed=train?.speed??0;
        rolling.source.frequency.setTargetAtTime(24+speed*.84,now,.2);
        rolling.bass.frequency.setTargetAtTime(12+speed*.20,now,.2);
        rolling.volume.gain.setTargetAtTime(Math.min(.091,speed/230)*Math.max(0,1-distance/75)**2,now,.14);
        const stop=train?.stops?.[train.nextStop],gap=stop?(stop.distance-train.distance+train.length)%train.length:Infinity;
        const approaching=Boolean(stop&&train.requests?.has(stop.station)&&gap<Math.max(150,speed*speed/10)&&train.state==='moving');
        if(train===last){
            const volume=.17*(1-distance/75);
            if(approaching&&!braking&&speed>2){sfx.playTone(330,'triangle',.46,volume);sfx.playTone(247,'sine',.63,volume*.8);}
            if(previousState==='moving'&&train?.state==='stopped'){sfx.playTone(116,'triangle',.30,volume);sfx.playTone(58,'sine',.37,volume);}
        }
        last=train;previousState=train?.state;braking=approaching;
    }
    window.trainAudio={update};
}
