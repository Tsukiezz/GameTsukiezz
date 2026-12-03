(async()=>{
 const checks=[],views={};
 const check=(name,ok,detail)=>checks.push({name,ok:!!ok,detail});
 const key=(code,key)=>renderer.domElement.dispatchEvent(new KeyboardEvent('keydown',{code,key,bubbles:true,cancelable:true}));
 const wheel=()=>renderer.domElement.dispatchEvent(new WheelEvent('wheel',{deltaY:130,bubbles:true,cancelable:true}));
 const ui=inventoryWorkspace,slots=ui.quickEditor.querySelectorAll('div > button:first-child');
 const drag=(id,i)=>{
   ui.select(document.getElementById(id));
   const item=[...ui.slots.children].find(b=>b.dataset.itemId===id),dataTransfer=new DataTransfer();
   item.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer}));
   slots[i].dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));
 };
 openModal('modal-backpack');
 drag('backpack-chocolate',0);drag('equipment-iron-sword',1);drag('inventory-wood',6);
 check('Backpack accepts consumables, weapons and resources in all seven editor slots',
    ui.quick.children.length===7&&slots.length===7&&JSON.parse(localStorage.getItem('tsuventure_quick_slots_v1'))[6]==='inventory-wood');
 closeModal('modal-backpack');
 const first=explorationUpdate.firstPerson;
 const n=backpack.count;backpack.add(1);
 key('Digit1','1');
 check('Digit 1 holds chocolate without using it or toggling camera',
    ui.heldRow?.id==='backpack-chocolate'&&backpack.count===n+1&&explorationUpdate.firstPerson===first);
 key('KeyE','e');
 check('E eats chocolate directly and leaves the backpack closed',backpack.count===n&&backpack.infiniteStamina&&!document.querySelector('.modal-overlay.active'));
 gearSystem.grantIron();key('Digit2','2');
 check('Digit 2 equips the actual iron sword',gearSystem.ironEquipped&&ui.heldRow?.id==='equipment-iron-sword');
 key('Digit7','7');
 check('Switching to a material unequips the quick sword',!gearSystem.ironEquipped&&ui.displayHeld?.id==='inventory-wood');
 wheel();
 check('Only scrolling toggles the gameplay camera',explorationUpdate.firstPerson!==first);
 explorationUpdate.updateCamera();renderer.render(scene,camera);for(let i=0;i<12;i++)heroMotion.firstPerson(.05);
 check('Non-weapon quick item is rendered in the view hand',!!heroMotion.viewScene.getObjectByName('HeldQuickItem_inventory-wood'));
 views.quickHeld=renderer.domElement.toDataURL();
 openModal('modal-backpack');
 slots[6].parentElement.querySelector('.quick-clear').click();
 check('Clear removes only the chosen shortcut',!ui.heldRow&&JSON.parse(localStorage.getItem('tsuventure_quick_slots_v1'))[6]===null);
 closeModal('modal-backpack');
 check('Whispering monolith cannot trigger dialogue',!interactables.some(item=>item.id==='monolith')&&!isUsefulInteraction({id:'monolith',type:'npc'}));

 function id(p){return p.toArray().map(v=>v.toFixed(3)).join(',');}
 const midpoints=new Set(moonRailway.renderedTrackSegments.map(p=>id(p.position)));
 let missing=0,sections=0;
 for(const service of moonRailway.services)for(let i=0;i<service.points.length;i++){
   const a=service.points[i],b=service.points[(i+1)%service.points.length],d=a.distanceTo(b);
   if(d<.001)continue;
   const count=Math.ceil(d/2.05);
   for(let k=0;k<count;k++){sections++;if(!midpoints.has(id(a.clone().lerp(b,(k+.5)/count))))missing++;}
 }
 check('Rendered rail covers each active service segment including loop seams',missing===0,{sections,missing});
 check('Both steel rails are rendered as instanced meshes',moonRailway.group.children.filter(o=>o.name==='Railway_track').some(o=>o.isInstancedMesh));
 const falls=riverRealm.waterMeshes.find(m=>m.name==='Titanic_ThermalWaterfall');
 check('Waterfall uses a curved high-resolution sheet and its animated shader',falls.geometry.attributes.position.count>500&&falls.material.uniforms.kind.value===2);
 check('Bach Khuyet retains limestone material and neighboring layers mask out craters',
    bachKhuyet.terrain.material.name!=='SharedLunarRegolithAndRiverAlluvium'&&ground.geometry.attributes.biomeLimestone.count>0&&
    !lunarSurfaceFinish.sources.includes(bachKhuyet.terrain));
 const [x,y,z]=riverRealm.data.waterfall[1];
 camera.position.set(x+115,y+24,z-100);camera.lookAt(x,y-9,z);
 graphicsQuality.update(1);renderer.render(scene,camera);
 views.waterfall=renderer.domElement.toDataURL();
 check('Waterfall and limestone shaders compile',!renderer.info.programs.some(p=>p.diagnostics?.runnable===false));
 return {checks,views,restartProbe:`JSON.parse(localStorage.getItem('tsuventure_quick_slots_v1'))[0]==='backpack-chocolate'&&JSON.parse(localStorage.getItem('tsuventure_quick_slots_v1'))[6]===null`};
})()
