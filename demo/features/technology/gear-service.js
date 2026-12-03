/* Persisted wear for repairable armor and weapons. */
async function installGearService(){
 const key='tsuventure_gear_condition_v1';let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}
 const maxima={timeSword:3500,legendary:3500,titan:3500,iron:3500,ironSword:1000,rage:3500,samurai:3500,lavaSword:3500,forestSword:3500,wings:5000,pickaxe:1000},names={timeSword:"Thanh Kiếm Thời Gian",legendary:'Giáp Huyền Thoại',titan:'Giáp Titan',iron:'Giáp sắt',ironSword:'Thanh Kiếm Sắt',rage:'Giáp cuồng nộ',samurai:'Giáp Samurai',lavaSword:'Thanh Gươm Dung Nham',forestSword:'Thanh Kiếm Rừng Sâu',wings:'Đôi Cánh Pha Lê',pickaxe:'Cuốc Sắt'},durability={},pending=[];
 const common=new Set(['iron','ironSword','pickaxe']),spares={ironSword:0,pickaxe:0};
 for(const id of Object.keys(spares))if(Number.isSafeInteger(saved.spares?.[id]))spares[id]=Math.max(0,Math.min(9998,saved.spares[id]));
 let ironOwned=saved.ironOwned===true,ironEquipped=ironOwned&&saved.ironEquipped===true;
 let pickOwned=saved.pickOwned===true,pickEquipped=pickOwned&&!ironEquipped&&saved.pickEquipped===true;
 function owned(id){return id==='timeSword'?Boolean(window.voidMerchant?.owned):id==='wings'?crystalWings.owned:id==='pickaxe'?pickOwned:id==='ironSword'?ironOwned:id==='lavaSword'?volcanicValley.owned:id==='forestSword'?weaponSystem.owned:technologyCraft.state[id+'Owned'];}
 for(const [id,max]of Object.entries(maxima)){
     const n=saved.durability?.[id];
     if(Number.isFinite(n)){
         const scale=id==='iron'&&saved.version!==2?max/1000:1;
         durability[id]=THREE.MathUtils.clamp(n*scale,0,max);
     }else if(owned(id))durability[id]=max;
 }
 const save=()=>localStorage.setItem(key,JSON.stringify({version:2,durability,ironOwned,ironEquipped,pickOwned,pickEquipped,spares}));
 const broken=id=>owned(id)&&durability[id]===0;
 function reset(id){if(!maxima[id])return false;durability[id]=maxima[id];save();technologyCraft.syncArmor();render();return true;}
 const pickModel=buildHeldSword(buildCollectionModel('iron_pickaxe',false),'EquippedIronPickaxe',.17,.80,.46);
 const ironModel=buildHeldSword(createTreasuryModel('iron_sword'),'EquippedIronSword',.25,.86,.185);
 const ironRow=document.createElement('article');ironRow.id='equipment-iron-sword';ironRow.className='backpack-item';ironRow.dataset.category='equipment';ironRow.innerHTML='<img src="features/inventory/assets/progression/iron_sword.png" alt="Thanh Kiếm Sắt"><div><h3>Thanh Kiếm Sắt</h3><p>80 sát thương cơ bản · Độ bền 1000 · Bị hủy khi hết độ bền.</p><strong></strong><button type="button">Trang bị</button></div>';inventoryLayout.grid.append(ironRow);
 function equipIron(value){if(value&&(!ironOwned||broken('ironSword')||!gameState.isPlaying))return false;ironEquipped=!!value;if(value){pickEquipped=false;window.voidMerchant?.equip(false);weaponSystem.equip(false);volcanicValley.setEquipped(false);}save();render();return true;}ironRow.querySelector('button').onclick=()=>equipIron(!ironEquipped);
 const pickRow=document.createElement('article');pickRow.id='equipment-iron-pickaxe';pickRow.className='backpack-item';pickRow.dataset.category='equipment';
 pickRow.innerHTML='<img src="features/inventory/assets/progression/iron_pickaxe.png" alt=""><div><h3>Cuốc Sắt</h3><p>Đào nhanh hơn gần 5 lần · Độ bền 1000 · Hao 5 mỗi mạch.</p><strong></strong><button type="button">Trang bị</button></div>';
 inventoryLayout.grid.append(pickRow);
 function equipPick(value){
     if(value&&(!pickOwned||broken('pickaxe')||!gameState.isPlaying))return false;
     pickEquipped=Boolean(value);
     if(value){ironEquipped=false;window.voidMerchant?.equip(false);weaponSystem.equip(false);volcanicValley.setEquipped(false);}
     save();render();return true;
 }
 pickRow.querySelector('button').onclick=()=>equipPick(!pickEquipped);
 function breakItem(id,notify=true){
     if(id==='ironSword'||id==='pickaxe'){
         const reserve=spares[id]>0;
         if(reserve){spares[id]--;durability[id]=maxima[id];}
         else if(id==='ironSword')ironOwned=ironEquipped=false;
         else pickOwned=pickEquipped=false;
     }else if(id==='iron'){
         if(technologyCraft.consumeIron())durability[id]=maxima[id];
     }else if(id==='timeSword')window.voidMerchant?.equip(false);
     else if(id==='wings')crystalWings.equip(false);
     else if(id==='lavaSword')volcanicValley.breakWeapon();
     else if(id==='forestSword')weaponSystem.breakWeapon();
     else technologyCraft.breakEquipment(id);
     technologyCraft.syncArmor();
     if(id==='iron')technologyCraft.render();
     if(notify)showNotification(durability[id]>0?'Đã dùng bản dự phòng · '+names[id]:
         names[id]+(common.has(id)?' đã bị hủy.':' đã hỏng · Mang đến bàn sửa chữa.'));
 }
 function wear(id,amount){
     if(!owned(id)||!Number.isFinite(amount)||amount<=0)return false;
     const previous=durability[id]??maxima[id];
     if(previous===0)return false;
     const cost=amount*.5;
     durability[id]=previous-cost<1e-8?0:previous-cost;
     if(durability[id]===0)breakItem(id);
     else if(technologyCraft.equippedArmor()===id)technologyCraft.syncArmor();
     save();render();return true;
 }
 function remainingFraction(id){return id?(durability[id]??maxima[id])/maxima[id]:0;}
 function absorbArmor(amount){
     const id=technologyCraft.equippedArmor();
     if(!id||amount<=0)return 0;
     const pool=technologyCraft.armorPools[id];
     const absorbed=Math.min(amount,pool*remainingFraction(id));
     wear(id,absorbed*maxima[id]/pool);
     return absorbed;
 }
 function weaponHit(damage){const id=window.voidMerchant?.equipped?'timeSword':weaponSystem.equipped?'forestSword':volcanicValley.equipped?'lavaSword':ironEquipped?'ironSword':null;if(id&&Number.isFinite(damage)&&damage>0)pending.push({id,amount:Math.max(1,Math.ceil(damage*.1))});}
 function fallDamage(amount){return technologyCraft.equippedArmor()==='samurai'&&!broken('samurai')?Math.round(amount*.2):amount;}
 const repairRoot=new THREE.Group();
 repairRoot.name='TechnologyRepairStation';
 repairRoot.position.copy(technologyBase.center).add(new THREE.Vector3(38,0,-25));
 technologyBase.group.add(repairRoot);
 const steel=new THREE.MeshStandardMaterial({color:0x687d92,metalness:.56,roughness:.38});
 const shell=new THREE.MeshStandardMaterial({color:0x202b3a,metalness:.33,roughness:.49});
 const white=new THREE.MeshStandardMaterial({color:0xa6b9c7,metalness:.34,roughness:.36});
 const glass=new THREE.MeshStandardMaterial({color:0x54c3e4,opacity:.19,transparent:true,depthWrite:false,roughness:.13});
 const light=new THREE.MeshBasicMaterial({color:0x6bf3e2}),amber=new THREE.MeshBasicMaterial({color:0xffb75e});
 function part(name,geometry,material,x,y,z,parent=repairRoot){
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=name;mesh.position.set(x,y,z);parent.add(mesh);return mesh;
 }
 function box(name,w,h,d,x,y,z,material=shell,parent=repairRoot){
  return part(name,new THREE.BoxGeometry(w,h,d),material,x,y,z,parent);
 }
 box('RepairPlinth',9.9,.29,3.65,0,.15,0,steel);
 box('RepairWorktop',9.8,.22,3.45,0,1.82,0,white);
 box('RepairSpine',9.25,.80,.44,0,2.2,-1.48,steel);
 box('RepairFrontLED',9.1,.044,.05,0,1.86,1.745,light);
 for(const x of [-3.4,3.4]){
  box('RepairCabinet',2.58,1.46,3.2,x,.95,0);
  for(const y of [.55,1.00,1.43]){
   box('RepairDrawer',2.24,.34,.15,x,y,1.62,steel);
   box('RepairDrawerGrip',.64,.05,.10,x,y+.015,1.735,white);
   box('RepairIndicator',.13,.048,.04,x+.81,y,1.71,y<.8?amber:light);
  }
 }
 box('RepairGantryCanopy',4.42,.30,2.3,0,4.48,-.28,steel);
 box('RepairTaskLight',4.06,.055,.10,0,4.31,.72,light);
 for(const x of [-2.08,2.08]){
  box('RepairGantryColumn',.24,2.58,.36,x,3.16,-1.29,white);
  box('RepairGuideStrip',.065,2.04,.046,x,3.21,-1.08,light);
  box('RepairShield',.07,1.56,1.90,x,2.89,-.20,glass);
 }
 box('RepairGantryRail',3.96,.16,.25,0,4.09,-.73,white);
 const scanner=new THREE.Group();scanner.name='RepairScanner';scanner.position.set(0,4.08,-.73);repairRoot.add(scanner);
 box('RepairScanCarriage',.47,.28,.39,0,0,0,steel,scanner);
 box('RepairProbe',.15,.68,.20,0,-.41,0,white,scanner);
 box('RepairProbeLight',.25,.085,.23,0,-.79,0,light,scanner);
 part('RepairTurntable',new THREE.CylinderGeometry(1.21,1.35,.22,32),shell,0,1.99,0);
 part('RepairClampPlate',new THREE.CylinderGeometry(.95,.95,.08,32),steel,0,2.13,0);
 const ring=part('RepairScanRing',new THREE.TorusGeometry(1.03,.033,8,40),light,0,2.18,0);
 ring.rotation.x=-Math.PI/2;
 for(const x of [-.79,.79])box('RepairClamp',.27,.19,.58,x,2.25,0,white);
 box('RepairConsoleBack',2.36,1.29,.26,-3.61,2.95,-.96,steel);
 box('RepairPartsShelf',1.97,.13,1.0,3.55,2.02,-.73,steel);
 for(const [i,x] of [2.96,3.55,4.14].entries()){
  box('RepairSpareCell',.45,.61,.52,x,2.40,-.80,white);
  box('RepairCellIndicator',.28,.058,.035,x,2.47,-.52,i===1?amber:light);
 }
 const display=document.createElement('canvas');display.width=512;display.height=256;
 const ctx=display.getContext('2d');
 ctx.fillStyle='#081722';ctx.fillRect(0,0,512,256);
 ctx.fillStyle='#12343e';ctx.fillRect(0,0,512,39);
 ctx.fillStyle='#a7f6e7';ctx.font='bold 19px monospace';ctx.fillText('TSU / MAINTENANCE',20,27);
 ctx.strokeStyle='#255361';
 for(let i=0;i<6;i++){ctx.beginPath();ctx.moveTo(20,64+27*i);ctx.lineTo(490,64+27*i);ctx.stroke();}
 ctx.fillStyle='#5bd9d4';ctx.fillText('SCAN',20,89);ctx.fillText('CALIBRATE',20,129);ctx.fillText('SYSTEM READY',20,227);
 for(const [i,w] of [168,217,193].entries())ctx.fillRect(270,74+40*i,w,9);
 part('RepairDiagnosticDisplay',new THREE.PlaneGeometry(2.16,1.08),
  new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(display)}),-3.61,2.95,-.822);
 addBoxCollider(repairRoot.position.x,repairRoot.position.z,9.9,3.65,repairRoot.position.y,repairRoot.position.y+1.93,false);
 colliders.at(-1).name='technology-repair-bench';
 const repairItem={id:'technology_repair_bench',type:'technology_repair',pos:repairRoot.position.clone().add(new THREE.Vector3(0,0,6)),radius:5,prompt:'E · Mở bàn sửa chữa'};interactables.push(repairItem);
 const modal=document.createElement('div');modal.id='modal-gear-repair';modal.className='modal-overlay';
 modal.innerHTML='<section class="modal-content workshop-panel repair-panel"><header><h2>Bàn Sửa Chữa</h2><p>Chọn trang bị và mức độ bền muốn phục hồi.</p></header><div class="repair-list"></div><button type="button" class="close-repair">Đóng</button></section>';
 document.body.append(modal);modal.querySelector('.close-repair').onclick=()=>closeModal(modal.id);
 const images={timeSword:"blender/time_relic_sword.png",legendary:'legendary_armor.png',titan:'titan_armor.png',wings:'crystal_wings.png',rage:'rage_armor.png',samurai:'progression/samurai_armor.png',lavaSword:'blender/lava_relic_sword.png',forestSword:'blender/forest_relic_sword.png'},repairCards={};
 function quote(id,steps=10){
     if(!maxima[id]||common.has(id)||!owned(id))return null;
     steps=Number(steps);if(!Number.isInteger(steps)||steps<1||steps>10)return null;
     const missing=maxima[id]-(durability[id]??maxima[id]),gain=Math.min(missing,maxima[id]*steps/10);
     const units=Math.ceil(gain/(maxima[id]/10)-1e-10);
     return {missing,gain,steps,iron:id==='wings'?0:units*10,krystal:id==='wings'?units*10:0,goldCoin:units*5};
 }
 function canAfford(q){return monsterCamps.stock.iron>=q.iron&&(window.undergroundNetwork?.oreStock.krystal??0)>=q.krystal&&monsterCamps.stock.goldCoin>=q.goldCoin;}
 function nearRepair(){return gameState.isPlaying&&!gameState.inDialogue&&modal.classList.contains('active')&&playerGroup.position.distanceTo(repairItem.pos)<=repairItem.radius;}
 function repair(id,steps=10){const q=quote(id,steps);if(!q||!q.missing||!nearRepair()||!canAfford(q))return false;if(q.krystal&&!undergroundNetwork.spendOre('krystal',q.krystal))return false;monsterCamps.stock.iron-=q.iron;monsterCamps.stock.goldCoin-=q.goldCoin;monsterCamps.save();monsterCamps.render();durability[id]=Math.min(maxima[id],durability[id]+q.gain);save();technologyCraft.syncArmor();technologyCraft.render();crystalWings.render();render();showNotification('Đã sửa '+names[id]+' · '+Math.ceil(durability[id])+'/'+maxima[id]);return true;}
 for(const [id,image]of Object.entries(images)){const card=document.createElement('article');card.className='repair-card';card.dataset.rarity='rare';card.dataset.gear=id;card.innerHTML='<img alt="" src="features/inventory/assets/'+image+'"><div><h3>'+names[id]+'</h3><progress max="1" aria-label="Độ bền"></progress><p></p><button type="button">Sửa chữa</button></div>';const select=document.createElement('select');select.setAttribute('aria-label','Phần trăm độ bền cần sửa');for(let n=1;n<=10;n++){const o=document.createElement('option');o.value=n;o.textContent=(n*10)+'% · '+(n*10)+(id==='wings'?' Krystal + ':' sắt + ')+(n*5)+' xu';select.append(o);}card.querySelector('button').before(select);select.onchange=render;card.querySelector('button').onclick=()=>repair(id,Number(select.value));modal.querySelector('.repair-list').append(card);repairCards[id]=card;}
 const gearRows=()=>({timeSword:window.voidMerchant?.row,legendary:technologyCraft.rows.legendary,titan:technologyCraft.rows.titan,iron:technologyCraft.rows.iron,rage:technologyCraft.rows.rage,samurai:technologyCraft.rows.samurai,lavaSword:volcanicValley.row,forestSword:weaponSystem.row,ironSword:ironRow,pickaxe:pickRow,wings:crystalWings.row});
 function render(){
  for(const [id,row,equipped] of [['ironSword',ironRow,ironEquipped],['pickaxe',pickRow,pickEquipped]]){
   row.querySelector('strong').textContent=owned(id)?'Số lượng: '+(1+spares[id])+(equipped?' · Đang trang bị':''):'Chưa chế tạo';
   const button=row.querySelector('button');button.disabled=!owned(id)||broken(id)||!gameState.isPlaying;
   button.textContent=equipped?'Tháo trang bị':'Trang bị';
  }
  for(const [id,row] of Object.entries(gearRows())){
   if(!row)continue;
   let text=row.querySelector('.gear-condition');
   if(!text){text=document.createElement('p');text.className='gear-condition';row.append(text);}
   const value=durability[id]??maxima[id],label=!owned(id)?(durability[id]===0?'Đã hỏng và bị hủy':'Chưa sở hữu'):
       value===0?'Đã hỏng · Cần sửa chữa':'Độ bền: '+Math.ceil(value)+' / '+maxima[id];
   if(text.textContent!==label)text.textContent=label;
   text.classList.toggle('is-broken',broken(id));
   if(broken(id))row.querySelector('button').disabled=true;
  }
  for(const [id,card] of Object.entries(repairCards)){
   const q=quote(id,Number(card.querySelector('select').value)),p=card.querySelector('p');
   const cost=q&&(id==='wings'?q.krystal+' Krystal':q.iron+' sắt')+' + '+(q?.goldCoin??0)+' xu vàng';
   const label=!q?'Chưa sở hữu':!q.missing?'Độ bền đầy đủ':(broken(id)?'Đã hỏng · ':'')+Math.ceil(durability[id]??maxima[id])+'/'+maxima[id]+' · '+cost;
   if(p.textContent!==label)p.textContent=label;
   card.querySelector('progress').value=q?(durability[id]??maxima[id])/maxima[id]:0;
   card.querySelector('button').disabled=!q||!q.missing||!nearRepair()||!canAfford(q);
  }
 }
 const recipes={
  ironSword:{cost:{iron:40},image:'progression/iron_sword.png',description:'80 sát thương · Độ bền 1000.'},
  pickaxe:{cost:{iron:40},image:'progression/iron_pickaxe.png',description:'Đào nhanh hơn gần 5 lần · Độ bền 1000.'},
  lavaSword:{cost:{galacticLava:1,iron:120},image:'blender/lava_relic_sword.png',description:'Sát thương cao · Đòn trúng thứ hai liên tiếp +10% · Độ bền 3500.'}
 };
 function canCraft(id){
  const recipe=recipes[id];
  return Boolean(recipe&&gameState.isPlaying&&!gameState.inDialogue&&riverBoat.modal.classList.contains('active')&&
    playerGroup.position.distanceTo(technologyBase.bench.pos)<=technologyBase.bench.radius&&
    (!owned(id)||(common.has(id)&&spares[id]<9998))&&Object.entries(recipe.cost).every(([k,n])=>monsterCamps.stock[k]>=n));
 }
 function craftWeapon(id){
  if(!canCraft(id))return false;
  for(const [k,n] of Object.entries(recipes[id].cost))monsterCamps.stock[k]-=n;
  monsterCamps.save();monsterCamps.render();
  if(owned(id)){spares[id]++;save();}
  else if(id==='ironSword'){ironOwned=true;reset(id);equipIron(true);}
  else if(id==='pickaxe'){pickOwned=true;reset(id);equipPick(true);}
  else{volcanicValley.grant();reset(id);volcanicValley.setEquipped(true);}
  workshopUI.render();inventoryLayout.render();showNotification('Đã chế tạo '+names[id]);return true;
 }
 for(const [id,{cost,image,description}] of Object.entries(recipes)){
  const card=document.createElement('article');
  card.innerHTML='<h3>'+names[id]+'</h3><p>'+description+'</p><p class="recipe-stock"></p><button type="button">Chế tạo</button>';
  card.querySelector('button').onclick=()=>craftWeapon(id);
  workshopUI.addRecipe({id,name:names[id],cost,image,card,render(){
   card.querySelector('.recipe-stock').textContent=Object.entries(cost).map(([k,n])=>(k==='iron'?'Sắt':'Dung Nham Thiên Hà')+': '+monsterCamps.stock[k]+' / '+n).join(' · ');
   card.querySelector('button').disabled=!canCraft(id);
  }});
 }
 let scanTime=0;
 function update(dt){
  for(const {id,amount}of pending.splice(0))wear(id,amount);
  for(const id of Object.keys(maxima))if(owned(id)&&durability[id]===undefined){durability[id]=maxima[id];save();}
  if(gameState.isPlaying&&playerGroup.position.distanceToSquared(repairRoot.position)<35**2){
   scanTime+=dt;scanner.position.x=Math.sin(scanTime*1.7)*1.32;
  }
  if(modal.classList.contains('active'))render();
 }
 window.gearSystem={maxima,names,durability,ironModel,ironRow,pickModel,pickRow,repairItem,repairRoot,modal,quote,repair,broken,reset,wear,remainingFraction,absorbArmor,weaponHit,fallDamage,craftWeapon,equipIron,equipPick,unequipPick(){if(pickEquipped)equipPick(false);},unequipIron(){if(ironEquipped)equipIron(false);},grantIron(){ironOwned=true;reset('ironSword');},
  grantCommon(count){
   if(!ironOwned)durability.ironSword=maxima.ironSword;
   if(!pickOwned)durability.pickaxe=maxima.pickaxe;
   ironOwned=pickOwned=true;
   for(const id of ['ironSword','pickaxe'])spares[id]=Math.max(spares[id],count-1);
   save();render();
  },render,update,interact(item){if(item!==repairItem)return false;if(playerGroup.position.distanceTo(item.pos)>item.radius)return false;openModal(modal.id);render();return true;},get pickOwned(){return pickOwned;},get pickEquipped(){return pickEquipped;},get ironOwned(){return ironOwned;},get ironEquipped(){return ironEquipped;}};
 if(ironEquipped){weaponSystem.equip(false);volcanicValley.setEquipped(false);}
 for(const id of Object.keys(maxima))if(broken(id))breakItem(id,false);technologyCraft.syncArmor();save();render();
 new MutationObserver(render).observe(document.getElementById('modal-backpack'),{attributes:true,attributeFilter:['class']});
}
