/* The coastal belt shares the inland river level and the exact terrain seam. */
async function installWhiteSea(){
    const inland=worldExpansion,inner=inland.half,half=4752,size=half*2,waterY=inland.waterY;
    const group=new THREE.Group();group.name='WhiteSeaCoast';scene.add(group);
    const smooth=THREE.MathUtils.smoothstep,lerp=THREE.MathUtils.lerp;
    const desertCenter=new THREE.Vector2(3650,-3380);
    const pyramidStation=new THREE.Vector2(4330,-3210);
    const strait=[[1720,-4752],[1880,-4320],[2170,-3970],[2490,-3830],[2720,-3570],
        [2800,-3240],[3000,-2980],[3320,-2820],[3690,-2710],[4060,-2790],[4420,-2690],[4752,-2410]];
    const outlets=[],coastalBranches=[
        [[-4100,-3400],[-3950,-2780],[-4120,-2320],[-4752,-1950]],
        [[-3580,-1650],[-3940,-1280],[-4210,-1200],[-4752,-820]],
        [[-3600,250],[-3880,650],[-4180,560],[-4752,1000]],
        [[-3700,1980],[-3980,2250],[-4175,2000],[-4752,2520]],
        [[-3600,3320],[-4030,3440],[-4260,3740],[-4752,4020]],
        [[-3230,3540],[-2910,3850],[-3080,4270],[-3170,4752]],
        [[-1400,3500],[-1330,3900],[-1650,4210],[-1570,4752]],
        [[410,3550],[860,3760],[710,4110],[1130,4752]],
        [[2600,3500],[2850,3890],[3130,4170],[3150,4752]],
        [[3500,2810],[3850,2780],[4340,3030],[4752,2990]],
        [[3480,1370],[3840,1510],[4200,1240],[4752,1480]],
        [[3480,-460],[3830,-650],[4200,-460],[4752,-810]],
        [[3480,-1920],[3850,-1820],[4180,-2050],[4752,-1810]],
        [[-3030,-3490],[-3170,-3820],[-2860,-4200],[-3170,-4752]],
        [[-1220,-3480],[-890,-3880],[-1120,-4280],[-960,-4752]],
        [[560,-3470],[920,-3800],[720,-4310],[1160,-4752]]
    ];
    for(const path of inland.paths){
        for(const [last,p] of [[false,path[0]],[true,path.at(-1)]]){
            const [x,z]=p,r=Math.max(Math.abs(x),Math.abs(z));
            if(r<2790||x<-2300||outlets.some(path=>Math.hypot(path[0][0]-x,path[0][1]-z)<240))continue;
            const adjacent=last?path.at(-2):path[1],horizontal=Math.abs(x)>=Math.abs(z);
            const sign=Math.sign(horizontal?x:z),advance=horizontal?x-adjacent[0]:z-adjacent[1];
            if(advance*sign<=0)continue;
            const t=horizontal?z:x;
            const shift=Math.sin(t*.007)*155;
            const cross=(u,v)=>horizontal?[u*sign,v]:[v,u*sign];
            outlets.push([p,cross(r+145,t),cross(3690,t+shift),cross(4230,t-shift*.55),cross(half,t+shift*.38)]);
        }
    }
    const originalCount=inland.paths.length;
    for(const [i,path] of [...outlets,...coastalBranches].entries())await inland.addChannel(path,originalCount+i,[20,34],'estuary');
    const straitId=originalCount+outlets.length+coastalBranches.length;
    const usedSources=new Set(),straitFeeders=[];
    for(const [i,target] of [strait[2],strait[4]].entries()){
        const source=outlets.map(path=>path[0]).filter(p=>p[1]<-2700&&p[0]>1000&&p[0]<3400&&!usedSources.has(p))
            .sort((a,b)=>Math.abs(a[0]-target[0])-Math.abs(b[0]-target[0]))[0];
        if(!source)continue;
        usedSources.add(source);
        const [x,z]=source,[tx,tz]=target;
        const route=[source,[lerp(x,tx,.38)-105,lerp(z,tz,.38)],[lerp(x,tx,.75)+100,lerp(z,tz,.74)],target];
        straitFeeders.push(route);
        await inland.addChannel(route,straitId+1+i,[23,39],'estuary');
    }
    await inland.addChannel(strait,straitId,[181,224],'strait');

    const coast=(x,z)=>{
        const angle=Math.atan2(z,x);
        const northeast=smooth(x,1650,3200)*smooth(-z,2050,3300);
        return 4420+51*Math.sin(angle*5+.7)+34*Math.cos(angle*11-.2)+135*northeast;
    };
    const desertWeight=(x,z)=>{
        const dx=x-desertCenter.x,dz=z-desertCenter.y;
        const spread=Math.hypot(dx/1540,(dz+dx*.16)/1280);
        const edge=spread+(.022*Math.sin(x*.006+z*.004)+.017*Math.cos(z*.009))*smooth(spread,.62,1);
        return 1-smooth(edge,.70,1.06);
    };
    function carve(y,x,z){
        const hit=inland.nearest(x,z);
        if(!hit||hit.kind==='river')return y;
        const bank=hit.distance-hit.width;
        if(bank>=58)return y;
        if(bank<=0){
            const depth=hit.kind==='strait'?34:7.2;
            return Math.min(y,waterY-.18-depth*smooth(-bank,0,hit.width));
        }
        const bankFloor=waterY+.18+3.8*smooth(bank,0,17);
        return Math.min(y,lerp(bankFloor,y,smooth(bank,13,58)));
    }
    const oldPositions=inland.terrain.geometry.attributes.position;
    for(let i=0;i<oldPositions.count;i++){
        if(gameBoot.shouldYield())await gameBoot.yield();
        const x=oldPositions.getX(i),z=oldPositions.getZ(i);
        if(x<-2360||Math.max(Math.abs(x),Math.abs(z))<2750)continue;
        const y=oldPositions.getY(i),next=carve(y,x,z);
        if(next<y)oldPositions.setY(i,next);
    }
    oldPositions.needsUpdate=true;inland.terrain.geometry.computeVertexNormals();inland.rebuildWater();

    const n=Math.round(inland.size/inland.step),rings=Math.round((half-inner)/24),row=n+1,sideCount=(rings+1)*row;
    const positions=[],indices=[],colors=[],waterPositions=[],waterIndices=[],waterColors=[];
    const stone=new THREE.Color(0x656971),snow=new THREE.Color(0xc0d8dd),sand=new THREE.Color(0xb48057),
          shore=new THREE.Color(0xc6c2a5),silt=new THREE.Color(0x556d77),litWater=new THREE.Color(0xa3d4dc),deepWater=new THREE.Color(0x316e9b);
    const tint=new THREE.Color(),waterTint=new THREE.Color();
    function vertex(side,r,t){
        switch(side){
            case 0:return [t*r,-r];
            case 1:return [r,t*r];
            case 2:return [t*r,r];
            default:return [-r,t*r];
        }
    }
    function groundHeight(x,z,r){
        const distance=r-coast(x,z);
        const land=waterY+6.4+Math.sin(x*.005)*1.5+Math.cos(z*.008)*1.1;
        const dune=waterY+7.1+1.25*Math.sin(x*.0038+z*.0018)+.70*Math.cos((x-z)*.006);
        const open=lerp(land,dune,desertWeight(x,z));
        const side=distance<0?lerp(open,waterY-.10,smooth(distance,-122,0)):
            waterY-.10-128*smooth(distance,0,390);
        if(r===inner)return inland.height(x,z);
        let result=side;
        if(r-inner<210){
            const edge=inland.height(x*inner/r,z*inner/r);
            result=lerp(edge,side,smooth(r,inner,inner+210));
        }
        return carve(result,x,z);
    }
    function wetTriangle(a,b,c){
        const corners=[a,b,c].map(i=>[positions[i*3],positions[i*3+1],positions[i*3+2]]);
        if(corners.every(p=>p[1]>=waterY))return;
        const wet=[];
        for(let i=0;i<3;i++){
            const p=corners[i],q=corners[(i+1)%3];
            if(p[1]<waterY)wet.push(p);
            if((p[1]<waterY)!==(q[1]<waterY)){
                const t=(waterY-p[1])/(q[1]-p[1]);wet.push([lerp(p[0],q[0],t),waterY,lerp(p[2],q[2],t)]);
            }
        }
        const start=waterPositions.length/3;
        for(const [x,y,z] of wet){
            waterPositions.push(x,waterY,z);
            waterTint.copy(litWater).lerp(deepWater,smooth(waterY-y,0,65));
            waterColors.push(waterTint.r,waterTint.g,waterTint.b);
        }
        for(let i=1;i<wet.length-1;i++)waterIndices.push(start,start+i,start+i+1);
    }
    for(let side=0;side<4;side++){
        for(let j=0;j<=rings;j++){
            if(gameBoot.shouldYield())await gameBoot.yield();
            const r=lerp(inner,half,j/rings);
            for(let i=0;i<=n;i++){
                const [x,z]=vertex(side,r,i/n*2-1),y=groundHeight(x,z,r);
                positions.push(x,y,z);
                tint.copy(stone).lerp(snow,inland.snowAt(x,z)).lerp(sand,desertWeight(x,z));
                const d=r-coast(x,z);
                tint.lerp(shore,smooth(d,-125,-14)*(1-inland.snowAt(x,z))).lerp(silt,smooth(waterY-y,0,65));
                const shade=.93+.07*Math.cos(x*.041+z*.056);
                colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
            }
        }
        for(let j=0;j<rings;j++){
            if(gameBoot.shouldYield())await gameBoot.yield();
            for(let i=0;i<n;i++){
                const a=side*sideCount+j*row+i,b=a+1,c=a+row,d=c+1;
                const tris=side<2?[[a,b,c],[b,d,c]]:[[a,c,b],[b,c,d]];
                for(const tri of tris){indices.push(...tri);wetTriangle(...tri);}
            }
        }
    }
    function mesh(name,positions,indices,colors,material){
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);
        geometry.computeVertexNormals();geometry.computeBoundingSphere();
        const mesh=new THREE.Mesh(geometry,material);mesh.name=name;group.add(mesh);return mesh;
    }
    const terrain=mesh('WhiteSeaCoastalTerrain',positions,indices,colors,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
    const water=mesh('WhiteSeaTidalWater',waterPositions,waterIndices,waterColors,new THREE.MeshStandardMaterial({
        vertexColors:true,transparent:true,opacity:.92,roughness:.33,metalness:.12,side:THREE.DoubleSide
    }));
    const attr=terrain.geometry.attributes.position;
    function height(x,z){
        const r=Math.max(Math.abs(x),Math.abs(z));
        if(r<inner)return null;
        if(r>half+.001)return null;
        const eastWest=Math.abs(x)>Math.abs(z);
        const side=eastWest?(x>0?1:3):(z>0?2:0);
        const i=Math.min(n-1,Math.max(0,Math.floor(((eastWest?z:x)/r+1)*n/2)));
        const j=Math.min(rings-1,Math.max(0,Math.floor((r-inner)*rings/(half-inner))));
        const a=side*sideCount+j*row+i,b=a+1,c=a+row,d=c+1;
        for(const [ia,ib,ic] of [[a,b,c],[b,c,d]]){
            const ax=attr.getX(ia),az=attr.getZ(ia),bx=attr.getX(ib),bz=attr.getZ(ib),cx=attr.getX(ic),cz=attr.getZ(ic);
            const den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
            const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den;
            if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)return u*attr.getY(ia)+v*attr.getY(ib)+(1-u-v)*attr.getY(ic);
        }
        return groundHeight(x,z,r);
    }
    function waterAt(x,z){
        const bottom=height(x,z);
        if(bottom===null||bottom>=waterY-.015)return null;
        const channel=inland.nearest(x,z);
        const kind=channel?.kind==='strait'&&channel.distance<channel.width?'strait':
            Math.max(Math.abs(x),Math.abs(z))>coast(x,z)?'white-sea':'estuary';
        return {y:waterY,bottom,kind};
    }
    function straitAt(x,z){
        const hit=inland.nearest(x,z);
        return hit?.kind==='strait'&&hit.distance<hit.width?(waterAt(x,z)??inland.waterAt(x,z)):null;
    }
    EXPANDED_REALM_DATA.bound=half-18;EXPANDED_REALM_DATA.mapSpan=size;
    const landmarks=[
        ['white_sea','Biển Trắng',1320,4240,'Biển ôm cả bốn phía lục địa. Đáy thoải ở bãi và sâu dần ra khơi, nối với các cửa sông.'],
        ['tsukiezz_strait','Eo Biển Tsukiezz',3320,-2820,'Eo biển uốn dài từ bờ bắc sang bờ đông, bao quanh đảo sa mạc và nối Biển Trắng ở hai đầu.']
    ].map(([id,name,x,z,guide])=>({id,name,x,z,guide,icon:'≈',color:'#8dc9dc'}));
    window.whiteSea={size,half,inner,group,terrain,water,height,waterAt,straitAt,waterY,coast,desertWeight,desertCenter,pyramidStation,strait,straitFeeders,outlets,coastalBranches,landmarks};
}
