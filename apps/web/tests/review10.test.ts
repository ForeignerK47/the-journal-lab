import {it,expect} from "vitest"
import {resolve} from "node:path"
it.skipIf(process.env.R10_FIXTURE!=="1")("disposable simulated terminal",async()=>{
 expect(process.env.JOURNAL_DATA_DIR).toBe(resolve(".review/data"))
 const {POST:create}=await import("../src/app/api/mt5-connections/route")
 const {POST:send}=await import("../src/app/api/mt5-sync/route")
 const origin="http://localhost:3110",identity={login:"12345",server:"Simulated",currency:"USD"}
 let r=await create(new Request(origin,{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify({...identity,action:"create",name:"Simulated MT5",offset:0,zone:"UTC"})}))
 expect(r.status).toBe(200)
 let {token}=await r.json()
 for(let sl of [1.09,1.101]){
 let snapshot={balance:25000,equity:25050,positions:[{id:"123",symbol:"EURUSD",side:"buy",quantity:0.1,entry:1.1,price:1.105,profit:50,sl,tp:1.11}]}
 let q=await send(new Request(origin,{method:"POST",headers:{authorization:"Bearer "+token},body:JSON.stringify({...identity,deals:[],snapshot})}))
 expect(q.status).toBe(200)
 }
})
