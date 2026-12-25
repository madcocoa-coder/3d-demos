// 1枚のHTMLにまとめる。使い方: node build.mjs <esbuildのパス>
import {createRequire} from 'module'; import fs from 'fs'; import path from 'path'; import {fileURLToPath} from 'url';
const dir=path.dirname(fileURLToPath(import.meta.url)), es=createRequire(import.meta.url)(process.argv[2]||'esbuild'), rd=f=>fs.readFileSync(path.join(dir,f),'utf8');
const r=await es.build({entryPoints:[path.join(dir,'src/main.js')],bundle:true,minify:true,format:'esm',target:'es2022',write:false,charset:'utf8',legalComments:'inline'});
const js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'), b64=fs.readFileSync(path.join(dir,'data/height.bin')).toString('base64');
const css=(await es.transform(rd('src/style.css'),{loader:'css',minify:true,charset:'utf8'})).code;
const out=rd('src/index.html').replace('/*CSS*/',()=>css).replace('/*HEIGHT*/',()=>b64).replace('/*JS*/',()=>js);
fs.writeFileSync(path.join(dir,'index.html'),out); console.log('index.html',(out.length/1e6).toFixed(2)+'MB');
