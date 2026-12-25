import {cp,rm,mkdir,readdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
await rm('dist',{recursive:true,force:true})
await cp('site','dist',{recursive:true})
async function decode(dir){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const path=join(dir,entry.name)
  if(entry.isDirectory()) await decode(path)
  else if(/\.(woff2|webp)\.b64$/.test(path)){
   await writeFile(path.slice(0,-4),Buffer.from(await readFile(path,'utf8'),'base64'))
   await rm(path)
  }
 }
}
await decode('dist')
const vendor='dist/lab/vendor'
await mkdir(vendor+'/loaders',{recursive:true})
await mkdir(vendor+'/geometries',{recursive:true})
const copies={
 'three/build/three.core.min.js':'three.core.min.js',
 'three/build/three.module.min.js':'three.module.min.js',
 'three/examples/jsm/loaders/FontLoader.js':'loaders/FontLoader.js',
 'three/examples/jsm/geometries/TextGeometry.js':'geometries/TextGeometry.js',
 'three/LICENSE':'three-LICENSE.txt',
 '@dimforge/rapier3d-compat/dist/rapier.mjs':'rapier.js',
 '@dimforge/rapier3d-compat/LICENSE':'rapier-LICENSE.txt'
}
for(const [src,dst] of Object.entries(copies)) await cp('node_modules/'+src,vendor+'/'+dst)
