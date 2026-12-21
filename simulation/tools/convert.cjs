// Optional, offline only. See README for the source STEP releases.
const {readFileSync,writeFileSync}=require('node:fs');
const {gzipSync}=require('node:zlib');
const {createHash}=require('node:crypto');
const {join}=require('node:path');
const hashes=['61443f34b41035091d0d974f28a0c790e5365155ef06f436b15f6c4f6e2ea65d','02e192087a1a2268ccbe7bf667ef04884370fc76c994484bf85654dfa7407ef6'];
require('occt-import-js')().then(oc=>{
  for(const [i,name] of ['ld','s3'].entries()){
    const src=readFileSync(process.argv[2+i]);
    if(createHash('sha256').update(src).digest('hex')!==hashes[i])throw Error('Unexpected STEP revision: '+name);
    const result=oc.ReadStepFile(src,{linearUnit:'millimeter',linearDeflectionType:'absolute_value',linearDeflection:0.025,angularDeflection:0.38});
    const meshes=[];
    function visit(node){
      for(const id of node.meshes){
        // Only exposed module geometry. Do not infer the population under the can.
        if(i===1 && id<192 && id!==42) continue;
        const m=result.meshes[id];
        const fixed=a=>a.map(v=>Math.round(10000*v));
        const part=i===0?node.name:({42:'antenna',192:'module',193:'shield'})[id]||'pad';
        meshes.push([part,fixed(m.attributes.position.array),fixed(m.attributes.normal.array),m.index.array]);
      }
      node.children.forEach(visit);
    }
    visit(result.root);
    console.log(name,meshes.length);
    writeFileSync(join(__dirname,'../assets/'+name+'.json.gz'),gzipSync(JSON.stringify(meshes),{level:9}));
  }
});
