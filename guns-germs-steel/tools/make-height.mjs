// Terrain Tiles (terrarium, z=3, 64枚) → 正距円筒 2048x1024 の標高データ
// 使い方: node make-height.mjs <タイルのフォルダ> <出力> <sharpのパス>
import {createRequire} from 'module'; import fs from 'fs'; import zlib from 'zlib';
const [,, dir, out, sharpPath] = process.argv;
const sharp = createRequire(import.meta.url)(sharpPath);
const M = 2048, W = 2048, H = 1024, src = new Float32Array(M*M);
await Promise.all([...Array(64).keys()].map(async i => {
  const x = i>>3, y = i&7;
  const {data, info} = await sharp(`${dir}/${x}_${y}.png`).removeAlpha().raw().toBuffer({resolveWithObject:true});
  if (info.width !== 256 || info.channels !== 3) throw new Error('tile '+x+'_'+y);
  for (let r=0;r<256;r++) for (let c=0;c<256;c++){ const k=(r*256+c)*3;
    src[(y*256+r)*M + x*256+c] = data[k]*256+data[k+1]+data[k+2]/256-32768; }
}));
const at=(x,y)=>src[Math.max(0,Math.min(M-1,y))*M+((x+M)%M)];
const q = new Int16Array(W*H); let mx=-1e9,mn=1e9;
for (let j=0;j<H;j++){ const lat=(90-(j+.5)*180/H)*Math.PI/180;
  const my=(1-Math.asinh(Math.tan(lat))/Math.PI)/2*M-.5;
  for (let i=0;i<W;i++){ let h;
    if (lat>1.4835) h=-3500; else if (lat<-1.4835) h=2700;
    else { const y0=Math.floor(my), f=my-y0; h=at(i,y0)*(1-f)+at(i,y0+1)*f; }
    mx=Math.max(mx,h); mn=Math.min(mn,h);
    q[j*W+i]= h>=0 ? Math.round(Math.sqrt(h)*16) : -Math.round(Math.sqrt(-h)*8); } }
// 2次元差分 → 上位/下位バイト分離 → deflate
const b=Buffer.alloc(W*H*2);
for (let j=0;j<H;j++) for (let i=0;i<W;i++){ const k=j*W+i;
  const a=i?q[k-1]:0, u=j?q[k-W]:0, d=i&&j?q[k-W-1]:0; const v=(q[k]-(a+u-d))&0xffff; const z=((v<<1)^((v&0x8000)?0xffff:0))&0xffff;
  b[k]=z&255; b[W*H+k]=z>>8; }
const c=zlib.deflateRawSync(b,{level:9}); fs.writeFileSync(out,c);
console.log('range',mn,mx,'bytes',c.length);
const s=(lo,la)=>{const v=q[Math.floor((90-la)/180*H)*W+Math.floor((lo+180)/360*W)];return (v>=0?(v/16)**2:-((v/8)**2))|0};
console.log({tibet:s(88,33),sahara:s(10,22),cajamarca:s(-78.5,-7.2),bering:s(-169,66),pacific:s(-150,10),sunda:s(108,3),paris:s(2,48)});
