import template from '../data/template.json' with {type:'json'}
import sample from '../data/sample.json' with {type:'json'}
import {Document, Paragraph, Packer, TextRun} from 'docx'
import {z} from 'zod'

export function validateInputs(raw, now=new Date()){
  const values={}, errors={}
  for(const key of Object.keys(sample)){
    const value=typeof raw?.[key]==='string'?raw[key].trim():''
    values[key]=value
    if(key==='payment'){
      values.payment='Not applicable'
      continue
    }
    if(!value && !['payment','special'].includes(key)) errors[key]='Required'
    if(value.length>1200 || /[\[\]{}\x00-\x1f]|^(?:tbd|unknown|n\/a|pending)$/i.test(value))
      errors[key]='Enter a concrete value without placeholders or line breaks.'
  }
  if(values.type!==sample.type) errors.type='Only mutual NDAs are supported.'
  if(values.disclosing && values.disclosing.toLowerCase()===values.receiving.toLowerCase())
    errors.receiving='Enter a different party.'
  if(values.date===sample.date || /^(?:use )?today(?:'s date)?$/i.test(values.date))
    values.date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(now)
  const date=new Date(values.date+'T00:00:00Z')
  if(!/^[1-9]\d{3}-\d\d-\d\d$/.test(values.date)||isNaN(date)||date.toISOString().slice(0,10)!==values.date)
    errors.date='Use today or a valid YYYY-MM-DD date.'
  for(const key of ['term','survival']){
    const suffix=key==='term'?/ from (?:the )?effective date$/i:/ after termination$/i
    const match=values[key].replace(suffix,'').match(/^([1-9]\d{0,5}) (day|week|month|year)s?$/i)
    if(!match) errors[key]='Use a positive whole duration, e.g. 18 months.'
    else values[key]=match[1]+' '+match[2].toLowerCase()+(match[1]==='1'?'':'s')
  }
  return {values,errors}
}

export function lookupTemplateRules(){
  return Object.fromEntries(template.slice(1,8).map((line,i)=>['S'+i,line]))
}

const finding=z.strictObject({
  field:z.enum(['disclosing','receiving','date','term','law','survival','purpose','special']),
  severity:z.enum(['low','medium','high']),
  status:z.enum(['standard','ambiguous','conflict','nonstandard']),
  evidence:z.string(), rule:z.enum(['S0','S1','S2','S3','S4','S5','S6']),
  quote:z.string(), explanation:z.string().trim().min(1), suggestion:z.string().trim().min(1),
  remedy:z.enum(['edit','omit','consent','none'])
})
export const report=z.strictObject({checks:z.array(finding)})
const relevant={disclosing:['S0'],receiving:['S0'],date:['S0','S3'],term:['S3'],survival:['S3'],law:['S6'],purpose:['S1','S2','S4','S5'],special:['S1','S2','S3','S4','S5','S6']}
export const consent='For clarity, disclosure to affiliates requires the prior written consent of the Disclosing Party.'

export function validateAIOutput(output,values,rules){
  const {checks}=report.parse(output)
  const fields=Object.keys(relevant).filter(k=>values[k])
  if(checks.length!==fields.length || fields.some(k=>!checks.some(c=>c.field===k)))
    throw Error('Incomplete field coverage')
  return checks.map(c=>{
    const supported=c.evidence===values[c.field] && relevant[c.field].includes(c.rule)
      && c.quote.trim().length>=12 && rules[c.rule].includes(c.quote)
    const special=c.field==='special'
    const blocked=!special && (!supported || c.status!=='standard'||c.severity!=='low'||c.remedy!=='none')
    const alternative=special && supported && c.remedy==='consent' && c.rule==='S4'
      && /\baffiliates?\b/i.test(values.special) ? consent : null
    return {...c,supported,blocked,alternative}
  })
}

export async function generateContract(values,checks,decision){
  const special=checks.find(c=>c.field==='special')
  if(checks.some(c=>c.blocked)|| (values.special && !(decision==='omit'||(decision==='accept'&&special?.alternative===consent))))
    throw Error('Review required')
  const replacements={
    'DISCLOSING PARTY':values.disclosing,'RECEIVING PARTY':values.receiving,
    'EFFECTIVE DATE':values.date,'TERM':values.term,'SURVIVAL PERIOD':values.survival,
    'GOVERNING LAW':values.law,'PURPOSE OF DISCLOSURE':values.purpose,
    'SPECIAL CLAUSE, IF ANY':values.special && decision==='accept'?consent:''
  }
  const lines=template.map(line=>line.replace(/\[([^\]]+)\]/g,(token,key)=>replacements[key]??token).trim())
  if(/[\[\]]/.test(lines.join(''))) throw Error('Unfilled field')
  for(const party of [values.disclosing,values.receiving])
    lines.push('For '+party,'Signature ____________________     Date ______________','Name ______________________     Title ______________')
  const children=lines.map((text,i)=>new Paragraph({
    spacing:{after:180},keepNext:i===0||i===8||i===9||i===10||i===12||i===13,
    children:[new TextRun({text,bold:i===0||i===9||i===12,size:i===0?30:22})]
  }))
  const docx=await Packer.toBase64String(new Document({sections:[{children}]}))
  return {lines,docx}
}
