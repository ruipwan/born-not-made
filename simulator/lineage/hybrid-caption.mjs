// Explanations are sampled alongside the meshes, including on reverse seeks.
const ids=['I','II','III','IV','V']
const where=site=>site==='bend'?'fold':'outer edge'
const deg=n=>n.toFixed(1)+'°'
const mm=n=>n.toFixed(1)+' mm'
const lines=(...a)=>a.join('\n')
const xyz=p=>p.map(v=>(v*1000).toFixed(1)).join('  ')
const pct=f=>Math.round(Math.min(1,Math.max(0,f))*100)+'%'
export function describe(S){
  const c=S.copy,h=c.hybrid,{s,f}=S.st,k=S.k
  const g=s.g,a=ids[g],b=ids[g+1],next=ids[g+2]
  const step=a+' → '+b
  const changed=h.parent!==h.child
  const old=where(h.parent),site=where(h.site)
  let title=s.name,caption=s.text,status='',note='',rows=[]
  if(k==='approach'){
    title=g?'The child becomes the builder':'One chamber, two tails'
    caption=g?'Arm '+a+' now controls the left tool. Its first task is to fit the controller for '+b+'.':
      'Arm I will fit two supplied modules to II. A second arm helps print the linkage.'
    status='Builder '+a+'   /   Gate sensor at the '+old
  }
  if(c.pick){
    const cpu=k==='core',pick=c.pick,name=cpu?'controller':'reader'
    title=cpu?'01   Compute module':'02   Sensor reader'
    const z=pick.cup[2]*1000,pins=pick.seatState
    const pin=pins.pinCompressionMm,short=1.2-pin
    const latch=pins.latched?'engaged':pins.latchOpenMm>.001?'deflected':'free'
    const task=f<.20?'Approach':f<.295?'Seal':f<.409?'Lift':f<.623?'Transfer':f<.728?'Align':f<.804?'Press':'Release'
    caption=f<.217?'The gripper lines up with the flat lid on the raised feed stand.':
      f<.295?'The lip compresses before the pump draws a vacuum. The tray still carries the load.':
      f<.409?'Arm '+a+' lifts the '+name+' clear of its locating guides.':
      f<.623?'The cup holds the lid level on the way to chassis '+b+'.':
      f<.728?'The cut corner fits one key. Six pins stand 1.20 mm proud of the seat.':
      f<.804?'Spring pins retract. The seal compresses and the catches return behind the heel.':
      'Both catches are home. The valve vents and the empty wrist withdraws.'
    if(pick.blocked&&pick.reason==='vacuum')caption='Vacuum leak. The available force is below the lift threshold. The part stays on its stand.'
    if(pick.blocked&&pick.reason==='retainer')caption='Short stroke. The pins touch but the seal and both catches remain open. Vacuum stays on.'
    if(pick.blocked)title=pick.reason==='retainer'?'Hold · 0.55 mm short':'Hold · vacuum leak'
    status=f>=.728?
      'Pins '+pin.toFixed(2)+' mm   /   Seal '+pins.gasketCompressionMm.toFixed(2)+' mm   /   '+latch:
      task+'   /   Cup Z '+z.toFixed(1)+' mm   /   Δp '+pick.pressure.toFixed(1)+' kPa'
    rows=[['Support',pick.supported],['Cup centre · mm',xyz(pick.cup)],['Lip compression',pick.compression.toFixed(2)+' mm'],
      ['Model vacuum Δp',pick.pressure.toFixed(1)+' kPa'],['Ideal normal force',pick.suction.toFixed(3)+' N'],
      ['Weight · assumed',pick.weight.toFixed(3)+' N'],['Six pins · stroke',pin.toFixed(2)+' mm'],
      ['Seal compression',pins.gasketCompressionMm.toFixed(2)+' mm'],['Retaining clips',latch]]
    note=lines('ARM '+a+'    '+name+' to chassis '+b,
      'CUP      '+(pick.suction>=2*pick.weight?'lift permitted':'below lift threshold'),
      'SEAT     '+(f<.70?'pending':short.toFixed(2)+' mm short of datum'),
      'LATCH    '+latch+'  /  '+pins.latchOpenMm.toFixed(2)+' mm deflection',
      'Vacuum and mass are design inputs.')
  }
  if(k==='boot'){
    title='Socket check'
    caption=f<.55?'The controller powers up first. Empty feed stands retract below the print path.':
      'The reader returns an identity signal in the simulation. The two units stay on chassis '+b+'.'
    status='Assumed response   /   '+(f<.15?'Power up':f<.55?'Controller on':'Reader ready')
    note=lines('CONTROLLER   '+(f<.15?'off':'on'),'READER       '+(f<.55?'waiting':'ready'),'NEXT         print the arm and fit the motors')
    rows=[['Controller',f<.15?'off':'on'],['Reader',f<.55?'waiting':'ready'],['Stand drop',mm(h.cassetteDown*79)],['Handshake','simulated']]
  }
  if(k==='probe'||k==='verify'){
    const parent=k==='probe',test=parent?h.prior:h.check,pass=test.angle>=h.acceptance
    title=parent?'Parent · gate inspection':h.trial?'Control test · outer edge':'Child · gate inspection'
    const probe=Math.min(1,Math.max(0,(h.probeStroke-.85)/.15))*.5
    caption=f<.17?'Two spring probes land on the stationary terminals. The fixture belongs to the test station.':
      f<.46?'The pad end stays anchored. The 27.85 mm strip slides under a loose guide as the gate bends.':
      parent?(changed?'The edge barely bends. Arm '+a+' selects a site 34.8 mm closer to the slit.':
        'The strip spans the fold. Arm '+a+' passes this position on to '+b+'.'):
      pass?'The strip turns '+deg(test.angle)+' at half opening. The geometric check permits the next build.':
        'The outer site falls below the proposed '+deg(h.acceptance)+' threshold. Handoff is on hold.'
    status=f<.17||f>.834?'Probe travel '+probe.toFixed(2)+' mm   /   '+(h.contact?'contact':'clear'):
      'Gap '+mm(h.reading.gap)+'   /   Turn '+deg(h.reading.angle)+'   /   Slip '+mm(h.reading.slipMm)
    const decision=f<.46?'sampling':parent?(changed?'move to fold':'keep fold'):pass?'enabled':'hold'
    rows=[['Surface',site],['Test pins',h.contact?'contact':'free'],['Gate gap',mm(h.reading.gap)],['Local bend',deg(h.reading.angle)],
      ['Free end travel',mm(h.reading.slipMm)],['Assumed threshold','≥ '+deg(h.acceptance)],[parent?'Next site':'Handoff',decision]]
    note=lines('GEOMETRY    27.85 mm sliding strip','NOW         '+deg(h.reading.angle)+' at '+mm(h.reading.gap)+' gap',
      'REFERENCE   '+(f<.46?'pending':deg(test.angle)+' at half opening'),'DECISION    '+decision,'Resistance and friction remain unmeasured.')
  }
  if(k==='laser'){
    const scan=pct((f-.08)/.55)
    title='Dry station · laser writing'
    caption=f<.08?'A fixture holds a flexible polymer film outside the tank.':
      f<.63?'The laser carbonizes a continuous serpentine track between two contact pads.':
      f<.72?'The laser retracts. A roller approaches the patterned film.':
      f<.945?'The roller applies a clear silicone cover and leaves the test pads exposed.':
      'Two probes touch the pads for a proposed continuity test.'
    status='27.85 × 14 mm   /   '+(f<.63?'Trace '+scan:f<.945?'Lamination':'Pad check')
    rows=[['Tool','external dry cell'],['Substrate','polymer film'],['Path written',scan],['Cover',f<.72?'waiting':f<.92?'rolling':'applied'],['Destination',b+'   /   '+site]]
    note=lines('INPUT      polymer film with two pads','PATTERN    eight passes · '+scan,'COVER      clear silicone','OUTPUT     bend sensor for '+b+' · '+site,'Laser settings and resistance are uncalibrated.')
  }
  if(k==='bond'){
    title='Transfer to the new head'
    caption=f<.43?'A press carries the protected strip toward the closed gate of '+b+'.':
      f<.63?'The press fixes the terminal end and the guide. The sensing strip can slide.':
        'The platen withdraws. Two flexible leads run from the strip to the outer terminal.'
    status='External press   /   '+(f<.43?'Approach':f<.63?'Contact':'Release')
    rows=[['Carrier','vacuum shoe'],['Surface',b+'   /   '+site],['Placement',changed?'34.8 mm inward':'same site'],['Backing',f<.43?'on press':f<.63?'pressed':'on gate']]
    note=lines('SITE        '+old+' → '+site,'CONTACT     '+(f<.43?'approach':f<.63?'hold':'released'),
      'NEXT        dock '+b+' and measure its gate','Transfer from cell and pad sealing are assumed.')
  }
  if(k==='exit')caption='The gate opens. '+b+' drives out carrying its own controller and reader.'
  if(k==='drivein')caption=b+' reverses into the printed tail with both electronic modules on its chassis.'
  if(k==='join')caption=b+' docks to the left side of its new head. The next test uses spring probes on a station fixture.'
  if(k==='meet'||k==='flood'){
    const done=k==='flood'&&f>.6
    title=k==='meet'?'Close the new chamber':'The child takes control'
    caption=k==='meet'?'The second arm returns. '+b+' holds the left port with its own tested gate.':
      next?'The controller on '+b+' takes over the left arm. It will pick up the first module for '+next+'.':
        'V is ready to build. The simulation ends after four births.'
    status='Gate '+deg(h.check.angle)+'   /   '+(done?'Control passes to '+b:'Ready for handoff')
    rows=[['New builder',b],['Reference bend',deg(h.check.angle)],['Controller',done?'active':'ready'],['Next recipient',next||'end of run']]
    note=lines('BUILDER    '+a+' → '+b,'RETAIN     '+where(h.child)+' · '+deg(h.check.angle),
      'NEXT       '+(next?'pick controller for '+next:'end of four births'))
  }
  if(!rows.length)rows=[['Builder',a],['Child',b],['Parent sensor',old]]
  return {title:step+' · '+title,caption,status,rows,note}
}
