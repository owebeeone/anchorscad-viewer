import {BufferAttribute,BufferGeometry,DoubleSide,DynamicDrawUsage,Mesh,ShaderMaterial} from 'three'

// Expand strokes in CSS pixels, retaining projected depth at each endpoint.
// NDC depth is linear along a projected line, including each individual dash.
export class AxisStrokes {
  private readonly material = new ShaderMaterial({
    transparent:true, depthTest:true, depthWrite:false, side:DoubleSide,
    vertexShader:`
      attribute vec4 ink;
      varying vec4 shade;
      void main() {
        shade = ink;
        gl_Position = vec4(position, 1.0);
      }`,
    fragmentShader:`
      varying vec4 shade;
      void main() {
        gl_FragColor = shade;
      }`,
  })
  readonly mesh = new Mesh(new BufferGeometry(),this.material)
  private count = 0
  private width = 1
  private height = 1
  constructor() {
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 100
    this.material.forceSinglePass = true
    this.allocate(4096)
  }
  private allocate(size:number) {
    const old = this.mesh.geometry
    const next = new BufferGeometry()
    for (const [name,stride] of [['position',3],['ink',4]] as const) {
      const buffer = new BufferAttribute(new Float32Array(size*stride),stride).setUsage(DynamicDrawUsage)
      if (old.hasAttribute(name)) { buffer.array.set(old.getAttribute(name).array) }
      next.setAttribute(name,buffer)
    }
    this.mesh.geometry = next
    old.dispose()
  }
  start(width:number,height:number) {
    this.width = width
    this.height = height
    this.count = 0
  }
  segment(x:number,y:number,z:number,u:number,v:number,endDepth:number,width:number,color:number,alpha=1) {
    const size = width/2
    const length = Math.hypot(u-x,v-y)
    if (!length) { return }
    const dx = (v-y)*size/length, dy = (x-u)*size/length
    const capacity = this.mesh.geometry.getAttribute('position').count
    if (this.count+6>capacity) { this.allocate(capacity*2) }
    const points = this.mesh.geometry.getAttribute('position')
    const ink = this.mesh.geometry.getAttribute('ink')
    const r = (color>>16)/255, g = ((color>>8)&255)/255, b = (color&255)/255
    const vertex = (px:number,py:number,pz:number) => {
      points.setXYZ(this.count,2*px/this.width-1,1-2*py/this.height,pz)
      ink.setXYZW(this.count++,r,g,b,alpha)
    }
    vertex(x+dx,y+dy,z)
    vertex(x-dx,y-dy,z)
    vertex(u+dx,v+dy,endDepth)
    vertex(u+dx,v+dy,endDepth)
    vertex(x-dx,y-dy,z)
    vertex(u-dx,v-dy,endDepth)
  }
  finish() {
    const geometry = this.mesh.geometry
    geometry.setDrawRange(0,this.count)
    for (const name of ['position','ink']) {
      const attribute = geometry.getAttribute(name) as BufferAttribute
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0,this.count*attribute.itemSize)
      attribute.needsUpdate = true
    }
  }
  dispose() {
    this.mesh.geometry.dispose()
    this.material.dispose()
  }
}
