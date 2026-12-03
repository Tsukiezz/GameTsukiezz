/* Shared frame-rate-independent movement, turning, camera aim and hand sockets. */
function buildHeldSword(art,name,handleY,length,guardWidth){
    const size=new THREE.Box3().setFromObject(art).getSize(new THREE.Vector3());
    const scale=length/size.y;
    art.scale.set(Math.min(scale*.87,guardWidth/size.x),scale,scale*.87);
    art.position.y=-handleY*scale;
    const grip=new THREE.Group();
    grip.name=name;
    grip.visible=false;
    grip.add(art);
    return grip;
}

/* Cooperative initializer: keep gameplay callbacks synchronous. */
async function installHeroMotion(){
    const velocity=new THREE.Vector3(),direction=new THREE.Vector3(),lastPosition=playerGroup.position.clone();
    const state={yaw:camYaw,pitch:camPitch,distance:camDistance,speed:0,weight:0,turn:0,phase:0,aiming:false};
    const deltaAngle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
    function stop(){velocity.set(0,0,0);heroMoveDirection.set(0,0,0);state.speed=0;state.weight=0;}
    function reset(){stop();state.yaw=camYaw;state.pitch=camPitch;state.distance=camDistance;state.turn=0;lastPosition.copy(playerGroup.position);}
    function look(dt){dt=THREE.MathUtils.clamp(dt,0,.1);if(lastPosition.distanceTo(playerGroup.position)>6)reset();const a=1-Math.exp(-24*dt);state.yaw+=deltaAngle(state.yaw,camYaw)*a;state.pitch+=(camPitch-state.pitch)*a;state.distance+=(camDistance-state.distance)*(1-Math.exp(-14*dt));}
    function step(x,z,speed,dt){
        dt=THREE.MathUtils.clamp(dt,0,.1);if(window.forestGuardian?.rooted){stop();x=0;z=0;keys.jump=false;keys.swimUp=false;}const requested=Boolean(x||z)&&!isSitting;
        direction.set(x*Math.cos(state.yaw)+z*Math.sin(state.yaw),0,-x*Math.sin(state.yaw)+z*Math.cos(state.yaw));if(direction.lengthSq()>1)direction.normalize();
        if(!requested)direction.set(0,0,0);const target=direction.clone().multiplyScalar(speed),rate=requested?(velocity.dot(target)<0?7:14):23;
        velocity.lerp(target,1-Math.exp(-rate*dt));if(!requested&&velocity.lengthSq()<.0004)velocity.set(0,0,0);
        const before=playerGroup.position.clone();if(!isSitting&&velocity.lengthSq()>0)movePlayerWithCollisions(velocity.x*dt,velocity.z*dt);
        const dx=playerGroup.position.x-before.x,dz=playerGroup.position.z-before.z;state.speed=dt>0?Math.hypot(dx,dz)/dt:0;state.weight=Math.min(1,state.speed/Math.max(.01,speed));heroMoveDirection.copy(velocity).divideScalar(Math.max(.01,speed));
        const aim=state.aiming||isRightMouseDown||isPointerLocked||window.solarFlashlight?.equipped||isAttacking;
        let targetAngle=playerGroup.rotation.y;if(aim)targetAngle=state.yaw+Math.PI;else if(requested)targetAngle=Math.atan2(direction.x,direction.z);
        const turn=deltaAngle(playerGroup.rotation.y,targetAngle)*(1-Math.exp(-13*dt));playerGroup.rotation.y+=turn;state.turn=dt>0?turn/dt:0;state.phase+=state.speed*dt*2.3;lastPosition.copy(playerGroup.position);
        const length=Math.max(.01,velocity.length()),yaw=playerGroup.rotation.y;return {moving:state.speed>.04,speed:state.weight,turn:state.turn,forward:(velocity.x*Math.sin(yaw)+velocity.z*Math.cos(yaw))/length,strafe:(velocity.x*Math.cos(yaw)-velocity.z*Math.sin(yaw))/length};
    }
    function hand(side,offset=new THREE.Vector3()){const joint=activeLimbs?.[side==='left'?'leftHand':'rightHand'];if(!joint)return null;playerGroup.updateMatrixWorld(true);return {position:joint.localToWorld(offset.clone()),quaternion:joint.getWorldQuaternion(new THREE.Quaternion())};}
    function syncWeapons(){
        const grip=heroAnimationBindings.get(activeLimbs)?.model.userData.rightGrip;
        const carried=quickProp(),showCarried=Boolean(carried&&grip&&!window.lunarRover?.aboard);
        for(const [model,equipped] of [
            [window.voidMerchant?.model,!showCarried&&window.voidMerchant?.equipped],
            [window.gearSystem?.ironModel,!showCarried&&window.gearSystem?.ironEquipped],
            [window.weaponSystem?.model,!showCarried&&window.weaponSystem?.equipped],
            [window.volcanicValley?.heldSword,!showCarried&&window.volcanicValley?.equipped],
            [window.gearSystem?.pickModel,!showCarried&&window.gearSystem?.pickEquipped],
            [carried,showCarried]
        ]){
            if(!model)continue;
            model.visible=gameState.isPlaying&&playerGroup.visible&&Boolean(equipped&&grip);
            if(model.visible&&model.parent!==grip){
                grip.add(model);
                model.scale.setScalar(1/playerGroup.scale.x);
                model.traverse(node=>{node.layers.mask=grip.layers.mask;});
            }
        }
    }
    const quickProps=new WeakMap();
    const quickLoader=new THREE.TextureLoader();
    let previousProp=null;
    function quickProp(){
        const row=window.inventoryWorkspace?.displayHeld;
        if(!row){if(previousProp)previousProp.parent?.remove(previousProp);previousProp=null;return null;}
        if(!quickProps.has(row)){
            const root=new THREE.Group();root.name='HeldQuickItem_'+row.id;
            const image=row.querySelector(':scope > img')?.getAttribute('src');
            const artId={'backpack-genie-lamp':'genie_lamp','backpack-sukas':'sukas'}[row.id];
            const art=artId&&ICE_PALACE_ART.models?.[artId]?createIcePalaceArt(artId):null;
            if(art){
                const bounds=new THREE.Box3().setFromObject(art),size=bounds.getSize(new THREE.Vector3());
                const scale=.36/Math.max(size.x,size.y,size.z);
                art.position.copy(bounds.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
                art.position.y+=.09;art.scale.setScalar(scale);root.add(art);
            }else if(image){
                const material=new THREE.MeshBasicMaterial({map:quickLoader.load(image),transparent:true,side:THREE.DoubleSide,alphaTest:.16});
                const face=new THREE.Mesh(new THREE.PlaneGeometry(.39,.42),material);
                face.position.set(0,.11,.012);root.add(face);
                const back=face.clone();back.position.z=-.012;back.rotation.y=THREE.MathUtils.degToRad(14);root.add(back);
            }else{
                const stone=new THREE.Mesh(new THREE.IcosahedronGeometry(.16,0),new THREE.MeshStandardMaterial({color:0x8fbbd2,roughness:.6}));
                stone.position.y=.08;root.add(stone);
            }
            quickProps.set(row,root);
        }
        const prop=quickProps.get(row);
        if(previousProp&&previousProp!==prop)previousProp.parent?.remove(previousProp);
        previousProp=prop;return prop;
    }
    const viewScene=new THREE.Scene(),viewCamera=new THREE.PerspectiveCamera(53,1,.025,4);
    const arms=[new THREE.Group(),new THREE.Group()],items=[null,null];
    viewScene.add(...arms,new THREE.HemisphereLight(0xfff2dd,0x748ab6,1.55));
    const key=new THREE.DirectionalLight(0xd6e9ff,1.6);key.position.set(-1,2,2);viewScene.add(key);
    const viewEuler=new THREE.Euler(0,0,0,'YXZ'),viewRotation=new THREE.Quaternion();
    const fingerGeometry=new THREE.SphereGeometry(1,10,8);
    const robotFinger=new THREE.CylinderGeometry(.82,1,2,6);
    const dragonClaw=new THREE.ConeGeometry(1,1,5);
    const gloveProfiles={
        space_moon_ninja:{width:.94,length:1.02,digit:.90,trim:0xb49bdd,forearm:.91,bands:[.14,.25,.36]},
        mars_robot:{width:1.13,length:.98,digit:1.14,trim:0xffa534,forearm:1.05,bands:[.16,.49],mechanical:true},
        millennium_dragon:{width:1.08,length:1.13,digit:1.09,trim:0x82edac,forearm:1.13,bands:[.2,.36,.52],claws:true},
        monkey_king:{width:1.06,length:1.05,digit:1.06,trim:0xeac280,forearm:1.06,bands:[.16,.24]},
        ocean_queen:{width:.87,length:1.15,digit:.80,trim:0x83dbdc,forearm:.79,bands:[.13,.32]}
    };
    function contourGeometry(rings,sides=14){
        const positions=[],indices=[];
        for(const [y,rx,rz,shift=0] of rings)for(let i=0;i<sides;i++){
            const angle=i*Math.PI*2/sides;
            positions.push(Math.cos(angle)*rx,y,shift+Math.sin(angle)*rz);
        }
        for(let row=1;row<rings.length;row++)for(let i=0;i<sides;i++){
            const a=(row-1)*sides+i,b=(row-1)*sides+(i+1)%sides;
            indices.push(a,a+sides,b,b,a+sides,b+sides);
        }
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
    }
    const sleeveGeometry=contourGeometry([
        [-.5,.067,.056],[-.41,.074,.062],[-.30,.085,.069],[-.14,.103,.084],
        [.04,.123,.100,.008],[.20,.125,.108,.014],[.36,.108,.094,.009],[.5,.103,.09]
    ]);
    const pistonGeometry=contourGeometry([
        [-.5,.066,.057],[-.38,.066,.057],[-.35,.103,.083],
        [-.27,.119,.096],[.19,.132,.111],[.32,.122,.105],[.38,.093,.078],[.5,.09,.074]
    ],8);
    const cuffGeometry=contourGeometry([[-.5,.067,.057],[-.32,.082,.066],[.25,.083,.069],[.5,.073,.063]]);
    const bracerRim=new THREE.TorusGeometry(1,.075,7,14).rotateX(Math.PI/2);
    const palmShape=new THREE.Shape();
    palmShape.moveTo(-.084,.015);
    palmShape.quadraticCurveTo(-.115,-.015,-.105,-.082);
    palmShape.quadraticCurveTo(-.101,-.153,-.065,-.158);
    palmShape.lineTo(.072,-.148);
    palmShape.quadraticCurveTo(.104,-.136,.106,-.092);
    palmShape.quadraticCurveTo(.110,-.022,.082,.017);
    palmShape.closePath();
    const palmGeometry=new THREE.ExtrudeGeometry(palmShape,{depth:.083,bevelThickness:.022,
        bevelSize:.018,bevelSegments:2,curveSegments:6,steps:1});
    palmGeometry.translate(0,0,-.042);
    const gripOffset=new THREE.Vector3(0,-.108,.081);
    const wheelTarget=new THREE.Vector3(),wheelWrist=new THREE.Vector3(),wheelReach=new THREE.Vector3();
    const forearmAxis=new THREE.Vector3();
    const sleeveWrist=new THREE.Vector3(),sleeveElbow=new THREE.Vector3(),sleeveAxis=new THREE.Vector3();
    const verticalAxis=new THREE.Vector3(0,1,0);
    const itemOrientation=new THREE.Quaternion(),itemEuler=new THREE.Euler(0,0,0,'YXZ');
    let viewSkin='',viewMining=0,viewTime=0,viewGait=0,viewAir=0,viewSwim=0;
    let viewYaw=camYaw,viewPitch=camPitch,lookX=0,lookY=0;
    function miningSwing(){viewMining=.42;}
    function decorateHand(skin,wrist){
        const motif=new THREE.Group();motif.name='GloveDetail_'+skin;motif.position.set(0,-.055,.061);
        motif.scale.setScalar(.75);wrist.add(motif);
        const metal=['mars_robot','monkey_king'].includes(skin)?
            new THREE.MeshStandardMaterial({color:0xdac998,roughness:.48,metalness:.42}):null;
        function gem(geometry,color,x=0,y=0,z=0,rotation=0){
            const material=new THREE.MeshStandardMaterial({color,roughness:.47,metalness:.2,emissive:color,emissiveIntensity:.19});
            const mesh=new THREE.Mesh(geometry,material);
            mesh.position.set(x,y,z);mesh.rotation.z=rotation;motif.add(mesh);
        }
        if(skin==='space_moon_ninja'){
            gem(new THREE.TorusGeometry(.067,.018,7,18,Math.PI*1.48),0xcaa9ff,0,0,0,.8);
        }else if(skin==='mars_robot'){
            const plate=new THREE.Mesh(new THREE.BoxGeometry(.19,.122,.04),metal);motif.add(plate);
            for(const x of [-.056,0,.056])gem(new THREE.BoxGeometry(.024,.057,.025),0xffa534,x,0,.025);
        }else if(skin==='millennium_dragon'){
            for(const [x,y] of [[0,.042],[-.061,-.027],[.061,-.027]])gem(new THREE.OctahedronGeometry(.047),0x72e09b,x,y,0,Math.PI/4);
        }else if(skin==='monkey_king'){
            const ring=new THREE.Mesh(new THREE.TorusGeometry(.077,.024,7,18),metal);motif.add(ring);
            gem(new THREE.IcosahedronGeometry(.064,0),0xfa5946,0,0,.012);
        }else if(skin==='ocean_queen'){
            gem(new THREE.SphereGeometry(.054,10,8),0xfff5e1);
            for(const x of [-.075,.075])gem(new THREE.SphereGeometry(.032,8,6),0x77dff4,x,-.018);
        }
        const palmDetail=new THREE.Group();palmDetail.name='PalmDetail_'+skin;wrist.add(palmDetail);
        const profile=gloveProfiles[skin];
        const trim=new THREE.MeshStandardMaterial({color:profile.trim,roughness:.5,metalness:profile.mechanical?.65:.15});
        function detail(geometry,x,y,turn=0){
            const mesh=new THREE.Mesh(geometry,trim);
            mesh.position.set(x,y,-.067);mesh.rotation.z=turn;palmDetail.add(mesh);
        }
        if(skin==='space_moon_ninja'){
            for(let i=0;i<3;i++)detail(new THREE.BoxGeometry(.092,.006,.008),0,-.047-i*.022,-.24);
        }else if(skin==='mars_robot'){
            const core=new THREE.CircleGeometry(.047,6);core.rotateY(Math.PI);
            detail(core,0,-.089,Math.PI/6);
            for(const x of [-.061,.061])detail(new THREE.BoxGeometry(.015,.064,.014),x,-.086);
        }else if(skin==='millennium_dragon'){
            for(let i=0;i<3;i++)detail(new THREE.OctahedronGeometry(.025),0,-.046-i*.033);
        }else if(skin==='monkey_king'){
            detail(new THREE.TorusGeometry(.046,.009,7,18),0,-.081);
            detail(new THREE.OctahedronGeometry(.028),0,-.081);
        }else if(skin==='ocean_queen'){
            detail(new THREE.TorusGeometry(.051,.011,7,18,Math.PI),0,-.092);
            for(const x of [-.034,0,.034])detail(new THREE.SphereGeometry(.011,7,5),x,-.097);
        }
    }
    function buildViewGlove(wrist,side,skin,outfit){
        const sample=new THREE.Group();
        const [hand]=mountCollectionParts(outfit==='diving'?outfit:skin,{['hand_'+side]:sample});
        const glove=hand.material;
        const profile=gloveProfiles[skin];
        const [originalSleeve]=mountCollectionParts(outfit??skin,{['forearm_'+side]:sample});
        const material=originalSleeve?.material??glove;
        const forearm=wrist.parent;
        const sleeve=new THREE.Mesh(profile.mechanical&&!outfit?pistonGeometry:sleeveGeometry,material);
        const cuff=new THREE.Mesh(cuffGeometry,glove);
        const armorTrim=new THREE.MeshStandardMaterial({color:profile.trim,roughness:.51,metalness:profile.mechanical?.63:.22});
        const bracer=new THREE.Group();bracer.name='ForearmTrim_'+skin;
        for(const [i,station] of profile.bands.entries()){
            const rim=new THREE.Mesh(bracerRim,armorTrim);
            rim.userData.station=station;rim.userData.order=i;bracer.add(rim);
        }
        sleeve.name='TaperedSleeve';cuff.name='WristCuff';
        forearm.add(sleeve,cuff,bracer);
        forearm.userData.sleeve=sleeve;
        forearm.userData.cuff=cuff;
        forearm.userData.bracer=bracer;
        forearm.userData.profile=profile;
        const palm=new THREE.Mesh(palmGeometry,glove);palm.name='GlovePalm';palm.scale.set(profile.width,1,.84);wrist.add(palm);
        const fingers=[];
        function digit(name,x,y,z,angle,length,width){
            const joint=new THREE.Group();joint.name=name;joint.position.set(x,y,z);joint.rotation.z=angle;
            const middle=new THREE.Group();middle.position.y=-length*.48;joint.add(middle);
            const tip=new THREE.Group();tip.position.y=-length*.31;middle.add(tip);
            for(const [pivot,span,r] of [[joint,.49,1],[middle,.35,.89],[tip,.25,.78]]){
                const segment=new THREE.Mesh(profile.mechanical?robotFinger:fingerGeometry,glove);
                segment.position.y=-length*span*.43;segment.scale.set(width*r,length*span*.73,width*r*.87);
                pivot.add(segment);
            }
            if(profile.claws&&name!=='GloveThumb'){
                const claw=new THREE.Mesh(dragonClaw,glove);
                claw.scale.set(width*.55,length*.23,width*.55);
                claw.rotation.x=Math.PI;claw.position.set(0,-length*.23,-width*.24);tip.add(claw);
            }
            wrist.add(joint);fingers.push({joint,middle,tip,angle});
        }
        const mirror=side==='L'?-1:1;
        for(const [i,length] of [.132,.148,.139,.111].entries())
            digit('GloveFinger'+i,mirror*(-.072+i*.048)*profile.width,-.135+Math.abs(1-i)*.007,-.002,mirror*(i-1.4)*.095,length*profile.length,.024*profile.digit);
        digit('GloveThumb',mirror*-.097*profile.width,-.067,.01,mirror*-.95,.120*profile.length,.029*profile.digit);
        const thumbPad=new THREE.Mesh(fingerGeometry,glove);
        thumbPad.position.set(-mirror*.058*profile.width,-.057,-.036);
        thumbPad.scale.set(.044*profile.width,.062,.025);
        thumbPad.rotation.z=-mirror*.24;wrist.add(thumbPad);
        wrist.userData.fingers=fingers;
    }
    function poseSleeve(arm,wrist,side){
        const {sleeve,cuff,bracer,profile}=arm.userData;
        arm.updateWorldMatrix(true,false);
        wrist.updateWorldMatrix(false,false);
        wrist.localToWorld(sleeveWrist.set(0,-.012,0));
        arm.worldToLocal(sleeveWrist);
        arm.worldToLocal(sleeveElbow.set(side*.49,-.55,-.49));
        sleeveAxis.copy(sleeveElbow).sub(sleeveWrist);
        const forearmWidth=profile.forearm;
        sleeve.scale.set(forearmWidth,sleeveAxis.length(),forearmWidth);
        sleeve.quaternion.setFromUnitVectors(verticalAxis,sleeveAxis.normalize());
        sleeve.position.copy(sleeveWrist).lerp(sleeveElbow,.5);
        cuff.position.copy(sleeveWrist).addScaledVector(sleeveAxis,.023);
        cuff.quaternion.copy(sleeve.quaternion);
        cuff.scale.set(1,.063,.94);
        for(const rim of bracer.children){
            const t=rim.userData.station;
            rim.position.copy(sleeveWrist).lerp(sleeveElbow,t);
            rim.quaternion.copy(sleeve.quaternion);
            const radius=(profile.mechanical?.079+t*.135:.073+t*.104)*forearmWidth;
            rim.scale.set(radius,profile.mechanical?.15:.095,radius*.87);
        }
    }
    function curlGlove(wrist,amount,spread=0){
        for(const [i,{joint,middle,tip,angle}] of wrist.userData.fingers.entries()){
            const curl=i===4?amount*.56:amount;
            joint.rotation.z=angle*(1+spread*(i===4?-.22:.68));
            joint.scale.y=1+spread*.16;
            joint.rotation.x=-.11-curl*.96+spread*.15;
            middle.rotation.x=-.15-curl*1.12+spread*.10;
            tip.rotation.x=-.09-curl*.48+spread*.04;
        }
    }
    function copyViewItem(source){
        const copy=source.isMesh?new THREE.Mesh(source.geometry,source.material):new THREE.Group();
        copy.name=source.name;
        copy.position.copy(source.position);
        copy.quaternion.copy(source.quaternion);
        copy.scale.copy(source.scale);
        copy.visible=source.visible;
        for(const child of source.children)if(child.isMesh||child.isGroup)copy.add(copyViewItem(child));
        return copy;
    }
    function firstPerson(dt){
        if(!window.explorationUpdate?.firstPerson||!gameState.isPlaying){
            viewYaw=state.yaw;viewPitch=state.pitch;lookX=lookY=0;
            return false;
        }
        const outfit=window.playerExperience?.overlay.mode,skin=activeHeroType;
        const appearance=skin+'|'+(outfit??'');
        const changed=viewSkin!==appearance;
        if(changed){
            viewSkin=appearance;
            for(const [i,side] of ['L','R'].entries()){
                const arm=arms[i],wrist=new THREE.Group();
                const previous=arm.userData.wrist;
                for(const decoration of previous?.children.filter(o=>o.name.startsWith('GloveDetail_')||o.name.startsWith('PalmDetail_'))??[]){
                    const materials=new Set();
                    decoration.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material);}});
                    for(const material of materials)material.dispose();
                }
                arm.userData.bracer?.children[0]?.material.dispose();
                arm.clear();arm.add(wrist);items[i]=null;
                wrist.position.fromArray(HERO_COLLECTION.rig['hand_'+side][1])
                    .sub(new THREE.Vector3(...HERO_COLLECTION.rig['forearm_'+side][1]));
                buildViewGlove(wrist,side,skin,outfit);
                decorateHand(skin,wrist);
                arm.userData.wrist=wrist;
            }
        }
        const gear=window.gearSystem;
        const driving=window.lunarRover?.aboard;
        const quickFlashlight=window.inventoryWorkspace?.heldRow?.id==='solar-flashlight-item'&&window.solarFlashlight?.equipped;
        const shown=driving?[null,null]:[null,
            (quickFlashlight?solarFlashlight.held:quickProp())??(window.voidMerchant?.equipped?voidMerchant.model:gear?.pickEquipped?gear.pickModel:gear?.ironEquipped?gear.ironModel:
            window.weaponSystem?.equipped?weaponSystem.model:window.volcanicValley?.equipped?volcanicValley.heldSword:window.solarFlashlight?.equipped?solarFlashlight.held:null)];
        const {clamp,damp,smoothstep}=THREE.MathUtils;
        dt=clamp(dt,0,.08);
        viewTime+=dt;viewMining=Math.max(0,viewMining-dt);
        viewGait=damp(viewGait,state.weight*(playerSurvival.sprinting?1.30:1),10,dt);
        viewAir=damp(viewAir,window.crystalWings?.flying?1:0,8,dt);
        viewSwim=damp(viewSwim,playerSurvival.swimming?1:0,8,dt);
        lookX=damp(lookX,clamp(deltaAngle(viewYaw,state.yaw)*2.2,-.16,.16),12,dt);
        lookY=damp(lookY,clamp((state.pitch-viewPitch)*2,-.15,.15),12,dt);
        viewYaw=state.yaw;viewPitch=state.pitch;
        const phase=state.phase*.86,stroke=state.phase*.60+viewTime*1.8;
        const attack=isAttacking?clamp(heroAttackElapsed/.5,0,1):0;
        const recovery=1-smoothstep(attack,.57,1);
        const swing=(.46*smoothstep(attack,0,.24)-1.12*smoothstep(attack,.24,.55))*recovery;
        const mining=Math.sin(Math.PI*viewMining/.42)*.72;
        const blend=changed?1:1-Math.exp(-22*dt);
        if(driving)camera.updateMatrixWorld(true);
        for(let i=0;i<arms.length;i++){
            const arm=arms[i],side=i===0?-1:1,source=shown[i],wrist=arm.userData.wrist;
            if(items[i]?.source!==source){
                if(items[i]?.model)wrist.remove(items[i].model);
                const model=source&&copyViewItem(source);
                if(model){
                    model.visible=true;model.position.set(0,0,0);model.quaternion.identity();
                    const smallItem=source.name.startsWith('HeldQuickItem_');
                    model.rotation.set(smallItem?-.43:-.92,smallItem?-.26:.10,smallItem?-.12:0);
                    model.scale.setScalar(i===0?.75:1.04);model.traverse(n=>{n.layers.set(0);n.castShadow=false;});
                    wrist.add(model);
                }
                items[i]={source,model};
            }
            if(driving){
                camera.worldToLocal(lunarRover.steeringGrip(i,wheelTarget));
                wheelReach.copy(wheelTarget).sub(wheelWrist.set(side*.25,-.56,-.23)).normalize();
                arm.scale.setScalar(.56);
                arm.quaternion.setFromUnitVectors(forearmAxis.copy(wrist.position).normalize(),wheelReach);
                wrist.rotation.set(-.25,side*.20,side*.22);
                arm.position.copy(wheelTarget).sub(wheelWrist.copy(gripOffset).applyQuaternion(wrist.quaternion)
                    .add(wrist.position).multiplyScalar(arm.scale.x).applyQuaternion(arm.quaternion));
                curlGlove(wrist,.93);
                poseSleeve(arm,wrist,side);
                continue;
            }
            const cycle=phase+i*Math.PI,reach=Math.sin(stroke+i*Math.PI);
            const sword=Boolean(source&&/Equipped.*Sword/i.test(source.name));
            const action=i===1?swing+mining:swing*.16;
            const open=source?0:(1-.64*clamp(viewSwim,0,1))*(1-.85*clamp(Math.abs(action)*1.6,0,1));
            const x=side*((sword?.405:.39)-.015*open+.025*Math.sin(cycle)*viewGait+.056*viewSwim)-lookX*.24-action*.17;
            const y=(sword?-.275:source?-.23:-.33)+open*.015+.012*Math.sin(viewTime*2.7)+.028*Math.cos(cycle)*viewGait-.035*viewAir+.045*reach*viewSwim+lookY*.14;
            const z=-.85+.039*Math.sin(cycle)*viewGait-.048*viewAir-.075*reach*viewSwim+action*.10;
            arm.position.x+=(x-arm.position.x)*blend;
            arm.position.y+=(y-arm.position.y)*blend;
            arm.position.z+=(z-arm.position.z)*blend;
            arm.scale.setScalar(.74);
            viewEuler.set(1.52+.66*open+action+.10*Math.sin(cycle)*viewGait-.16*viewAir-.31*reach*viewSwim,
                -side*(.24+.09*open)+lookX*.62+(i===1?swing*.60:0),
                side*(.13-.55*open)+lookY*.30+side*.16*viewSwim);
            arm.quaternion.slerp(viewRotation.setFromEuler(viewEuler),blend);
            wrist.rotation.set(.52*open+.08*Math.sin(cycle)*viewGait-action*.23,
                lookX*.32-side*.24*open,side*(.16*open+.11*reach*viewSwim)-(sword?.17:0));
            curlGlove(wrist,source ? .84 : .35-.18*open+viewGait*.12,open*.78);
            poseSleeve(arm,wrist,side);
            if(items[i]?.model){
                const item=items[i].model;
                if(i===1){
                    item.position.copy(gripOffset);
                    if(source===previousProp)item.position.z+=.034;
                    if(sword)item.position.set(.009,-.102,.066);
                    if(source===window.solarFlashlight?.held)itemOrientation.setFromEuler(itemEuler.set(-1.35,.06,.16));
                    else if(source===previousProp)itemOrientation.setFromEuler(itemEuler.set(-.19,.13,.15));
                    else if(sword)itemOrientation.setFromEuler(itemEuler.set(-.39-action*.78,.18+swing*.44,.13+swing*.8));
                    else itemOrientation.setFromEuler(itemEuler.set(-.75-action*.72,.12+swing*.48,.31+swing*.72));
                    item.quaternion.copy(arm.quaternion).multiply(wrist.quaternion).invert().multiply(itemOrientation);
                }else{
                    item.rotation.x=damp(item.rotation.x,-.83,18,dt);
                }
            }
        }
        viewCamera.aspect=camera.aspect;
        viewCamera.fov=driving?camera.fov:53;
        viewCamera.updateProjectionMatrix();
        const autoClear=renderer.autoClear;
        renderer.autoClear=false;renderer.clearDepth();renderer.render(viewScene,viewCamera);renderer.autoClear=autoClear;
        return true;
    }
    const layers=new Map();
    function environment(){playerGroup.traverse(o=>{if(o.userData.defaultWeapon)o.visible=!(gameState.isPlaying&&(window.inventoryWorkspace?.displayHeld||window.voidMerchant?.equipped||window.volcanicValley?.equipped||window.weaponSystem?.equipped||window.gearSystem?.ironEquipped||window.gearSystem?.pickEquipped));});const visible=gameState.isPlaying&&window.evilCavern?.inside()&&((window.solarFlashlight?.equipped&&window.solarFlashlight?.enabled)||window.templeSupplies?.visionActive);if(visible){playerGroup.traverse(o=>{if(!layers.has(o))layers.set(o,o.layers.mask);o.layers.enable(2);});}else{for(const [o,mask] of layers)o.layers.mask=mask;layers.clear();}}
    window.heroMotion={state,velocity,look,step,stop,reset,hand,syncWeapons,environment,deltaAngle,firstPerson,miningSwing,viewScene,viewCamera};reset();
}
