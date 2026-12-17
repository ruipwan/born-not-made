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
    const task=f<.12?'Approach':f<.24?'Align':f<.29?'Grip':f<.46?'Lift':f<.65?'Transfer':f<.8?'Seat':'Release'
    caption=f<.24?(cpu?'Arm '+a+' centres its suction cup on a sealed chip package.':
      'The same wrist returns for the sensor interface.'):
      f<.46?'Vacuum holds the flat lid as the wrist lifts the '+name+' clear of the tray.':
      f<.65?'The nozzle stays retracted. The cup carries the '+name+' to chassis '+b+'.':
      f<.8?'The clipped corner aligns with the key in the '+(cpu?'first':'second')+' socket.':
      'The vacuum releases. The '+name+' stays on '+b+' as the wrist rises.'
    status=task+'   /   Cup '+(pick.held?'engaged':'off')+'   /   '+mm(1000*pick.cup[2])+' Z'
    rows=[['Builder',a+'   /   left tool'],['Recipient',b+'   /   '+name],['Cup centre · mm',xyz(pick.cup)],['Support',pick.held?'suction':f<.24?'tray':'seat']]
    note=lines('PICKUP     '+name+' · packaged electronics','POSE       '+xyz(pick.position)+' mm',
      'SUPPORT    '+(pick.held?'arm '+a:f<.24?'stock tray':'chassis '+b),'NEXT       '+(cpu?'fit reader':'check both modules'))
  }
  if(k==='boot'){
    title='Two modules, one chassis'
    caption=f<.55?'The controller on '+b+' wakes first. It asks the second module to identify itself.':
      'The reader answers. Both modules will travel with '+b+' when it leaves the chamber.'
    status='Simulated handshake   /   '+(f<.15?'Power up':f<.55?'Controller on':'Reader ready')
    note=lines('CONTROLLER   '+(f<.15?'off':'on'),'READER       '+(f<.55?'waiting':'ready'),'NEXT         print the arm and fit the motors')
    rows=[['Controller',f<.15?'off':'on'],['Reader',f<.55?'waiting':'ready'],['Handshake','simulated']]
  }
  if(k==='probe'||k==='verify'){
    const parent=k==='probe',test=parent?h.prior:h.check,pass=test.angle>=h.acceptance
    title=parent?'Where does the gate bend?':h.trial?'Control test · outer edge':'The child tests its gate'
    caption=f<.44?'The gate opens halfway. The same 27.85 mm strip follows the moving surface.':
      parent?(changed?'The edge barely bends. Arm '+a+' selects a site 34.8 mm closer to the slit.':
        'The sensor spans the fold. '+a+' keeps that position for '+b+'.'):
      pass?b+' records '+deg(test.angle)+' at half opening. Its controller can start the next build.':
        'The edge falls below the '+deg(h.acceptance)+' test threshold. Handoff is on hold.'
    status='Gap '+mm(h.reading.gap)+'   /   Local bend '+deg(h.reading.angle)+'   /   '+site
    const decision=f<.44?'sampling':parent?(changed?'move to fold':'keep fold'):pass?'enabled':'hold'
    rows=[['Surface',site],['Opening',pct(h.gate)],['Gap',mm(h.reading.gap)],['Local bend',deg(h.reading.angle)],
      ['Half-open target','≥ '+deg(h.acceptance)],[parent?'Next site':'Handoff',decision]]
    note=lines('GEOMETRY    angle across four moving facets','NOW         '+deg(h.reading.angle)+' at '+mm(h.reading.gap)+' gap',
      'REFERENCE   '+(f<.44?'pending':deg(test.angle)+' at half opening'),'DECISION    '+decision,'Electrical response remains unmeasured.')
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
      f<.63?'The press holds the film against the fold while the backing bonds.':
        'The press lets go. The strip stays on the right leaf as the child docks.'
    status='External press   /   '+(f<.43?'Approach':f<.63?'Contact':'Release')
    rows=[['Carrier','vacuum shoe'],['Surface',b+'   /   '+site],['Placement',changed?'34.8 mm inward':'same site'],['Backing',f<.43?'on press':f<.63?'pressed':'on gate']]
    note=lines('SITE        '+old+' → '+site,'CONTACT     '+(f<.43?'approach':f<.63?'hold':'released'),
      'NEXT        dock '+b+' and measure its gate','Transfer from cell and pad sealing are assumed.')
  }
  if(k==='exit')caption='The gate opens. '+b+' drives out carrying its own controller and reader.'
  if(k==='drivein')caption=b+' reverses into the printed tail with both electronic modules on its chassis.'
  if(k==='join')caption=b+' docks to the left side of its new head. The model assumes a link from the gate to its reader.'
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
