import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import sample from '../data/sample.json'
import './style.css'

const labels={type:'Contract type',date:'Effective date',disclosing:'Disclosing party',receiving:'Receiving party',term:'Term',survival:'Confidentiality survival period',law:'Governing law',payment:'Payment terms',purpose:'Purpose of disclosure',special:'Special clause requested'}
const blank=Object.fromEntries(Object.keys(labels).map(k=>[k,'']))
const initial={...blank,type:sample.type,date:'today',payment:'Not applicable'}
const hints={date:'today or YYYY-MM-DD',term:'e.g. 2 years',survival:'e.g. 36 months',law:'State or jurisdiction',special:'Optional · Describe the requested change'}
function App(){
  const [inputs,setInputs]=useState(initial)
  const [review,setReview]=useState(null)
  const [decision,choose]=useState('')
  const [draft,setDraft]=useState(null)
  const [busy,setBusy]=useState('')
  const [error,setError]=useState('')
  const [errors,setErrors]=useState({})
  const checks=review?.snapshot.checks||[]
  const special=checks.find(c=>c.field==='special')
  const pending=special&&!decision
  const step=draft?3:busy==='generate'?3:review?2:busy==='review'?1:0
  const blocked=checks.some(c=>c.blocked)
  const clean=checks.filter(c=>!c.blocked&&c.field!=='special')
  function change(next){
    setInputs(next);setReview(null);setDraft(null);choose('');setError('');setErrors({})
  }
  async function submit(action){
    setBusy(action);setError('');setErrors({})
    if(action==='review') change(inputs)
    try{
      const response=await fetch('/api/contract',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,inputs,decision,...review})})
      const data=await response.json()
      if(!response.ok){setErrors(data.errors||{});setError(data.error||'Request failed.')}
      else if(action==='review') setReview(data)
      else setDraft(data)
    }catch{setError('Cannot reach the contract service. Please retry.')}
    finally{
      setBusy('')
      setTimeout(()=>{
        const invalid=document.querySelector('[aria-invalid="true"]')
        if(invalid) invalid.focus()
        else document.querySelector('#result').scrollIntoView({behavior:'smooth'})
      },50)
    }
  }
  return <>
    <header><div className="wrap flex items-center gap-3 py-5">
      <span className="logo">C</span><strong className="text-xl tracking-tight">ClauseCraft <span className="text-teal-700">AI</span></strong>
      <span className="ml-auto text-xs text-slate-500">Track A &nbsp; / &nbsp; Contract authoring</span>
    </div></header>
    <main className="wrap py-8">
      <div className="flex flex-wrap justify-between items-center gap-5 mb-7">
        <h1 className="text-3xl font-semibold tracking-tight">Draft a mutual NDA</h1>
        <div className="flex gap-4 text-sm">{['Inputs','Analysis','Review','Draft'].map((s,i)=>
          <span key={s} className={i<=step?'text-teal-800 font-semibold':'text-slate-400'}>{i<step||draft?'✓':i===step&&busy?'…':'0'+(i+1)} {s}</span>)}</div>
      </div>
      <div className="grid lg:grid-cols-[1.1fr_1fr] gap-6 items-start">
        <form onSubmit={e=>{e.preventDefault();submit('review')}}>
          <fieldset disabled={!!busy}>
            <div className="flex justify-between items-center mb-5"><h2>Business inputs</h2>
              <button type="button" onClick={()=>change({...sample,date:'today',payment:'Not applicable'})}>Load Sample</button></div>
            <div className="grid sm:grid-cols-2 gap-4">
              {Object.entries(labels).map(([k,label])=>{
                const long=['purpose','special'].includes(k)
                const Field=long?'textarea':'input'
                return <label key={k} className={long?'sm:col-span-2':''}>{label}
                  <Field aria-invalid={!!errors[k]} value={inputs[k]} readOnly={k==='type'} placeholder={hints[k]||label}
                    onChange={e=>change({...inputs,[k]:e.target.value})}/>
                  {errors[k]&&<span className="text-red-700">{errors[k]}</span>}
                </label>
              })}
            </div>
            <p className="my-4">“Today” uses India time. Payment terms are excluded from this NDA and the Gemini review.</p>
            <button className="primary">{busy==='review'?'Analyzing with Gemini…':'Analyze with Gemini →'}</button>
          </fieldset>
        </form>
        <section id="result" aria-live="polite">
          {error&&<div role="alert" className="bg-red-50 text-red-800 p-4 rounded-lg mb-4">{error}</div>}
          {draft?<><div className="flex justify-between items-center"><h2>Contract preview</h2>
            <a download="Mutual-NDA.docx" href={'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,'+draft.docx}>Download DOCX ↓</a></div>
            <article>{draft.lines.map((line,i)=><div key={i}>{line}</div>)}</article>
            <button onClick={()=>setDraft(null)}>Back to review</button></>:
          <><h2>Contract review</h2><p>Rules derived from the supplied NDA template only.</p>
          {!review?<div className="mt-6 space-y-5 border-t border-slate-200 pt-6">
            <h3>{busy?'Validating inputs and requesting Gemini review…':'Ready for analysis'}</h3>
            <p>1 &nbsp; Validate parties, dates and durations.</p>
            <p>2 &nbsp; Compare business terms with the template using Gemini.</p>
            <p>3 &nbsp; Verify evidence and resolve flagged terms before drafting.</p>
          </div>:<>
            <div className="my-5 bg-teal-50 p-4 rounded-lg text-sm"><b>Server checks</b> · Required inputs and durations valid<br/>Effective {review.snapshot.values.date} · Payment terms N/A<br/>{clean.length} standard fields with matching evidence</div>
            {checks.filter(c=>c.blocked||c===special).map(c=><div key={c.field} className="finding">
              <h3>{labels[c.field]} · Gemini risk: {c.severity}</h3>
              <p>Gemini assessment · {c.status}<br/>Evidence check · {c.supported?'Input and rule quotes verified':'Low confidence · evidence mismatch'}</p>
              <div className="my-3">{c.explanation}</div>
              {c.supported&&<blockquote>{c.rule} · “{c.quote}”</blockquote>}
              <p><b>Gemini suggestion</b> · {c.suggestion}</p>
              {c.blocked?<h3>Edit this field and analyze again.</h3>:<>
                <h3>{decision?decision==='accept'?'Alternative accepted':'Request omitted':'Your decision required'}</h3>
                {c.alternative&&<><h3>Proposed wording</h3><div>{c.alternative}</div>
                <button disabled={!!busy} aria-pressed={decision==='accept'} onClick={()=>choose('accept')}>Accept alternative</button></>}
                <button disabled={!!busy} aria-pressed={decision==='omit'} onClick={()=>choose('omit')}>Omit request</button>
              </>}
            </div>)}
            <details><summary>Standard Gemini findings ({clean.length})</summary>{clean.map(c=><p key={c.field}><b>{labels[c.field]}</b> · {c.severity} risk · {c.explanation}<br/>{c.rule} · “{c.quote}”</p>)}</details>
            <button className="primary" disabled={!!busy||blocked||!!pending} onClick={()=>submit('generate')}>{busy?'Preparing DOCX…':'Generate NDA →'}</button>
          </>}</>}
        </section>
      </div>
    </main></>
}
createRoot(document.querySelector('#root')).render(<App/>)
