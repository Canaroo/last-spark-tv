// Tries every rule in database.rules.json against Google's database emulator, which must already be running:
// java -jar firebase-database-emulator.jar --host 127.0.0.1 --port 9009
import fs from 'node:fs'; const B='http://127.0.0.1:9009', NS='ns=t', RULES=fs.readFileSync(new URL('../database.rules.json', import.meta.url),'utf8');
const b=(o)=>Buffer.from(JSON.stringify(o)).toString('base64url'), tok=(u)=>`${b({alg:'none',typ:'JWT'})}.${b({iss:'https://securetoken.google.com/t',aud:'t',sub:u,user_id:u,uid:u,auth_time:1,iat:Math.floor(Date.now()/1000)-5,exp:Math.floor(Date.now()/1000)+3600,firebase:{sign_in_provider:'anonymous',identities:{}}})}.`;
const q=async(who,m,p,v)=>{const r=await fetch(`${B}/${p}.json?${NS}${who&&who!=="owner"?`&auth=${tok(who)}`:""}`,{method:m,headers:who==="owner"?{Authorization:"Bearer owner"}:{},body:v===undefined?undefined:JSON.stringify(v)});return r.status};
console.log('rules',await (await fetch(`${B}/.settings/rules.json?${NS}`,{method:'PUT',headers:{Authorization:'Bearer owner'},body:RULES})).text());
let bad=0;const ok=async(want,name,...a)=>{const s=await q(...a),got=s===200;if(got!==want){bad++;console.log('WRONG',name,s)}};
const seat={name:'Maya',face:'fox',here:true,at:{'.sv':'timestamp'}},R='rooms/BCDF';
await ok(false,'stranger reads',null,'GET',R+'/tv');await ok(true,'look for a room','tv','GET',R+'/tv');await ok(false,'join no room','p1','PUT',R+'/seats/p1',seat);
await ok(false,'open as other','p1','PUT',R,{tv:'x',born:1});await ok(false,'silly code','tv','PUT','rooms/hello',{tv:'tv',born:1});await ok(true,'open','tv','PUT',R,{tv:'tv',born:{'.sv':'timestamp'}});
await ok(true,'clear moves','tv','DELETE',R+'/moves');await ok(false,'steal room','p1','PUT',R,{tv:'p1',born:1});await ok(false,'delete young room','p1','DELETE',R);
await ok(true,'sit','p1','PUT',R+'/seats/p1',seat);await ok(true,'sit 2 with mask','p2','PUT',R+'/seats/p2',{...seat,mask:{src:'data:image/webp;base64,'+'A'.repeat(100000),eyes:true,wash:'rgb(1,2,3)'}});
await ok(false,'sit for another','p1','PUT',R+'/seats/p3',seat);await ok(false,'long name','p1','PUT',R+'/seats/p1/name','x'.repeat(13));await ok(false,'huge mask','p1','PUT',R+'/seats/p1/mask/src','x'.repeat(130000));await ok(false,'extra','p1','PUT',R+'/seats/p1/zzz',1);
await ok(true,'here','p1','PUT',R+'/seats/p1/here',false);await ok(true,'face','p1','PUT',R+'/seats/p1/face','m1abc');await ok(true,'no mask','p1','DELETE',R+'/seats/p1/mask');await ok(true,'read seats','p1','GET',R+'/seats');
await ok(true,'tell','tv','PUT',R+'/now',{view:'shake',btns:[{k:'roll',off:false}],vote:null});await ok(true,'hear','p1','GET',R+'/now');await ok(false,'fake now','p1','PUT',R+'/now',{});
await ok(true,'move','p1','PUT',R+'/moves/a',{uid:'p1',g:'flick',x:0.5,y:-1,deg:3,speed:1.2});await ok(true,'do','p1','PUT',R+'/moves/b',{uid:'p1',g:'do',k:'roll',i:''});await ok(false,'pretend','p1','PUT',R+'/moves/c',{uid:'p2',g:'do'});await ok(false,'overwrite','p1','PUT',R+'/moves/a',{uid:'p1',g:'x'});await ok(false,'peek at votes','p1','GET',R+'/moves');await ok(false,'unseated','p9','PUT',R+'/moves/d',{uid:'p9',g:'do'});
await ok(true,'tv reads moves','tv','GET',R+'/moves');await ok(true,'tv takes move','tv','DELETE',R+'/moves/a');await ok(false,'list rooms','p1','GET','rooms');await ok(true,'leave','p1','DELETE',R+'/seats/p1');await ok(true,'tv drops','tv','DELETE',R+'/seats/p2');await ok(true,'close','tv','DELETE',R);
await q('owner','PUT',R,{tv:'old',born:1});await ok(true,'sweep old','p1','DELETE',R);console.log('wrong:',bad);
