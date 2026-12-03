/* Complete creature reference; encounters and victories remain a saved journal. */
/* Cooperative initializer: keep gameplay callbacks synchronous. */
async function installFieldGuide(){
    const storageKey='tsuventure_field_guide_v1',catalog=[];
    catalog.push({id:'cave_bat',type:'wildlife',name:'Dơi Hang Đá',description:'Dơi nhỏ có tai nhọn, cánh màng khía và răng nanh. Bay thành đàn trong mạng hang mỏ sâu; sinh vật cảnh quan không gây sát thương.',detail:()=> 'Sinh vật hang động · Bay theo đàn · Model Blender'});
    for(const [index,spec] of ARENA_LEVELS.entries()){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id:spec.id,type:'monsters',name:spec.name,description:spec.description,detail:()=>spec.hp.toLocaleString()+' HP · '+(index===4?'MAX':'LV '+(index+1))+' · '+spec.skill+' · Huân Chương '+(index+1)});}
    catalog.push({id:'lunar_resident',type:'npcs',name:'Cư dân Nguyệt Sơn',icon:'🏘',description:'Những cư dân hiền lành sống trong các làng bậc thềm dọc hai sống núi phía tây. Làm vườn, bán tinh thạch và đi lại quanh giếng làng. Đến gần để tự ghi nhận vào thư viện.',detail:()=> westernHighlands.villages.length+' làng · '+westernHighlands.residents.length+' cư dân'});
    catalog.push({id:'candy_cavity',type:'monsters',name:'Chúa Sâu Răng',icon:'🍭',description:'Kẹo mút khổng lồ bị nguyền rủa trong Vương Quốc Bánh Kẹo. Truy đuổi và thôi miên người chơi. Rời vòng tím trước khi phép hoàn tất.',detail:()=> '10.000 HP · Thôi miên 2,5 giây +24 sát thương · Báo trước 1,8 giây.'});
    for(const [kind,name] of [['elephant','Voi'],['chicken','Gà'],['buffalo','Trâu']]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id:'roaming_'+kind,type:'wildlife',name,description:'Sinh vật hiền lành đi lại trên đất khô, tránh công trình, nước và đường tàu.'});}
    catalog.push({id:'wise_sphinx',type:'monsters',name:'Nhân Sư Anh Minh',icon:'🦁',description:'Người canh giữ khổng lồ biết tuần tra, truy đuổi và giáng địa chấn. Rời vòng đỏ trong 2 giây để tránh hóa đá; vách kim tự tháp che chắn đòn phép.',detail:()=> '12.000 HP · Di chuyển 5,5 m/s khi truy đuổi · Hóa đá 4 giây + 65 sát thương · Địa chấn 90 sát thương, báo trước 1,25 giây.'});
    catalog.push({id:'pyramid_cobra',type:'monsters',name:'Rắn Hổ Mang Cổ Mộ',icon:'🐍',description:'Ẩn trong những ngã rẽ mê cung. Bò theo hành lang, dựng đầu báo trước khi cắn. Nọc độc rút máu trong 8 giây.',detail:()=> '360 HP · Cắn 16 · Độc 4 máu/giây trong 8 giây · Báo trước 0,65 giây.'});
    catalog.push({id:'pyramid_spider',type:'monsters',name:'Nhện Độc Cổ Mộ',icon:'🕷',description:'Săn người trong mê cung bằng tám chân. Tường chặn tầm nhìn và đòn cắn; lùi khỏi vòng cảnh báo để tránh nọc độc.',detail:()=> '220 HP · Cắn 10 · Độc 3 máu/giây trong 6 giây · Báo trước 0,65 giây.'});
    const text=(vi,en)=>({vi,en}),lang=()=>window.tsuventureSettings?.language||'vi';
    const tr=value=>typeof value==='object'?(value[lang()]??value.en??value.vi):(window.tsuventureSettings?.translate(value)||value);
    for(const model of LAKE_MONSTER_DATA.models){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id:model.id,type:'monsters',name:model.name,icon:model.id==='ness'?'🐉':'🐊',
        description:model.id==='ness'?text('Cổ dài, da bọc giáp và hàm răng nhọn. Tuần tra rồi ngụp xuống vực thủy ngân. Chỉ săn người đang ở trong nước.','A plated, long-necked predator with needle teeth. Patrols and dives into the mercury abyss. Only hunts players in water.'):text('Cá sấu khổng lồ với gai vũ trụ và hàm lớn. Bơi ngầm và truy đuổi người ở dưới nước. Bờ và cầu đá là nơi tránh đòn.','A colossal crocodile with cosmic spines and enormous jaws. Swims below and pursues swimmers. The shore and stone bridge are safe.'),
        detail:()=>`${model.maxHealth} HP · ${model.detect} m · `+tr(text('Tầm phát hiện','Detection range'))});}
    catalog.push({id:'forest_guardian',type:'monsters',name:text('Thần Rừng','Forest Guardian'),description:text('Quái vật vỏ cây ngụy trang giữa Rừng Nguyên Sinh. Thức tỉnh khi có người đến gần và trở lại dạng cây khi họ rời xa.','A bark giant disguised among the trees of the Primordial Forest. Awakens near intruders and returns to tree form when they leave.'),detail:()=> '10000 HP'});
    for(const [kind,vi,en] of [['frog','Ếch rừng','Forest frog'],['rabbit','Thỏ rừng','Forest rabbit'],['pig','Heo rừng hiền','Peaceful forest pig'],['horse','Ngựa rừng','Forest horse']]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id:'wildlife_'+kind,type:'wildlife',name:text(vi,en),description:text('Sinh vật hiền lành sống trong Rừng Nguyên Sinh, đi quanh những khoảng trống giữa cây.','A harmless inhabitant of the Primordial Forest, wandering between the trees.')});}
    landmarksData.forEach((landmark,index)=>{
        if(landmark.retired||landmark.hidden)return;
        const railway=landmark.id?.startsWith('railway_');
        const id=window.whiteSea?.landmarks.includes(landmark)?'place_'+landmark.id:'place_'+index;
        catalog.push({id,type:'places',name:landmark.name,icon:landmark.icon,landmark,
            description:landmark.guide??(railway?text('Ga của tuyến Nguyệt Hành. Chọn chiều ở sân ga rồi gọi tàu.','A Moon Railway station. Choose a direction from the platform and request a stop.'):
                text('Địa điểm khám phá trên thế giới mặt trăng.','A destination in the moonlit realm.')),
            detail:()=>`X ${Math.round(landmark.x)} m · Z ${Math.round(landmark.z)} m`});
    });
    catalog.push({id:'swamp_crocodile',type:'monsters',icon:'🐊',name:text('Cá Sấu Đầm Lầy','Swamp Crocodile'),description:text('Cá sấu hung bạo với giáp vảy, hàm dài và răng nanh, sinh sống dưới rễ đước của Phế Tích Triều Mặn.','A savage armored crocodile with long jaws and fangs, living beneath the prop roots of the drowned sanctuary.'),detail:()=>tr(text('10.000 HP · Ngoạm lao: 48 sát thương · Báo trước 1,15 giây. Rời vòng cam; bơi tới phế tích để lên bờ. Cá sấu ngụp lặn trong hồ sâu.','10,000 HP · Lunge bite: 48 damage · 1.15-second warning. Leave the orange circle; swim to the sanctuary landing. Dives in deep water.'))});
    for(const [kind,vi,en,dvi,den] of [
        ['fish','Cá Đầm Lầy','Swamp fish','Cá bơi thành đàn dưới làn nước đục của Rừng Ngập Mặn.','Fish swimming in schools beneath the murky mangrove waters.'],
        ['turtle','Rùa Đầm Lầy','Swamp turtle','Rùa bơi và lặn giữa rễ đước, từ mặt nước xuống lòng hồ.','Turtles swimming and diving among mangrove roots.'],
        ['crab','Cua Đầm Lầy','Swamp crab','Cua bò trên đáy bùn sâu bên dưới những rễ đước.','Crabs crawling across the muddy bottom beneath mangrove roots.'],
        ['lotus','Lá Sen Đầm Lầy','Swamp lotus leaves','Lá sen nổi trên mặt hồ mặn, lay động theo làn nước; không thể đứng lên lá.','Lotus leaves floating on the brackish lake; they cannot support the player.'],
        ['lotusFlower','Hoa Sen Đầm Lầy','Swamp lotus flower','Hoa sen nở giữa những cụm lá nổi ở Phế Tích Triều Mặn.','Lotus flowers blooming among floating leaves at the drowned sanctuary.']
    ]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id:'swamp_'+kind,type:'wildlife',name:text(vi,en),description:text(dvi,den)});}
    const additions=[
        ['space_sabertooth','monsters','Hổ Răng Kiếm Không Gian','Space sabertooth','Ẩn mình và di chuyển giữa các sườn Núi Bạch Khuyết.','Roams hidden among the slopes of Mount Bach Khuyet.','3600 HP · Cắn thường: 18 · Cắn xé: 40 + chảy máu 4/giây trong 8 giây. Né vòng hồng trước khi hổ vồ.','3600 HP · Bite: 18 · Rend: 40 + bleeding for 4/sec over 8 seconds. Dodge the pink warning circle.'],
        ['speed_wolf','monsters','Sói Tốc Độ','Speed wolf','Thú săn mồi di chuyển khắp núi Nguyệt Tuyền, từ chân núi theo đường mòn lên rừng anh đào và suối nóng.','A predator roaming Moonwell Mountain, following the trail between its foothills, cherry groves, and summit hot spring.','2400 HP · Cắn thường: 16 · Vồ cắn: 36 và choáng 1,4 giây. Né khỏi hướng lao đã báo trước.','2400 HP · Bite: 16 · Rush bite: 36 and a 1.4-second stun. Dodge its telegraphed charge.'],
        ['forest_sapling','monsters','Sinh Linh Cây Cối','Summoned sapling','Sinh linh do Thần Rừng triệu hồi từ lòng đất tại Rừng Nguyên Sinh.','A plant spirit summoned from the ground by the Forest Guardian.','1000 HP · Chỉ đánh thường: 48 · Trồi lên 1,4 giây · 30% rơi 1 xu vàng khi bị hạ.','1000 HP · Attack: 48 · Emerges over 1.4 seconds, pursues intruders, and expires after 120 seconds.'],
        ['red_rumped_monkey','wildlife','Khỉ Đít Đỏ','Red-rumped monkey','Sinh vật hiền lành sống trên bờ khô quanh Suối Nước Nóng Nguyệt Tuyền.','A harmless monkey living on the dry banks of Moonwell Hot Spring.'],
        ['river_fish_0','wildlife','Cá Nguyệt Kim','Moon goldfish','Cá ánh vàng bơi theo đàn trong các nhánh sông và suối nóng.','Golden fish schooling in the river branches and hot spring.'],
        ['river_fish_1','wildlife','Cá Vảy Lam','Blue-scale fish','Cá vảy xanh sinh sống dưới dòng sông dẫn đến Hồ Thủy Ngân.','Blue fish inhabiting the river flowing into Mercury Lake.'],
        ['river_fish_2','wildlife','Cá Vảy Hồng','Rose-scale fish','Cá màu hồng sống xen giữa các đàn cá và thực vật thủy sinh.','Rose-colored fish swimming among other schools and aquatic plants.'],
        ['river_kelp','wildlife','Tảo Bẹ Nguyệt Tuyền','Moonwell kelp','Những dải tảo lay động dưới đáy sông, tạo nơi trú cho các đàn cá.','Swaying kelp on the riverbed provides shelter for schools of fish.'],
        ['thermal_coral','wildlife','San Hô Suối Nóng','Thermal coral','Sinh vật san hô kỳ ảo phát triển dưới làn nước của vùng Nguyệt Tuyền.','Fantastical coral growing beneath the waters of the Moonwell region.']
    ];
    for(const [id,type,vi,en,dvi,den,skillVi,skillEn] of additions){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id,type,name:text(vi,en),description:text(dvi,den),...(skillVi?{detail:()=>tr(text(skillVi,skillEn))}:{})});}
    for(const [kind,vi,en] of [['stump','Sinh Linh Gốc Cây','Hollow stump spirit'],['thorn','Sinh Linh Gai Rễ','Thornroot spirit'],['mushroom','Sinh Linh Nấm Tím','Violet mushroom spirit']]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(CREATURE_STUDIO_DATA.models['sapling_'+kind])catalog.push({id:'forest_sapling_'+kind,type:'monsters',name:text(vi,en),description:text('Một dáng Sinh Linh Cây Cối do Thần Rừng triệu hồi. Có rễ móng, mắt cam và các chi tiết gỗ, lá hoặc nấm riêng.','A distinct woodland spirit summoned by the Forest Guardian, with root claws, ember eyes and its own bark, leaves or mushrooms.'),detail:()=>tr(text('1000 HP · Chỉ đánh thường: 48 · Trồi lên 1,4 giây · 30% rơi 1 xu vàng khi bị hạ.','1000 HP · Attack: 48 · Emerges over 1.4 seconds · Lasts 120 seconds.'))});}
    const skills={
        ness:text('Đánh thường: 38 · Cầu năng lượng: 78, báo trước 1,4 giây. Né sang bên hoặc lên cầu, bờ hồ.','Basic attack: 38 · Energy orb: 78, telegraphed for 1.4 seconds. Dodge sideways or reach the shore or bridge.'),
        space_croc:text('Đánh thường: 28 · Ngoạm: 68, giữ 1,3 giây rồi nhả ra. Rời vòng đỏ trước khi hàm khép lại.','Basic attack: 28 · Capture bite: 68, holds for 1.3 seconds then releases. Leave the red warning circle.'),
        forest_guardian:text('10000 HP · Đòn tay: 65 · Rễ trỗi dậy: 25, trói chân 3 giây, báo trước 1,25 giây. Tuyệt chiêu triệu hồi tối đa 4 sinh linh (1000 HP), hồi chiêu 28 giây. Đánh bại nhận Trái Tim Rừng Rậm.','10000 HP · Hand strike: 65 · Root eruption: 25 and a 3-second bind, warned 1.25 seconds ahead. Ultimate summons up to 4 spirits (1000 HP), cooldown 28 seconds. Defeat grants a Forest Heart.')
    };
    for(const item of catalog){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(skills[item.id]){const previous=item.detail;item.detail=()=>[previous?.(),tr(skills[item.id])].filter(Boolean).join(' · ');}}
    catalog.push({id:'giant_stone_worm',type:'monsters',name:text('Giun Đá Khổng Lồ','Giant stone worm'),description:text('Tuần tra ngẫu nhiên bên trong đá dưới Hang Tà Thần. Không thể nhìn thấy hoặc đánh trúng khi còn ẩn.','Roams randomly inside the stone beneath the Evil God Cavern. Cannot be seen or struck while burrowing.'),detail:()=>tr(text('5200 HP · Cắn thường: 18 · Địa Chấn Trồi Lên: 46 sát thương trong bán kính 4,2 m. Đá rung báo trước 1,8 giây; giun lộ ra 4 giây rồi ẩn lại.','5200 HP · Bite: 18 · Seismic eruption: 46 damage within 4.2 m. Tremors warn for 1.8 seconds; exposed for 4 seconds.'))});
    catalog.push({id:'cursed_warrior',type:'monsters',name:text('Chiến Binh Bị Nguyền Rủa','Cursed warrior'),description:text('Lính cổ bị nguyền rủa tuần tra những ngã rẽ tối đen. Biết đi vòng theo hành lang để truy đuổi.','Cursed soldiers patrol the pitch-black passages and follow corridors to pursue intruders.'),detail:()=>tr(text('1800 HP · Chém thường: 14 · Ấn Xích Hồn: 28 sát thương, làm chậm 50% trong 4 giây. Niệm 1,25 giây; vách đá chặn được đòn phép.','1800 HP · Slash: 14 · Soul Shackle: 28 damage and 50% slow for 4 seconds. Casts for 1.25 seconds; stone walls block the spell.'))});
    catalog.push({id:'cavern_sentinels',type:'npcs',name:text('Cận Vệ Hang Tà Thần','Cavern sentinels'),description:text('Hai cận vệ đứng hai bên lối xuống hang, đánh dấu cửa vào mê cung tối. Đến gần để tự ghi nhận vào thư viện.','Two sentinels mark the entrance to the dark cavern maze. Approach to record them in the guide.')});
    for(const [kind,vi,en] of [['bull','Bò Tót','Gaur'],['goat','Dê','Goat'],['doe','Nai','Doe'],['deer','Hươu','Deer'],['dog','Chó','Dog'],['cat','Mèo','Cat'],['butterfly','Bươm Bướm','Butterfly']]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id:'roaming_'+kind,type:'wildlife',name:text(vi,en),description:text('Sinh vật hiền lành sinh ra ngẫu nhiên trên các vùng đất khô của thế giới. Đi quanh thảm thực vật và tránh nước, dung nham, công trình.','A peaceful creature randomly spawned across dry regions. Roams among plants and avoids water, lava and buildings.')});}
    catalog.push({id:'war_dragon',type:'monsters',name:text('Rồng Chiến Tranh','War Dragon'),description:text('Rồng giáp đen với đôi cánh màng và vương miện sừng, canh giữ thanh gươm trong Thung Lũng Núi Lửa.','A black armored dragon with membranous wings and a horned crown, guarding the sword in the Volcanic Valley.'),detail:()=>tr(text('20.000 HP · Bay giới hạn trong thung lũng, tấn công từ trên không · Cào thường: 24 · Phun dung nham: báo trước 1,8 giây, gây bỏng · Ba cầu lửa: 42 sát thương và bỏng 5 máu/giây trong 6 giây. Dung nham dưới chân gây chết ngay.','20,000 HP · Claw: 24 · Lava breath: 1.8-second warning and burning · Three fireballs: 42 damage and 5 HP/sec burn for 6 seconds. Stepping into lava is instantly fatal.'))});
    catalog.push({id:'royal_train_driver',type:'npcs',name:text('Lính Chì Hoàng Gia — Lái Tàu','Royal Tin Soldier — Train Driver'),description:text('NPC lính chì mặc quân phục hoàng gia, điều khiển đầu máy Nguyệt Hành. Dừng 60 giây tại ga được khách gọi bằng nút Chờ tàu.','A royal tin soldier NPC driving the Moon Railway locomotive. Stops for 60 seconds at stations requested by passengers.')});
    const campEnglish={dwarf:'Hostile dwarf',robot:'Patrol robot',wolf:'Wild wolf',rabbit:'Demonic moon rabbit'};
    for(const [kind,spec] of Object.entries(window.monsterCamps?.specs||{})){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id:'camp_'+kind,type:'monsters',name:text(spec.name,campEnglish[kind]||spec.name),description:text('Quái ở các bãi nhỏ khắp bản đồ, mỗi bãi 10–15 con. Dọn sạch lần đầu nhận 1–5 xu vàng và 1 vật phẩm ngẫu nhiên.','Lives in camps of 10–15 across the map. The first clear grants 1–5 gold coins and one random item.'),detail:()=>`${spec.hp} HP · `+tr(text(`Cận chiến: ${spec.damage} sát thương · Tốc độ ${spec.speed} m/s.`,`Melee: ${spec.damage} damage · Speed ${spec.speed} m/s.`))});}
    catalog.push({id:'snow_queen',type:'monsters',name:text('Nữ Chúa Tuyết','Snow Queen'),description:text('Canh giữ lãnh địa băng riêng ở Nam Cực, cách xa nhà máy Tuyết. Biết truy đuổi, đánh gần và tung phép đóng băng.','Guards a separate Antarctic ice domain, far from the Snow Factory. Pursues intruders, strikes in melee, and casts freezing magic.'),detail:()=>`${snowQueen.boss.maxHealth} HP · `+tr(text('Cận chiến: 19 · Phép băng: 28 sát thương, đóng băng 3 giây. Vòng cảnh báo 1,6 giây; rời vòng 7 m trước khi phép nổ.','Melee: 19 · Ice spell: 28 damage and a 3-second freeze. A 1.6-second warning; leave the 7 m circle before impact.'))});
    for(const [kind,vi,en] of [['penguin','Chim cánh cụt','Penguin'],['polar_bear','Gấu trắng','Polar bear']]){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id:'polar_'+kind,type:'wildlife',name:text(vi,en),description:text(kind==='penguin'?'Sinh sống thành đàn trên đất tuyết Nam Cực, đi lạch bạch quanh bờ khô, tránh sông và đường tàu.':'Gấu trắng đi lại trên vùng tuyết phía nam. Hiện là sinh vật cảnh quan hiền lành, không phải quái chiến đấu.',kind==='penguin'?'Lives in colonies on dry Antarctic snow, waddling clear of rivers and railways.':'Roams the southern snowfields. Currently a peaceful scenic animal, rather than a combat enemy.')});}
    const fishEnglish=['Silver river fish','Golden river fish','Blue river fish','Rose river fish','Ice river fish','Green river fish'];
    for(const [i,spec] of (window.aquaticEcology?.types||[]).entries()){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id:'network_fish_'+i,type:'wildlife',name:text(spec.name,fishEnglish[i]||spec.name),description:text('Bơi theo đàn trong toàn mạng sông mở rộng, từ đất phía bắc tới vùng tuyết phía nam. Cá luôn ở dưới mặt nước và trên đáy sông.','Schools throughout the expanded river network, from northern earthlands to southern snow. Swims beneath the surface and above the riverbed.')});}
    const weedEnglish=['Green ribbon grass','Olive river weed','Blue watergrass','Golden river weed'];
    for(const [i,spec] of (window.aquaticEcology?.weedTypes||[]).entries()){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id:'river_seagrass_'+i,type:'wildlife',name:text(spec.name,weedEnglish[i]||spec.name),description:text('Cỏ/rong nước mọc bám đáy trong mạng sông, lá lay động theo dòng chảy, tạo cảnh quan cho đàn cá.','Aquatic plants rooted in the riverbed, with blades swaying among the fish.')});}
    catalog.push({id:'santa_claus',type:'npcs',name:text('Ông già Noel','Santa Claus'),description:text('Bay khắp bản đồ trên xe kéo tuần lộc, thả hòm quà ngẫu nhiên khoảng 2 phút/lần. Hòm đáp đất phát khói đỏ; nhấn E mở để nhận thức ăn, tài nguyên và cơ hội 2% có Động cơ vĩnh cửu.','Flies around the map in a reindeer sleigh, dropping gifts roughly every two minutes. Landed chests emit red smoke; press E for food, resources, and a 2% chance of a Perpetual Engine.')});
    catalog.push({id:'flying_reindeer',type:'wildlife',name:text('Tuần lộc bay','Flying reindeer'),description:text('Bốn tuần lộc kéo xe ông già Noel trên bầu trời, giữ cao ít nhất khoảng 150 m trên địa hình. Không phải quái vật.','Four reindeer pull Santa’s sleigh through the sky, at least about 150 m above terrain. Peaceful creatures.')});
    for(const [id,type,vi,en,description] of COMMUNITY_GUIDE){if(window.gameBoot.shouldYield())await window.gameBoot.yield();catalog.push({id,type,name:text(vi,en),description,detail:()=>type==='wildlife'?'Sinh vật hiền lành · Sống trên đáy sông':'NPC thân thiện · Tự động ghi nhận khi đến gần'});}
    // Keep aquatic vegetation in the world, outside the creature reference.
    for(let i=catalog.length-1;i>=0;i--){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(catalog[i].id.startsWith('river_seagrass_')||['river_kelp','swamp_lotus','swamp_lotusFlower'].includes(catalog[i].id))catalog.splice(i,1);}
    for(const [id,hero] of Object.entries(HERO_SKINS)){
        catalog.push({id:'skin_'+id,type:'skins',name:hero.name,description:hero.detail,image:heroSkinPortrait(id),reference:true,detail:()=>hero.theme});
    }
    catalog.push({id:'void_merchant',type:'npcs',name:'Thương Nhân Hư Vô',
        description:'Lữ khách rong ruổi cùng lạc đà. Đến gần nhấn E để xem bốn gói hàng của chuyến này.',
        detail:()=> '4 gói hàng cố định mỗi chuyến · Cây Đèn Thần có thể xuất hiện với giá 3.000 xu'});
    const inventoryAsset='features/inventory/assets/';
    const equipment=[
        ['wings','Đôi Cánh Pha Lê','Rương cạnh Đền Trung Tâm. Bay hao độ bền. Mỗi 10% cần 10 Krystal và 5 xu vàng.','crystal_wings.png','5000 độ bền · F bật/tắt bay'],
        ['pickaxe','Cuốc Sắt','Chế tạo từ 40 sắt. Đào một mạch trong khoảng 0,85 giây và hao 10 độ bền.','progression/iron_pickaxe.png','1000 độ bền · Chế tạo được nhiều bản'],
        ['ironSword','Thanh Kiếm Sắt','Chế tạo từ 40 sắt. Mang bản dự phòng để tự đổi khi kiếm đang dùng hỏng.','progression/iron_sword.png','80 sát thương · 1000 độ bền'],
        ['iron','Giáp Sắt','Chế tạo từ 50 sắt. Khi hỏng có thể chế tạo hoặc dùng bản dự phòng.','iron_armor.png','200 giáp · 3500 độ bền'],
        ['rage','Giáp Cuồng Nộ','Chế tạo từ sắt, uranium và thiên thạch Nakat. Tăng 30% sát thương sau khi chịu đòn.','rage_armor.png','500 giáp'],
        ['samurai','Giáp Samurai','Chế tạo từ hỏa thạch, silicon và sắt. Giảm 80% sát thương do rơi.','progression/samurai_armor.png','500 giáp'],
        ['diving','Đồ Lặn','Cao su và silicon dùng để chế tạo. Duy trì oxy khi khám phá dưới nước.','diving_suit.png','Dùng được ở Biển Trắng'],
        ['forestSword','Thanh Kiếm Rừng Sâu','Chế tạo từ Trái Tim Rừng Rậm và 100 sắt. Hút máu theo sát thương thực tế.','blender/forest_relic_sword.png','Hút máu 10% · Chuột phải gọi rễ'],
        ['lavaSword','Thanh Gươm Dung Nham','Chế tạo từ Dung Nham Thiên Hà và 120 sắt.','blender/lava_relic_sword.png','Đòn trúng thứ hai +10% · Chuột phải tạo vũng dung nham'],
        ['timeSword','Thanh Kiếm Thời Gian','Cần 1 Cây Đèn Thần, 10 gỗ, 30 kim cương tinh luyện và 50 sắt.',
            'blender/time_relic_sword.png','Chuột phải ngưng đọng kẻ địch trong 15 m khi đủ nộ'],
        ['boat','Thuyền Thám Hiểm','Chế tạo từ 10 gỗ. Thả thuyền gần bờ đủ sâu và dùng E để ngồi lái.','blender/boat.png','W/S tiến lùi · A/D rẽ'],
        ['flashlight','Đèn Pin Mặt Trời','Nhặt ở Đền Trung Tâm. Đèn chiếu theo góc nhìn.','blender/flashlight.png','L bật/tắt đèn']
    ];
    for(const [id,name,description,image,detail] of equipment)catalog.push({id:'gear_'+id,type:'equipment',name,description,image:inventoryAsset+image,reference:true,detail:()=>detail});
    for(const [id,recipe] of Object.entries(CAVE_REFINING)){
        catalog.push({id:'mineral_'+id,type:'resources',name:recipe.raw,reference:true,
            description:'Khai thác trong Hang Mỏ Liên Vùng, sau đó đưa tới Lò Nung Không Gian để thu '+recipe.product.toLocaleLowerCase('vi')+'.',
            detail:()=> 'Cầm Cuốc Sắt rồi nhấn E để khai thác · Nung '+recipe.seconds+' giây / đơn vị'});
    }
    const ids=new Set(catalog.map(c=>c.id));let records={};
    try{const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');if(saved&&typeof saved==='object')for(const [id,value] of Object.entries(saved)){if(window.gameBoot.shouldYield())await window.gameBoot.yield();if(ids.has(id)&&value&&typeof value==='object')records[id]={seenAt:String(value.seenAt||''),defeated:value.defeated===true};}}catch{}
    const normalize=value=>value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
    let category='monsters',query='',scan=0,selected=null,discoveredOnly=false;
    const modal=document.createElement('div');modal.id='modal-field-guide';modal.className='modal-overlay';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','field-guide-title');
    const card=document.createElement('div');card.className='modal-card field-guide-card';modal.append(card);
    const header=document.createElement('div');header.className='field-guide-header';
    const heading=document.createElement('h2');heading.id='field-guide-title';const close=document.createElement('button');close.className='field-guide-close';close.textContent='×';close.onclick=()=>closeModal(modal.id);header.append(heading,close);card.append(header);
    const progress=document.createElement('p');progress.className='field-guide-progress';card.append(progress);
    const controls=document.createElement('div');controls.className='field-guide-controls';card.append(controls);
    const tabs=document.createElement('div');tabs.className='field-guide-tabs';controls.append(tabs);
    const search=document.createElement('input');search.type='search';search.id='field-guide-search';search.oninput=()=>{query=normalize(search.value);renderCards();};controls.append(search);
    const filters=document.createElement('div');filters.className='field-guide-filters';
    search.before(filters);filters.append(search);
    const discovered=document.createElement('button');discovered.type='button';
    discovered.onclick=()=>{discoveredOnly=!discoveredOnly;render();};filters.append(discovered);
    const workspace=document.createElement('div');workspace.className='field-guide-workspace';
    const grid=document.createElement('div');grid.className='field-guide-grid';
    const details=document.createElement('aside');details.className='field-guide-details';details.setAttribute('aria-live','polite');
    workspace.append(grid,details);card.append(workspace);document.body.append(modal);
    const categories={monsters:text('Quái vật','Monsters'),wildlife:text('Sinh vật','Wildlife'),npcs:text('NPC','NPCs'),places:text('Địa điểm','Places'),skins:text('Nhân vật','Characters'),equipment:text('Trang bị','Equipment'),resources:text('Khoáng vật','Minerals')};
    const books=[];
    function makeBook(className){const button=document.createElement('button');button.type='button';button.className=className;button.textContent='📖';button.onclick=open;books.push(button);return button;}
    const hudBook=makeBook('hud-action hud-book-button');hudBook.id='btn-field-guide';document.querySelector('.hud-actions').insertBefore(hudBook,document.querySelector('.hud-settings-button'));
    const lobbyBook=makeBook('btn-menu library-menu');lobbyBook.id='btn-lobby-field-guide';
    const lobbyLabel=document.createElement('span'),lobbyArrow=document.createElement('span');lobbyArrow.textContent='›';lobbyArrow.setAttribute('aria-hidden','true');lobbyBook.replaceChildren(lobbyLabel,lobbyArrow);
    document.getElementById('btn-open-settings').before(lobbyBook);
    // A weak PC should only render portraits for cards actually being browsed.
    const previewQueue=[];let previewPending=false;
    function showDetails(item,thumbnail){
        details.replaceChildren();
        if(!item){details.hidden=true;return;}
        details.hidden=false;
        if(thumbnail){
            const img=document.createElement('img');img.src=thumbnail;img.alt=tr(item.name);details.append(img);
        }
        const status=document.createElement('small');
        const seen=records[item.id];
        status.textContent=tr(categories[item.type])+(item.reference?'':seen?.defeated?
            ' · '+tr(text('Đã đánh bại','Defeated')):seen?' · '+tr(text('Đã gặp','Encountered')):'');
        const title=document.createElement('h3');title.textContent=tr(item.name);
        const description=document.createElement('p');description.textContent=tr(item.description);
        details.append(status,title,description);
        if(item.detail){const stats=document.createElement('strong');stats.textContent=item.detail();details.append(stats);}
    }
    function loadPreview(article){
        const url=window.libraryPreviews?.get(article.dataset.entry);
        if(!url)return;
        const img=document.createElement('img');img.src=url;img.alt='';img.loading='lazy';
        article.querySelector('.field-guide-icon')?.replaceWith(img);
        if(selected?.id===article.dataset.entry)showDetails(selected,url);
    }
    function pumpPreviews(){if(previewPending)return;previewPending=true;requestAnimationFrame(()=>{previewPending=false;const article=previewQueue.shift();if(article?.isConnected&&modal.classList.contains('active'))loadPreview(article);if(previewQueue.length)pumpPreviews();});}
    const previewObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting&&modal.classList.contains('active')){previewObserver.unobserve(e.target);previewQueue.push(e.target);}pumpPreviews();},{root:grid,rootMargin:'70px'});
    function renderCards(){
        previewObserver.disconnect();previewQueue.length=0;grid.replaceChildren();
        const matches=catalog.filter(item=>(query||item.type===category)&&(!discoveredOnly||records[item.id])&&
            (!query||normalize(tr(item.name)+' '+tr(item.description)).includes(query)))
            .sort((a,b)=>tr(a.name).localeCompare(tr(b.name),lang()));
        if(!matches.includes(selected))selected=matches[0]??null;
        for(const item of matches){
            const name=tr(item.name),article=document.createElement('article');article.className='field-guide-entry';article.dataset.entry=item.id;
            const button=document.createElement('button');button.type='button';button.setAttribute('aria-pressed',String(item===selected));
            const thumbnail=item.image??window.libraryPreviews?.cache.get(item.id);
            if(thumbnail){const img=document.createElement('img');img.src=thumbnail;img.alt='';img.loading='lazy';button.append(img);}
            else{const icon=document.createElement('div');icon.className='field-guide-icon';icon.textContent=item.icon||'◇';icon.setAttribute('aria-hidden','true');button.append(icon);}
            const title=document.createElement('h3');title.textContent=name;button.append(title);
            const status=document.createElement('small');status.textContent=tr(categories[item.type]);button.append(status);
            button.onclick=()=>{
                selected=item;
                grid.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
                button.setAttribute('aria-pressed','true');
                showDetails(item,button.querySelector('img')?.src);
                loadPreview(article);
            };
            article.append(button);grid.append(article);
            if(!thumbnail)previewObserver.observe(article);
        }
        if(!matches.length){const empty=document.createElement('p');empty.className='field-guide-empty';empty.textContent=tr(text('Không tìm thấy mục phù hợp.','No matching entries.'));grid.append(empty);}
        showDetails(selected,selected?.image??window.libraryPreviews?.cache.get(selected?.id));
        const first=selected&&grid.querySelector('[data-entry="'+selected.id+'"]');
        if(first&&!first.querySelector('img')&&matches.length===1)loadPreview(first);
    }
    function render(){
        heading.textContent=tr(text('THƯ VIỆN HÀNH TRÌNH','JOURNEY LIBRARY'));close.setAttribute('aria-label',tr(text('Đóng thư viện','Close library')));
        progress.textContent=tr(text('Đã khám phá','Discovered'))+` ${Object.keys(records).length} / ${catalog.filter(item=>!item.reference).length}`;
        search.placeholder=tr(text('Tìm trong toàn bộ thư viện…','Search the whole library…'));search.setAttribute('aria-label',search.placeholder);
        discovered.setAttribute('aria-pressed',String(discoveredOnly));
        discovered.textContent=tr(text('Đã khám phá','Discovered'));
        tabs.replaceChildren();for(const [id,label] of Object.entries(categories)){
            const b=document.createElement('button');b.type='button';b.dataset.category=id;b.textContent=tr(label);b.setAttribute('aria-pressed',String(category===id));b.onclick=()=>{category=id;selected=null;query=search.value='';grid.scrollTop=0;render();};tabs.append(b);
        }
        lobbyLabel.textContent=tr(text('THƯ VIỆN','LIBRARY'));
        for(const book of books){book.title=tr(text('Thư viện (B)','Library (B)'));book.setAttribute('aria-label',book.title);}
        renderCards();
    }
    function record(id,defeated=false){
        if(!ids.has(id))return false;
        const changed=!records[id]||(defeated&&!records[id].defeated);if(!changed)return false;
        records[id]={seenAt:records[id]?.seenAt||new Date().toISOString(),defeated:Boolean(defeated||records[id]?.defeated)};
        try{localStorage.setItem(storageKey,JSON.stringify(records));}catch{}
        books.forEach(b=>b.classList.add('has-new-entry'));if(modal.classList.contains('active'))render();return true;
    }
    function closeGuide(){closeModal(modal.id);if(gameState.isPlaying)renderer.domElement.focus({preventScroll:true});else lobbyBook.focus({preventScroll:true});}
    close.onclick=closeGuide;
    function open(){render();books.forEach(b=>b.classList.remove('has-new-entry'));openModal(modal.id);search.focus();}
    function visible(point){
        const projected=point.clone().project(camera);if(projected.z< -1||projected.z>1||Math.abs(projected.x)>1.15||Math.abs(projected.y)>1.15)return false;
        const direction=point.clone().sub(camera.position),distance=direction.length();
        return !new THREE.Raycaster(camera.position,direction.normalize(),0,distance-.5).intersectObjects(mercuryLake.group.children.filter(m=>m.name.startsWith('MercuryArchitecture_')),false).length;
    }
    function update(dt){
        if(!gameState.isPlaying||gameState.inDialogue||document.querySelector('.modal-overlay.active'))return;
        scan+=dt;if(scan<.4)return;scan=0;
        const p=playerGroup.position;
        if(window.evilCavern?.inside(p)){record('place_7');return;}
        if(window.evilCavern?.guards.some(a=>p.distanceTo(a.group.position)<10))record('cavern_sentinels');
        for(const actor of lakeMonsters.actors){
            if(actor.health<=0||!actor.group.visible)continue;
            actor.group.updateMatrixWorld(true);const head=actor.joints.head.getWorldPosition(new THREE.Vector3());
            const underwater=playerSurvival.underwater;if(!underwater&&head.y<mercuryLake.data.waterY)continue;
            if(p.distanceTo(head)<100&&visible(head))record(actor.spec.id);
            else if(p.distanceTo(actor.position)<18&&underwater)record(actor.spec.id);
        }
        catalog.filter(item=>item.landmark).forEach(item=>{
            const lm=item.landmark;if(lm.hidden)return;
            if(lm.id==='thermal_spring'){if(p.y>220&&Math.hypot(p.x-lm.x,p.z-lm.z)<90)record(item.id);return;}
            if(lm.id==='thermal_waterfall'){if(Math.hypot(p.x-lm.x,p.z-lm.z)<220)record(item.id);return;}
            if(lm.id==='bach_khuyet'){if(bachKhuyet.contains(p.x,p.z))record(item.id);return;}
            const radius=item.id==='place_5'?185:item.id==='place_1'?45:35;
            if(lm.id==='ancient_tree'?ancientGrove.contains(p.x,p.z):Math.hypot(p.x-lm.x,p.z-lm.z)<radius)record(item.id);
        });
        if(Math.abs(p.x+110)<10&&Math.abs(p.z-92.2)<10&&p.y>5&&p.y<9)record('royal_guards');
        function encounter(id,model,radius,height=1){
            if(!ids.has(id)||records[id]||!model?.visible)return;
            for(let parent=model.parent;parent;parent=parent.parent)if(!parent.visible)return;
            const position=model.getWorldPosition?model.getWorldPosition(new THREE.Vector3()):model.position;
            if(p.distanceTo(position)>radius)return;
            const point=position.clone().add(new THREE.Vector3(0,height,0));
            if(!visible(point))return;
            const delta=point.clone().sub(camera.position),distance=delta.length();
            if(new THREE.Raycaster(camera.position,delta.normalize(),.05,Math.max(.05,distance-.3)).intersectObjects([bachKhuyet.terrain,riverRealm.terrain],false).length)return;
            record(id);
        }
        if(bachKhuyet.tiger.health>0)encounter('space_sabertooth',bachKhuyet.tiger.group,65,1.4);
        if(riverRealm.wolf.health>0)encounter('speed_wolf',riverRealm.wolf.group,45,1);
        for(const actor of riverRealm.monkeys)encounter('red_rumped_monkey',actor.group,22,.6);
        for(const actor of monsterSkills.minions)if(actor.health>0&&actor.age>.3)encounter('forest_sapling',actor.group,25,1);
        const matrix=new THREE.Matrix4(),position=new THREE.Vector3();
        for(const school of riverRealm.schools){
            const id='river_fish_'+school.fish[0].kind;if(records[id]||!school.mesh.visible||p.distanceTo(school.center)>200)continue;
            school.mesh.updateMatrixWorld(true);
            for(let i=0;i<school.fish.length;i++){school.mesh.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix).applyMatrix4(school.mesh.matrixWorld);encounter(id,{visible:true,position},18,0);if(records[id])break;}
        }
        if(!records.thermal_coral)for(const plant of riverRealm.data.decor)if(plant.kind!=='kelp')encounter('thermal_coral',{visible:true,position:new THREE.Vector3(plant.x,plant.y,plant.z)},12,.6);
        const swamp=window.mangroveRealm;
        if(swamp)for(const [kind,actors] of Object.entries(swamp.life.populations)){
            const id='swamp_'+kind;if(!ids.has(id)||records[id])continue;
            const batches=swamp.life.batches.filter(batch=>batch.kind===kind);
            if(!swamp.group.visible||!batches.some(batch=>batch.mesh.visible))continue;
            for(const actor of actors){
                // The opaque surface hides submerged wildlife from observers on land.
                if(actor.position.y<swamp.waterAt(actor.position.x,actor.position.z)?.y&&!playerSurvival.underwater)continue;
                encounter(id,{visible:true,position:actor.position},kind.startsWith('lotus')?20:16,0);
                if(records[id])break;
            }
        }
        for(const camp of window.monsterCamps?.camps||[]){const id='camp_'+camp.kind;if(records[id]||p.distanceTo(camp.center)>55)continue;for(const actor of camp.actors){if(actor.health>0)encounter(id,actor.group,28,1);if(records[id])break;}}
        if(window.romanArena?.tournament?.opponent?.health>0)encounter(romanArena.tournament.opponent.spec.id,romanArena.tournament.opponent.group,120,2);
        if(window.snowQueen?.boss.health>0)encounter('snow_queen',snowQueen.group,100,3);
        for(const actor of window.westernHighlands?.residents||[])if(actor.group.parent.visible)encounter('lunar_resident',actor.group,18,.7);
        for(const actor of window.polarEcology?.actors||[])encounter('polar_'+actor.kind,actor.group,32,actor.kind==='penguin'?.7:1.3);
        const ecology=window.aquaticEcology;
        if(ecology?.group.visible&&playerSurvival.underwater){
            for(const [kind,pool] of ecology.pools.entries()){const id='network_fish_'+kind;if(records[id]||!pool.body.visible)continue;pool.body.updateWorldMatrix(true,false);for(let i=0;i<pool.body.count;i++){pool.body.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix).applyMatrix4(pool.body.matrixWorld);encounter(id,{visible:true,position},18,0);if(records[id])break;}}
        }
        if(window.santaGifts?.group.visible){encounter('santa_claus',santaGifts.santa,260,3);for(const deer of santaGifts.reindeer)encounter('flying_reindeer',deer,260,2);}
        const unicorn=interactables.find(i=>i.type==='lunar_unicorn');if(unicorn&&p.distanceTo(unicorn.pos)<12)record('lunar_unicorn');
    }
    window.addEventListener('keydown',e=>{
        if(e.key.toLowerCase()==='b'&&!e.repeat&&!e.target.closest('input,textarea,select')){e.preventDefault();modal.classList.contains('active')?closeModal(modal.id):open();}
    });
    modal.addEventListener('keydown',e=>{
        if(e.key!=='Tab')return;const list=[...card.querySelectorAll('button,input')],first=list[0],last=list.at(-1);
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    });
    window.addEventListener('tsuventure-settings-saved',render);
    window.fieldGuide={catalog,record,open,update,get records(){return {...records};},render};render();
}
