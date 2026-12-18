import * as T from 'three'

// Shallow draped mesh. The shoulders constrain the top edge. The lower
// rows lag behind the pointer, then settle as a damped spring.
export async function mountFabric(
  context: WebGL2RenderingContext,
  canvas: HTMLCanvasElement,
  tee: HTMLImageElement,
  print: HTMLImageElement,
  ready: (on: boolean) => void,
) {
  await Promise.all([tee.decode(), print.decode()])
  if (!canvas.isConnected) return
  const renderer = new T.WebGLRenderer({
    context,
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  camera.position.z = 4
  const scene = new T.Scene()
  const textures = [tee, print].map((img) => {
    const tex = new T.Texture(img)
    tex.needsUpdate = true
    return tex
  })
  const cloth = new T.PlaneGeometry(2, 2, 64, 64)
  const material = new T.ShaderMaterial({
    transparent: true,
    uniforms: {
      fabric: { value: textures[0] },
      art: { value: textures[1] },
      bend: { value: 0 },
      twist: { value: 0 },
      light: { value: 0 },
    },
    vertexShader: `
      varying vec2 st;
      varying float shade;
      uniform float bend, twist;
      void main(){
        st=uv;
        vec3 p=position;
        float drop=1.-uv.y;
        float weight=drop*drop;
        float wave=sin(uv.x*18.+drop*4.+twist*1.7);
        p.z=0.11*cos(position.x*3.14)+weight*wave*.085*twist;
        p.x+=bend*(.013+weight*.055)+wave*weight*.014*twist;
        p.y+=weight*(wave*.019*twist+position.x*bend*.032);
        shade=1.+twist*(wave*.052*weight+position.x*.03);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D fabric, art;
      uniform float light;
      varying vec2 st;
      varying float shade;
      void main(){
        vec4 shirt=texture2D(fabric,st);
        vec2 coord=(st-vec2(.5,.54))/.485+.5;
        vec4 ink=texture2D(art,clamp(coord,0.,1.));
        if(any(lessThan(coord,vec2(0.))) || any(greaterThan(coord,vec2(1.)))) ink.a=0.;
        float sheen=light*(1.-smoothstep(0.,.54,abs(st.x-.5)))*0.025;
        vec3 rgb=shirt.rgb*mix(vec3(1.),ink.rgb,ink.a)*shade+sheen;
        gl_FragColor=vec4(rgb,shirt.a);
      }`,
  })
  const mesh = new T.Mesh(cloth, material)
  scene.add(mesh)
  let x = 0,
    y = 0,
    dx = 0,
    dy = 0,
    vx = 0,
    vy = 0,
    frame = 0,
    last = 0,
    visible = true,
    disposed = false
  function schedule() {
    if (!frame && !disposed && !document.hidden && visible && !renderer.getContext().isContextLost())
      frame = requestAnimationFrame(draw)
  }
  function draw(now: number) {
    frame = 0
    const dt = Math.min((now - last) / 1000, 0.032)
    last = now
    vx += (85 * (dx - x) - 13 * vx) * dt
    vy += (85 * (dy - y) - 13 * vy) * dt
    x += vx * dt
    y += vy * dt
    mesh.rotation.y = x * 0.21
    mesh.rotation.x = y * 0.14
    material.uniforms.bend.value = x
    material.uniforms.twist.value = x * 0.52 + vx * 0.15
    material.uniforms.light.value = -y
    renderer.render(scene, camera)
    ready(true)
    if (Math.abs(dx - x) + Math.abs(dy - y) + Math.abs(vx) + Math.abs(vy) > 0.002) schedule()
  }
  const surface = canvas.parentElement!
  function move(e: PointerEvent) {
    const r = surface.getBoundingClientRect()
    dx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1))
    dy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1))
    schedule()
  }
  function reset() {
    dx = dy = 0
    schedule()
  }
  function resize() {
    const side = Math.min(1450, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)))
    if (side) renderer.setSize(side, side, false)
    schedule()
  }
  const size = new ResizeObserver(resize)
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    schedule()
  })
  size.observe(canvas)
  observer.observe(canvas)
  function lost() {
    ready(false)
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', resize)
  document.addEventListener('visibilitychange', schedule)
  surface.addEventListener('pointermove', move)
  surface.addEventListener('pointerleave', reset)
  surface.addEventListener('pointercancel', reset)
  surface.addEventListener('pointerup', reset)
  resize()
  return () => {
    disposed = true
    cancelAnimationFrame(frame)
    size.disconnect()
    observer.disconnect()
    surface.removeEventListener('pointermove', move)
    surface.removeEventListener('pointerleave', reset)
    surface.removeEventListener('pointercancel', reset)
    surface.removeEventListener('pointerup', reset)
    document.removeEventListener('visibilitychange', schedule)
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', resize)
    cloth.dispose()
    textures.forEach((t) => t.dispose())
    material.dispose()
    renderer.dispose()
  }
}
