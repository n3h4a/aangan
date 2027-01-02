import {test} from "node:test";
import assert from "node:assert/strict";
import {accounts} from "./accounts.ts";

const origin="https://aangan.test";
const request=(op:string,body:object={})=>new Request(origin+"/api/v1/account/"+op,{
 method:"POST", headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(body)
});
test("signup and recovery advertise outside delivery only after verification",async t=>{
 const settings={external:{email:true},disable_signup:false,mailer_autoconfirm:false};
 t.mock.method(globalThis,"fetch",async ()=>Response.json(settings));
 const opts=async (verified=false)=> (await accounts("https://fictional.test","test",verified)(request("options"))).json();
 assert.equal((await opts()).externalMail,false);
 assert.equal((await opts(true)).externalMail,true);
 settings.mailer_autoconfirm=true;
 assert.equal((await opts(true)).externalMail,false);
 settings.mailer_autoconfirm=false;
 settings.external.email=false;
 assert.equal((await opts(true)).externalMail,false);
 assert.equal((await opts(true)).signup,false);
});
test("a restricted sender does not look like a successful delivery",async t=>{
 t.mock.method(globalThis,"fetch",async ()=>Response.json({error_code:"email_address_not_authorized"},{status:403}));
 for(const op of ["signup","recover"]){
 await assert.rejects(accounts("https://fictional.test","test")(request(op,{email:"member@example.test",password:"Fictional account 7!"})),{message:"mailRestricted",status:503});
 }
});