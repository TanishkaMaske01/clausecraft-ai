import app from '../api/contract.js'
import {createServer} from 'vite'
const vite=await createServer({server:{middlewareMode:true}})
app.use(vite.middlewares)
app.listen(5173,'127.0.0.1',()=>console.log('http://127.0.0.1:5173'))
