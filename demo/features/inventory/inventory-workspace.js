/* Slots retain the original detail rows and action handlers. */
window.itemRarity={
 ids:new Set(['solar-flashlight-item','crystal-wings-item','ancient-fragment-inventory','camp-resource-nakat','nakat-inventory','camp-resource-forestHeart','camp-resource-galacticLava','camp-resource-eternalEmber','perpetual-engine','equipment-samurai','equipment-rage','equipment-forest-sword','equipment-lunar-rover','ice-palace-star','backpack-magic-bean','void-fragment-inventory','backpack-sukas','equipment-legendary','equipment-titan','equipment-time-sword','backpack-genie-lamp']),
 recipes:new Set(['samurai','rage','forestSword','lavaSword','lunarRover','crystalWings','legendary','titan','timeSword']),
 isRare(row){return this.ids.has(row.id)||row===window.volcanicValley?.row;},
 mark(row){const rare=this.isRare(row);row.dataset.rarity=rare?'rare':'common';if(rare&&!row.querySelector('.inventory-rarity')){const badge=document.createElement('span');badge.className='inventory-rarity';badge.textContent='✦ Vật phẩm hiếm';row.querySelector('h3')?.after(badge);}return rare;}
};
/* Cooperative initializer: keep gameplay callbacks synchronous. */
async function installInventoryWorkspace(){
    const layout=inventoryLayout,modal=document.getElementById('modal-backpack'),source=layout.grid,card=modal.querySelector('.backpack-card');
    source.className='inventory-source';const workspace=document.createElement('div');workspace.className='inventory-workspace';source.before(workspace);const slots=document.createElement('div');slots.className='inventory-grid';slots.setAttribute('role','listbox');slots.setAttribute('aria-label','Danh sách vật phẩm');workspace.append(slots);const detail=document.createElement('aside');detail.className='inventory-detail';detail.setAttribute('aria-label','Chi tiết vật phẩm');workspace.append(detail);
    const nav=layout.toolbar.querySelector('nav');nav.replaceChildren();let category='items',selected=null,signature='',timer=0;const rows=new Set();
    const quickKey='tsuventure_quick_slots_v1',quickIds=Array(7).fill(null);
    try{const saved=JSON.parse(localStorage.getItem(quickKey)||'[]');for(let i=0;i<7;i++)if(typeof saved[i]==='string')quickIds[i]=saved[i];}catch{}
    const quick=document.createElement('div');quick.className='quick-items';quick.setAttribute('aria-label','Bảy ô dùng nhanh');gameHud.append(quick);
    const quickEditor=document.createElement('section');
    quickEditor.className='quick-editor';
    quickEditor.setAttribute('aria-label','Gán ô dùng nhanh');
    quickEditor.innerHTML='<p>Kéo vật phẩm vào ô 1–7. Có thể chọn vật phẩm rồi bấm ô để gán.</p>';
    workspace.before(quickEditor);
    const editorSlots=document.createElement('div');quickEditor.append(editorSlots);
    const heldHint=document.createElement('p');heldHint.className='quick-held-hint';heldHint.hidden=true;gameHud.append(heldHint);
    let activeQuick=-1;
    const quickRow=i=>quickIds[i]?[...rows].find(row=>row.id===quickIds[i]):null;
    const titleOf=row=>row?.querySelector('h3')?.textContent||'Trống';
    const dragType='application/x-tsuventure-inventory';
    const usable={
        'backpack-chocolate':()=>backpack.consume(),
        'camp-resource-meat':()=>monsterCamps.eat(),
        'camp-resource-cordyceps':()=>progressionLoot.eatCordyceps(),
        'candy-cookie-item':()=>candyProvisions.eat(),
        'supply-elixir':()=>templeSupplies.consume('elixir'),
        'supply-bandage':()=>templeSupplies.consume('bandage'),
        'solar-flashlight-item':()=>solarFlashlight.toggle()
    };
    function equipHeld(row,value){
        if(row===window.volcanicValley?.row)return volcanicValley.setEquipped(value);
        switch(row.id){
        case 'equipment-time-sword':return voidMerchant.equip(value);
        case 'equipment-iron-sword':return gearSystem.equipIron(value);
        case 'equipment-iron-pickaxe':return gearSystem.equipPick(value);
        case 'equipment-forest-sword':return weaponSystem.equip(value);
        case 'solar-flashlight-item':return solarFlashlight.equip(value);
        }
        return null;
    }
    function nativeHeld(row){
        return Boolean(row&&(row===window.volcanicValley?.row||
            ['equipment-time-sword','equipment-iron-sword','equipment-iron-pickaxe','equipment-forest-sword','solar-flashlight-item'].includes(row.id)));
    }
    function canSelect(){
        return gameState.isPlaying&&!gameState.inDialogue&&!document.querySelector('.modal-overlay.active');
    }
    function useQuick(i){
        if(!canSelect()||isAttacking)return false;
        const row=quickRow(i),previous=quickRow(activeQuick);
        if(nativeHeld(previous))equipHeld(previous,false);
        activeQuick=row&&activeQuick!==i?i:-1;
        if(activeQuick>=0&&nativeHeld(row)&&!equipHeld(row,true)){
            activeQuick=-1;showNotification('Vật phẩm chưa sẵn sàng để trang bị.');
        }
        render();renderer.domElement.focus({preventScroll:true});return true;
    }
    function useHeld(){
        const row=quickRow(activeQuick),consume=row&&usable[row.id];
        if(!canSelect()||!consume||moonRailway.aboard||window.lunarRover?.aboard||riverBoat.aboard||
            window.explorationUpdate?.climbing||window.riverRealm?.stunned)return false;
        if(!consume())showNotification('Chưa thể dùng '+titleOf(row)+' lúc này.');
        render();return true;
    }
    function setSlot(i,id){
        if(id!==null&&![...rows].some(row=>row.id===id))return;
        if(activeQuick===i&&quickIds[i]!==id){
            const previous=quickRow(i);if(nativeHeld(previous))equipHeld(previous,false);
            activeQuick=-1;
        }
        quickIds[i]=id;localStorage.setItem(quickKey,JSON.stringify(quickIds));render();
    }
    function slotButton(i){
        const b=document.createElement('button');b.type='button';b.innerHTML='<kbd></kbd><img alt="" hidden><span></span>';
        b.querySelector('kbd').textContent=i+1;return b;
    }
    const quickButtons=quickIds.map((_,i)=>{
        const b=slotButton(i);b.onclick=()=>useQuick(i);quick.append(b);return b;
    });
    const editors=quickIds.map((_,i)=>{
        const cell=document.createElement('div'),b=slotButton(i),clear=document.createElement('button');
        clear.type='button';clear.className='quick-clear';clear.textContent='×';
        clear.setAttribute('aria-label','Xóa vật phẩm ô '+(i+1));
        clear.onclick=()=>setSlot(i,null);
        b.onclick=()=>{if(selected?.id)setSlot(i,selected.id);};
        b.ondragover=event=>{if(event.dataTransfer.types.includes(dragType)){event.preventDefault();event.dataTransfer.dropEffect='copy';}};
        b.ondrop=event=>{event.preventDefault();const id=event.dataTransfer.getData(dragType);if(id)setSlot(i,id);};
        cell.append(b,clear);editorSlots.append(cell);return {b,clear};
    });
    window.addEventListener('keydown',event=>{
        const digit=/^(?:Digit|Numpad)([1-7])$/.exec(event.code);
        if(digit&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.repeat&&
            !event.target?.closest?.('input,textarea,select,[contenteditable]')&&useQuick(Number(digit[1])-1)){
            event.preventDefault();event.stopImmediatePropagation();
        }
    },true);
    const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
    const icons={'equipment-legendary':'legendary_armor','equipment-titan':'titan_armor','camp-resource-cordyceps':'progression/cordyceps','camp-resource-galacticLava':'progression/galactic_lava','camp-resource-eternalEmber':'progression/eternal_ember','equipment-samurai':'progression/samurai_armor','perpetual-engine':'engine','snow-crystal-inventory':'snow_crystal','equipment-iron':'iron_armor','equipment-diving':'diving_suit','equipment-rage':'rage_armor','void-fragment-inventory':'void_fragment','nakat-inventory':'nakat','camp-resource-nakat':'nakat'};
    const blenderIcons={'inventory-wood':'wood','camp-resource-goldCoin':'gold_coin','camp-resource-meat':'meat','camp-resource-uranium':'uranium','camp-resource-iron':'iron','camp-resource-rubber':'rubber','camp-resource-silicon':'silicon','candy-cookie-item':'cookie','solar-flashlight-item':'flashlight','ancient-fragment-inventory':'ancient_fragment','backpack-cavern-exit-map':'exit_map','backpack-magic-bean':'magic_bean','backpack-river-boat':'boat'};
    function icon(row){let kind=row.id==='camp-resource-forestHeart'?'progression/forest_heart':icons[row.id];if(row===window.volcanicValley?.row)kind='blender/lava_relic_sword';const model=blenderIcons[row.id];if(!kind&&!model)return;let image=row.querySelector(':scope > img');if(!image){image=document.createElement('img');const first=row.firstElementChild;if(first&&!first.querySelector('h3'))first.replaceWith(image);else row.prepend(image);}const path=model?'features/inventory/assets/blender/'+model+'.png':'features/inventory/assets/'+kind+(kind==='forest-heart'?'.svg':'.png');if(image.getAttribute('src')!==path)image.src=path;image.alt=row.querySelector('h3')?.textContent||kind;image.classList.toggle('blender-item-icon',!!model);image.decoding='async';}
    function group(row){
        const gear=['backpack-river-boat','solar-flashlight-item','crystal-wings-item'];
        if(row.id==='ancient-fragment-inventory')return 'items';
        return ['equipment','travel'].includes(row.dataset.category)||gear.includes(row.id)||row===window.volcanicValley?.row?'equipment':'items';
    }
    function render(){
        observer.disconnect();for(const row of card.querySelectorAll('.backpack-item')){rows.add(row);itemRarity.mark(row);icon(row);window.giftCode?.renderQuantity(row);}
        const query=normalize(layout.toolbar.querySelector('input').value),visible=[...rows].filter(r=>group(r)===category&&normalize(r.textContent).includes(query)).sort((a,b)=>Number(itemRarity.isRare(b))-Number(itemRarity.isRare(a)));if(!visible.includes(selected))selected=visible[0]||null;
        for(const row of rows){row.hidden=false;if(row!==selected&&row.parentElement!==source)source.append(row);}
        if(selected&&selected.parentElement!==detail)detail.replaceChildren(selected);
        else if(!selected)detail.textContent='Không có vật phẩm phù hợp.';
        function fill(button,i,row){
            const title=titleOf(row),image=button.querySelector('img'),src=row?.querySelector(':scope > img')?.getAttribute('src');
            image.hidden=!src;if(src&&image.getAttribute('src')!==src)image.src=src;
            button.querySelector('span').textContent=title;
            button.title=(i+1)+' · '+title;button.setAttribute('aria-label',button.title);
        }
        quickButtons.forEach((button,i)=>{
            const row=quickRow(i);fill(button,i,row);fill(editors[i].b,i,row);
            editors[i].clear.disabled=!row;
            button.setAttribute('aria-pressed',String(activeQuick===i));
        });
        const held=quickRow(activeQuick),canUse=held&&Object.hasOwn(usable,held.id);
        heldHint.hidden=!canUse;
        heldHint.textContent=canUse?'E · Dùng '+titleOf(held):'';
        for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.category===category));
        const next=category+'|'+query+'|'+visible.map(r=>(r.id||r.querySelector('h3')?.textContent)+'|'+r.querySelector('strong')?.textContent+'|'+(r===selected)).join(';');
        if(next!==signature){signature=next;slots.replaceChildren();for(const row of visible){const b=document.createElement('button');b.type='button';b.className='inventory-slot';b.draggable=Boolean(row.id);b.ondragstart=event=>{event.dataTransfer.setData(dragType,row.id);event.dataTransfer.effectAllowed='copy';};b.dataset.rarity=row.dataset.rarity;if(row.dataset.rarity==='rare'){const badge=document.createElement('small');badge.className='slot-rarity';badge.textContent='✦';badge.setAttribute('aria-label','Rare');b.append(badge);}b.setAttribute('role','option');b.setAttribute('aria-selected',String(row===selected));const title=row.querySelector('h3')?.textContent||'Vật phẩm',image=row.querySelector(':scope > img');b.dataset.itemId=row.id;b.title=title;b.setAttribute('aria-label',title+' · '+(row.querySelector('strong')?.textContent||''));if(image){const i=image.cloneNode();i.alt='';i.draggable=false;b.append(i);}else{const symbol=document.createElement('div');symbol.textContent=row.querySelector('.camp-item-icon')?.textContent||'✦';symbol.style.fontSize='30px';b.append(symbol);}const label=document.createElement('span');label.textContent=title;b.append(label);const qty=document.createElement('b');qty.textContent=(row.querySelector('strong')?.textContent||'').match(/(?:Số lượng:|Đang có:)?\s*(\d+)/)?.[1]||(row.querySelector('strong')?.textContent||'');if(qty.textContent.length>13)qty.textContent=/trang bị/i.test(qty.textContent)?'✓':/sở hữu|chế tạo/i.test(qty.textContent)?'◆':'';b.append(qty);b.onclick=()=>{selected=row;render();};slots.append(b);}}
        observer.observe(source,{childList:true,subtree:true,characterData:true});observer.observe(detail,{childList:true,subtree:true,characterData:true});
    }
    const observer=new MutationObserver(()=>{if(timer)return;timer=requestAnimationFrame(()=>{timer=0;render();});});
    for(const [id,label] of [['items','Vật phẩm'],['equipment','Trang bị']]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();const b=document.createElement('button');b.type='button';b.dataset.category=id;b.textContent=label;b.onclick=()=>{category=id;selected=null;render();};nav.append(b);}
    layout.toolbar.querySelector('input').oninput=render;layout.render=render;new MutationObserver(()=>{if(modal.classList.contains('active'))render();}).observe(modal,{attributes:true,attributeFilter:['class']});
    window.inventoryWorkspace={source,slots,detail,quick,quickEditor,useQuick,useHeld,render,get heldRow(){return quickRow(activeQuick);},get displayHeld(){const row=quickRow(activeQuick);return row&&!nativeHeld(row)?row:null;},get category(){return category;},select(row){category=group(row);selected=row;render();}};render();
}
