/* Crafted equipment, visible wings and collision-aware flight. */
/* Cooperative initializer: keep gameplay callbacks synchronous. */
async function installCrystalWings(){
    const key='tsuventure_crystal_wings_v1';let owned=false,equipped=false,flying=false,time=0,flightWear=0;
    try{const saved=JSON.parse(localStorage.getItem(key)||'{}');owned=saved.owned===true;equipped=owned&&saved.equipped===true;}catch{}
    const active=()=>gameState.isPlaying&&!gameState.inDialogue&&!document.querySelector('.modal-overlay.active');
    const tr=(vi,en)=>window.tsuventureSettings?.language==='en'?en:vi;
    const save=()=>{try{localStorage.setItem(key,JSON.stringify({owned,equipped}));}catch{}};
    const model=buildCollectionModel('crystal_wings');
    model.name='EquippedCrystalWings';
    model.scale.set(1.2,1.04,1.03);
    model.position.set(0,-1.07,0);
    playerGroup.add(model);
    const {wing_L,wing_R}=model.userData.bones;
    const joints=[wing_L,wing_R];
    const fold=1.43;
    for(const joint of joints){joint.rotation.order='YXZ';joint.rotation.y=Math.sign(joint.position.x)*fold;}
    const row=document.createElement('article');row.className='backpack-item';row.id='crystal-wings-item';row.innerHTML='<img src="features/inventory/assets/crystal_wings.png" alt=""><div><h3></h3><p></p><strong role="status"></strong><button type="button" id="equip-crystal-wings"></button></div>';
    document.querySelector('#modal-backpack .backpack-hint').before(row);const equipButton=row.querySelector('button');
    const button=document.createElement('button');button.type='button';button.id='hud-crystal-flight';button.className='hud-sit-button';document.querySelector('.hud-quickbar').append(button);
    const touchButton=document.createElement('button');touchButton.type='button';touchButton.id='touch-crystal-flight';touchButton.className='hud-touch-button';document.querySelector('.hud-touch-actions').append(touchButton);
    const hint=document.createElement('div');hint.id='crystal-flight-hint';hint.hidden=true;gameHud.append(hint);
    function render(){
        model.visible=equipped;
        row.querySelector('h3').textContent=tr('Đôi Cánh Pha Lê','Crystal Wings');row.querySelector('img').alt=tr('Cánh pha lê xanh tím với khóa bạc và lõi lăng kính','Blue and violet crystal wings with a silver clasp and prism core');
        row.querySelector('p').textContent=tr('Bay và lướt nhanh trên bầu trời. F: bật/tắt bay · Space: bay lên · Q/Ctrl: hạ xuống · Shift: bay nhanh.','Fly and glide across the sky. F: toggle flight · Space: ascend · Q/Ctrl: descend · Shift: fly faster.');
        row.querySelector('strong').textContent=!owned?tr('Chế tạo tại Trụ Sở Công Nghệ · 1 Ngôi Sao Pha Lê và 500 kim cương.','Craft at the Technology HQ · 1 Crystal Star and 500 diamonds.'):equipped?tr('Đang trang bị','Equipped'):tr('Đã sở hữu','Owned');
        const broken=Boolean(window.gearSystem?.broken('wings'));
        equipButton.textContent=broken?tr('Đã hỏng','Broken'):equipped?tr('Tháo cánh','Unequip'):tr('Trang bị','Equip');equipButton.disabled=broken||!owned||!gameState.isPlaying;equipButton.setAttribute('aria-pressed',String(equipped));
        button.hidden=!equipped;button.textContent=flying?tr('F · Ngừng bay','F · Stop flying'):tr('F · Bay','F · Fly');button.setAttribute('aria-pressed',String(flying));button.setAttribute('aria-label',button.textContent);
        touchButton.hidden=!equipped;touchButton.textContent=flying?'✧↓':'✧↑';touchButton.setAttribute('aria-label',flying?tr('Ngừng bay','Stop flying'):tr('Bay bằng cánh pha lê','Fly with crystal wings'));touchButton.setAttribute('aria-pressed',String(flying));
        touchButton.parentElement.classList.toggle('has-flight',equipped);
        hint.hidden=!flying;hint.textContent=matchMedia('(pointer:coarse)').matches?tr('Đang bay · ↥ Lên · ↧ Xuống · ✧↓ Ngừng bay','Flying · ↥ Up · ↧ Down · ✧↓ Stop'):tr('Đang bay · Space ↑ · Q/Ctrl ↓ · Shift nhanh · F ngừng bay','Flying · Space ↑ · Q/Ctrl ↓ · Shift faster · F stop flying');
    }
    function stopFlight(){
        window.playerLife?.resetFall();flying=false;keys.swimUp=false;keys.dive=false;keys.jump=false;jumpVelocityY=0;jumpY=0;
        const wear=Math.floor(flightWear);flightWear-=wear;
        if(wear)window.gearSystem?.wear('wings',wear);
        render();
    }
    function equip(value=!equipped){
        if(value&&(!owned||!gameState.isPlaying||window.gearSystem?.broken('wings')))return false;
        equipped=Boolean(value);if(!equipped&&flying)stopFlight();save();render();return true;
    }
    function toggleFlight(){
        if(!active()||!equipped||window.lunarRover?.aboard||window.gearSystem?.broken('wings')||window.forestGuardian?.rooted||window.monsterSkills?.captured||window.riverRealm?.stunned||window.desertRealm?.petrified)return false;
        if(flying){stopFlight();return true;}window.stationMobility?.standBench();window.playerLife?.resetFall();flying=true;isGrounded=false;isSitting=false;castleSafeAnchor=null;jumpVelocityY=0;jumpY=0;keys.jump=false;render();return true;
    }
    equipButton.onclick=()=>equip();button.onclick=()=>{toggleFlight();button.blur();renderer.domElement.focus({preventScroll:true});};
    touchButton.onclick=e=>{e.preventDefault();toggleFlight();touchButton.blur();};
    window.addEventListener('keydown',e=>{if(e.key.toLowerCase()!=='f'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('button,summary,input,textarea,select')||!active())return;if(toggleFlight())e.preventDefault();});
    window.addEventListener('tsuventure-settings-saved',render);
    function overlaps(c,x,z,r=PLAYER_RADIUS){
        if(c.type==='cylinder')return Math.hypot(x-c.x,z-c.z)<c.radius+r;
        if(c.type==='orientedBox'){const dx=x-c.x,dz=z-c.z;return Math.abs(dx*Math.cos(c.angle)-dz*Math.sin(c.angle))<c.width/2+r&&Math.abs(dx*Math.sin(c.angle)+dz*Math.cos(c.angle))<c.depth/2+r;}
        return x+r>c.minX&&x-r<c.maxX&&z+r>c.minZ&&z-r<c.maxZ;
    }
    function blockedAt(x,z,y){
        if(!flying)return false;if(getGroundElevation(x,z,y)>y+MAX_STEP_HEIGHT)return true;
        return [...nearbyColliders(x,z)].some(c=>!c.disabled&&overlaps(c,x,z)&&y<c.maxY-.001&&y+PLAYER_HEIGHT>c.minY+.001);
    }
    function vertical(dt){
        if(!flying)return false;window.playerLife?.resetFall();if(!equipped||window.monsterSkills?.captured){stopFlight();return false;}if(!active())return true;
        dt=Math.max(0,Math.min(.1,dt));const p=playerGroup.position,previous=p.y,velocity=(keys.swimUp?1:0)-(keys.dive?1:0);let next=Math.min(500,previous+velocity*(keys.shift?9:5)*dt);
        for(const c of nearbyColliders(p.x,p.z)){
            if(c.disabled||!overlaps(c,p.x,p.z))continue;
            if(next>previous&&previous+PLAYER_HEIGHT<=c.minY+.002&&next+PLAYER_HEIGHT>=c.minY)next=Math.min(next,c.minY-PLAYER_HEIGHT-.002);
            if(next<previous&&previous>=c.maxY-.002&&next<c.maxY)next=Math.max(next,c.maxY);
        }
        next=resolveCastleCeiling(p.x,p.z,previous,next);
        const floor=getGroundElevation(p.x,p.z,previous);p.y=Math.max(floor,next);currentGroundY=p.y;isGrounded=false;jumpVelocityY=0;jumpY=0;keys.jump=false;
        if(p.y>=500&&velocity>0)hint.textContent=tr('Đã đạt độ cao tối đa · Q/Ctrl để hạ xuống','Maximum altitude reached · Q/Ctrl to descend');return true;
    }
    function update(dt){
        const torso=activeLimbs?.body;
        if(torso&&model.parent!==torso)torso.add(model);
        const outfit=window.playerExperience?.overlay.mode;
        model.position.z=outfit==='diving'?-.35:activeHeroType==='mars_robot'&&!outfit?-.25:-.13;
        if(window.monsterSkills?.captured&&flying)stopFlight();
        if(active()){
            const elapsed=THREE.MathUtils.clamp(dt,0,.1);
            time+=elapsed;
            if(flying&&window.gearSystem){
                flightWear+=elapsed*(keys.shift?8:5);
                if(flightWear>=5||flightWear>=(gearSystem.durability.wings??5000)){
                    const wear=Math.floor(flightWear);
                    if(wear>0){flightWear-=wear;gearSystem.wear('wings',wear);}
                }
            }
        }
        const blend=1-Math.exp(-(flying?9:6)*THREE.MathUtils.clamp(dt,0,.1));
        const sweep=flying?.045+.13*Math.sin(time*5.8):fold;
        const lift=flying?.08+.22*Math.cos(time*5.8):-.43;
        for(const joint of joints){
            const side=Math.sign(joint.position.x);
            joint.rotation.y+=(side*sweep-joint.rotation.y)*blend;
            joint.rotation.z+=(side*lift-joint.rotation.z)*blend;
        }
    }
    new MutationObserver(render).observe(document.getElementById('modal-backpack'),{attributes:true,attributeFilter:['class']});
    window.crystalWings={grant(){owned=true;save();render();},model,joints,row,button,touchButton,hint,equip,toggleFlight,stopFlight,blockedAt,vertical,update,render,get owned(){return owned;},get equipped(){return equipped;},get flying(){return flying;},get speed(){return keys.shift?18:10;}};render();
}
