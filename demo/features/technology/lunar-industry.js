const industryArtCache = new Map();

function createIndustryArt(kind) {
    const source=LUNAR_INDUSTRY_ART.models[kind];
    const model=new THREE.Group();
    model.name='BlenderIndustry_'+kind;
    model.userData.source='Blender';
    const parts={body:model};
    for(const [name,pivot] of Object.entries(source.pivots)) {
        parts[name]=new THREE.Group();
        parts[name].name=name;
        parts[name].position.fromArray(pivot);
        model.add(parts[name]);
    }
    for(const entry of source.meshes) {
        if(!industryArtCache.has(entry)) {
            const geometry=new THREE.BufferGeometry();
            geometry.setAttribute('position',new THREE.Float32BufferAttribute(entry.p,3));
            geometry.setAttribute('normal',new THREE.Float32BufferAttribute(entry.n,3));
            geometry.setIndex(entry.i);
            geometry.computeBoundingSphere();
            const [color,roughness,metalness,glow]=LUNAR_INDUSTRY_ART.materials[entry.material];
            const material=new THREE.MeshStandardMaterial({color,roughness,metalness,
                emissive:glow?color:0,emissiveIntensity:glow?.55:0});
            industryArtCache.set(entry,{geometry,material});
        }
        const {geometry,material}=industryArtCache.get(entry);
        const mesh=new THREE.Mesh(geometry,material);
        mesh.name=entry.part+'_'+entry.material;
        mesh.castShadow=kind!=='oil';
        mesh.receiveShadow=true;
        (parts[entry.part]??model).add(mesh);
    }
    return model;
}

function installLunarIndustry() {
    const cave=undergroundNetwork;
    const {rawStock,oreStock}=cave;
    const name='Xe Mặt Trăng Mui Trần';
    const image='blender/moon_rover.png';
    const cost={iron:1000,diamond:50,engine:1};
    const canName='Can Dầu Hỏa',canImage='blender/kerosene_can.png';
    const metersPerCan=500_000,maxFuelCans=9999;
    const saved=cave.industryState??{};
    const restored=saved.job;
    const validJob=restored&&Object.hasOwn(CAVE_REFINING,restored.kind)&&
        Number.isSafeInteger(restored.count)&&restored.count>0&&restored.count<=9999&&
        Number.isFinite(restored.remaining)&&restored.remaining>0&&restored.remaining<=CAVE_REFINING[restored.kind].seconds;
    const state={owned:saved.owned===true,permanent:saved.permanent===true,
        fuel:Number.isFinite(saved.fuel)?Math.max(0,saved.fuel):0,
        fuelCans:Number.isSafeInteger(saved.fuelCans)?THREE.MathUtils.clamp(saved.fuelCans,0,maxFuelCans):0,
        rangeMeters:saved.owned===true&&Number.isFinite(saved.rangeMeters)?
            THREE.MathUtils.clamp(saved.rangeMeters,0,Number.MAX_SAFE_INTEGER):0,
        job:validJob?{...restored}:null,
        hopper:Object.fromEntries(Object.keys(CAVE_REFINING).map(kind=>{
            const n=saved.hopper?.[kind];
            return [kind,Number.isSafeInteger(n)?THREE.MathUtils.clamp(n,0,9999):0];
        }))};
    let rangeDirty=false,rangeSaveElapsed=0;
    const persist=()=>{
        cave.saveIndustry(state);
        rangeDirty=false;
        rangeSaveElapsed=0;
    };
    const playing=()=>gameState.isPlaying&&!gameState.inDialogue;
    const free=()=>playing()&&!document.querySelector('.modal-overlay.active');
    const nearby=item=>playerGroup.position.distanceTo(item.pos)<=item.radius;
    function refreshStock() {
        cave.render();
        monsterCamps.render();
        inventoryLayout.render();
        window.itemReceipts?.scan();
    }

    const furnace=createIndustryArt('smelter');
    furnace.name='RoyalSpaceSmelter';
    const furnaceScale=.37;
    furnace.scale.setScalar(furnaceScale);
    furnace.position.copy(technologyBase.center).add(new THREE.Vector3(0,0,-25));
    technologyBase.group.add(furnace);
    for(const [x,z,w,d,h] of [[0,-.6,28,12.8,10.9],[0,5.8,2.8,1.25,2.3]]) {
        addBoxCollider(furnace.position.x+x*furnaceScale,furnace.position.z+z*furnaceScale,
            w*furnaceScale,d*furnaceScale,furnace.position.y,furnace.position.y+h*furnaceScale,false);
        colliders.at(-1).name='technology-space-smelter';
    }
    const controller={id:'space_smelter',type:'space_smelter',
        pos:furnace.position.clone().add(new THREE.Vector3(0,0,3.55)),radius:3.3,prompt:'E · Điều khiển Lò Nung Không Gian'};
    interactables.push(controller);
    const smelter=document.createElement('div');
    smelter.id='modal-space-smelter';
    smelter.className='modal-overlay';
    smelter.innerHTML='<section class="modal-content workshop-panel smelter-panel" role="dialog" aria-modal="true" aria-labelledby="smelter-title">'+
        '<header><h2 id="smelter-title">Lò Nung Không Gian</h2></header>'+
        '<div class="smelter-power"><p data-fuel></p><button type="button" data-add-fuel>Nạp 1 xu · 100 giây</button>'+
        '<button type="button" data-engine>Lắp 1 động cơ vĩnh cửu</button></div>'+
        '<section class="smelter-stock"><h3>Quặng có thể nung trong Balo</h3><div data-smelter-stock></div><p data-no-ore hidden>Balo chưa có quặng thô.</p></section>'+
        '<div class="smelter-work"><label>Quặng <select data-ore></select></label><label>Số lượng <input data-count type="number" value="1" min="1" max="9999" step="1"></label>'+
        '<p data-recipe></p><div class="smelter-hopper"><button type="button" data-load>Bỏ quặng từ Balo vào lò</button>'+
        '<button type="button" data-unload>Lấy quặng ra</button></div>'+
        '<button type="button" data-start>Bắt đầu nung</button><button type="button" data-cancel>Dừng và trả quặng chưa nung xong</button>'+
        '<progress value="0" max="1" aria-label="Tiến độ nung"></progress><p data-status aria-live="polite"></p></div>'+
        '<button type="button" data-close>Đóng</button></section>';
    document.body.append(smelter);
    const field=selector=>smelter.querySelector(selector);
    const stockButtons={};
    for(const [id,recipe] of Object.entries(CAVE_REFINING)) {
        const option=document.createElement('option');
        option.value=id;
        option.textContent=recipe.raw;
        field('[data-ore]').append(option);
        const button=document.createElement('button');
        button.type='button';button.dataset.oreKind=id;
        const icon=document.createElement('img');
        icon.src='features/inventory/assets/blender/raw_'+id+'.png';icon.alt='';
        const label=document.createElement('span');label.textContent=recipe.raw;
        const count=document.createElement('strong');button.append(icon,label,count);
        button.onclick=()=>{field('[data-ore]').value=id;renderSmelter();};
        field('[data-smelter-stock]').append(button);
        stockButtons[id]={button,count,option,label:recipe.raw};
    }
    const operating=()=>playing()&&nearby(controller)&&smelter.classList.contains('active');
    function renderSmelter() {
        const kind=field('[data-ore]').value;
        const count=Number(field('[data-count]').value);
        const {raw,product,seconds}=CAVE_REFINING[kind];
        const job=state.job;
        field('[data-no-ore]').hidden=Object.values(rawStock).some(n=>n>0);
        for(const [id,{button,count,option,label}] of Object.entries(stockButtons)){
            button.hidden=rawStock[id]<=0;
            button.setAttribute('aria-pressed',String(kind===id));
            const quantity='×'+rawStock[id],optionLabel=label+' · Balo '+rawStock[id]+' · Lò '+state.hopper[id];
            if(count.textContent!==quantity)count.textContent=quantity;
            if(option.textContent!==optionLabel)option.textContent=optionLabel;
        }
        field('[data-recipe]').textContent=raw+' · Trong Balo '+rawStock[kind]+' · Trong lò '+state.hopper[kind]+
            ' · '+product+' sau '+seconds+' giây/đơn vị';
        field('[data-fuel]').textContent=state.permanent?'Nguồn điện vĩnh viễn đang hoạt động':
            'Nhiên liệu còn '+Math.ceil(state.fuel)+' giây · Có '+monsterCamps.stock.goldCoin+' xu';
        field('[data-engine]').disabled=!operating()||state.permanent||santaGifts.engines<1;
        field('[data-add-fuel]').disabled=!operating()||state.permanent||monsterCamps.stock.goldCoin<1;
        field('[data-load]').disabled=!canTransfer(kind,count,true);
        field('[data-unload]').disabled=!canTransfer(kind,count,false);
        field('[data-start]').disabled=!operating()||Boolean(job)||!validCount(count)||state.hopper[kind]<count;
        field('[data-cancel]').disabled=!operating()||!job;
        field('progress').value=job?1-job.remaining/CAVE_REFINING[job.kind].seconds:0;
        const message=job?(state.permanent||state.fuel>0?'Đang nung':'Tạm dừng · Hết nhiên liệu')+
            ' · '+CAVE_REFINING[job.kind].product+' ×'+job.count+' · '+Math.ceil(job.remaining)+' giây cho mẻ hiện tại':'Lò đang chờ quặng.';
        if(field('[data-status]').textContent!==message)field('[data-status]').textContent=message;
    }
    const validCount=count=>Number.isSafeInteger(count)&&count>=1&&count<=9999;
    function canTransfer(kind,count,loading) {
        if(!operating()||!Object.hasOwn(state.hopper,kind)||!validCount(count))return false;
        return loading?rawStock[kind]>=count&&state.hopper[kind]+count<=9999:state.hopper[kind]>=count;
    }
    function transfer(kind,count,loading) {
        if(!canTransfer(kind,count,loading))return false;
        const change=loading?count:-count;
        rawStock[kind]-=change;
        state.hopper[kind]+=change;
        persist();refreshStock();renderSmelter();
        return true;
    }
    function addFuel() {
        if(!operating()||state.permanent||monsterCamps.stock.goldCoin<1)return false;
        monsterCamps.stock.goldCoin--;
        monsterCamps.save();
        state.fuel+=100;
        persist();refreshStock();renderSmelter();
        return true;
    }
    function installEngine() {
        if(!operating()||state.permanent||!santaGifts.spendEngines(1))return false;
        state.permanent=true;
        persist();refreshStock();renderSmelter();
        return true;
    }
    function start(kind,count) {
        if(!operating()||state.job||!Object.hasOwn(CAVE_REFINING,kind)||
            !validCount(count)||state.hopper[kind]<count)return false;
        state.hopper[kind]-=count;
        state.job={kind,count,remaining:CAVE_REFINING[kind].seconds};
        persist();refreshStock();renderSmelter();
        return true;
    }
    function cancel() {
        if(!operating()||!state.job)return false;
        rawStock[state.job.kind]+=state.job.count;
        state.job=null;
        persist();refreshStock();renderSmelter();
        return true;
    }
    let unsaved=0,panelTime=0;
    const hot=furnace.getObjectByName('kiln_orange');
    if(hot)hot.material=hot.material.clone();
    function tick(seconds) {
        if(!gameState.isPlaying||!Number.isFinite(seconds)||seconds<=0)return;
        const job=state.job;
        let completed=0;
        if(job) {
            let budget=state.permanent?seconds:Math.min(seconds,state.fuel);
            while(budget>1e-8&&job.count>0) {
                const step=Math.min(budget,job.remaining);
                budget-=step;
                if(!state.permanent)state.fuel=Math.max(0,state.fuel-step);
                unsaved+=step;
                job.remaining-=step;
                if(job.remaining>1e-8)break;
                oreStock[job.kind]++;
                completed++;
                job.count--;
                job.remaining=CAVE_REFINING[job.kind].seconds;
            }
            if(job.count===0)state.job=null;
            if(completed||unsaved>=1||(unsaved&&!state.permanent&&state.fuel<=1e-8)) {persist();unsaved=0;}
        }
        if(completed){refreshStock();showNotification('Đã tinh luyện '+CAVE_REFINING[job.kind].product+' ×'+completed);}
        if(hot)hot.material.emissiveIntensity=state.job&&(state.permanent||state.fuel>0)?1.5:.12;
        panelTime+=seconds;
        if(panelTime>=.25&&smelter.classList.contains('active')){panelTime=0;renderSmelter();}
    }
    field('[data-add-fuel]').onclick=addFuel;
    field('[data-engine]').onclick=installEngine;
    field('[data-load]').onclick=()=>transfer(field('[data-ore]').value,Number(field('[data-count]').value),true);
    field('[data-unload]').onclick=()=>transfer(field('[data-ore]').value,Number(field('[data-count]').value),false);
    field('[data-start]').onclick=()=>start(field('[data-ore]').value,Number(field('[data-count]').value));
    field('[data-cancel]').onclick=cancel;
    field('[data-ore]').onchange=renderSmelter;
    field('[data-count]').oninput=renderSmelter;
    field('[data-close]').onclick=()=>closeModal(smelter.id);
    function flushProgress(){if(unsaved||rangeDirty)persist();}
    window.addEventListener('pagehide',flushProgress);
    window.addEventListener('tsuventure-before-snapshot',flushProgress);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flushProgress();});

    const rover=createIndustryArt('rover');
    rover.name='LunarRover';
    rover.visible=false;
    scene.add(rover);
    const steeringWheel=rover.getObjectByName('steering_wheel');
    const wheels=Object.keys(LUNAR_INDUSTRY_ART.models.rover.pivots).filter(name=>name!=='steering_wheel').map(name=>{
        const pivot=rover.getObjectByName(name);
        const steering=new THREE.Group();
        steering.position.copy(pivot.position);
        rover.add(steering);
        steering.add(pivot);
        pivot.position.set(0,0,0);
        return {name,steering,pivot};
    });
    const boarding={id:'lunar_rover',type:'lunar_rover',pos:new THREE.Vector3(),radius:3.5,
        collected:true,prompt:'E · Lái Xe Mặt Trăng'};
    interactables.push(boarding);
    const row=document.createElement('article');
    row.id='equipment-lunar-rover';row.className='backpack-item';row.dataset.category='equipment';
    row.innerHTML='<img alt="" src="features/inventory/assets/'+image+'"><div><h3>'+name+'</h3>'+
        '<p>W/S tiến lùi · A/D rẽ · Space phanh · E xuống xe.</p><p data-rover-range></p><strong></strong><button type="button"></button></div>';
    inventoryLayout.grid.append(row);
    const canRow=document.createElement('article');
    canRow.id='backpack-kerosene-can';canRow.className='backpack-item';canRow.dataset.category='materials';
    canRow.innerHTML='<img alt="" src="features/inventory/assets/'+canImage+'"><div><h3>'+canName+'</h3>'+
        '<p>Thêm 500 km vào bình xe. Đứng gần xe đã đặt hoặc ngồi trên xe để nạp.</p><strong></strong>'+
        '<button type="button">Nạp 1 can vào xe</button></div>';
    inventoryLayout.grid.append(canRow);
    const hud=document.createElement('div');
    hud.className='lunar-rover-hud';hud.hidden=true;
    hud.innerHTML='<span></span><button type="button" data-refuel>Nạp 1 can (F)</button><button type="button" data-leave>Xuống xe (E)</button><button type="button" data-pack>Thu gọn vào Balo</button>';
    gameHud.append(hud);
    const canButton=canRow.querySelector('button'),hudFuel=hud.querySelector('[data-refuel]'),hudStatus=hud.querySelector('span');
    const hudPack=hud.querySelector('[data-pack]');
    let deployed=false,aboard=false,speed=0,yaw=0,steer=0,warnedEmpty=false;
    const canRefuel=()=>playing()&&deployed&&state.fuelCans>0&&
        state.rangeMeters<=Number.MAX_SAFE_INTEGER-metersPerCan&&(aboard||nearby(boarding));
    const rangeText=()=>state.rangeMeters>=1000?(state.rangeMeters/1000).toFixed(1)+' km':Math.ceil(state.rangeMeters)+' m';
    function renderDriveHud() {
        const text=Math.round(Math.abs(speed)*3.6)+' km/h · '+(state.rangeMeters>0?'Còn '+rangeText():'Hết dầu hỏa')+
            ' · '+state.fuelCans+' can';
        if(hudStatus.textContent!==text)hudStatus.textContent=text;
        hudFuel.disabled=!canRefuel();
        hudPack.disabled=Math.abs(speed)>.12;
    }
    function refuel() {
        if(!canRefuel())return false;
        state.fuelCans--;
        state.rangeMeters+=metersPerCan;
        warnedEmpty=false;
        persist();renderRover();inventoryLayout.render();workshopUI.render();
        showNotification('Đã nạp 1 can dầu hỏa · Xe còn '+rangeText()+'.');
        if(aboard&&free())renderer.domElement.focus({preventScroll:true});
        return true;
    }
    canButton.onclick=hudFuel.onclick=refuel;
    window.addEventListener('keydown',event=>{
        if(event.code!=='KeyF'||event.repeat||event.altKey||event.ctrlKey||event.metaKey||!aboard||!free()||
            event.target?.closest?.('input,textarea,select,[contenteditable]'))return;
        event.preventDefault();event.stopImmediatePropagation();
        if(!refuel())showNotification('Cần một can dầu hỏa trong Balo.');
    },true);
    function driverEye(target=new THREE.Vector3()) {
        rover.updateWorldMatrix(true,false);
        return rover.localToWorld(target.set(.47,1.70,-.55));
    }
    function steeringGrip(index,target=new THREE.Vector3()) {
        steeringWheel.updateWorldMatrix(true,false);
        return steeringWheel.localToWorld(target.set(index===0?.194:-.194,.067,-.026));
    }
    function driverPosition() {
        rover.updateWorldMatrix(true,false);
        rover.localToWorld(playerGroup.position.set(.47,.71,-.22));
        playerGroup.rotation.y=yaw;
        currentGroundY=playerGroup.position.y;
        jumpY=jumpVelocityY=0;isGrounded=true;isSitting=true;
        window.playerLife?.resetFall();
    }
    function surface(x,z,prior) {
        const y=getGroundElevation(x,z,prior+.30);
        const water=riverBoat.waterAt(x,z);
        return Number.isFinite(y)&&(!water||y>water.y+.09)?y:null;
    }
    function survey(x,z,heading,prior) {
        const limit=(window.whiteSea?.half??worldExpansion.half)-2;
        if(Math.abs(x)>limit||Math.abs(z)>limit)return null;
        const cs=Math.cos(heading),sn=Math.sin(heading);
        const points=[[0,0],[-1.12,1.60],[1.12,1.60],[-1.12,-1.60],[1.12,-1.60]];
        const heights=[];
        for(const [side,long] of points) {
            const px=x+side*cs+long*sn,pz=z-side*sn+long*cs;
            const floor=surface(px,pz,prior);
            if(floor===null||Math.abs(floor-prior)>.9||checkCollision(px,pz,floor+.08,.22))return null;
            heights.push(floor);
        }
        const [center,lf,rf,lr,rr]=heights;
        const front=(lf+rf)/2,rear=(lr+rr)/2;
        if(Math.abs(front-rear)>1.1||Math.abs(lf+lr-rf-rr)>.98)return null;
        return {y:center,pitch:-Math.atan2(front-rear,3.2),roll:Math.atan2((rf+rr-lf-lr)/2,2.24)};
    }
    function renderRover() {
        row.querySelector('strong').textContent=aboard?'Đang lái':deployed?'Xe đang ở ngoài':state.owned?'Đã chế tạo':'Chưa chế tạo';
        row.querySelector('[data-rover-range]').textContent=state.owned?'Nhiên liệu còn '+rangeText()+'. Mỗi can dầu hỏa thêm 500 km.':'';
        canRow.querySelector('strong').textContent='Số lượng: '+state.fuelCans;
        canButton.disabled=!canRefuel();
        const button=row.querySelector('button');
        button.textContent=aboard?'Dừng xe để thu gọn':deployed?'Thu gọn vào Balo':'Đặt xe trên mặt đất';
        button.disabled=!state.owned||!playing()||aboard||deployed&&playerGroup.position.distanceTo(rover.position)>6;
        hud.hidden=!aboard;
        renderDriveHud();
    }
    function place() {
        if(!playing()||!state.owned||deployed||riverBoat.aboard||moonRailway.aboard||
            crystalWings.flying||undergroundNetwork.inside())return false;
        const p=playerGroup.position;
        yaw=playerGroup.rotation.y;
        for(const offset of [0,.7,-.7,1.45,-1.45,Math.PI]) {
            const x=p.x+Math.sin(yaw+offset)*3.4,z=p.z+Math.cos(yaw+offset)*3.4;
            const ground=survey(x,z,yaw,p.y);
            if(!ground)continue;
            rover.position.set(x,ground.y,z);
            rover.rotation.set(ground.pitch,yaw,ground.roll,'YXZ');
            deployed=rover.visible=true;
            boarding.collected=false;boarding.pos.copy(rover.position);
            renderRover();showNotification('Đã đặt xe · Đến gần và nhấn E để lái.');
            return true;
        }
        showNotification('Cần một khoảng đất khô và bằng phẳng để đặt xe.');
        return false;
    }
    function board() {
        if(!free()||!deployed||aboard||!nearby(boarding)||riverBoat.aboard||moonRailway.aboard||crystalWings.flying)return false;
        aboard=true;speed=0;steer=0;warnedEmpty=false;
        resetGameplayInput();heroMotion.reset();
        camYaw=yaw+Math.PI;camPitch=.15;camDistance=Math.max(camDistance,7);
        driverPosition();renderRover();
        renderer.domElement.focus({preventScroll:true});
        return true;
    }
    function leave() {
        if(!aboard||!free())return false;
        const p=rover.position;
        for(const offset of [Math.PI/2,-Math.PI/2,Math.PI,0]) {
            const x=p.x+Math.sin(yaw+offset)*2.65,z=p.z+Math.cos(yaw+offset)*2.65;
            const y=surface(x,z,p.y);
            if(y===null||Math.abs(y-p.y)>.8||checkCollision(x,z,y,.35))continue;
            aboard=false;speed=0;isSitting=false;
            playerGroup.position.set(x,y,z);currentGroundY=y;
            resetGameplayInput();heroMotion.reset();flushProgress();renderRover();
            return true;
        }
        showNotification('Hãy dừng xe gần một chỗ đất bằng để xuống.');
        return false;
    }
    function packForTravel() {
        if(aboard)isSitting=false;
        aboard=deployed=rover.visible=false;speed=0;boarding.collected=true;flushProgress();renderRover();
    }
    function pack() {
        if(!playing()||!deployed||Math.abs(speed)>.12)return false;
        if(aboard){if(!leave())return false;}
        else if(playerGroup.position.distanceTo(rover.position)>6)return false;
        packForTravel();
        showNotification('Đã thu gọn Xe Mặt Trăng vào Balo.');
        return true;
    }
    row.querySelector('button').onclick=()=>{
        if(deployed)pack();
        else if(place())closeModal('modal-backpack');
    };
    hud.querySelector('[data-leave]').onclick=leave;
    hudPack.onclick=pack;
    new MutationObserver(renderRover).observe(document.getElementById('modal-backpack'),{attributes:true,attributeFilter:['class']});
    function drive(dt) {
        if(!aboard||!free())return;
        const direction=Number(Boolean(keys.forward))-Number(Boolean(keys.backward));
        const turn=Number(Boolean(keys.left))-Number(Boolean(keys.right));
        steer=THREE.MathUtils.damp(steer,turn*.39,8,dt);
        steeringWheel.rotation.z=-steer*2.7;
        for(const wheel of wheels)if(wheel.name.endsWith('_front'))wheel.steering.rotation.y=steer;
        if(state.rangeMeters<=0){
            speed=0;keys.jump=false;
            if(direction&&!warnedEmpty){
                warnedEmpty=true;
                showNotification('Xe hết dầu hỏa. Nạp 1 can từ Balo hoặc nút trên màn hình.');
            }
            renderDriveHud();
            return;
        }
        const brake=keys.jump||keys.swimUp;
        speed=THREE.MathUtils.damp(speed,brake?0:direction*(direction<0?6:keys.shift?18:12),brake?9:direction?2.7:3.6,dt);
        keys.jump=false;
        const travel=speed*dt;
        const segments=Math.max(1,Math.ceil(Math.abs(travel)/.22));
        const previousYaw=yaw;
        for(let step=0;step<segments&&Math.abs(speed)>.04;step++) {
            const distance=Math.sign(travel)*Math.min(Math.abs(travel)/segments,state.rangeMeters);
            const angle=yaw+Math.tan(steer)*distance/2.68;
            const x=rover.position.x+Math.sin(angle)*distance,z=rover.position.z+Math.cos(angle)*distance;
            const ground=survey(x,z,angle,rover.position.y);
            if(!ground){speed=0;break;}
            yaw=angle;
            rover.position.set(x,ground.y,z);
            rover.rotation.set(ground.pitch,yaw,ground.roll,'YXZ');
            for(const {pivot} of wheels)pivot.rotation.x+=distance/.535;
            state.rangeMeters=Math.max(0,state.rangeMeters-Math.abs(distance));
            rangeDirty=true;
            if(state.rangeMeters<=0){speed=0;flushProgress();break;}
        }
        camYaw+=yaw-previousYaw;
        driverPosition();boarding.pos.copy(rover.position);
        if(rangeDirty){
            rangeSaveElapsed+=dt;
            if(rangeSaveElapsed>=1)persist();
        }
        renderDriveHud();
    }
    const usingWorkbench=()=>playing()&&nearby(technologyBase.bench)&&riverBoat.modal.classList.contains('active');
    function craftable() {
        return usingWorkbench()&&!state.owned&&
            monsterCamps.stock.iron>=cost.iron&&oreStock.diamond>=cost.diamond&&santaGifts.engines>=cost.engine;
    }
    function craft() {
        if(!craftable()||!santaGifts.spendEngines(cost.engine))return false;
        monsterCamps.stock.iron-=cost.iron;
        monsterCamps.save();
        oreStock.diamond-=cost.diamond;
        state.owned=true;
        persist();refreshStock();renderRover();workshopUI.render();
        showNotification('Đã chế tạo '+name+' · Mở Balo để đặt xe.');
        return true;
    }
    const card=document.createElement('article');
    card.innerHTML='<h3>'+name+'</h3><p>Xe thám hiểm mặt đất hai chỗ, bánh địa hình không hơi.</p><p class="recipe-stock"></p><button type="button">Chế tạo xe</button>';
    card.querySelector('button').onclick=craft;
    workshopUI.addRecipe({id:'lunarRover',name,image,card,cost,render(){
        card.querySelector('.recipe-stock').textContent='Sắt '+monsterCamps.stock.iron+' / '+cost.iron+
            ' · Kim cương '+oreStock.diamond+' / '+cost.diamond+' · Động cơ vĩnh cửu '+santaGifts.engines+' / '+cost.engine;
        card.querySelector('button').disabled=!craftable();
        card.querySelector('button').textContent=state.owned?'Đã chế tạo':'Chế tạo xe';
    }});
    const canCost={oil:5};
    const canCraftable=()=>usingWorkbench()&&oreStock.oil>=canCost.oil&&state.fuelCans<maxFuelCans;
    function craftFuelCan() {
        if(!canCraftable())return false;
        oreStock.oil-=canCost.oil;
        state.fuelCans++;
        persist();renderRover();refreshStock();workshopUI.render();
        showNotification('Đã chế tạo 1 can dầu hỏa.');
        return true;
    }
    const canCard=document.createElement('article');
    canCard.innerHTML='<h3>'+canName+'</h3><p>Mỗi can đủ cho 500 km. Nung quặng dầu để lấy dầu hỏa.</p>'+
        '<p class="recipe-stock"></p><button type="button">Chế tạo 1 can</button>';
    canCard.querySelector('button').onclick=craftFuelCan;
    workshopUI.addRecipe({id:'keroseneCan',name:canName,image:canImage,card:canCard,cost:canCost,render(){
        canCard.querySelector('.recipe-stock').textContent='Dầu hỏa '+oreStock.oil+' / '+canCost.oil+' · Có '+state.fuelCans+' can';
        canCard.querySelector('button').disabled=!canCraftable();
    }});
    window.lunarRover={rover,boarding,row,cost,craft,place,board,leave,drive,survey,packForTravel,pack,driverEye,steeringGrip,steeringWheel,
        grant(){if(!state.owned){state.owned=true;persist();renderRover();}},
        grantFuelCans(count){state.fuelCans=Math.max(state.fuelCans,Math.min(count,maxFuelCans));persist();renderRover();},
        craftFuelCan,refuel,canRow,get fuelCans(){return state.fuelCans;},get rangeMeters(){return state.rangeMeters;},
        get owned(){return state.owned;},get aboard(){return aboard;},get deployed(){return deployed;}};
    window.spaceSmelter={furnace,controller,modal:smelter,addFuel,installEngine,start,cancel,tick,
        load:(kind,count)=>transfer(kind,count,true),unload:(kind,count)=>transfer(kind,count,false),
        get hopper(){return {...state.hopper};},
        get job(){return state.job&&{...state.job};},get fuel(){return state.fuel;},get permanent(){return state.permanent;},
        interact(item){
            if(item!==controller)return false;
            if(free()&&nearby(controller)){openModal(smelter.id);renderSmelter();}
            return true;
        }};
    rebuildCollisionGrid();
    renderRover();
}
