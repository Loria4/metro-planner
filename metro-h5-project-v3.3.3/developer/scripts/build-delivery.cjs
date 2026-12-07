const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),source=path.join(root,'developer/dist'),check=process.argv.includes('--check');
const version=JSON.parse(fs.readFileSync(path.join(root,'developer/package.json'),'utf8')).version;
const html=fs.readFileSync(path.join(source,'index.html'),'utf8').replace(/(href|src)="([^"#:/]+\.(?:css|js))"/g,(_,attr,file)=>`${attr}="assets/${file}?v=${version}"`);
const output=new Map([['index.html',Buffer.from(html)]]);
for(const item of fs.readdirSync(source)){if(item==='index.html')continue;const full=path.join(source,item);assert.ok(fs.statSync(full).isFile(),'unexpected nested runtime asset');let bytes=fs.readFileSync(full);if(item==='app.js'){let text=bytes.toString();assert.equal((text.match(/new Worker\('solver-worker.js'\)/g)||[]).length,1);bytes=Buffer.from(text.replace("new Worker('solver-worker.js')","new Worker('assets/solver-worker.js')"));}output.set('assets/'+item,bytes);}
for(const [relative,bytes] of output){const target=path.join(root,relative);if(check)assert.deepEqual(fs.readFileSync(target),bytes,'generated runtime differs: '+relative);else{fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);}}
console.log('PASS: '+output.size+' runtime files '+(check?'match source':'generated')+'; root index.html is the direct entry.');
