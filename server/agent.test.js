import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import inputs from '../data/sample.json' with {type:'json'}
import {run} from './agent.js'
import {validateInputs,validateAIOutput,lookupTemplateRules} from './tools.js'
import app from '../api/contract.js'

test('India calendar rolls over and duration suffixes are removed',()=>{
  const {values,errors}=validateInputs(inputs,new Date('2026-12-31T20:00Z'))
  assert.deepEqual(errors,{})
  assert.equal(values.date,'2027-01-01')
  assert.equal(values.survival,'3 years')
  assert.equal(values.term,'2 years')
})

test('N/A and commercial terms are excluded from NDA inputs',()=>{
  for(const payment of ['N/A','Net 30','']){
    const {values,errors}=validateInputs({...inputs,payment})
    assert.deepEqual(errors,{})
    assert.equal(values.payment,'Not applicable')
  }
})

test('missing party, placeholder, invalid date and durations stop before AI',async()=>{
  for(const [field,value] of Object.entries({receiving:'  ',purpose:'[TBD]',date:'2025-02-29',term:'0 months',survival:'-3 years'})){
    const result=await run({inputs:{...inputs,[field]:value}})
    assert.ok(result.errors[field])
  }
})

test('direct HTTP generation rejects absent review and invalid inputs',async t=>{
  const server=app.listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  for(const receiving of [inputs.receiving,'']){
    const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/contract',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({inputs:{...inputs,receiving},action:'generate',decision:'accept'})
    })
    assert.equal(res.status,400)
    assert.ok(!(await res.json()).docx)
  }
  const unsigned=await run({action:'generate',inputs},undefined,'test')
  assert.match(unsigned.error,/Analyze again/)
})

test('missing credentials and provider errors fail closed without leaking details',async()=>{
  assert.match((await run({inputs},undefined,'')).error,/GEMINI/)
  for(const status of [429,503]){
    const result=await run({inputs},()=>{throw Object.assign(Error('private data'),{status})},'test')
    assert.equal(result.status,502)
    assert.doesNotMatch(result.error,/private data/)
    assert.ok(!result.snapshot)
  }
})

test('invalid JSON, invalid schema and incomplete coverage cannot yield signed reviews',async()=>{
  const bad=await run({inputs},()=>JSON.parse('{'),'test')
  assert.equal(bad.status,502)
  for(const output of [{checks:[]},{checks:[{field:'law'}]}])
    await assert.rejects(run({inputs},()=>output,'test'))
})

test('fabricated evidence and unresolved material conflicts block generation',async()=>{
  const rules=lookupTemplateRules()
  for(const [quote,status] of [['not in template','standard'],[rules.S6,'conflict']]){
    const checks=validateAIOutput({checks:[{field:'law',evidence:inputs.law,rule:'S6',quote,
      status,severity:'low',explanation:'Controlled failure',suggestion:'Review',remedy:'none'}]},
      {law:inputs.law},rules)
    assert.equal(checks[0].blocked,true)
    const {generateContract}=await import('./tools.js')
    await assert.rejects(generateContract(inputs,checks,'omit'),/Review required/)
  }
})
