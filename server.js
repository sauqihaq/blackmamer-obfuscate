'use strict';
/**
 * BLACKMAMER STUDIO V4-only obfuscation API.
 * Two-stage standalone: pinned Prometheus VM followed by BLACKMAMER Native V4.
 * Advanced/specialized API profiles keep their existing one-stage behavior.
 * Source AST -> optional AST decoys -> control-flow transformed VM IR
 * -> native C++ sealed bytecode -> Luau or portable Lua 5.1 runtime.
 */
const express=require('express');
const crypto=require('node:crypto');
const cors=require('cors');
const {compile,lex,SyntaxErrorV3}=require('./blackmamer-vm3');
const {available:prometheusAvailable,
  PrometheusStageError,PROMETHEUS_REVISION}=require('./prometheus-stage');
const {compileFull}=require('./full-prometheus-pipeline');
const {PRESETS}=require('./v4-presets');
const {checkRuntimePolicy,describeRuntimeSecurity,hasProtectedMarker}=require('./runtime-security-policy');
const {available:nativeAvailable}=require('./native-sealer');
const {registerRoutes,gate:licenseGate}=require('./commercial-access');
const {enabled:vaultEnabled,store:storeRuntimeKey,registerRoutes:registerRuntimeRoutes}=
  require('./runtime-key-vault');
const app=express();
const PORT=Number(process.env.PORT)||10000;
const LEVELS=new Set(['Minify','Light','Medium','Strong','Maximum']);
const TARGETS=new Map([['Lua','Lua51'],['Lua51','Lua51'],['LuaJIT','LuaJIT'],['LuaU','LuaU']]);
const LIMIT_BYTES=128*1024;
const BANNER = `--[[
    ██████╗ ██╗      █████╗  ██████╗██╗  ██╗███╗   ███╗ █████╗ ███╗   ███╗███████╗██████╗     ███████╗████████╗██╗   ██╗██████╗ ██╗ ██████╗ 
    ██╔══██╗██║     ██╔══██╗██╔════╝██║ ██╔╝████╗ ████║██╔══██╗████╗ ████║██╔════╝██╔══██╗    ██╔════╝╚══██╔══╝██║   ██║██╔══██╗██║██╔═══██╗
    ██████╔╝██║     ███████║██║     █████╔╝ ██╔████╔██║███████║██╔████╔██║█████╗  ██████╔╝    ███████╗   ██║   ██║   ██║██║  ██║██║██║   ██║
    ██╔══██╗██║     ██╔══██║██║     ██╔═██╗ ██║╚██╔╝██║██╔══██║██║╚██╔╝██║██╔══╝  ██╔══██╗    ╚════██║   ██║   ██║   ██║██║  ██║██║██║   ██║
    ██████╔╝███████╗██║  ██║╚██████╗██║  ██╗██║ ╚═╝ ██║██║  ██║██║ ╚═╝ ██║███████╗██║  ██║    ███████║   ██║   ╚██████╔╝██████╔╝██║╚██████╔╝
    ╚═════╝ ╚══════╝╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝╚═╝     ╚═╝╚═╝  ╚═╝╚═╝     ╚═╝╚══════╝╚═╝  ╚═╝    ╚══════╝   ╚═╝    ╚═════╝ ╚═════╝ ╚═╝ ╚═════╝ 
                                              ═══ OBFUSCATED & SECURED BY BLACKMAMER STUDIO ═══
                                             🔗 https://blackmamerstudioobfuscated.netlify.app/
                                                      🛡️ "Code Strong, Stay Protected"
--]]

`;
// Keep the existing BLACKMAMER ASCII-art branding in one Lua block
// comment, without actual CR/LF bytes in the downloaded obfuscated file.
const ONE_LINE_BANNER=BANNER.replace(/\r?\n[ \t]*/g,' ').replace(/[ \t]{2,}/g,' ').trim()+' ';
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({limit:'2mb'}));
registerRoutes(app);
registerRuntimeRoutes(app);

app.get('/',(_req,res)=>res.json({
 service:'blackmamer-obfuscator',status:'ok',engine:'BLACKMAMER Native V4',
 version:require('./package.json').version,vm:'BLACKMAMER nested VM',preset:'NativeV4',presets:Object.keys(PRESETS),
 attribution:'Based on Prometheus by Elias Oelschner, https://github.com/prometheus-lua/Prometheus',
 runtimeVaultAvailable:vaultEnabled,
 levels:[...LEVELS],targets:[...TARGETS.keys()],nativeSealerAvailable:nativeAvailable()
}));
app.get('/api/health',(_req,res)=>res.json({
 status:'ready',node:true,engine:'BLACKMAMER Native V4',vm4Available:true,
 vm3Available:false,prometheusInstalled:prometheusAvailable(),
 doubleVmAvailable:prometheusAvailable(),prometheusRevision:PROMETHEUS_REVISION,
 defaultTarget:'LuaU',
 targetSupport:['LuaU','Lua51','LuaJIT'],levels:[...LEVELS],presets:Object.keys(PRESETS),
 nativeSealerAvailable:nativeAvailable(),runtimeVaultAvailable:vaultEnabled,
 message:'One-click standalone: Prometheus VM followed by BLACKMAMER V4; advanced API profiles remain independent'
}));
app.post('/api/obfuscate',licenseGate,async(req,res)=>{
 const body=req.body||{};
 const source=body.script;
 const preset=body.preset||'NativeV4';
 const selectedPreset=PRESETS[preset]||null;
 const oneClick=body.oneClick===true;
 const runtimeMode=body.runtimeMode||'standalone';
 const remoteRequested=runtimeMode==='server-vault';
 // Language target and host platform are separate; Luau also runs in the
 // official CLI and third-party hosts with no Roblox game/script globals.
 const platform=body.platform||(remoteRequested?'roblox':'universal');
 // True double VM is the default for one-click standalone only.
 // A failure in EITHER compiler fails the request; never silently downgrade.
 const doubleVM=oneClick&&!remoteRequested;
 const level=selectedPreset?selectedPreset.protectionLevel:
   (oneClick?'Maximum':(body.protectionLevel||body.presetLevel||'Strong'));
 const requestedTarget=body.target||'LuaU';
 const target=TARGETS.get(requestedTarget);
 if(typeof source!=='string'||!source.trim())
   return res.status(400).json({error:'Field script harus berupa string yang tidak kosong.'});
 if(Buffer.byteLength(source,'utf8')>LIMIT_BYTES)
   return res.status(413).json({error:'Native V4 maksimal 128 KB per script.'});
 if((preset!=='NativeV4'&&!selectedPreset)||(body.vmMode&&body.vmMode!=='native-v4'))
   return res.status(400).json({error:'Preset harus NativeV4, fast, balanced, atau paranoid.',code:'V4_ONLY'});
 if(!['standalone','server-vault'].includes(runtimeMode))
   return res.status(400).json({error:'Unknown runtime mode.',code:'INVALID_RUNTIME_MODE'});
 if(!['universal','roblox'].includes(platform))
   return res.status(400).json({error:'Platform must be universal or roblox.',code:'INVALID_PLATFORM'});
 if(platform==='roblox'&&target!=='LuaU')
   return res.status(400).json({error:'Roblox host checks require Luau.',code:'ROBLOX_PLATFORM_REQUIRES_LUAU'});
 if(remoteRequested&&platform!=='roblox')
   return res.status(400).json({error:'Server Vault requires Roblox server platform.',code:'SERVER_VAULT_REQUIRES_ROBLOX'});
 const policy=checkRuntimePolicy({
   target,runtimeMode,executionContext:body.executionContext,preset,
   autoFunctionEncryption:body.autoFunctionEncryption,functionKeys:body.functionKeys
 });
 if(!policy.ok)return res.status(400).json({error:policy.error,code:policy.code});
 if(remoteRequested){
   if(!oneClick||target!=='LuaU')
     return res.status(400).json({error:'Server vault requires Native V4 one-click Luau.',code:'SERVER_ONLY'});
   if(!vaultEnabled||!req.bmsLicense)
     return res.status(503).json({error:'Key vault requires persistent PostgreSQL, enforced license and master secret.',code:'VAULT_NOT_CONFIGURED'});
 }
 if(!target)return res.status(400).json({
   error:'Target harus Lua, Lua51, LuaJIT, atau LuaU.',code:'INVALID_TARGET'});
 if(!LEVELS.has(level))return res.status(400).json({
   error:'Protection level harus Minify, Light, Medium, Strong, atau Maximum.',code:'INVALID_LEVEL'});
 if(body.blackmamerVM===false)return res.status(400).json({
   error:'NativeV4 memerlukan blackmamerVM enabled.'});
 const artifactId=remoteRequested?crypto.randomUUID():null;
 const publicOrigin=(process.env.BLACKMAMER_RUNTIME_PUBLIC_ORIGIN||
   'https://blackmamer-obfuscate.onrender.com').replace(/\/$/,'');
 if(remoteRequested&&!/^https:\/\/[a-z0-9.-]+(?::443)?$/i.test(publicOrigin))
   return res.status(503).json({error:'Invalid runtime vault public origin.',code:'VAULT_URL_INVALID'});
 const universeId=body.universeId===undefined||body.universeId===null||body.universeId===''
   ? null:Number(body.universeId);
 if(remoteRequested&&universeId!==null&&
     (!Number.isSafeInteger(universeId)||universeId<1))
   return res.status(400).json({error:'Universe ID must be a positive integer.',code:'BAD_UNIVERSE'});
 try{
   if(policy.context==='client'&&hasProtectedMarker(lex(source)))
     return res.status(400).json({
       error:'BM_ENCFUNC cannot be used in client context; standalone mode would embed its key.',
       code:'CLIENT_FUNCTION_KEYS'
     });
   const buildOptions={
     hardened:true,
     target,
     // All one-click dialects use portable API integrity probes.
     // Instance-specific checks are opt-in, except for Roblox server vault.
     robloxApiGuard:platform==='roblox'&&target==='LuaU',
     doubleVmOptimized:doubleVM,
     protectionLevel:level,
     antiTamper:selectedPreset?selectedPreset.antiTamper:(oneClick||body.antiTamper!==false),
     antiDebug:selectedPreset?selectedPreset.antiDebug:
       (oneClick||(body.antiDebug!==false&&!['Minify','Light'].includes(level))),
     nestedVM:selectedPreset?selectedPreset.nestedVM:(oneClick?true:body.nestedVM),
     vmArchitecture:selectedPreset?selectedPreset.vmArchitecture:
       (oneClick?'seven-independent':body.vmArchitecture),
     superInstructions:selectedPreset?selectedPreset.superInstructions:
       (oneClick?true:body.superInstructions),
     bytecodeLayout:selectedPreset?.bytecodeLayout,
     dispatchFamilies:selectedPreset?.dispatchFamilies,
     astStringEncryption:selectedPreset?.astStringEncryption,
     autoFunctionEncryption:remoteRequested?'external-full':
       (selectedPreset?selectedPreset.autoFunctionEncryption:
         (oneClick?'standalone':(body.autoFunctionEncryption||'off'))),
     functionKeys:oneClick?undefined:body.functionKeys,
     remoteRuntime:remoteRequested?{artifactId,apiBaseUrl:publicOrigin}:undefined
   };
   // One-click: execute all 11 real Prometheus steps, then wrap them in
   // BLACKMAMER Maximum V4. Retries never remove or downgrade any step.
   const full=doubleVM?await compileFull(source,target,buildOptions):null;
   const stage=full?full.stage:null;
   const result=full?full.result:compile(source,buildOptions);
   // A manual BM_ENCFUNC marker can request an external key even when
   // automatic function encryption is standalone. Never ship that to client.
   if(policy.context==='client'&&result.externallyKeyedFunctions>0)
     return res.status(400).json({
       error:'BM_ENCFUNC requires server execution and a server-only key provider.',
       code:'CLIENT_FUNCTION_KEYS'
     });
   if(remoteRequested){
     // Persist before returning output: never hand out a script whose key was
     // not committed. The secret must never appear in the response or logs.
     try{
       const keys=Object.fromEntries(result.generatedKeys.map(k=>[k.id,k.key]));
       if(Object.keys(keys).length!==1||!keys.BMAUTO_V4)
         throw new Error('Expected one encrypted entry key');
       await storeRuntimeKey({
         artifactId,licenseId:req.bmsLicense.id,keys,universeId
       });
     }catch(error){
       console.error('[BLACKMAMER VAULT STORE]',error.message);
       return res.status(503).json({error:'Could not persist remote key.',code:'VAULT_STORE_FAILED'});
     }
   }
   res.set('Cache-Control','no-store');
   res.json({
     obfuscated:ONE_LINE_BANNER+result.code,engine:result.engine,target,
     externalKeys:remoteRequested?[]:result.generatedKeys,
     protectedFunctionIds:result.protectedFunctions,
     securityModel:describeRuntimeSecurity({
       context:policy.context,runtimeMode,
       autoFunctionEncryption:result.autoFunctionEncryption,
       externallyKeyedFunctions:result.externallyKeyedFunctions
     }),
     runtimeKeyVault:remoteRequested?{
       enabled:true,artifactId,serverOnly:true,
       secretName:'BLACKMAMER_LICENSE',requiresRobloxSecretSetup:true
     }:{enabled:false},
     protection:{antiTamper:result.antiTamper,antiDebug:result.antiDebug},
     blackmamerVM:{
       enabled:true,applied:true,mode:'native-v4',hardened:true,
       oneClick,platform,executionContext:policy.context,runtimeMode:remoteRequested?'server-vault':'standalone',
       doubleVM,
       prometheusStage:stage?stage.meta:{applied:false,vm:false},
       dualVmOptimization:result.doubleVmOptimized===true,
       fullPrometheusProtection:stage?.meta?.allPrometheusSteps===true,
       profileLabel:selectedPreset?'BLACKMAMER '+preset+' V4':
         (oneClick?'BLACKMAMER V4 Unified Protection':'Custom API'),
       protectionLevel:result.protectionLevel,
       target:result.target,
       astDeadBranches:result.injectedAstBranches,
       astFlattenedGroups:result.astFlattenedGroups,
       astStringEncryption:result.astStringEncryption,
       astEncryptedStrings:result.astEncryptedStrings,
       astEncryptedBytes:result.astEncryptedBytes,
       virtualizedLexicalBindings:result.virtualizedLexicalBindings,
       randomizedRegisterAllocation:result.randomizedRegisterAllocation,
       cfgFlattenedBlocks:result.cfgFlattenedBlocks,
       cfgBridgeJumps:result.cfgBridgeJumps,
       stringEncryption:result.stringEncryption,
       nestedVM:result.nestedVM,outerVmInstructions:result.outerVmInstructions,
       vmArchitecture:result.vmArchitecture,vmInterpreterCount:result.vmInterpreterCount,
       vmVariants:result.vmVariants,vmSelectedPerPrototype:result.vmSelectedPerPrototype,
        metatableEntrypoint:result.metatableEntrypoint,
        stateMachineDispatch:result.stateMachineDispatch,
        tableDrivenDispatch:result.tableDrivenDispatch,
        cachedOpcodeRouter:result.cachedOpcodeRouter,
        directOpcodeTableDispatch:result.directOpcodeTableDispatch,
        localInstructionColumns:result.localInstructionColumns,
       perPrototypeEncodingSchemas:result.perPrototypeEncodingSchemas,
       prototypeSchemaVariants:result.prototypeSchemaVariants,
       prototypeSchemaCount:result.prototypeSchemaCount,
       nativeSealer:result.nativeSealer,
       runtimeBootstrap:result.runtimeBootstrap,opaquePredicates:result.opaquePredicates,
        runtimeAliasCount:result.runtimeAliasCount,
        runtimeChaosLineBreaks:result.runtimeChaosLineBreaks,
       periodicRuntimeGuard:result.periodicRuntimeGuard,
       robloxApiGuard:result.robloxApiGuard===true,
       portableApiIntegrityGuard:result.portableApiIntegrityGuard===true,
       protectedApiBoundary:result.protectedApiBoundary===true,
       environmentPreflight:result.environmentPreflight===true,
       vmPayloadCompression:result.vmPayloadCompression===true,
       vmPayloadCodec:result.vmPayloadCodec,
       vmPayloadBytesBefore:result.vmPayloadBytesBefore,
       vmPayloadBytesAfter:result.vmPayloadBytesAfter,
       vmPayloadCompressedFunctions:result.vmPayloadCompressedFunctions,
       denseCipherFragments:result.denseCipherFragments===true,
       cipherFragmentCount:result.cipherFragmentCount,
       metamethodTostringTrap:result.metamethodTostringTrap,
       metamethodTrapPeriodic:result.metamethodTrapPeriodic,
       autoFunctionEncryption:result.autoFunctionEncryption,
       autoEncryptedFunctions:result.autoEncryptedFunctions,
       externallyKeyedFunctions:result.externallyKeyedFunctions,
       protectedFunctions:result.protectedFunctions.length,
       virtualizedFunctions:result.virtualizedFunctions,
       nativeExemptFunctions:result.nativeExemptFunctions,
       nativeExemptionMacro:result.nativeExemptionMacro,
       vmInstructions:result.vmInstructions,
       bytecodeLayout:result.bytecodeLayout,bytecodeWidths:result.bytecodeWidths,
       soaPrototypes:result.soaPrototypes,
       opcodePaletteSize:result.opcodePaletteSize,
       perFunctionOpcodePalette:result.perFunctionOpcodePalette,
       perInstructionOperandRotation:result.perInstructionOperandRotation,
       chainedInstructionEncoding:result.chainedInstructionEncoding,
       chainedPrototypeCount:result.chainedPrototypeCount,
       chainedEncodedCells:result.chainedEncodedCells,
       dispatchStructure:result.dispatchStructure,
       dispatcherVariants:result.dispatcherVariants,
       scrubbedRuntimeErrors:result.scrubbedRuntimeErrors,
       fusedInstructions:result.fusedInstructions,
       optimizerEnabled:result.optimizerEnabled,
       irOptimizerRemoved:result.irOptimizerRemoved,
       vmCoreInstructions:result.vmCoreInstructions,
       deadCodeInstructions:result.deadCodeInstructions,
       deadCodeBlocks:result.deadCodeBlocks,
       deadCodeStrategy:result.deadCodeStrategy,
       zeroRuntimeDecoyDispatch:result.zeroRuntimeDecoyDispatch,
       superInstructionKinds:result.superInstructionKinds,
       buildWatermark:result.buildWatermark,
       predecodedInstructions:result.predecodedInstructions,
       parsedInstructionColumns:result.parsedInstructionColumns,
       requiresKeyProvider:result.externallyKeyedFunctions>0,
       fallback:false
     }
   });
 }catch(error){
   const syntax=error.code==='V3_UNSUPPORTED_SYNTAX';
   const upstream=error instanceof PrometheusStageError;
   const offset=Number.isInteger(error.offset)?error.offset:null;
   let position=null;
   if(offset!==null&&offset>=0&&offset<=source.length){
     const before=source.slice(0,offset);
     const line=before.split('\n').length;
     position={line,column:offset-before.lastIndexOf('\n'),offset};
   }
   if(!syntax&&!upstream)console.error('[BLACKMAMER V4]',error.message);
   if(upstream)console.warn('[BLACKMAMER PROMETHEUS STAGE]',error.code);
   return res.status(upstream?
       (error.code==='PROMETHEUS_UNAVAILABLE'?503:422):(syntax?422:500)).json({
     error:upstream?String(error.message).slice(0,280):
       syntax?'Double VM: Prometheus output belum kompatibel dengan parser BLACKMAMER: '+
         String(error.message).slice(0,220):
         'Native V4 gagal memproses script.',
     code:upstream?error.code:
       syntax?'DOUBLE_VM_OUTER_UNSUPPORTED_SYNTAX':'V4_COMPILE_ERROR',
     position:upstream||syntax?null:position,
     detail:upstream||syntax?String(error.message).slice(0,400):undefined
   });
 }
});
app.use((error,_req,res,_next)=>{
 if(error.type==='entity.too.large')return res.status(413).json({error:'Request terlalu besar.'});
 console.error('[BLACKMAMER API]',error.message);
 return res.status(error.status===400?400:500).json({error:'Request gagal diproses.'});
});
app.listen(PORT,()=>console.log('BLACKMAMER Native V4 (Luau/Lua51/LuaJIT) port '+PORT));
