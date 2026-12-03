(async()=>{
 const checks=[],views={};
 const check=(name,ok,detail)=>checks.push({name,ok:!!ok,detail});
 const move=p=>{playerGroup.position.copy(p);currentGroundY=p.y;isGrounded=true;};
 if(!explorationUpdate.firstPerson)explorationUpdate.toggleView();
 const profiles=new Set(),materials=new Set();
 for(const skin of ['space_moon_ninja','mars_robot','millennium_dragon','monkey_king','ocean_queen']){
   selectHero(skin);
   explorationUpdate.updateCamera();renderer.render(scene,camera);heroMotion.firstPerson(.05);
   const hands=heroMotion.viewScene.children.slice(0,2).map(arm=>arm.userData.wrist);
   check('Forearm tapers into the wrist and has skin trim for '+skin,hands.every(w=>{
     const {sleeve,bracer}=w.parent.userData,positions=sleeve.geometry.attributes.position;
     const wristWidth=positions.getX(0);
     let widest=0;
     for(let i=0;i<positions.count;i++)widest=Math.max(widest,positions.getX(i));
     return widest>wristWidth*1.6&&bracer.name==='ForearmTrim_'+skin&&bracer.children.length>=2;
   }));
   const axes=hands.map(w=>new THREE.Vector3(0,-1,0).applyQuaternion(w.getWorldQuaternion(new THREE.Quaternion())).toArray());
   profiles.add(hands[0].getObjectByName('GlovePalm').scale.x);
   materials.add(hands[0].getObjectByName('GlovePalm').material);
   check('Raised open hands are visible for '+skin,hands.every((w,i)=>{
     const digits=w.userData.fingers;
     const tips=digits.map(({tip})=>tip.getWorldPosition(new THREE.Vector3()).project(heroMotion.viewCamera));
     const wrist=w.getWorldPosition(new THREE.Vector3()).project(heroMotion.viewCamera);
     return axes[i][1]>.43&&w.getObjectByName('PalmDetail_'+skin)&&digits.length===5&&
        Math.abs(digits[0].joint.rotation.z-digits[3].joint.rotation.z)>.33&&
        tips.every(v=>Math.abs(v.x)<1&&Math.abs(v.y)<1)&&tips.filter(v=>v.y>wrist.y).length>=4;
   }),axes);
   views[skin]=renderer.domElement.toDataURL();
 }
 check('All five skins use different palm widths and materials',profiles.size===5&&materials.size===5);
 selectHero('space_moon_ninja');gearSystem.grantIron();gearSystem.equipIron(true);
 explorationUpdate.updateCamera();heroMotion.firstPerson(.05);
 check('The sword still uses a closed right-hand grip',
   heroMotion.viewScene.getObjectByName('EquippedIronSword')&&heroMotion.viewScene.children[1].userData.wrist.userData.fingers[1].joint.rotation.x<-.8);
 gearSystem.equipIron(false);
 lunarRover.grant();
 for(const x of [-12,12,-23,23]){
   move(technologyBase.center.clone().add(new THREE.Vector3(x,0,17)));playerGroup.rotation.y=0;
   if(lunarRover.place())break;
 }
 move(lunarRover.boarding.pos);
 const boarded=lunarRover.board();
 explorationUpdate.updateCamera();heroMotion.firstPerson(.05);
 check('Both hands still lock onto the steering wheel',boarded&&heroMotion.viewScene.children.slice(0,2).every((arm,i)=>
   arm.userData.wrist.localToWorld(new THREE.Vector3(0,-.108,.081))
    .distanceTo(camera.worldToLocal(lunarRover.steeringGrip(i)))<.001));
 lunarRover.packForTravel();
 return {checks,views};
})()
