'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFileSync}=require('node:child_process')
const info=require('./package.json')
const runtime=`main.js horizon.js snooze.js done-only.js queue-cleanup.js model.js discoveries.js panel-health.js sync.js store.js connection.js bridge.js alerts.js setup.js notes.js debrief.js corrections.js geometry.js preload.js index.html style.css ui.js brief.js animation.js wake.png chase.png reach.png blink.png hop.png tuft.png flow.png cub.png smoke.js CREDITS.md CONNECT.md`.split(/\s+/)
const qaFiles=['discovery-qa.js','health-qa.js','reset-check.js','launch.js','layout-smoke.js','settings-qa.js']
const qa=process.argv.includes('--qa')&&qaFiles.every(f=>fs.existsSync(f))
async function build(){
 if(process.platform!=='darwin'||process.arch!=='arm64')throw Error('Build on an Apple silicon Mac with native Node.js.')
 const {packager}=await import('@electron/packager')
 const stage=fs.mkdtempSync(path.join(os.tmpdir(),'dandelion-build-'))
 try{
  for(const f of qa?runtime.concat(qaFiles):runtime){
   if(!fs.lstatSync(f).isFile())throw Error('Expected regular file: '+f)
   fs.copyFileSync(f,path.join(stage,f))
  }
  const {name,productName,version,private:nonPublishable,main,license,description}=info
  fs.writeFileSync(path.join(stage,'package.json'),JSON.stringify({name,productName,version,private:nonPublishable,main,license,description}))
  const [out]=await packager({dir:stage,name:productName,platform:'darwin',arch:'arm64',
   out:path.resolve('build',qa?'qa':'release'),appBundleId:'app.dandelion.desktop'+(qa?'.qa':''),
   electronVersion:require('electron/package.json').version,extendInfo:{LSUIElement:true,LSApplicationCategoryType:'public.app-category.productivity',
    NSAppTransportSecurity:{NSAllowsArbitraryLoads:false}},
   icon:path.resolve('DandeLion.icns'),
   overwrite:true,prune:false,asar:true})
  const bundle=path.join(out,'DandeLion.app'),resources=path.join(bundle,'Contents','Resources')
  for(const f of ['LICENSE','LICENSES.chromium.html']){
   fs.copyFileSync(path.join(out,f),path.join(resources,f))
  }
  fs.copyFileSync('CREDITS.md',path.join(resources,'CREDITS.md'))
  const plist=path.join(bundle,'Contents','Info.plist')
  for(const key of ['NSCameraUsageDescription','NSMicrophoneUsageDescription','NSAudioCaptureUsageDescription','NSBluetoothAlwaysUsageDescription','NSBluetoothPeripheralUsageDescription']){
   execFileSync('/usr/bin/plutil',['-remove',key,plist])
  }
  const {flipFuses,FuseVersion,FuseV1Options:F}=await import('@electron/fuses')
  await flipFuses(bundle,{version:FuseVersion.V1,
   [F.RunAsNode]:false,[F.EnableNodeOptionsEnvironmentVariable]:false,[F.EnableNodeCliInspectArguments]:false,
   [F.EnableEmbeddedAsarIntegrityValidation]:true,[F.OnlyLoadAppFromAsar]:true})
  execFileSync('codesign',['--force','--deep','--sign','-',bundle])
  execFileSync('codesign',['--verify','--strict','--deep',bundle])
  console.log('Ad hoc signature verified',path.relative(process.cwd(),bundle))
 }finally{fs.rmSync(stage,{recursive:true,force:true})}
}
build().catch(error=>{console.error(error);process.exitCode=1})
