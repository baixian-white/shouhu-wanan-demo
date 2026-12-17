import * as T from 'three'

// A single depth-aware pass for contact shading, distant haze and miniature focus.
export function createFinish(renderer: T.WebGLRenderer) {
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: 4,
  })
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    albedo: { value: target.texture },
    depth: { value: target.depthTexture },
    pixel: { value: new T.Vector2() },
    focus: { value: 100 },
    sun: { value: 1 },
    city: { value: 1 },
    iso: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D albedo, depth;
      uniform vec2 pixel;
      uniform float focus, sun, city, iso;
      varying vec2 coord;
      float sampleDepth(vec2 p) {
        float d=texture2D(depth,p).r;
        return iso>0. ? .45+559.55*d : .45*560./(560.-d*(560.-.45));
      }
      float nearEdge(float d, float other,float span) {
        float delta=(d-other)/span;
        return smoothstep(.12,1.,delta)*(1.-smoothstep(1.1,7.2,delta));
      }
      void main(){
        vec2 uv=coord;
        float d=sampleDepth(uv);
        float spread=clamp(100./focus,.74,2.3);
        float ao=0.;
        vec2 shift=vec2(.714,.7);
        float radius=1.55;
        for(int i=0;i<6;++i) {
          vec2 offset=shift*pixel*spread*radius;
          float span=max(d*.6*pixel.y*radius*spread,.065);
          float a=sampleDepth(uv+offset), b=sampleDepth(uv-offset);
          float occlusion=nearEdge(d,a,span)+nearEdge(d,b,span);
          ao+=occlusion*smoothstep(.14,.84,(d*2.-a-b)/span);
          shift=mat2(-.737,.676,-.676,-.737)*shift;
          radius+=1.38;
        }
        vec3 c=texture2D(albedo,uv).rgb;
        float farAway=smoothstep(.13,.53,(d-focus)/max(60.,focus));
        float dof=city*(farAway+smoothstep(.32,.65,(focus-d)/focus)*.65);
        if (dof>.02) {
          vec2 o=pixel*dof*1.6;
          vec3 soft=texture2D(albedo,uv+o).rgb+texture2D(albedo,uv-o).rgb
              +texture2D(albedo,uv+vec2(o.x,-o.y)).rgb+texture2D(albedo,uv-vec2(o.x,-o.y)).rgb;
          c=mix(c,soft*.25,.68*sqrt(dof));
        }
        c*=1.-min(.5,ao*.132);
        float haze=city*smoothstep(.04,.64,(d-focus)/max(60.,focus));
        vec3 atmosphere=mix(vec3(.028,.073,.108),vec3(.93,.878,.72),sun);
        c=mix(c,atmosphere,haze*.41);
        c+=vec3(1.,.64,.2)*sun*city*.085*pow((1.-uv.x)*uv.y,2.);
        c=mix(vec3(dot(c,vec3(.26,.62,.12))),c,1.065);
        c*=1.-.175*dot(uv-.5,uv-.5);
        gl_FragColor=vec4(max(vec3(0.),c),1.);
        #include <colorspace_fragment>
      }`,
  })
  const plane = new T.PlaneGeometry(2, 2)
  scene.add(new T.Mesh(plane, material))
  return {
    resize() {
      const size = renderer.getDrawingBufferSize(new T.Vector2())
      target.setSize(size.x, size.y)
      uniforms.pixel.value.set(1 / size.x, 1 / size.y)
    },
    draw(world: T.Scene, view: T.Camera, focus: number, street: boolean, night: boolean) {
      renderer.setRenderTarget(target)
      renderer.render(world, view)
      renderer.setRenderTarget(null)
      uniforms.focus.value = focus
      uniforms.iso.value = view instanceof T.OrthographicCamera ? 1 : 0
      uniforms.sun.value = night && street ? 0 : 1
      uniforms.city.value = street ? 1 : 0
      renderer.render(scene, camera)
    },
    dispose() {
      target.dispose()
      plane.dispose()
      material.dispose()
    },
  }
}
