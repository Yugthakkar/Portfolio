// Let the two original modules use standard Three.js wherever WebGL2 is available.
// The software path draws the same scene, camera, mesh data and simulation state.
export * from './vendor/three.module.min.js'
import {WebGLRenderer as GL} from './vendor/three.module.min.js'
function supportsGL(){
 const gl=document.createElement('canvas').getContext('webgl2')
 if(!gl)return false
 gl.getExtension('WEBGL_lose_context')?.loseContext()
 return true
}
export const WebGLRenderer=supportsGL()?GL:(await import('./software.js')).CanvasRenderer
