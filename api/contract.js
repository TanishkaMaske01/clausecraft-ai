import express from 'express'
import {run} from '../server/agent.js'
const app=express()
app.use(express.json({limit:'100kb'}))
app.post('/api/contract',async(req,res)=>{
  try{
    const result=await run(req.body)
    res.status(result.status || (result.error?400:200)).json(result)
  }catch(error){
    const blocked=error.message==='Review required'
    res.status(blocked?409:502).json({error:blocked?'Resolve all findings first.':
      'Gemini returned incomplete or invalid checks. Retry analysis.'})
  }
})
export default app
