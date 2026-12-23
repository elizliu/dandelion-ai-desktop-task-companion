'use strict'
const {execFileSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path')
const qa=process.argv.includes('--qa')
const bundle=path.resolve('build',qa?'qa':'release','DandeLion-darwin-arm64','DandeLion.app')
const exe=path.join(bundle,'Contents','MacOS','DandeLion')
execFileSync('codesign',['--verify','--deep','--strict',bundle])
function run(args){
 const log=execFileSync(exe,['--smoke',...args],{encoding:'utf8',timeout:120000})
 process.stdout.write(log)
 return log
}
if(!qa){
 const report=run(process.argv.includes('--screens')?['--screens']:[])
 if(!report.includes('PASS empty first launch'))throw Error('Self-test did not finish')
}else{
 for(const mode of [[],['--stress']]){
  const key='qa-'+require('node:crypto').randomUUID()
  for(const flags of [[],['--again']]){
   run(['--onboard',key,...mode,...flags])
   const report=fs.readFileSync(path.join(require('node:os').tmpdir(),key,flags.length?'second.txt':'first.txt'),'utf8')
   if(!report.startsWith('PASS'))throw Error('UI test did not finish')
   console.log(report)
  }
 }
}
