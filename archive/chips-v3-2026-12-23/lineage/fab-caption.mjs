import {describe} from './hybrid-caption.mjs?v=fixed3'
import {supply} from './fab-program.mjs?v=gene1'
import {registration} from './gene-write.mjs'
import {flexCycle} from './fab-flex.mjs'
import {carrierPhase} from './fab-carrier.mjs'
import {boardPose} from './fab-board.mjs'
const ids=['I','II','III','IV','V']
const mm=v=>v.toFixed(2)+' mm',deg=v=>v.toFixed(1)+'°'
const site=s=>s==='edge'?'Stiff edge':'Flexure'
const pc=v=>Math.round(v*100)+'%'
export function explain(S){
  const k=S.k,c=S.copy,h=c.hybrid,{s,f}=S.st,g=s.g,a=ids[g],b=ids[g+1]
  if(c.pick||k==='boot')return describe(S)
  let title=s.name,caption=c.soloNote||s.text,status='',note='',rows=[]
  const joint=k==='printLinkage'&&c.soloMode!=='single'&&c.soloMode!=='printTravel'
  if(k==='scan'){
    const r=c.scan
    title=r.blocked&&f>=.74?'No reading':'Self scan'
    const start=h.erased?'Placement file erased. ':''
    caption=r.blocked?(f>=.74?'No terminals found. Writing is locked until the arm reads its own film.':'A cover blocks the wrist optics. The arm repeats the same pass.'):
      r.complete?start+'Both terminals found. Their centre line sits '+mm(r.readMm)+' from the bend datum.':
      r.stage==='approach'?start+'Arm '+a+' turns the reader toward a strip on the inside of its own tail.':
      !r.registered?'The wrist finds a pair of reference marks at the start of the bend.':
      'The line sensor sweeps the strip for two metal terminals. Their position encodes the gene.'
    status=r.blocked?'Reader blocked   /   '+r.count+' of 2 pads':
      r.complete?'Gene   /   '+mm(r.readMm)+'   /   '+site(h.parent):
      r.scanning?'Pass   /   '+mm(31*r.progress)+' of 31 mm':'Arm '+a+'   /   optical reader'
    rows=[['Reader','on wrist '+a],['Placement file',h.erased?'erased':'unused'],['Reference',r.registered?'found':'seeking'],['Terminals',r.count+' / 2'],['Standoff',mm(r.gapMm)],['Offset',r.complete?mm(r.readMm):'no reading']]
    note='The optical line spans 18 mm. The offset is the mean position of two terminal centres relative to two fixed reference marks. Detection uses the model geometry.'
  }else if(k==='mutate'){
    const v=h.gene,p=registration(f,v)
    title=v.changed?'Directed mutation':v.copyOnly?'Unchanged trial':'Copy position'
    const previous=deg(h.prior.angle)
    caption=v.changed?f<.28?'At full travel the film turns '+previous+', below the '+deg(h.acceptance)+' threshold. Try the flexure.':
      f<.78?'The fixture shifts the blank '+mm(v.sourceMm-v.targetMm)+' toward the bend. Only the mounting position changes.':
      'The objective checks the new pad position before writing. The track shape stays the same.':
      v.copyOnly?'Use the unmodified position to test whether the child would pass.':
      'A '+previous+' turn passed the bend test. Keep the offset read from '+a+' for '+b+'.'
    status=mm(v.sourceMm)+'   →   '+mm(p.registerMm)+'   /   '+p.phase
    rows=[['Parent turn',previous],['Threshold',deg(h.acceptance)],['Read',mm(v.sourceMm)],['Current offset',mm(p.registerMm)],['Target',mm(v.targetMm)],['Lift',mm(p.liftMm)]]
    note='This rule chooses between two fixture stops. A low local turn selects the flexure. The inherited information is the pad offset, independent of the bend angle.'
  }else if(k==='laser'){
    const v=h.gene,d=describe(S)
    title='Write the film'
    caption=f<.08?'The dry cell aligns the laser over the first pad on '+b+'’s film.':f<.63?
      'The laser writes a continuous carbon track on '+b+'’s soft film at the '+mm(v.targetMm)+' setting.':d.caption
    status=mm(v.targetMm)+'   /   '+(v.changed?'mutated':'copied')+'   /   '+(f<.63?pc(Math.max(0,(f-.08)/.55))+' written':f<.945?'cover':'test')
    rows=[['Read from '+a,mm(v.sourceMm)],['Written for '+b,mm(v.targetMm)],...d.rows]
    note=d.note
  }else if(k==='stack'){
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
      prior?(h.prior.angle>=h.acceptance?'The parent sample clears the threshold. The next scan can copy its placement.':'The edge turns only 3°. After scanning, the builder will try the flexure.'):
      h.ready?'The film reached '+deg(ref.angle)+' in the test. The child can take control.':'Only '+deg(ref.angle)+' at the edge. The child cannot take control.'
    status=site(h.site)+'   /   '+deg(p.angle)+'   /   '+mm(p.travelMm)+' travel'
    rows=[['Location',site(h.site)],['Probe contact',p.contact?'yes':'no'],['Local turn',deg(p.angle)],['Target','≥ '+deg(h.acceptance)],['Reference',f<.46?'sampling':deg(ref.angle)]]
    note='A clamped tail coupon models bend geometry. Electrical resistance and repeatability remain unmeasured.'
  }else{
    if(k==='printLinkage'){
      title=joint?'Arm and head':f>=.82?'Release the head':'Parallel printing'
      caption=f<.151?'The assistant approaches the arm printer. Across the aisle, one tail lays down the head membrane.':
        joint?(f<.284?'Two tails print the arm on the left. One tail prints the head on the right.':'One tail prints the linkage. The other prints its motor seat at the same time.'):
        f<.45?'The motor seat is complete. The helper leaves while the builder finishes the arm.':
        f<.82?'The head printer folds two skins into a compact stack, one pass at a time.':
        f<.88?'The wrist clears the folded membrane. The opening stays fixed.':
        f<.935?'Bellows inside the parent press the folded head outward in short strokes.':
        'The leading folds clear the opening and begin to fill with air.'
    }
    if(k==='setLinkage'){
      title=f<.32?'Inflate the head':f<.352?'Settle the shell':f<.738?'Cross the aisle':'Seat the head'
      caption=f<.32?'Air fills the space between the two skins, opening the folds from front to back.':
        f<.352?'The shell opens fully. Both contact strips settle onto the glass.':
        f<.738?'Two soft contact strips flex against the glass to move the shell sideways.':
        f<.965?'The shell advances over the drive parts and aligns with the sealed base.':
        'The new head rests on its base. Both openings stay fixed.'
    }
    if(k==='tail_print')caption='The arm printer now makes the tail. Its assistant stays parked.'
    if(k==='drivein'){title='Fit the arm';caption='The new arm folds and rolls into the printed tail.'}
    if(k==='push'){title='Join head and tail';caption='The tail carries the arm to the head made across the aisle. Only the tail moves.'}
    if(k==='approach')caption=g?'The new builder occupies the fixed chamber. The far port stays clear.':'The fixed opening sits 30 mm above the bath. Only the tail moves between ports.'
    if(k==='exit')caption='The wheels cross the glass at a constant height. The lower membrane stays in the bath.'
    if(k==='flood')caption=g===3?'The fourth handoff is complete. V is ready for another build.':b+' takes control. It carries the sensor placement forward to '+ids[g+2]+'.'
    status=k==='printLinkage'?(joint?'Two tails    /    arm print':'Print assistant    /    '+(c.soloMode==='single'?'parked':'in transit')):'Fixed chamber    /    single-tail cycle'
    if(k==='printLinkage')status=joint?'Two tails    /    One tail':f<.82?'Head printer    /    one tail':f<.88?'Wrist clear':f<.935?'Bellows    /    push':'Push    /    first air'
    if(k==='setLinkage')status=f<.32?'Head    /    progressive inflation':f<.352?'Glass contact':f<.738?'Pneumatic steps':f<.965?'Alignment':'Head seated'
    rows=[['Builder',a],['Child',b],['Aperture','fixed'],['Print assistant',joint?'printing':c.soloMode==='printTravel'?'moving':'parked'],['Tail sensor',site(h.parent)]]
    if(k==='approach'||k==='exit')rows.push(['Freeboard','30 mm'])
    if(S.workshops)rows.push(['Head printer',S.workshops.phase])
    if((k==='printLinkage'&&f>=.88||k==='setLinkage'&&f<.352)&&
       Number.isFinite(S.workshops?.feed)&&Number.isFinite(S.workshops?.inflate)){
      rows.push(['Bellows travel',mm(S.workshops.feed*1000)],['Unfolding',pc(S.workshops.inflate)])
    }
    note=caption
  }
  return {title:a+' → '+b+' · '+title,caption,status,rows,note}
}
export const guide=`
<h2>Lineage</h2>
<p><a href="?v=hybrid6&amp;view=form">Inspect the shell</a> · <a href="?v=hybrid6&amp;view=form&amp;shell=water">Check the waterline</a> · <a href="?v=hybrid6&amp;view=form&amp;shell=layers&amp;z=60">Cut a section</a> · <a href="?v=hybrid6&amp;stage=exit&amp;f=.1">Watch the exit</a> · <a href="?v=hybrid6&amp;stage=printLinkage&amp;f=.22">Two tails printing</a></p>
<p>Two skins meet around the fixed opening. Short ties span the cavity above the gel passages. Layers cuts the same geometry every 0.5 mm.</p>
<p>The glass track sits 30 mm above the bath. Water lets you raise the level in section and compare it with a 3 mm crest allowance. This only checks clearance. The model assumes sealed joints and a confined gel bed. Splashes, leaks and gel flow are untested.</p>
<p><a href="?v=hybrid6&amp;stage=printLinkage&amp;f=.24">Both printers</a> · <a href="?v=hybrid6&amp;stage=printLinkage&amp;f=.62&amp;view=headbay">Head printing</a> · <a href="?v=hybrid6&amp;stage=printLinkage&amp;f=.91">Internal push</a> · <a href="?v=hybrid6&amp;stage=setLinkage&amp;f=.15">Inflation</a> · <a href="?v=hybrid6&amp;stage=tail_print">Tail printing</a> · <a href="?v=hybrid6&amp;stage=drivein">Arm insertion</a> · <a href="?v=hybrid6&amp;stage=push">Docking</a></p>
<p>Two tails share the arm print. The assistant prints the motor seat, then parks. The remaining tail finishes the linkage, assembles the arm and prints a folded tail. Across the aisle a single tail makes the next head. Each station has its own fixed opening.</p>
<p>Bellows inside the parent push against the folded head in short strokes. As each section clears the opening, air spreads between the two skins. Soft contact strips move the new shell across the glass to a supplied underwater base. The force readout covers the arm station. Inflation, grip and seating follow prescribed motion. The required pressures and seal strength still need testing.</p>
<h3>What survives a reset?</h3>
<p><a href="?v=hybrid6&amp;stage=scan">Scan the parent</a> · <a href="?v=hybrid6&amp;stage=mutate">See the mutation</a> · <a href="?v=hybrid6&amp;gen=II&amp;stage=scan&amp;erase=1">Read the child after erasure</a></p>
<p>The wrist reads a 31 mm strip on the inner return of its own tail. The gene is one distance along the flat material, from the start of the bend to the centre of the two metal contacts. Try <b>Erase file</b> to remove the simulated placement file and previous test record. The shared reader and the physical pattern remain. <a href="?v=hybrid6&amp;stage=scan&amp;erase=1&amp;fault=blind">Block the reader</a> and the write step cannot start. Unblock it to repeat the pass.</p>
<p>With 21.56 mm of fixture travel the first strip turns through 3°. The model requires 10°, so the dry fixture tries its other stop. This directed mutation moves the registration from 22.52 to 2.55 mm. The laser writes the same pattern at this new position. The new sample turns through 45° and the next generation copies its placement unchanged. <a href="?v=hybrid6&amp;stage=mutate&amp;trial=copy">Copy unchanged</a> keeps the original offset for a comparison. Choose Test position to go straight to the bend test. Seeking elsewhere exits the comparison.</p>
<p>The optical reader detects ideal model features. The placement rule uses a fresh bend test. Optical performance, film installation and sensor calibration remain untested.</p>
<h3>Who makes what?</h3>
<p>At the supplier, patterned copper layers are laminated, drilled and plated. The last part placed here is the power inductor. Solder reflow and inspection happen off screen. The <a href="?v=hybrid6&amp;stage=power">power stage</a> uses an ideal 5 V to 3.3 V example. Its traces and part positions still need electrical and thermal checks.</p>
<p>One arm seats a controller and a reader on a shared carrier. Look inside a <a href="?v=hybrid6&amp;stage=reader&amp;bench=pins">socket</a> or try a <a href="?v=hybrid6&amp;stage=core&amp;fault=leak">vacuum leak</a> and a <a href="?v=hybrid6&amp;stage=reader&amp;fault=shim">short stroke</a>. In the second case all six pins touch, but the catches stay open. Retry repeats the movement.</p>
<p>On a dry bench a laser writes the <a href="?v=hybrid6&amp;stage=laser">carbon sensor</a>. Removing copper from a separate <a href="?v=hybrid6&amp;stage=flex">flex circuit</a> leaves two insulated paths. A press joins the pads. The bench, stock, supplied electronics and transfer to the tail remain external dependencies.</p>
<p>The <a href="?v=hybrid6&amp;stage=verify&amp;f=.1">bend test</a> compares two positions on a tail sample at the same travel. A local turn of 10° allows handoff. The threshold is a design choice. Resistance, fatigue, open-port gel retention, arm travel and sealing require physical tests. <a href="?v=hybrid6&amp;gen=II&amp;stage=core">Follow the next builder</a>.</p>
<h3>Process references</h3>
<p><a href="https://www.asml.com/en/company/stories/2021/semiconductor-manufacturing-process-steps" target="_blank" rel="noopener">ASML · chip fabrication</a><br>
<a href="https://www.eurocircuits.com/technical-guidelines/pcb-manufacturing-technology/making-a-pcb-pcb-manufacture-step-by-step/" target="_blank" rel="noopener">Eurocircuits · multilayer boards</a> · <a href="https://www.eurocircuits.com/technical-guidelines/assembly-manufacturing-technology/pick-place/" target="_blank" rel="noopener">placement</a><br>
<a href="https://www.ti.com/lit/an/slva477c/slva477c.pdf" target="_blank" rel="noopener">Texas Instruments · buck power stage</a> · <a href="https://www.ti.com/lit/ta/ssztal0/ssztal0.pdf" target="_blank" rel="noopener">layout</a><br>
<a href="https://www.sciencedirect.com/science/article/abs/pii/S0030399226006146" target="_blank" rel="noopener">Copper patterning on polyimide</a> · <a href="https://doi.org/10.1002/adfm.201805271" target="_blank" rel="noopener">Laser-induced graphene strain sensors</a></p>`
