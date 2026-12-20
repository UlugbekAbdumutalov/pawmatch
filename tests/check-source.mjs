import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

for(const name of ['worker.ts',...fs.readdirSync('src').filter(x=>/\.(tsx?|css)$/.test(x)).map(x=>'src/'+x)]){
  const source=fs.readFileSync(name,'utf8');
  assert(!/https?:\/\/(?:www\.)?petfinder\.my/i.test(source),name+' must not connect to the live platform');
}
const pets=JSON.parse(fs.readFileSync('src/catalog.json','utf8'));
assert(pets.every(p=>fs.existsSync('public'+p.photo)));
const manifest=JSON.parse(fs.readFileSync('public/model/manifest.json','utf8'));
for(const [file,digest] of Object.entries({
  'public/model/encoder.onnx':manifest.modelSha256,
  'public/model/gallery.json':manifest.gallerySha256,
  'src/catalog.json':manifest.catalogSha256,
})){
  assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),digest,file+' does not match the model manifest');
}
console.log('Source and asset checks passed');
