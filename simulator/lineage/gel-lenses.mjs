// A patch of lenticular cells moulded into each side of the white tail.
// Sites are stations and circumferential samples on the original loft.
// They travel with the skin, including when the new tail turns around.
const patch=[
  [55,37],[56,43],[57,32],[59,48],[60,38],[61,27],[61,43],[62,33],
  [64,48],[65,38],[65,29],[66,43],[67,33],[68,51],[68,24],
  [69,46],[70,37],[71,29],[72,41],[73,49],[74,33],[74,25],
  [75,45],[76,38],[77,29],[78,50],[79,42],[80,34],[80,24],
  [81,46],[82,38],[83,29],[84,51],[85,42],[86,34],[87,25],
  [88,46],[88,38],[89,30],[90,50],[91,42],[92,34],[94,29],
  [94,47],[95,38],[97,43],[98,34],[100,39],[102,35],
  [62,55],[73,55],[85,55],[93,55]
]
// Each successor inherits its parent's pattern and has one new cell on
// either flank. The partner is the same individual in every cycle.
const traces=[[102,43],[105,39],[108,44],[110,40]]
const seeds=patch.concat(traces)
export const cellsPerSide=g=>patch.length+Math.min(traces.length,Math.max(0,g))
export function lensSites(v){
  const points=seeds.map(([i,k])=>v.slice(3*(110*i+k),3*(110*i+k)+3))
  return points.map((p,i)=>{
    const d=points.slice(0,Math.max(i+1,patch.length)).map(q=>Math.hypot(...q.map((a,k)=>a-p[k]))).sort((a,b)=>a-b)
    // Neighbour distances set the size of a cell on the curved surface.
    return [...p,i<patch.length ? .24*(d[1]+d[2]) : .014]
  })
}

// A weighted Voronoi field in object space. The same function defines
// the moulded relief and the optical normal, including at the silhouette.
const field=`
  uniform vec4 uSites[${seeds.length}];
  uniform float uFeed;
  uniform int uSiteCount;
  vec4 cell(vec3 p, out float pulse){
    vec3 offset=vec3(0.);
    float first=4.,second=4.,station=0.;
    if(p.x<-.094 && p.x>-.378 && p.z>.059){
      for(int i=0;i<${seeds.length};i++){
        if(i>=uSiteCount)break;
        vec4 s=uSites[i];
        vec3 q=(vec3(p.x,abs(p.y),p.z)-s.xyz)/s.w;
        float dd=dot(q,q);
        if(dd<first){
          second=first;first=dd;offset=q;station=s.x;
        }else second=min(second,dd);
      }
    }
    pulse=1.-smoothstep(0.,.06,abs(station-mix(-.409,-.038,uFeed)));
    offset.y*=sign(p.y);
    float d=sqrt(first),e=sqrt(second);
    float border=2.*d/max(d+e,.0001);
    // Pinch the perimeter into the main skin instead of giving the
    // patch a second border. Interior cells share a soft hexagonal web.
    float rim=smoothstep(-.205,-.119,p.x)+1.-smoothstep(-.353,-.303,p.x);
    float height=p.z-.52*(p.x+.25);
    rim+=.72*(1.-smoothstep(.087,.151,height));
    return vec4(offset,max((.745+.60*rim)*d,mix(d,border,.94)));
  }
`

function lensShader(shader,sites,state){
  shader.uniforms.uSites=sites
  shader.uniforms.uFeed=state.feed
  shader.uniforms.uSiteCount=state.count
  shader.vertexShader=field+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float pulse;
    float r=cell(position,pulse).w;
    // Recess the valleys, never expand the smooth collision envelope.
    float dip=smoothstep(.05,.93,r)*(1.-smoothstep(1.,1.38,r));
    transformed-=normal*min(.0024,.0016+.0008*pulse)*dip;`)
  shader.fragmentShader=field+'uniform mat3 normalMatrix;\n'+shader.fragmentShader
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float pulse;
    vec4 lens=cell(vDock,pulse);
    float r=lens.w;
    float footprint=clamp(fwidth(r),.008,.45);
    float wet=1.-smoothstep(.83-.52*footprint,1.+.15*footprint,r);
    float coat=1.-smoothstep(.87,1.38,r);
    vec3 ray=normalMatrix*lens.xyz;
    ray-=normal*dot(ray,normal);
    vec3 radial=ray*inversesqrt(max(dot(ray,ray),.00001));
    float curve=(1.02+.57*pulse)*r*wet-.12*(coat-wet);
    vec2 st=vec2(vDock.x+.23*vDock.y,vDock.z-.43*abs(vDock.y));
    float fleck=vnoise(st*405.)-.5;
    float tooth=vnoise(st*131.+2.4)-.5;
    float ceramic=smoothstep(.090,.28,-vDock.x)*(1.-wet);
    vec3 grain=vec3(fleck,tooth,.5*fleck-.3*tooth);
    normal=normalize(normal+curve*radial+.21*ceramic*normalMatrix*grain);
    // The meniscus concentrates the light on the side opposite the
    // lamp. The bright crescent moves with the viewing direction.
    vec3 lamp=normalize(mat3(viewMatrix)*(uLP-vWPw));
    float arc=pow(max(0.,-dot(lamp,radial)),3.);
    float band=1.-smoothstep(.006,.063+.38*footprint,abs(r-.77));
    float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    vec3 eye=normalize(vViewPosition);
    float dotH=clamp(dot(normal,normalize(lamp+eye)),0.,1.);
    float windowLight=smoothstep(.962,.995,dotH);
    float glint=pow(dotH,220.);
    float glass=.18+.14*smoothstep(.21,.72,r)+.27*pulse+.18*arc*band+.15*grazing;
    diffuseColor.rgb*=mix(1.,.965+.17*tooth+.12*fleck,ceramic);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(glass),wet);
    roughnessFactor=mix(roughnessFactor+.13*ceramic,.115+.045*footprint,wet);`)
    .replace('#include <output_fragment>',`#include <output_fragment>
    gl_FragColor.rgb+=wet*vec3((.145+.06*pulse)*band*arc+.085*grazing+.18*windowLight+.94*glint);`)
    .replace('#include <tonemapping_fragment>',`
    gl_FragColor.a=mix(gl_FragColor.a,opacity/.69*mix(.60,.74,wet),coat);
    #include <tonemapping_fragment>`)
}

// Follow deposited volume, not playback time. During a solo print the
// stationary partner has no pressure wave. Seeking never replays a pulse.
export function progress(arm,volume){
  if(arm.pass?.stroke)return arm.pass.kf<0?arm.pass.dome.print:arm.pass.ink
  return arm.fab.head?arm.fab.volume/volume:0
}

export function lensFinish(T,v,parts,tc,program){
  const sites={value:lensSites(v).map(p=>new T.Vector4(...p))}
  let enabled=false
  const surfaces=[]
  function attach(mesh,g=0){
    const m=mesh.material,base=m.onBeforeCompile,key=m.customProgramCacheKey()
    const state={feed:{value:0},count:{value:cellsPerSide(g)}}
    m.onBeforeCompile=shader=>{
      base.call(m,shader)
      if(enabled)lensShader(shader,sites,state)
    }
    m.customProgramCacheKey=()=>enabled?key+'-lens':key
    surfaces.push(m)
    return state
  }
  const a=attach(parts.tail),b=attach(tc.partner.tail.wall)
  const child=attach(tc.tail.wall)
  tc.sites.forEach((site,g)=>attach(site.skin.wall,g))
  return {
    set(value){
      if(enabled===value)return
      enabled=value
      for(const m of surfaces)m.needsUpdate=true
    },
    pose(c,g){
      a.count.value=cellsPerSide(g)
      child.count.value=cellsPerSide(g+1)
      a.feed.value=progress(c,program.jobs.Linkage.volume)
      b.feed.value=progress(c.mate,program.mate.job.volume)
    }
  }
}
