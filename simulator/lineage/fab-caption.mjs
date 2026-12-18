import {describe} from './hybrid-caption.mjs?v=fixed3'
import {supply} from './fab-program.mjs'
import {flexCycle} from './fab-flex.mjs'
import {carrierPhase} from './fab-carrier.mjs'
import {boardPose} from './fab-board.mjs'
const ids=['I','II','III','IV','V']
const mm=v=>v.toFixed(2)+' mm',deg=v=>v.toFixed(1)+'°'
const site=s=>s==='edge'?'Stiff edge':'Flexure'
const pc=v=>Math.round(v*100)+'%'
export function explain(S){
  const k=S.k,c=S.copy,h=c.hybrid,{s,f}=S.st,g=s.g,a=ids[g],b=ids[g+1]
  if(c.pick||k==='boot'||k==='laser')return describe(S)
  let title=s.name,caption=c.soloNote||s.text,status='',note='',rows=[]
  const joint=k==='printLinkage'&&c.soloMode!=='single'&&c.soloMode!=='printTravel'
  if(k==='stack'){
    title='Controller PCB'
    caption='A section through the supplied board separates four copper layers and their insulating cores.'
    status='L1 signal   /   L2 ground   /   L3 power   /   L4 contacts'
    rows=[['Source','PCB supplier'],['Board','17.24 mm'],['Copper layers','4'],['Stack thickness','0.74 mm'],['View',boardPose(k,f).explode>.01?'exploded':'assembled']]
    note='Inner layers are patterned before lamination. Plated holes connect the layers. The spacing is exaggerated in section.'
  }else if(k==='smt'){
    const p=boardPose(k,f)
    title='Surface mount'
    caption=f<.61?'The supplier places the shielded inductor on two paste deposits. The other packages are already on the board.':'The nozzle releases L1. Reflow and inspection follow at the supplier.'
    status='L1    /    2.2 µH    /    '+mm(p.lift)+' to seat'
    rows=[['Source','SMT line'],['Last part','Inductor L1'],['Lateral offset',mm(p.slide)],['Above pad',mm(p.lift)],['Reflow','off screen']]
    note='Stencil print → placement → reflow → inspection. This view isolates the last placement before reflow.'
  }else if(k==='power'){
    const x=supply()
    title='Buck converter'
    caption='Input capacitors feed U2. L1 and the output capacitors smooth the switching waveform. R1 and R2 set the feedback ratio.'
    status='Example   /   5.0 V in   /   3.3 V out   /   650 mA'
    rows=[['Assumed frequency','2.0 MHz'],['L1','2.2 µH'],['Effective output C','22 µF'],['Ideal duty',pc(x.duty)],['Inductor ripple',Math.round(1e3*x.delta)+' mA p–p'],['Peak current',x.peak.toFixed(3)+' A']]
    note='Ideal steady state in continuous conduction. No losses, ESR, control loop, startup or thermal model.'
  }else if(k==='carrier'){
    const p=carrierPhase(f)
    title='Common carrier'
    caption=({modules:'Two sockets share a narrow board under the chassis.',section:'The section cuts through the reader socket. Its spring terminals land on the carrier.',bus:'Power and ground run beside the clock and data traces. Each socket also has two private contacts.',breakout:'The four flex fingers connect in pairs at the two-wire reader interface.'})[p.stage]
    status='VIN    GND    SDA    SCL    /    two local contacts'
    rows=[['Socket contacts','2 × 6'],['Shared bus','I²C'],['Analogue pair','S+   S−'],['Section',p.stage]]
    note='Six contacts per module. The section reveals the bus under the socket. Connector routing is a design study.'
  }else if(k==='flex'){
    const p=flexCycle(f)
    title='Copper on polyimide'
    caption=({stock:'A dry fixture holds copper-clad polyimide.',isolate:'The beam removes copper around two independent nets. The remaining metal forms the conductors.',clear:'The raster removes the excess foil outside the two routes.',coverlay:'The coverlay leaves windows over both pads and the connector fingers.',probe:'Probes meet four separate fingers. Each pair should connect at its sensor pad.'})[p.stage]
    status='18 µm Cu   /   50 µm PI   /   '+p.stage
    rows=[['Interposer','35 × 14 mm'],['Isolation',pc(p.progress)],['Contour',mm(p.travelMm)],['Probe contact',p.contact?'yes':'no'],['Electrical test','pending']]
    note='Ablation removes copper. A different process carbonises the sensor film. No laser recipe or measured resistance is implied.'
  }else if(k==='bond'){
    const p=h.reading
    title='Join the two films'
    caption='The copper pads align with the sensor ends. The press closes on the overlap, away from the bending zone.'
    status='Tail laminate   /   '+p.stage
    rows=[['Contacts','2 pads'],['Interposer','4 fingers'],['Gap',mm(p.liftMm)],['Continuity','unverified']]
    note='Dry coupon study. A conductive bond, tail installation and strain relief require physical trials.'
  }else if(k==='probe'||k==='verify'){
    const p=h.reading,prior=k==='probe',ref=prior?h.prior:h.check
    title=prior?'Parent tail sample':h.trial?'Stiff edge test':'Child tail sample'
    caption=f<.46?'A separate fixture bends a strip of the tail laminate. The chamber stays fixed.':
      prior?(h.child===h.parent?'Keep the sensing position for the next tail.':'The edge barely bends. Move the next strip onto the flexure.'):
      h.ready?'Local bend exceeds the chosen threshold. The child can take control.':'The edge falls below the threshold. Handoff is paused.'
    status=site(h.site)+'   /   '+deg(p.angle)+'   /   '+mm(p.travelMm)+' travel'
    rows=[['Location',site(h.site)],['Probe contact',p.contact?'yes':'no'],['Local turn',deg(p.angle)],['Target','≥ '+deg(h.acceptance)],['Reference',f<.46?'sampling':deg(ref.angle)]]
    note='A clamped tail coupon models bend geometry. Electrical resistance and repeatability remain unmeasured.'
  }else{
    if(k==='approach')caption=g?'The new builder occupies the fixed chamber. The far port stays clear.':'One continuous arch stays in place. Only the tail moves between ports.'
    if(k==='flood')caption=g===3?'The fourth handoff is complete. V is ready for another build.':b+' takes control. It carries the sensor placement forward to '+ids[g+2]+'.'
    status=k==='printLinkage'?(joint?'Two tails    /    arm print':'Print assistant    /    '+(c.soloMode==='single'?'parked':'in transit')):'Fixed chamber    /    single-tail cycle'
    rows=[['Builder',a],['Child',b],['Aperture','fixed'],['Print assistant',joint?'printing':c.soloMode==='printTravel'?'moving':'parked'],['Tail sensor',site(h.parent)]]
    note=caption
  }
  return {title:a+' → '+b+' · '+title,caption,status,rows,note}
}
export const guide=`
<h2>Lineage</h2>
<p><a href="?v=hybrid3&amp;view=form">Inspect the shell</a> · <a href="?v=hybrid3&amp;stage=exit&amp;f=.1">Watch the exit</a> · <a href="?v=hybrid3&amp;stage=printLinkage&amp;f=.22">Two tails printing</a></p>
<p>The mouth is a single open arch. Each bay is already in place. The second tail helps print the arm, then parks. The first tail moves around the chamber to reach both sides. The child takes its new tail to the next bay, 2.4 m away.</p>
<h3>Who makes what?</h3>
<p>At the supplier, patterned copper layers are laminated, drilled and plated. The last part placed here is the power inductor. Solder reflow and inspection happen off screen. The <a href="?v=hybrid3&amp;stage=power">power stage</a> uses an ideal 5 V to 3.3 V example. Its traces and part positions still need electrical and thermal checks.</p>
<p>One arm seats a controller and a reader on a shared carrier. Look inside a <a href="?v=hybrid3&amp;stage=reader&amp;bench=pins">socket</a> or try a <a href="?v=hybrid3&amp;stage=core&amp;fault=leak">vacuum leak</a> and a <a href="?v=hybrid3&amp;stage=reader&amp;fault=shim">short stroke</a>. In the second case all six pins touch, but the catches stay open. Retry repeats the movement.</p>
<p>On a dry bench a laser writes the <a href="?v=hybrid3&amp;stage=laser">carbon sensor</a>. Removing copper from a separate <a href="?v=hybrid3&amp;stage=flex">flex circuit</a> leaves two insulated paths. A press joins the pads. The bench, stock, supplied electronics and transfer to the tail remain external dependencies.</p>
<p>The <a href="?v=hybrid3&amp;stage=verify&amp;f=.1">bend test</a> compares two positions on a tail sample at the same travel. A local turn of 10° allows handoff. The threshold is a design choice. Resistance, fatigue, open-port gel retention, arm travel and sealing require physical tests. <a href="?v=hybrid3&amp;gen=II&amp;stage=core">Follow the next builder</a>.</p>
<h3>Process references</h3>
<p><a href="https://www.asml.com/en/company/stories/2021/semiconductor-manufacturing-process-steps" target="_blank" rel="noopener">ASML · chip fabrication</a><br>
<a href="https://www.eurocircuits.com/technical-guidelines/pcb-manufacturing-technology/making-a-pcb-pcb-manufacture-step-by-step/" target="_blank" rel="noopener">Eurocircuits · multilayer boards</a> · <a href="https://www.eurocircuits.com/technical-guidelines/assembly-manufacturing-technology/pick-place/" target="_blank" rel="noopener">placement</a><br>
<a href="https://www.ti.com/lit/an/slva477c/slva477c.pdf" target="_blank" rel="noopener">Texas Instruments · buck power stage</a> · <a href="https://www.ti.com/lit/ta/ssztal0/ssztal0.pdf" target="_blank" rel="noopener">layout</a><br>
<a href="https://www.sciencedirect.com/science/article/abs/pii/S0030399226006146" target="_blank" rel="noopener">Copper patterning on polyimide</a> · <a href="https://doi.org/10.1002/adfm.201805271" target="_blank" rel="noopener">Laser-induced graphene strain sensors</a></p>`
