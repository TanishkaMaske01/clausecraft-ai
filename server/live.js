// Explicit opt-in. Uses three real Gemini requests against a temporary local API.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import JSZip from 'jszip'
import app from '../api/contract.js'
import sample from '../data/sample.json' with {type:'json'}
import template from '../data/template.json' with {type:'json'}
import {consent} from './tools.js'

const server=app.listen(0,'127.0.0.1')
await once(server,'listening')
async function post(body,status=200){
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/contract',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  })
  const data=await response.json()
  assert.equal(response.status,status,data.error)
  return data
}
async function verify(draft,extra,date){
  const expected=[...template]
  expected[1]=expected[1].replace('[EFFECTIVE DATE]',date).replace('[DISCLOSING PARTY]',sample.disclosing).replace('[RECEIVING PARTY]',sample.receiving)
  expected[2]=expected[2].replace('[PURPOSE OF DISCLOSURE]',sample.purpose)
  expected[4]=expected[4].replace('[TERM]','2 years').replace('[SURVIVAL PERIOD]','3 years')
  expected[5]=expected[5].replace('[SPECIAL CLAUSE, IF ANY]',extra).trim()
  expected[7]=expected[7].replace('[GOVERNING LAW]',sample.law)
  assert.deepEqual(draft.lines.slice(0,9),expected)
  assert.doesNotMatch(draft.lines.join(' '),/payment|\[|\]|without prior written consent/i)
  assert.equal(draft.lines.filter(l=>l.startsWith('Signature')).length,2)
  const zip=await JSZip.loadAsync(draft.docx,{base64:true,checkCRC32:true})
  const xml=await zip.file('word/document.xml').async('string')
  const text=Array.from(xml.matchAll(/<w:t [^>]*>(.*?)<\/w:t>/g),m=>m[1].replaceAll('&quot;','"').replaceAll('&apos;',"'"))
  assert.deepEqual(text,draft.lines)
}

async function scenario(name,special){
  const inputs={...sample,special}
  const review=await post({action:'review',inputs})
  const {values,checks}=review.snapshot
  const date=new Date(Date.now()+330*60000).toISOString().slice(0,10)
  assert.equal(values.date,date)
  assert.ok(!checks.some(c=>c.field==='payment'))
  const finding=checks.find(c=>c.field==='special')
  console.log(name,date,checks.filter(c=>c.blocked).map(c=>[c.field,c.status,c.supported]),finding?.status,finding?.severity,finding?.explanation)
  const body={...review,action:'generate',inputs}
  if(special) await post(body,409)
  if(name==='sample'){
    assert.ok(['nonstandard','conflict'].includes(finding.status))
    assert.match(finding.explanation,/consent|disclos/i)
    assert.equal(finding.alternative,consent)
    await post({...body,decision:'accept',inputs:{...inputs,term:'8 years'}},400)
    await post({...body,decision:'omit',snapshot:{...review.snapshot,checks:[]}},400)
    await verify(await post({...body,decision:'accept'}),consent,date)
  }else if(special){
    assert.ok(finding)
    await post({...body,decision:'accept'},409)
  }
  await verify(await post({...body,decision:special?'omit':''}),'',date)
  console.log(name,'passed')
}
try{
  const cases={sample:sample.special,standard:'',unfamiliar:'Require a lunar escrow certificate from an unspecified oracle before each disclosure.'}
  for(const [name,special] of Object.entries(cases)) try{
    await scenario(name,special)
  }catch(error){
    console.error(name,error.message.slice(0,350))
    process.exitCode=1
  }
}finally{server.close()}
