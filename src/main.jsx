import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import './styles.css'

const PART_CATALOG = [
  ['Engine Oil 10W-30 1L','Fluids',320,450],['Engine Oil 10W-40 1L','Fluids',350,480],['Gear Oil 80W-90','Fluids',180,250],['Brake Fluid DOT 4','Fluids',180,260],['Coolant 1L','Fluids',180,250],
  ['Oil Filter','Engine',90,140],['Air Filter','Engine',140,220],['Fuel Filter','Engine',80,130],['Spark Plug - Standard','Engine',110,170],['Spark Plug - Iridium','Engine',450,650],['Clutch Cable','Controls',90,150],['Accelerator Cable','Controls',80,140],['Choke Cable','Controls',80,130],
  ['Front Brake Pad','Brakes',320,500],['Rear Brake Shoe','Brakes',260,420],['Front Brake Disc','Brakes',900,1250],['Rear Brake Disc','Brakes',800,1100],['Brake Caliper Seal Kit','Brakes',220,350],['Brake Shoe Spring Set','Brakes',90,150],
  ['Drive Chain','Transmission',650,900],['Chain Sprocket Kit','Transmission',1050,1450],['Front Sprocket','Transmission',220,320],['Rear Sprocket','Transmission',420,600],['Clutch Plate Set','Transmission',900,1250],['Clutch Cable Adjuster','Transmission',70,110],
  ['Battery 2.5Ah','Electrical',850,1100],['Battery 4Ah','Electrical',1150,1450],['Battery 5Ah','Electrical',1350,1700],['Headlight Bulb 12V','Electrical',90,160],['Tail Light Bulb','Electrical',60,100],['Indicator Bulb','Electrical',40,80],['Horn 12V','Electrical',120,200],['Relay 12V','Electrical',100,170],['Fuse Set','Electrical',40,80],['Ignition Coil','Electrical',550,800],['Starter Relay','Electrical',220,350],['Regulator Rectifier','Electrical',500,750],
  ['Front Tyre 2.75-18','Tyres',1250,1650],['Rear Tyre 3.00-18','Tyres',1450,1900],['Tubeless Tyre 90/90-12','Tyres',1800,2300],['Tubeless Tyre 100/90-12','Tyres',2100,2700],['Tube 18 inch','Tyres',180,260],['Tube 12 inch','Tyres',160,230],
  ['Front Fork Oil Seal','Suspension',180,300],['Rear Shock Bush Set','Suspension',180,300],['Steering Cone Set','Suspension',350,520],['Swingarm Bush Set','Suspension',180,280],
  ['Clutch Lever','Controls',120,200],['Brake Lever','Controls',120,200],['Mirror Pair','Body',280,450],['Footrest Rubber Pair','Body',100,160],['Side Stand Spring','Body',60,100],['Main Stand Spring','Body',70,120],
  ['Chain Cleaner','Consumables',180,280],['Chain Lube Spray','Consumables',220,330],['Degreaser 500ml','Consumables',130,200],['Grease 100g','Consumables',70,110],['WD-40 / Multi Spray','Consumables',220,330],
  ['Clutch Switch','Electrical',80,140],['Brake Switch','Electrical',80,140],['Speedometer Cable','Controls',120,200],['Throttle Grip Pair','Controls',180,280],['Footrest Set','Body',350,500],['Number Plate Frame','Body',120,180],
  ['Gasket Set - Engine','Engine',300,500],['Head Gasket','Engine',250,420],['Valve Cover Gasket','Engine',140,220],['O-Ring Set','Engine',100,160],['Kick Starter Rubber','Engine',70,120],['Kick Lever','Engine',260,380]
].map(([name,category,purchase,selling],i)=>({id:i+1,name,category,purchase,selling,stock: i<18? (i%4)+3 : 8, min:2}))

const initialCustomers=[{id:1,name:'Demo Customer',phone:'9999999999',address:'Local',visits:0}]
const initialEmployees=[{id:1,name:'Amit',role:'Mechanic',phone:'9000000001'}]
const initialVehicles=[]
const initialServices=[]
const initialBills=[]
const SECTIONS=['Dashboard','Customers','Vehicles','Service Jobs','Employees','Spare Parts','Bills & Payments']
const STATUS_OPTIONS=['Pending','In Progress','Waiting for Parts','Completed']

const envUrl = import.meta.env.VITE_SUPABASE_URL
const envKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const supabase = envUrl && envKey ? createClient(envUrl, envKey) : null

function money(n){return `₹${Number(n||0).toFixed(2)}`}

// ---------- Voice command parsing ----------
// Tries fast local matching first (no network, no API key needed).
// Falls back to a serverless AI endpoint (/api/voice-command) for anything it can't confidently parse.
function parseLocalCommand(raw){
  const t = raw.toLowerCase().trim()
  const sectionAliases = {
    'dashboard':'Dashboard','home':'Dashboard',
    'customer':'Customers','customers':'Customers',
    'vehicle':'Vehicles','vehicles':'Vehicles','bikes':'Vehicles',
    'service':'Service Jobs','services':'Service Jobs','service job':'Service Jobs','service jobs':'Service Jobs','jobs':'Service Jobs',
    'employee':'Employees','employees':'Employees','staff':'Employees','mechanics':'Employees',
    'parts':'Spare Parts','spare parts':'Spare Parts','inventory':'Spare Parts','stock':'Spare Parts',
    'bill':'Bills & Payments','bills':'Bills & Payments','payment':'Bills & Payments','payments':'Bills & Payments','billing':'Bills & Payments'
  }
  if(/\b(start|create|new)\b.*\bservice\b/.test(t)) return {action:'startJob'}
  if(/\badd\b.*\bemployee\b/.test(t)) return {action:'goto', section:'Employees', open:'addEmployee'}
  for(const key of Object.keys(sectionAliases)){
    if(t.includes('go to '+key) || t.includes('show '+key) || t.includes('open '+key) || t===key){
      return {action:'goto', section:sectionAliases[key]}
    }
  }
  const findCustomer = t.match(/find customer (.+)/) || t.match(/search customer (.+)/) || t.match(/look ?up customer (.+)/)
  if(findCustomer) return {action:'search', section:'Customers', query:findCustomer[1].trim()}
  const findVehicle = t.match(/find (?:vehicle|bike) (.+)/) || t.match(/search (?:vehicle|bike) (.+)/)
  if(findVehicle) return {action:'search', section:'Vehicles', query:findVehicle[1].trim()}
  const findPart = t.match(/find part (.+)/) || t.match(/search part[s]? (.+)/)
  if(findPart) return {action:'search', section:'Spare Parts', query:findPart[1].trim()}
  if(/low stock/.test(t)) return {action:'goto', section:'Dashboard'}
  return null
}

async function parseWithAI(raw){
  try{
    const res = await fetch('/api/voice-command', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ text: raw, sections: SECTIONS })
    })
    if(!res.ok) return null
    const data = await res.json()
    return data && data.action ? data : null
  }catch{ return null }
}

function useVoiceCommand({setSection, startJob, setPendingQuery, addToast, setOpenAddEmployee}){
  const [listening,setListening]=useState(false)
  const recRef = useRef(null)
  const supported = typeof window!=='undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)

  async function handleTranscript(text){
    addToast('Heard: "'+text+'"')
    let cmd = parseLocalCommand(text)
    if(!cmd) cmd = await parseWithAI(text)
    if(!cmd){ addToast("Didn't catch a command — try again."); return }
    if(cmd.action==='startJob') startJob()
    else if(cmd.action==='goto'){
      setSection(cmd.section)
      if(cmd.open==='addEmployee') setOpenAddEmployee(true)
      if(cmd.query) setPendingQuery({section:cmd.section, query:cmd.query})
    } else if(cmd.action==='search'){
      setSection(cmd.section)
      setPendingQuery({section:cmd.section, query:cmd.query})
    }
  }

  function start(){
    if(!supported){ addToast('Voice recognition is not supported in this browser.'); return }
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new Rec()
    rec.lang='en-IN'; rec.interimResults=false; rec.maxAlternatives=1
    rec.onstart=()=>setListening(true)
    rec.onerror=()=>setListening(false)
    rec.onend=()=>setListening(false)
    rec.onresult=(e)=>{ const text=e.results[0][0].transcript; handleTranscript(text) }
    recRef.current=rec
    rec.start()
  }
  return {listening, start, supported}
}

function App(){
  const [section,setSection]=useState('Dashboard')
  const [customers,setCustomers]=useState(load('rag_customers',initialCustomers))
  const [employees,setEmployees]=useState(load('rag_employees',initialEmployees))
  const [vehicles,setVehicles]=useState(load('rag_vehicles',initialVehicles))
  const [parts,setParts]=useState(load('rag_parts',PART_CATALOG))
  const [services,setServices]=useState(load('rag_services',initialServices))
  const [bills,setBills]=useState(load('rag_bills',initialBills))
  const [wizard,setWizard]=useState(null)
  const [selectedCustomer,setSelectedCustomer]=useState(null)
  const [toast,setToast]=useState('')
  const [openAddEmployee,setOpenAddEmployee]=useState(false)
  const [editingService,setEditingService]=useState(null)
  const [pendingQuery,setPendingQuery]=useState(null)
  useEffect(()=>{save('rag_customers',customers);save('rag_employees',employees);save('rag_vehicles',vehicles);save('rag_parts',parts);save('rag_services',services);save('rag_bills',bills)},[customers,employees,vehicles,parts,services,bills])
  const revenue=bills.reduce((a,b)=>a+b.total,0), paid=bills.reduce((a,b)=>a+b.paid,0)
  const active=services.filter(s=>s.status!=='Completed').length
  const low=parts.filter(p=>p.stock<=p.min)
  const addToast=(m)=>{setToast(m);setTimeout(()=>setToast(''),2500)}
  function startJob(){setWizard({step:1,customer:null,vehicle:null,employee:null,complaint:'',workDone:'',items:[],labour:0,discount:0,paid:0,method:'Cash'})}
  function saveCustomer(data){const c={id:Date.now(),...data,visits:0};setCustomers([...customers,c]);setSelectedCustomer(c);addToast('Customer saved. Continue to vehicle.');setWizard(w=>({...w,customer:c,step:2}))}
  function saveVehicle(data){const v={id:Date.now(),customerId:wizard.customer.id,...data};setVehicles([...vehicles,v]);setWizard(w=>({...w,vehicle:v,step:3}));addToast('Vehicle saved. Continue to service.')}
  function finalize(){const serviceId=Date.now(); const partsTotal=wizard.items.reduce((a,i)=>a+i.qty*i.price,0); const subtotal=partsTotal+Number(wizard.labour||0); const total=Math.max(0,subtotal*(1-Number(wizard.discount||0)/100)); const svc={id:serviceId,vehicleId:wizard.vehicle.id,customerId:wizard.customer.id,employeeId:wizard.employee?.id||null,complaint:wizard.complaint,workDone:wizard.workDone,items:wizard.items,labour:Number(wizard.labour||0),partsTotal,status:'Completed',date:new Date().toLocaleString()}; setServices([svc,...services]); setParts(parts.map(p=>{const used=wizard.items.find(i=>i.partId===p.id);return used?{...p,stock:p.stock-used.qty}:p})); const bill={id:serviceId,serviceId,customerId:wizard.customer.id,subtotal,total,discount:Number(wizard.discount||0),paid:Number(wizard.paid||0),method:wizard.method,status:Number(wizard.paid||0)>=total?'Paid':Number(wizard.paid||0)>0?'Partial':'Pending',date:new Date().toLocaleString()};setBills([bill,...bills]);setCustomers(customers.map(c=>c.id===wizard.customer.id?{...c,visits:(c.visits||0)+1}:c));setWizard(null);setSection('Dashboard');addToast('Service, inventory and bill saved successfully.');}
  function addEmployee(data){const e={id:Date.now(),...data};setEmployees([...employees,e]);addToast('Employee added.');setOpenAddEmployee(false)}
  function updateService(id,patch){setServices(services.map(s=>s.id===id?{...s,...patch}:s));addToast('Service job updated.')}
  function recordExtraPayment(serviceId,amount){setBills(bills.map(b=>{if(b.serviceId!==serviceId)return b;const paidNow=Number(b.paid||0)+Number(amount||0);return {...b,paid:paidNow,status:paidNow>=b.total?'Paid':paidNow>0?'Partial':'Pending'}}));addToast('Payment recorded.')}

  const voice = useVoiceCommand({setSection, startJob, setPendingQuery, addToast, setOpenAddEmployee})

  const content = wizard ? <Wizard wizard={wizard} setWizard={setWizard} customers={customers} employees={employees} vehicles={vehicles} parts={parts} onSaveCustomer={saveCustomer} onSaveVehicle={saveVehicle} onFinish={finalize}/> : <Main section={section} setSection={setSection} customers={customers} employees={employees} vehicles={vehicles} parts={parts} services={services} bills={bills} revenue={revenue} paid={paid} active={active} low={low} startJob={startJob} setParts={setParts} addToast={addToast} openAddEmployee={openAddEmployee} setOpenAddEmployee={setOpenAddEmployee} onAddEmployee={addEmployee} onEditService={setEditingService} pendingQuery={pendingQuery} clearPendingQuery={()=>setPendingQuery(null)}/>
  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><div className="logo">RA</div><div><strong>ROHAN AUTO</strong><span>GARAGE MANAGEMENT</span></div></div>
      <div className="navLabel">WORKSHOP</div>
      {SECTIONS.map(x=><button key={x} className={section===x&&!wizard?'nav active':'nav'} onClick={()=>{setSection(x);setWizard(null)}}>{icon(x)}<span>{x}</span></button>)}
      <div className="sidebarBottom"><span className="online">● Online</span><small>Phase 1 · Core Operations</small></div>
    </aside>
    <main className="main">
      <header className="top">
        <div><div className="crumb">ROHAN AUTO GARAGE</div><h1>{wizard?'New Service Job':section}</h1><p>{wizard?'Guided workflow — one step at a time.':'Run the workshop from one place.'}</p></div>
        <div className="topActions">
          <button className={voice.listening?'ghost mic listening':'ghost mic'} onClick={voice.start} title={voice.supported?'Tap and speak a command':'Voice not supported in this browser'}>🎤 {voice.listening?'Listening…':'Voice'}</button>
          <button className="ghost" onClick={()=>alert('PWA-ready. Supabase mode: '+(supabase?'connected config detected':'not configured yet'))}>☁ {supabase?'Supabase Ready':'Local Demo Mode'}</button>
          <button className="primary" onClick={startJob}>＋ New Service</button>
        </div>
      </header>
      {content}
      {toast&&<div className="toast">✓ {toast}</div>}
    </main>
    {editingService && <ServiceEditModal service={editingService} employees={employees} onClose={()=>setEditingService(null)} onSave={(patch)=>{updateService(editingService.id,patch);setEditingService(null)}} onPayment={(amt)=>recordExtraPayment(editingService.id,amt)}/>}
  </div>
}

function Main(p){
  if(p.section==='Dashboard')return <Dashboard {...p}/>
  if(p.section==='Customers')return <Customers customers={p.customers} startJob={p.startJob} pendingQuery={p.pendingQuery} clearPendingQuery={p.clearPendingQuery}/>
  if(p.section==='Vehicles')return <Vehicles vehicles={p.vehicles} customers={p.customers} pendingQuery={p.pendingQuery} clearPendingQuery={p.clearPendingQuery}/>
  if(p.section==='Service Jobs')return <Services services={p.services} vehicles={p.vehicles} customers={p.customers} onEditService={p.onEditService}/>
  if(p.section==='Employees')return <Employees employees={p.employees} open={p.openAddEmployee} setOpen={p.setOpenAddEmployee} onAdd={p.onAddEmployee}/>
  if(p.section==='Spare Parts')return <Parts parts={p.parts} setParts={p.setParts} pendingQuery={p.pendingQuery} clearPendingQuery={p.clearPendingQuery}/>
  return <Bills bills={p.bills} customers={p.customers} services={p.services}/>
}
function Dashboard(p){return <><section className="hero"><div><div className="tag">WORKSHOP OVERVIEW</div><h2>Keep every bike, customer & bill moving.</h2><p>Track today's work and spot the important things without digging through spreadsheets.</p></div><button className="primary big" onClick={p.startJob}>Start a new service</button></section><div className="cards"><Card title="Customers" value={p.customers.length} note="registered"/><Card title="Vehicles" value={p.vehicles.length} note="tracked"/><Card title="Active Jobs" value={p.active} note="in progress"/><Card title="Revenue" value={money(p.revenue)} note="billed"/></div><div className="grid2"><Panel title="Low Stock"><Table headers={['Part','Category','Stock','Minimum']} rows={p.low.map(x=>[x.name,x.category,x.stock,x.min])}/>{!p.low.length&&<Empty text="Stock levels look healthy."/>}</Panel><Panel title="Quick actions"><div className="quick"><button onClick={p.startJob}>＋ Create service</button><button onClick={()=>p.setSection('Spare Parts')}>▤ Manage parts</button><button onClick={()=>p.setSection('Customers')}>◌ Customer history</button><button onClick={()=>p.setSection('Bills & Payments')}>₹ Payments</button></div></Panel></div></>}

function Customers({customers,startJob,pendingQuery,clearPendingQuery}){
  const [q,setQ]=useState('')
  useEffect(()=>{ if(pendingQuery && pendingQuery.section==='Customers'){ setQ(pendingQuery.query); clearPendingQuery() } },[pendingQuery])
  const filtered = customers.filter(c=>c.name.toLowerCase().includes(q.toLowerCase()) || (c.phone||'').includes(q))
  return <Panel title="Customer Database"><div className="toolbar"><input className="searchInput" placeholder="Search by name or phone…" value={q} onChange={e=>setQ(e.target.value)}/><button className="primary" onClick={startJob}>＋ Add via service workflow</button></div><Table headers={['Customer','Phone','Address','Visits']} rows={filtered.map(c=>[c.name,c.phone,c.address||'-',c.visits||0])}/>{!filtered.length&&<Empty text="No matching customers."/>}</Panel>
}
function Vehicles({vehicles,customers,pendingQuery,clearPendingQuery}){
  const [q,setQ]=useState('')
  useEffect(()=>{ if(pendingQuery && pendingQuery.section==='Vehicles'){ setQ(pendingQuery.query); clearPendingQuery() } },[pendingQuery])
  const map=Object.fromEntries(customers.map(c=>[c.id,c.name]))
  const filtered=vehicles.filter(v=>(v.registration+' '+v.brand+' '+v.model).toLowerCase().includes(q.toLowerCase()))
  return <Panel title="Vehicle Register"><div className="toolbar"><input className="searchInput" placeholder="Search by registration or model…" value={q} onChange={e=>setQ(e.target.value)}/></div><Table headers={['Registration','Brand / Model','Owner','KM','Insurance','PUC']} rows={filtered.map(v=>[v.registration,v.brand+' '+v.model,map[v.customerId]||'-',v.km||0,v.insurance||'-',v.puc||'-'])}/>{!filtered.length&&<Empty text="No bikes match. Start a service to add the first vehicle."/>}</Panel>
}
function Services({services,vehicles,customers,onEditService}){
  const vm=Object.fromEntries(vehicles.map(v=>[v.id,v.registration])), cm=Object.fromEntries(customers.map(c=>[c.id,c.name]))
  return <Panel title="Service Jobs"><p className="hint">Tap any job to update its status, add notes, or record a payment.</p><div className="tableWrap"><table><thead><tr>{['Job','Customer','Bike','Complaint','Status','Date'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{services.map(s=><tr key={s.id} className="clickableRow" onClick={()=>onEditService(s)}><td>#{s.id}</td><td>{cm[s.customerId]}</td><td>{vm[s.vehicleId]}</td><td>{s.complaint||'-'}</td><td><Badge text={s.status}/></td><td>{s.date}</td></tr>)}</tbody></table></div>{!services.length&&<Empty text="No service jobs yet."/>}</Panel>
}
function Employees({employees,open,setOpen,onAdd}){
  return <Panel title="Employees"><div className="toolbar"><button className="primary" onClick={()=>setOpen(true)}>＋ Add Employee</button></div><Table headers={['Name','Role','Phone','Status']} rows={employees.map(e=>[e.name,e.role,e.phone||'-',<Badge text="Active"/>])}/>{open && <AddEmployeeModal onClose={()=>setOpen(false)} onAdd={onAdd}/>}</Panel>
}
function AddEmployeeModal({onClose,onAdd}){
  const [f,setF]=useState({name:'',role:'Mechanic',phone:''})
  const upd=(k,v)=>setF({...f,[k]:v})
  return <Modal title="Add Employee" onClose={onClose}>
    <div className="formgrid">
      <Field label="Full name" value={f.name} onChange={v=>upd('name',v)}/>
      <label>Role<select value={f.role} onChange={e=>upd('role',e.target.value)}><option>Mechanic</option><option>Helper</option><option>Front Desk</option><option>Manager</option><option>Electrician</option></select></label>
      <Field label="Phone" value={f.phone} onChange={v=>upd('phone',v)}/>
    </div>
    <Footer disabled={!f.name||!f.phone} cancel={onClose} next={()=>onAdd(f)} nextLabel="Add Employee"/>
  </Modal>
}
function ServiceEditModal({service,employees,onClose,onSave,onPayment}){
  const [status,setStatus]=useState(service.status)
  const [workDone,setWorkDone]=useState(service.workDone||'')
  const [extraPayment,setExtraPayment]=useState('')
  return <Modal title={'Service Job #'+service.id} onClose={onClose}>
    <div className="formgrid">
      <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}>{STATUS_OPTIONS.map(s=><option key={s}>{s}</option>)}</select></label>
      <label className="wide">Complaint<div className="readonlyBox">{service.complaint||'-'}</div></label>
      <label className="wide">Work done / notes<textarea value={workDone} onChange={e=>setWorkDone(e.target.value)} placeholder="Update work notes…"/></label>
    </div>
    <div className="paymentRow">
      <Field label="Record additional payment" type="number" value={extraPayment} onChange={setExtraPayment}/>
      <button className="ghost" onClick={()=>{ if(Number(extraPayment)>0){ onPayment(Number(extraPayment)); setExtraPayment('') } }}>＋ Add Payment</button>
    </div>
    <Footer cancel={onClose} next={()=>onSave({status,workDone})} nextLabel="Save Changes"/>
  </Modal>
}
function Parts({parts,setParts,pendingQuery,clearPendingQuery}){
  const [q,setQ]=useState('')
  useEffect(()=>{ if(pendingQuery && pendingQuery.section==='Spare Parts'){ setQ(pendingQuery.query); clearPendingQuery() } },[pendingQuery])
  const filtered=parts.filter(p=>(p.name+' '+p.category).toLowerCase().includes(q.toLowerCase()))
  return <Panel title="Spare Parts Catalog"><div className="search"><input placeholder="Search common parts…" value={q} onChange={e=>setQ(e.target.value)}/><span>{filtered.length} parts</span></div><div className="catalog">{filtered.map(p=><div className="partCard" key={p.id}><div><b>{p.name}</b><small>{p.category}</small></div><div className="partMeta"><span>{money(p.selling)}</span><span className={p.stock<=p.min?'stock low':'stock'}>{p.stock} in stock</span></div></div>)}</div></Panel>
}
function Bills({bills,customers}){const cm=Object.fromEntries(customers.map(c=>[c.id,c.name]));return <Panel title="Bills & Payments"><Table headers={['Bill','Customer','Subtotal','Discount','Total','Paid','Status','Method']} rows={bills.map(b=>['#'+b.id,cm[b.customerId],money(b.subtotal),b.discount+'%',money(b.total),money(b.paid),<Badge text={b.status}/>,b.method])}/>{!bills.length&&<Empty text="No bills yet."/>}</Panel>}
function Wizard({wizard,setWizard,customers,employees,vehicles,parts,onSaveCustomer,onSaveVehicle,onFinish}){const set=(k,v)=>setWizard(w=>({...w,[k]:v}));const step=wizard.step;const stepTitles=['Customer','Vehicle','Service','Parts','Bill & Payment']; const customer=wizard.customer; const currentVehicle=wizard.vehicle; let body;
 if(step===1) body=<CustomerStep onNext={onSaveCustomer} />
 if(step===2) body=<VehicleStep customer={customer} onBack={()=>set('step',1)} onNext={onSaveVehicle}/>
 if(step===3) body=<ServiceStep employees={employees} wizard={wizard} set={set}/>
 if(step===4) body=<PartsStep parts={parts} wizard={wizard} set={set}/>
 if(step===5) body=<BillStep wizard={wizard} set={set} onFinish={onFinish} />
 return <div className="wizard"><div className="steps">{stepTitles.map((t,i)=><div key={t} className={i+1===step?'step active':i+1<step?'step done':'step'}><span>{i+1<step?'✓':i+1}</span>{t}</div>)}</div><div className="wizardCard">{body}</div></div>}
function CustomerStep({onNext}){const [f,setF]=useState({name:'',phone:'',address:''});return <Step title="Customer details" text="Start with the owner of the bike."><div className="formgrid"><Field label="Full name" value={f.name} onChange={v=>setF({...f,name:v})}/><Field label="Mobile number" value={f.phone} onChange={v=>setF({...f,phone:v})}/><Field label="Address" value={f.address} onChange={v=>setF({...f,address:v})} wide/></div><Footer disabled={!f.name||!f.phone} next={()=>onNext(f)} cancel={()=>location.reload()}/></Step>}
function VehicleStep({customer,onBack,onNext}){const [f,setF]=useState({registration:'',brand:'Honda',model:'Activa',year:'',km:'',insurance:'',puc:'',lastOil:'',nextOil:''});const upd=(k,v)=>setF({...f,[k]:v});return <Step title="Vehicle details" text={`Owner: ${customer.name} · ${customer.phone}`}><div className="formgrid"><Field label="Registration number" value={f.registration} onChange={v=>upd('registration',v)} placeholder="MH-15-AB-1234"/><Field label="Brand" value={f.brand} onChange={v=>upd('brand',v)}/><Field label="Model" value={f.model} onChange={v=>upd('model',v)}/><Field label="Year" value={f.year} onChange={v=>upd('year',v)}/><Field label="Current KM" value={f.km} onChange={v=>upd('km',v)}/><Field label="Insurance expiry" type="date" value={f.insurance} onChange={v=>upd('insurance',v)}/><Field label="PUC expiry" type="date" value={f.puc} onChange={v=>upd('puc',v)}/><Field label="Last oil change" type="date" value={f.lastOil} onChange={v=>upd('lastOil',v)}/></div><Footer disabled={!f.registration||!f.brand||!f.model} back={onBack} next={()=>onNext(f)}/></Step>}
function ServiceStep({employees,wizard,set}){return <Step title="Service complaint & mechanic" text="Tell the workshop what the bike needs."><div className="formgrid"><label>Mechanic<select value={wizard.employee?.id||''} onChange={e=>set('employee',employees.find(x=>x.id===Number(e.target.value))||null)}><option value="">Select mechanic</option>{employees.map(e=><option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</select></label><Field label="Labour charge" type="number" value={wizard.labour} onChange={v=>set('labour',v)}/><label className="wide">Complaint<textarea value={wizard.complaint} onChange={e=>set('complaint',e.target.value)} placeholder="e.g. brake noise, engine service…"/></label><label className="wide">Work to be done / notes<textarea value={wizard.workDone} onChange={e=>set('workDone',e.target.value)} placeholder="Inspection notes or planned repair…"/></label></div><Footer disabled={!wizard.complaint} back={()=>set('step',2)} next={()=>set('step',4)}/></Step>}
function PartsStep({parts,wizard,set}){const [q,setQ]=useState('');const filtered=parts.filter(p=>(p.name+' '+p.category).toLowerCase().includes(q.toLowerCase()));const items=wizard.items;const add=(p)=>{if(items.some(i=>i.partId===p.id))return;set('items',[...items,{partId:p.id,name:p.name,qty:1,price:p.selling,category:p.category}])};const change=(id,qty)=>set('items',items.map(i=>i.partId===id?{...i,qty:Math.max(1,Math.min(Number(qty)||1,parts.find(p=>p.id===id)?.stock||1))}:i));return <Step title="Spare parts" text="Search and add commonly used parts. Stock is reduced automatically when you finish the job."><div className="split"><div><input className="searchInput" placeholder="Search part catalog…" value={q} onChange={e=>setQ(e.target.value)}/><div className="partPicker">{filtered.slice(0,18).map(p=><button key={p.id} onClick={()=>add(p)} disabled={p.stock<1}><span>{p.name}</span><small>{p.category} · {money(p.selling)} · Stock {p.stock}</small></button>)}</div></div><div className="selected"><h4>Selected parts</h4>{items.map(i=><div className="selectedRow" key={i.partId}><div><b>{i.name}</b><small>{money(i.price)} each</small></div><input type="number" min="1" value={i.qty} onChange={e=>change(i.partId,e.target.value)}/><strong>{money(i.qty*i.price)}</strong><button onClick={()=>set('items',items.filter(x=>x.partId!==i.partId))}>×</button></div>)}{!items.length&&<Empty text="Click a part on the left to add it."/>}<div className="totalLine"><span>Parts total</span><b>{money(items.reduce((a,i)=>a+i.qty*i.price,0))}</b></div></div></div><Footer back={()=>set('step',3)} next={()=>set('step',5)}/></Step>}
function BillStep({wizard,set,onFinish}){const partsTotal=wizard.items.reduce((a,i)=>a+i.qty*i.price,0), subtotal=partsTotal+Number(wizard.labour||0), total=Math.max(0,subtotal*(1-Number(wizard.discount||0)/100));return <Step title="Bill & payment" text="Review the final amount before saving the service."><div className="billPreview"><div><span>Spare parts</span><b>{money(partsTotal)}</b></div><div><span>Labour</span><b>{money(wizard.labour)}</b></div><div className="sum"><span>Subtotal</span><b>{money(subtotal)}</b></div><div className="formgrid compact"><Field label="Discount %" type="number" value={wizard.discount} onChange={v=>set('discount',v)}/><Field label="Paid amount" type="number" value={wizard.paid} onChange={v=>set('paid',v)}/><label>Payment method<select value={wizard.method} onChange={e=>set('method',e.target.value)}><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Credit</option></select></label></div><div className="grand"><span>FINAL TOTAL</span><b>{money(total)}</b></div></div><Footer back={()=>set('step',4)} next={onFinish} nextLabel="Save service & bill"/></Step>}
function Step({title,text,children}){return <div><div className="stepHead"><div><span className="tag">GUIDED ENTRY</span><h2>{title}</h2><p>{text}</p></div></div>{children}</div>}
function Footer({back,next,disabled,nextLabel='Continue',cancel}){return <div className="footer"><button className="ghost" onClick={cancel||back}>{cancel?'Cancel':'← Back'}</button><button className="primary" disabled={disabled} onClick={next}>{nextLabel} →</button></div>}
function Field({label,value,onChange,type='text',placeholder='',wide=false}){return <label className={wide?'wide':''}>{label}<input type={type} value={value??''} placeholder={placeholder} onChange={e=>onChange(e.target.value)}/></label>}
function Panel({title,children}){return <section className="panel"><div className="panelHead"><h3>{title}</h3></div>{children}</section>}
function Card({title,value,note}){return <div className="card"><small>{title}</small><strong>{value}</strong><span>{note}</span></div>}
function Table({headers,rows}){return <div className="tableWrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((x,j)=><td key={j}>{x}</td>)}</tr>)}</tbody></table></div>}
function Badge({text}){return <span className="badge">{text}</span>}
function Empty({text}){return <div className="empty">{text}</div>}
function Modal({title,children,onClose}){return <div className="modalOverlay" onClick={onClose}><div className="modalCard" onClick={e=>e.stopPropagation()}><div className="modalHead"><h3>{title}</h3><button className="modalClose" onClick={onClose}>×</button></div><div className="modalBody">{children}</div></div></div>}
function icon(x){return ({Dashboard:'⌂',Customers:'◌',Vehicles:'▣','Service Jobs':'⚙',Employees:'◍','Spare Parts':'▤','Bills & Payments':'₹'})[x]}
function load(k,f){try{return JSON.parse(localStorage.getItem(k))||f}catch{return f}}
function save(k,v){localStorage.setItem(k,JSON.stringify(v))}
createRoot(document.getElementById('root')).render(<App/>)
