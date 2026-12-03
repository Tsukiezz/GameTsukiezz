/* Preserve shared route points, typed arrays and vector metadata in build-time plans. */
function packRailwayPlan(value){
    const seen=new Map(),objects=[];
    function pack(value){
        if(value===undefined)return {$undefined:true};
        if(typeof value==='number'&&!Number.isFinite(value))return {$number:String(value)};
        if(value===null||typeof value!=='object')return value;
        if(seen.has(value))return {$ref:seen.get(value)};
        const id=objects.length;seen.set(value,id);objects.push(null);
        let entry;
        if(value.isVector3)entry={type:'vector',x:value.x,y:value.y,z:value.z,
            props:Object.fromEntries(Object.entries(value).filter(([key])=>!['x','y','z'].includes(key)).map(([key,v])=>[key,pack(v)]))};
        else if(value instanceof Map)entry={type:'map',entries:[...value].map(([k,v])=>[pack(k),pack(v)])};
        else if(ArrayBuffer.isView(value))entry={type:value.constructor.name,values:Array.from(value)};
        else if(Array.isArray(value))entry={type:'array',values:value.map(pack)};
        else entry={type:'object',props:Object.fromEntries(Object.entries(value).filter(([,v])=>typeof v!=='function').map(([key,v])=>[key,pack(v)]))};
        objects[id]=entry;return {$ref:id};
    }
    return JSON.stringify({root:pack(value),objects});
}

function unpackRailwayPlan(data){
    const types={Float32Array,Float64Array,Uint8Array,Uint16Array,Uint32Array,Int32Array};
    const objects=data.objects.map(item=>item.type==='vector'?new THREE.Vector3(item.x,item.y,item.z):
        item.type==='map'?new Map():item.type==='array'?[]:types[item.type]?new types[item.type](item.values):{});
    function unpack(value){
        if(value?.$ref!==undefined)return objects[value.$ref];
        if(value?.$undefined)return undefined;
        if(value?.$number)return Number(value.$number);
        return value;
    }
    data.objects.forEach((item,i)=>{
        if(item.props)for(const [key,value] of Object.entries(item.props))objects[i][key]=unpack(value);
        else if(item.type==='array')for(const value of item.values)objects[i].push(unpack(value));
        else if(item.type==='map')for(const [key,value] of item.entries)objects[i].set(unpack(key),unpack(value));
    });
    return unpack(data.root);
}
