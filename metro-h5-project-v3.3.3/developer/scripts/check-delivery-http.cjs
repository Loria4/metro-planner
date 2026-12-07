const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'../..'),prefix='/sample-repository/',base=new URL('http://localhost'+prefix);
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const assets=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(x=>x[1]).filter(x=>!x.startsWith('#')&&!/^https?:/.test(x));
assert.ok(assets.every(x=>x.startsWith('assets/')),'entry must load runtime from assets/');
const app=fs.readFileSync(path.join(root,'assets/app.js'),'utf8'),worker=app.match(/new Worker\('([^']+)'\)/)[1];assets.push(worker);
for(const match of fs.readFileSync(path.join(root,worker),'utf8').matchAll(/'([^']+\.js)'/g)){assets.push(new URL(match[1],new URL(worker,base)).pathname.slice(prefix.length));}
const files=[...new Set(['index.html',...assets])];
const server=http.createServer((req,res)=>{const name=new URL(req.url,base).pathname;if(!name.startsWith(prefix)){res.writeHead(404).end();return;}const file=path.resolve(root,name.slice(prefix.length)||'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));});
(async()=>{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});try{const origin=`http://127.0.0.1:${server.address().port}${prefix}`;for(const name of files){const res=await fetch(new URL(name,origin));assert.equal(res.status,200,name);assert.deepEqual(Buffer.from(await res.arrayBuffer()),fs.readFileSync(path.join(root,new URL(name,base).pathname.slice(prefix.length))));}console.log('PASS: root entry and all '+(files.length-1)+' assets/Worker dependencies load under a repository subpath.');}finally{server.closeAllConnections();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
