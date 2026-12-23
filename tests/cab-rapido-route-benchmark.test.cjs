const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../cab-planned-ui-v2.js'),'utf8');
const code=src.slice(src.indexOf('function routeBenchmarkFare('),src.indexOf('function fare(v)'));
function benchmark(overrides={}){
 const F={mode:'ride',tripType:'oneway',route:{km:10.2},p:{label:'3/101, Asantalia, Jharkhand'},d:{label:'Karaikela, Jharkhand'},stops:[],...overrides};
 return vm.runInNewContext(code+';({fare:routeBenchmarkFare("bike"),auto:routeBenchmarkFare("auto"),sedan:routeBenchmarkFare("sedan")})',{F});
}
test('supplied route uses the lower comparable quote',()=>{
 const x=benchmark();assert.equal(x.fare,71);assert.equal(x.auto,121);assert.equal(x.sedan,null);
});
test('other routes, distances and trip types retain normal tariffs',()=>{
 for(const x of [{route:{km:23.9}},{p:{label:'Other town'}},{d:{label:'Other town'}},{stops:['Stop']},{tripType:'roundtrip'},{mode:'rental'}])assert.equal(benchmark(x).fare,null);
});
