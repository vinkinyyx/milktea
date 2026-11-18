import { _decorator, assetManager, AssetManager, AudioClip, Color, Component, Graphics, Input, input, JsonAsset, Label, Node, resources, Sprite, Tween, UITransform, UIOpacity, Vec2, Vec3, tween } from 'cc';
import { DEBUG } from 'cc/env';
import type { CommandOutcome, DomainEvent, IBundleSaveRepository, IngredientState, Level, LocalSaveBundle, Result, RewardedShakePolicy, RunCommand, RunSnapshot, SpillRevivePolicy } from '../contracts/types';
import { FixedClock } from '../core/Clock';
import type { ArtLoadBudget } from '../core/ArtLoadBudget';
import { RunEngine, type RunEngineReviveOptions } from '../core/RunEngine';
import { HostLifecycleCoordinator, HostLifecycleSnapshot } from '../core/HostLifecycleCoordinator';
import { AppRuntime } from '../core/AppRuntime';
import { CocosPhysicsAdapter } from '../physics/CocosPhysicsAdapter';
import { ArtAssets } from './ArtAssets';
import { ArtCatalog } from './ArtCatalog';
import { GameAudio, GameAudioCue } from './GameAudio';
import { LocalSaveRepository } from '../persistence/LocalSaveRepository';
import { RewardLedger } from '../persistence/RewardLedger';
import { SaveCodec } from '../persistence/SaveCodec';
import { SaveValidator } from '../persistence/SaveValidator';
import { sha256Utf8 } from '../core/Sha256';
import { DiagnosticRing } from '../core/DiagnosticRing';
import { RewardedShakeService, type RewardedShakeHost, type RewardedShakeView } from '../application/RewardedShakeService';
import { SpillReviveService, type SpillReviveHost, type SpillReviveView } from '../application/SpillReviveService';
import { RewardedAdCoordinator } from '../application/RewardedAdCoordinator';
import { ReviveLedger } from '../persistence/ReviveLedger';
import { RewardedAdPolicyLoader } from '../core/RewardedAdPolicyLoader';
import { SpillRevivePolicyLoader } from '../core/SpillRevivePolicyLoader';
import { createRewardedAdEnvironment, createReviveAdEnvironment } from '../platform/shared/RewardedAdProviderFactory';
import { classicLeaderboardUnavailableMessage, createClassicLeaderboard, type ClassicLeaderboardService, type ClassicRankEntry } from '../platform/shared/ClassicLeaderboard';
import { gameUiPoint, presentationSize } from '../bootstrap/Viewport';
import { BootDiagnostics } from '../bootstrap/BootDiagnostics';
import { EffectsController } from '../effects/EffectsController';

const { ccclass } = _decorator;
type Screen='MENU'|'PLAYING'|'PAUSED'|'SETTINGS'|'CONFIRM_RESTART'|'CONFIRM_MENU'|'RESULTS'|'ERROR'|'REWARD'|'REVIVE'|'RANKING';
const CLOSED_REWARDED_POLICY:Readonly<RewardedShakePolicy>=Object.freeze({
  enabled:false,policyVersion:'policy-unavailable',adUnitId:null,placement:'extra-shake' as const,
  maxExtraShakesPerRun:5,maxDailyRewardedShakes:5,minForegroundSecondsFirstSession:60,
  requireTutorialComplete:true,requireFirstNaturalRunCompleted:true,
});
const CLOSED_SPILL_REVIVE_POLICY:Readonly<SpillRevivePolicy>=Object.freeze({
  enabled:false,policyVersion:'policy-unavailable',adUnitId:null,placement:'spill-revive' as const,
  maxRevivesPerRun:1,clearanceDu:40,autoDropDelayTicks:120,
  minForegroundSecondsFirstSession:60,requireTutorialComplete:true,requireFirstNaturalRunCompleted:true,
});
interface Rect { x:number;y:number;w:number;h:number }
interface UiButton { id:string;label:string;rect:Rect;action:()=>void;enabled?:boolean }
interface RankPage {
  returnTo: 'MENU' | 'RESULTS';
  rows: ClassicRankEntry[];
  listStatus: string;
  selfStatus: string;
  submitStatus: string;
  loading: boolean;
  confirming: boolean;
}
type PointDu={x:number;y:number};
function pointSegmentDistance(p:PointDu,a:PointDu,b:PointDu):number {
  const vx=b.x-a.x,vy=b.y-a.y,l2=vx*vx+vy*vy;if(l2===0)return Math.hypot(p.x-a.x,p.y-a.y);
  const t=Math.max(0,Math.min(1,((p.x-a.x)*vx+(p.y-a.y)*vy)/l2));return Math.hypot(p.x-a.x-t*vx,p.y-a.y-t*vy);
}
function segmentDistance(a:PointDu,b:PointDu,c:PointDu,d:PointDu):number {
  const cross=(p:PointDu,q:PointDu,r:PointDu)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  const on=(p:PointDu,q:PointDu,r:PointDu)=>r.x>=Math.min(p.x,q.x)-1e-9&&r.x<=Math.max(p.x,q.x)+1e-9&&r.y>=Math.min(p.y,q.y)-1e-9&&r.y<=Math.max(p.y,q.y)+1e-9;
  const o1=cross(a,b,c),o2=cross(a,b,d),o3=cross(c,d,a),o4=cross(c,d,b);
  if((o1*o2<0&&o3*o4<0)||(Math.abs(o1)<1e-9&&on(a,b,c))||(Math.abs(o2)<1e-9&&on(a,b,d))||(Math.abs(o3)<1e-9&&on(c,d,a))||(Math.abs(o4)<1e-9&&on(c,d,b)))return 0;
  return Math.min(pointSegmentDistance(a,c,d),pointSegmentDistance(b,c,d),pointSegmentDistance(c,a,b),pointSegmentDistance(d,a,b));
}
function circleBoxClearance(p:PointDu,a:PointDu,b:PointDu,outward:PointDu,thickness:number,radius:number):number{
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),tx=dx/length,ty=dy/length;
  const along=(p.x-a.x)*tx+(p.y-a.y)*ty,depth=(p.x-a.x)*outward.x+(p.y-a.y)*outward.y;
  const qx=Math.abs(along-length/2)-(length+thickness)/2,qy=Math.abs(depth-thickness/2)-thickness/2;
  return Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)-radius;
}
function crossesFiniteCupWall(previous:PointDu,current:PointDu,a:PointDu,b:PointDu,outward:PointDu,thickness:number,radius:number):boolean{
  const signed=(p:PointDu)=>(p.x-a.x)*outward.x+(p.y-a.y)*outward.y;
  const d0=signed(previous),d1=signed(current);
  if(!((d0 < -radius && d1 > thickness+radius)||(d1 < -radius && d0 > thickness+radius)))return false;
  const t=(0-d0)/(d1-d0),x=previous.x+(current.x-previous.x)*t,y=previous.y+(current.y-previous.y)*t;
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),along=(x-a.x)*(dx/length)+(y-a.y)*(dy/length);
  return along>=-thickness/2-radius&&along<=length+thickness/2+radius;
}
function classifyWallPenetration(signedClearanceDu:number,residualAllowanceDu:number,previousTicks:number,persistenceTicks:number):{penetrationDepthDu:number;consecutiveTicks:number;persistent:boolean}{
  const penetrationDepthDu=Math.max(0,-signedClearanceDu),consecutiveTicks=penetrationDepthDu>residualAllowanceDu?previousTicks+1:0;
  return{penetrationDepthDu,consecutiveTicks,persistent:consecutiveTicks>=persistenceTicks};
}

/** Minimum complete local player loop. Domain writes remain in RunEngine; this class owns UI and scene lifetime. */
@ccclass('P1BGameRoot')
export class GameRoot extends Component {
  private screen:Screen='MENU'; private sceneId=0; private worldId=0; private world:Node|null=null; private rear:Node|null=null; private front:Node|null=null; private fixedBackground:Node|null=null;
  private art=new ArtAssets(); private effects:EffectsController|null=null; private artReady=false; private adapter:CocosPhysicsAdapter|null=null; private engine:RunEngine|null=null; private clock:FixedClock|null=null;
  private audio:GameAudio|null=null; private audioLoading=false; private audioUnlockRequested=false; private audioFailure='';
  private ingredientViews=new Map<number,Node>();
  private shakeArcNodes:Array<{node:Node;opacity:UIOpacity}>=[];
  private classicBundle:AssetManager.Bundle|null=null; private classicBundleLoad:Promise<AssetManager.Bundle|null>|null=null;
  private readonly audioClips:Partial<Record<GameAudioCue|'bgm_classic',AudioClip>>={}; private readonly audioFailures=new Set<GameAudioCue|'bgm_classic'>();
  private repo=new LocalSaveRepository(); private bundle:LocalSaveBundle=LocalSaveRepository.emptyBundle(); private bundleRevision=0;
  private rewarded:RewardedShakeService|null=null; private rewardedHost:RewardedShakeHost|null=null; private rewardedPolicyError=''; private foregroundSeconds=0;
  private spillRevive:SpillReviveService|null=null; private spillReviveHost:SpillReviveHost|null=null; private spillRevivePolicyError=''; private adOverlayKind:'extra-shake'|'spill-revive'='extra-shake';
  private debugRepo:LocalSaveRepository|null=null; private debugLease:(()=>void)|null=null; private debugNamespace:string|null=null; private debugMode=false;
  private lease:(()=>void)|null=null; private persistent=false; private loading=false; private saveInFlight=false; private activeSaveTaskId=0; private saveTaskSequence=0; private saveIdleWaiters:Array<()=>void>=[]; private saveDirty=false; private settingsDirty=false; private saveAge=0; private baseTick=0;
  private leaseInitialized=false; private bundleInitialized=false; private artRetryTask:Promise<void>|null=null; private artLoadGeneration=0; private pendingStartRequested=false;
  private buttons:UiButton[]=[]; private labels=new Map<string,Label>(); private previewX=375; private primaryPointer:number|null=null; private dropStartX=0; private dropStartPreviewX=375;
  private pointerKind:'ui'|'drop'|'cup'|'overlay'|'pickout'|null=null; private startedInButton:string|null=null; private startedInOverlay:string|null=null; private ignoreMouseUntil=0; private ownerEpoch=0; private lastCommand:CommandOutcome|null=null;
  private cupPointerStartX=0; private cupPointerStartOffset=0;
  private lastEvents:DomainEvent[]=[]; private events=new DiagnosticRing<DomainEvent>(4096);
  private commands=new DiagnosticRing<RunCommand>(512); private frames=new DiagnosticRing<Record<string,unknown>>(8192); private timingSaveMs=0;
  private dangerStepTrace=new DiagnosticRing<Record<string,unknown>>(4096); private dangerStepTraceEnabled=false;
  private pressureStepTrace=new DiagnosticRing<Record<string,unknown>>(8192); private pressureStepTraceEnabled=false; private pressurePreviousPositions=new Map<number,PointDu>(); private pressurePenetrationTicks=new Map<string,number>();
  private pauseOwners=new Set<string>(); private lifecycleOff:(()=>void)|null=null; private notice=''; private mode:'drag_release'|'tap_confirm'='drag_release'; private reducedMotion=false;
  private settingsReturnScreen:'MENU'|'PAUSED'='MENU'; private tutorialStep=0; private tutorialReturnScreen:Screen='PLAYING';
  private resultSaved=false; private resultFinalized=false; private resultError=''; private runBestScoreAtStart=0; private uiRoot:Node|null=null;
  private rankPage: RankPage | null = null;
  private rankSubmitting = false;
  private pickOutMode=false; private pickOutHighlightIds=new Set<number>(); private pickOutStartIng:number|null=null;
  // Independent startup state layer: lives under the Canvas node, never destroyed by render(), always on top.
  private overlayRoot:Node|null=null; private overlayButtons:UiButton[]=[]; private overlayVisible=false;
  private startupTraceId=0; private firstTickTraceId=-1;
  private recoveryUsedRunId:string|null=null;
  /** Explicit failure origin, so a retry never guesses its target from message text. */
  private failureContext:'START'|'RESTORE'|'RENDER'|'ART'|'INITIAL_SAVE'|null=null;
  /** runId created by the most recent start attempt; used to tell "committed" from "never committed". */
  private attemptedRunId:string|null=null;
  /** An initial commit that has not been confirmed; retrying must reuse this exact intent. */
  private pendingStart:{bundle:LocalSaveBundle;expectedRevision:number;expectedRunId:string|null;runId:string;seed:number}|null=null;
  private showPhysicsDiagnostics=false;
  private previewGraphic:Sprite|null=null;
  private diagnosticAttemptId:string|null=null; private priorFrameWall=0; private lastPresentationMs=0; private probeSetting:'off'|'summary'|'full'='off';
  private framePhysicsMs=0; private frameLogicMs=0;
  private hudShakeLabel:Label|null=null;private readonly liveIngredientIds=new Set<number>();private backgroundSignature='';private backgroundDirty=true;
  private contactPairs=new Set<string>(); private contactObjectTicks=new Map<number,number>(); private lastContactFeedbackTick=-60; private feedbackSequence=0;
  private readonly keydown=(event:KeyboardEvent)=>{if(event.key.toLowerCase()==='p')this.togglePause();else if(event.key.toLowerCase()==='r')this.resumeByUser();};
  private readonly onWindowBlur=()=>this.cancelPointer();
  onLoad():void{
    const requestedProbe=new URLSearchParams(location.search).get('p1bProbe');this.probeSetting=requestedProbe==='summary'||requestedProbe==='full'?requestedProbe:'off';
    this.sceneId=GameRoot.nextSceneId++; this.lifecycleOff=HostLifecycleCoordinator.subscribe(s=>this.onLifecycle(s));
    input.on(Input.EventType.TOUCH_START,this.onTouchStart,this);input.on(Input.EventType.TOUCH_MOVE,this.onTouchMove,this);input.on(Input.EventType.TOUCH_END,this.onTouchEnd,this);input.on(Input.EventType.TOUCH_CANCEL,this.onTouchCancel,this);
    input.on(Input.EventType.MOUSE_DOWN,this.onMouseDown,this);input.on(Input.EventType.MOUSE_MOVE,this.onMouseMove,this);input.on(Input.EventType.MOUSE_UP,this.onMouseUp,this);
    window.addEventListener('keydown',this.keydown);
    window.addEventListener('blur',this.onWindowBlur);
    this.uiRoot=new Node('P1BPlayerUI');this.node.addChild(this.uiRoot);this.uiRoot.setSiblingIndex(this.node.children.length-1);this.effects=new EffectsController(this.uiRoot);
    this.overlayRoot=new Node('P1BStartupOverlay');this.node.addChild(this.overlayRoot);this.overlayRoot.setSiblingIndex(this.node.children.length-1);
    BootDiagnostics.mark('gameRoot-onLoad');
    void this.initialize();
    // initialize() synchronously paints the player loading UI before its first
    // await. Retire the earlier brand layer so it cannot cover a later shop
    // background inserted at sibling index zero.
    const startupFrame=this.node.getChildByName('MilkTeaStartupFrame');
    if(startupFrame?.isValid){startupFrame.active=false;startupFrame.destroy();}
  }
  private artLoading=false;
  private buttonSkins=new Map<string,{node:Node;family:string}>();
  private settingsArtBudget:ArtLoadBudget|null=null;
  private renderFailureShown=false;
  private debugRenderFaults=0;
  private static nextSceneId=1;
  private static nextWorldId=1;
  private async initialize():Promise<void>{
    if(this.loading)return;this.loading=true;this.artLoading=true;this.render();
    const owner=this.ownerEpoch, trace=this.startupTraceId=AppRuntime.startup.beginTrace(owner);
    const artBudget=this.art.beginLoadScope(owner,trace,15000,'GAME_ART');
    try{
      if(!this.leaseInitialized){const lock=await this.repo.acquireWriteLease();this.leaseInitialized=true;
        if(lock.ok){if(!this.isOwner()){lock.data.release();return;}this.lease=lock.data.release;this.persistent=lock.data.mode==='persistent';}
        else AppRuntime.startup.stage('SAVE_READ','error',{code:lock.error.code},owner,trace);}
      if(!this.isOwner())return;
      if(!this.bundleInitialized){const stored=await this.repo.readBundle();if(!this.isOwner())return;
        if(stored.ok){if(stored.data.envelope){this.bundle=stored.data.envelope.payload;this.bundleRevision=stored.data.envelope.revision;}
          if(stored.data.warning)this.notice=stored.data.warning;
          AppRuntime.startup.stage('SAVE_READ','ok',{code:stored.data.envelope?'':'EMPTY_SAVE',assetId:`revision:${this.bundleRevision}`,bundleName:`hasRun:${!!this.bundle.run}`},owner,trace);}
        else{this.persistent=false;this.notice=`存档不可续用：${stored.error.message}。原始槽保留；为保护存档，当前禁止持久化覆盖。`;
          AppRuntime.startup.stage('SAVE_READ','error',{code:stored.error.code,bundleName:'memory-only'},owner,trace);}this.bundleInitialized=true;}
      this.mode=this.bundle.profile.settings.dropMode;this.reducedMotion=this.bundle.profile.settings.reducedMotion;
      if(!this.rewarded)await this.initializeRewardedShake();if(!this.isOwner())return;
      if(!this.spillRevive)await this.initializeSpillRevive();if(!this.isOwner())return;
      await this.art.initialize();if(!this.isOwner()){this.art.dispose();return;}this.artReady=true;
      const ids=this.art.catalog.ids.length, variants=this.art.catalog.variantCount;
      AppRuntime.startup.stage('ART_CATALOG','ok',{assetId:`ids:${ids}`,bundleName:`variants:${variants}`},owner,trace);
      await this.loadRequiredArt();
      if(!this.isOwner()){this.art.dispose();return;}
      this.art.settleLoadScope(artBudget);
      this.artLoading=false;this.hideOverlay();this.render();this.bindRewardedShake();this.bindSpillRevive();void this.loadAudioClips();if(!this.isOwner())return;
      this.notice='';
      AppRuntime.startup.stage('MENU_READY','ok',{assetId:`loaded:${this.art.loadedCount}`,bundleName:`screen:${this.screen}`},owner,trace);
      if(DEBUG)this.publishDiagnostics();
      if(this.bundle.run){this.notice=this.bundle.run.rulesVersion===AppRuntime.rules?.design_rules_version?'发现可续局存档。选择“继续上局”后仍需明确点击继续。':'发现旧版玩法未完成局；原存档已保留，可取消确认或明确开始新局。';this.render();}
    }catch(error){
      this.art.cancelScope(this.startupErrorCode(error), artBudget);
      this.artLoading=false;
      if(this.isOwner()){const code=this.startupErrorCode(error);AppRuntime.startup.stage('GAME_ART','error',{code,error},owner,trace);this.showStartupFailure(code,String(error),trace);}
    }
    finally{if(this.isOwner()){this.loading=false;if(this.pendingStartRequested&&this.artReady&&this.screen==='MENU'){this.pendingStartRequested=false;void this.startNew();}}}
  }
  onDestroy():void{
    this.ownerEpoch++;this.settingsArtBudget=null;this.art.cancelScope('START_ART_CANCELLED');this.clearOverlay();this.lifecycleOff?.();this.lifecycleOff=null;if(this.rewarded&&this.rewardedHost)this.rewarded.unbind(this.rewardedHost);this.rewardedHost=null;if(this.spillRevive&&this.spillReviveHost)this.spillRevive.unbind(this.spillReviveHost);this.spillReviveHost=null;
    input.off(Input.EventType.TOUCH_START,this.onTouchStart,this);input.off(Input.EventType.TOUCH_MOVE,this.onTouchMove,this);input.off(Input.EventType.TOUCH_END,this.onTouchEnd,this);input.off(Input.EventType.TOUCH_CANCEL,this.onTouchCancel,this);
    input.off(Input.EventType.MOUSE_DOWN,this.onMouseDown,this);input.off(Input.EventType.MOUSE_MOVE,this.onMouseMove,this);input.off(Input.EventType.MOUSE_UP,this.onMouseUp,this);window.removeEventListener('keydown',this.keydown);window.removeEventListener('blur',this.onWindowBlur);
    this.clock?.pause();this.clock=null;this.engine?.dispose();this.engine=null;this.effects?.dispose();this.effects=null;this.art.dispose();this.audio?.dispose();this.audio=null;
    for(const cue of Object.keys(this.audioClips) as Array<GameAudioCue|'bgm_classic'>)this.releaseAudioClip(cue);
    this.debugLease?.();this.debugLease=null;this.debugRepo=null;this.lease?.();this.lease=null;
  }
  update(dt:number):void{
    const foreground=!HostLifecycleCoordinator.backgrounded;if(foreground)AppRuntime.startup.tickForeground(Math.max(0,dt)*1000);
    const probing=this.probeMode()!=='off';const begin=probing?performance.now():0;const before=this.engine?.tick??0;let stepCount=0;this.framePhysicsMs=0;this.frameLogicMs=0;
    if(this.screen==='PLAYING'&&this.tutorialStep===0&&this.clock&&this.engine){
      try{
        const result=this.clock.update(dt);stepCount=result.steps;
        if(result.overloaded&&this.probeMode()!=='off')this.frames.append({kind:'clock-overload',tick:result.tick,droppedSeconds:result.droppedSeconds,steps:result.steps});
        if(this.clock.tick+this.baseTick!==this.engine.tick)throw new Error('CLOCK_ENGINE_TICK_DIVERGED');
        this.processEvents();
      }catch(error){this.enterTechnicalError(String(error));}
    }
    const presentationStart=probing?performance.now():0;const states=this.engine?.renderStates()??null;this.syncViews(states);this.syncCupArt();this.syncViewportBackgrounds();this.lastPresentationMs=probing?performance.now()-presentationStart:0;
    if(this.engine&&this.activeSaveRepository()&&this.engine.tick-this.lastSaveTick>=120)this.saveDirty=true;
    this.saveAge+=Math.max(0,dt)*1000;if(this.saveDirty&&!this.saveInFlight&&this.engine?.phase!=='SETTLING'&&this.saveAge>=250){this.saveAge=0;void this.commitCheckpoint(false);}
    if(this.engine&&this.engine.phase==='SETTLING'&&!this.resultFinalized&&!this.saveInFlight)void this.commitResult();
    if(probing){const end=performance.now();this.recordFrame(dt,stepCount,before,end-begin,this.engine?.tick??0);}if(!this.pauseOwners.has('HOST_HIDDEN')&&this.screen!=='REWARD'&&this.screen!=='REVIVE')this.foregroundSeconds+=Math.max(0,dt);this.rewarded?.setForegroundSeconds(this.foregroundSeconds);this.spillRevive?.setForegroundSeconds(this.foregroundSeconds);this.effects?.setPaused(this.screen==='PAUSED'||this.screen==='REWARD'||this.screen==='REVIVE'||this.pauseOwners.has('HOST_HIDDEN'));this.effects?.update(Math.max(0,dt));
    if(this.uiRefreshElapsed>=.12){this.uiRefreshElapsed=0;this.refreshHud();}else this.uiRefreshElapsed+=Math.max(0,dt);
  }
  private uiRefreshElapsed=0;
  private isOwner():boolean{return this.isValid&&this.sceneId===GameRoot.nextSceneId-1;}
  private onLifecycle(state:HostLifecycleSnapshot):void{
    if(state.resumeRequired)this.pauseOwners.add('RESUME_REQUIRED');
    const terminal=this.engine?.phase==='SETTLING';
    if(state.backgrounded){this.pauseOwners.add('HOST_HIDDEN');this.cancelPointer();this.audio?.pauseForHidden();if(this.engine){this.engine.pause('HOST_HIDDEN');this.clock?.pause();if(!terminal&&!this.isModalScreen())this.screen='PAUSED';if(!terminal){this.notice='应用已进入后台；返回后请点击“继续”。';this.saveDirty=true;void this.commitCheckpoint(true);}this.render();}}
    else{this.pauseOwners.delete('HOST_HIDDEN');if(this.engine&&state.resumeRequired){this.engine.pause('RESUME_REQUIRED');this.clock?.pause();if(!terminal&&!this.isModalScreen())this.screen='PAUSED';if(!terminal)this.notice='已返回前台；物理保持暂停，请点击“继续”。';this.render();}}
  }
  private async initializeRewardedShake():Promise<void>{
    let policy:Readonly<RewardedShakePolicy>=CLOSED_REWARDED_POLICY;
    try{
      const json=await new Promise<unknown>((resolve,reject)=>resources.load('config/rewarded-ad-policy',JsonAsset,(error,asset)=>error||!asset?reject(error??new Error('激励广告策略缺失')):resolve(asset.json)));
      const validated=RewardedAdPolicyLoader.validate(json);
      if(validated.ok)policy=validated.data;else{this.rewardedPolicyError=validated.error.message;console.warn('[reward] policy invalid',validated.error.message);}
    }catch(error){this.rewardedPolicyError=String(error);console.warn('[reward] policy load failed',String(error));}
    this.rewarded=RewardedShakeService.create(createRewardedAdEnvironment({...policy}),this.adSaveRepository(),()=>Date.now());
  }
  private bindRewardedShake():void{
    if(!this.rewarded)return;if(!this.rewardedHost)this.rewardedHost=this.makeRewardedHost();
    this.rewarded.setForegroundSeconds(this.foregroundSeconds);this.rewarded.bind(this.rewardedHost);
  }
  private makeRewardedHost():RewardedShakeHost{
    return {
      getActiveRunSnapshot:()=>this.activeRunSnapshot(),
      getBundle:()=>this.bundle,
      getSaveRevision:()=>this.bundleRevision,
      isTutorialComplete:()=>this.bundle.profile.settings.tutorialCompleted||this.bundle.profile.tutorialRulesVersion===AppRuntime.rules?.design_rules_version,
      getForegroundSeconds:()=>this.foregroundSeconds,
      pauseForRewardedAd:()=>{this.adOverlayKind='extra-shake';this.pauseForRewardedAd();},
      resumeFromRewardedAd:(notice)=>this.resumeFromRewardedAd(notice),
      onRewardedShakeChanged:()=>this.onRewardedChanged(),
      onRewardedShakeCommitted:(bundle,revision)=>{this.bundle=bundle;this.bundleRevision=revision;},
      applyCommittedExtraGrant:(amount:number)=>{
        if(!this.engine||!Number.isSafeInteger(amount)||amount<=0)return false;
        const applied=this.engine.commitExtraGrant(amount);
        if(!applied.ok){this.enterTechnicalError(applied.error.message);return false;}
        return true;
      },
      waitForSaveIdle:()=>this.waitForSaveIdle(),
    };
  }
  private async initializeSpillRevive():Promise<void>{
    let policy:Readonly<SpillRevivePolicy>=CLOSED_SPILL_REVIVE_POLICY;
    try{
      const json=await new Promise<unknown>((resolve,reject)=>resources.load('config/spill-revive-policy',JsonAsset,(error,asset)=>error||!asset?reject(error??new Error('复活广告策略缺失')):resolve(asset.json)));
      const validated=SpillRevivePolicyLoader.validate(json);
      if(validated.ok)policy=validated.data;else{this.spillRevivePolicyError=validated.error.message;console.warn('[revive] policy invalid',validated.error.message);}
    }catch(error){this.spillRevivePolicyError=String(error);console.warn('[revive] policy load failed',String(error));}
    this.spillRevive=SpillReviveService.create(createReviveAdEnvironment({...policy}),this.adSaveRepository(),()=>Date.now());
  }
  private bindSpillRevive():void{
    if(!this.spillRevive)return;if(!this.spillReviveHost)this.spillReviveHost=this.makeSpillReviveHost();
    this.spillRevive.setForegroundSeconds(this.foregroundSeconds);this.spillRevive.bind(this.spillReviveHost);
  }
  private reviveOptions():Readonly<RunEngineReviveOptions>{
    const policy=this.spillRevive?.policy;
    return {enabled:!!policy?.enabled,clearanceDu:policy?.clearanceDu??0,autoDropDelayTicks:policy?.autoDropDelayTicks??0};
  }
  private makeSpillReviveHost():SpillReviveHost{
    return {
      getActiveRunSnapshot:()=>this.activeRunSnapshot(),
      getBundle:()=>this.bundle,
      getSaveRevision:()=>this.bundleRevision,
      isTutorialComplete:()=>this.bundle.profile.settings.tutorialCompleted||this.bundle.profile.tutorialRulesVersion===AppRuntime.rules?.design_rules_version,
      getForegroundSeconds:()=>this.foregroundSeconds,
      pauseForRewardedAd:()=>{this.adOverlayKind='spill-revive';this.pauseForRewardedAd();},
      resumeFromRewardedAd:(notice)=>this.resumeFromRewardedAd(notice),
      onSpillReviveChanged:()=>this.onSpillReviveChanged(),
      onSpillReviveCommitted:(bundle,revision)=>{this.bundle=bundle;this.bundleRevision=revision;},
      projectRevive:(receiptId)=>this.engine?this.engine.projectRevive(receiptId):{ok:false,error:{code:'NO_RUN',message:'no active run',retryable:false}} as Result<RunSnapshot>,
      applyCommittedRevive:(receiptId)=>{
        if(!this.engine)return false;
        if(this.engine.reviveReceiptId===receiptId)return true;
        const applied=this.engine.applyRevive(receiptId);
        if(!applied.ok){this.notice=applied.error.message;return false;}
        this.pauseOwners.add('AD');this.clock?.pause();
        return true;
      },
      declineSpillRevive:()=>this.declineSpillRevive(),
      waitForSaveIdle:()=>this.waitForSaveIdle(),
    };
  }
  private reviveView():SpillReviveView|null{return this.spillRevive?.getView()??null;}
  private onSpillReviveChanged():void{
    if(!this.spillRevive)return;
    if(this.screen==='REVIVE'){this.render();return;}
    const message=this.reviveView()?.message;if(message&&this.screen==='PLAYING'){this.notice=message;this.render();}
  }
  private declineSpillRevive():void{
    const ended=this.engine?.declineRevive()??null;
    if(ended){this.lastEvents.push(ended);this.processEvents();return;}
    if(this.engine?.phase==='SETTLING')this.screen='RESULTS';else if(this.engine)this.screen='PAUSED';
    this.render();
  }
  private enterSpillOffer():void{
    this.clock?.pause();this.cancelPointer();this.screen='REVIVE';this.notice='';this.saveDirty=true;this.render();void this.commitCheckpoint(true);
  }
  private activeRunSnapshot():RunSnapshot|null{const live=this.engine?.snapshot();return live&&this.bundle.profile.activeRunId===live.runId?live:this.bundle.run;}
  private rewardView():RewardedShakeView|null{return this.rewarded?.getView()??null;}
  private pauseForRewardedAd():void{
    this.cancelPointer();this.saveDirty=false;this.pauseOwners.add('AD');
    if(this.engine){this.engine.pause('AD');this.clock?.pause();}
    this.audio?.pauseForHidden();this.screen=this.adOverlayKind==='spill-revive'?'REVIVE':'REWARD';this.notice='';this.render();
  }
  private resumeFromRewardedAd(notice:string|null):void{this.pauseOwners.delete('AD');this.screen=this.engine?'PAUSED':'MENU';this.notice=notice??'';this.render();}
  private onRewardedChanged():void{
    if(!this.rewarded)return;
    if(this.screen==='REWARD'){this.render();return;}
    const message=this.rewardView()?.message;if(message){this.notice=message;this.render();}
  }
  private openRewardedOffer():void{
    if(!this.rewarded){this.notice='广告奖励暂不可用';this.render();return;}
    if(RewardedAdCoordinator.busy()){this.notice='另有广告正在进行，请稍后再试。';this.render();return;}
    if(this.rewardView()?.pendingAttempt){this.rewarded.openPendingReview();return;}
    this.rewarded.openOffer();
  }
  private renderReward():void{
    const view=this.rewardView();
    this.themePanel('ui_panel_modal',375,667,660,800,true);
    if(!view){this.text('reward-title','激励视频',375,930,36);this.text('reward-message','广告组件尚未就绪',375,820,22);this.button('reward-back','返回游戏',185,540,380,96,()=>this.rewarded?.closeOffer());return;}
    const title=view.phase==='GRANTED'?'奖励已到账':view.phase==='ERROR'?'广告奖励':'额外夹出';
    this.text('reward-title',title,375,950,38);
    this.text('reward-stats',`本局奖励 ${view.grantedThisRun}/${view.runLimit}  ·  今日剩余 ${view.dailyRemaining}`,375,870,22);
    const message=view.phase==='OFFER'?'观看一段激励视频，本局额外获得 1 次夹出。\n广告完整看完并保存成功后才计入本局。':view.phase==='PREPARING'?'正在准备激励视频…':view.phase==='SHOWING'?'广告播放中…':view.phase==='SETTLING'?'正在保存奖励…':view.phase==='GRANTED'?'奖励已保存。返回后点击“继续”恢复本局。':view.message??'广告暂时不可用。';
    this.text('reward-message',message,375,770,23);
    if(view.phase==='OFFER'){this.button('reward-watch','观看广告 +1 次',185,610,380,96,()=>void this.rewarded?.watch());this.button('reward-cancel','取消',185,480,380,96,()=>this.rewarded?.closeOffer());}
    else if(view.phase==='GRANTED'){this.button('reward-continue','继续游戏',185,520,380,96,()=>this.rewarded?.acknowledgeGrant());}
    else if(view.phase==='ERROR'){
      if(view.retrySettle)this.button('reward-retry','重试领取',185,610,380,96,()=>void this.rewarded?.retrySettlement());
      else if(view.pendingAttempt)this.button('reward-abandon','放弃未确认奖励',185,610,380,96,()=>void this.rewarded?.abandonPending());
      this.button('reward-back','返回游戏',185,470,380,96,()=>this.rewarded?.closeOffer());
    }
    if(view.simulated)this.text('reward-mock','Debug 模拟广告：不会展示真实视频',375,370,20,new Color(170,70,40));
  }
  private renderRevive():void{
    const view=this.reviveView();
    this.themePanel('ui_panel_modal',375,667,660,900,true);
    this.text('revive-title','小料洒出来了',375,1010,44,new Color(103,58,32));
    const copy='分数与进度保留。完整观看激励视频可复活本局一次。\n复活时会清理洒出的小料和杯口危险区，\n成功后 2 秒内不会落新料。';
    this.text('revive-copy',copy,375,900,23);this.labels.get('revive-copy')?.node.getComponent(UITransform)?.setContentSize(560,150);
    if(!view){this.text('revive-status','复活组件尚未就绪',375,790,22);this.button('revive-end','结束本局',185,540,380,96,()=>this.declineSpillRevive());return;}
    const status=view.phase==='GRANTED'?'复活成功：分数已保留，点击继续。':view.phase==='PREPARING'?'正在准备激励视频…':view.phase==='SHOWING'?'广告播放中…':view.phase==='SETTLING'?'正在保存复活结果…':view.phase==='ERROR'?(view.message??'复活流程未完成'):view.block===null?'本局可复活一次；完整观看后才发放。':this.reviveBlockText(view.block);
    this.text('revive-status',status,375,790,22);
    if(view.phase==='GRANTED'){this.button('revive-continue','继续游戏',185,560,380,96,()=>this.spillRevive?.acknowledgeGrant());return;}
    if(view.phase==='PREPARING'||view.phase==='SHOWING'||view.phase==='SETTLING')return;
    if(view.phase==='ERROR'){
      if(view.retrySettle)this.button('revive-retry','重试领取',185,620,380,96,()=>void this.spillRevive?.retrySettlement());
      else if(view.pendingAttempt)this.button('revive-abandon','放弃未确认奖励',185,620,380,96,()=>void this.spillRevive?.abandonPending());
      else if(view.block===null)this.button('revive-rewatch','重新观看复活',185,620,380,96,()=>{this.spillRevive?.retryWatch();void this.spillRevive?.watch();});
      this.button('revive-end','结束本局',185,490,380,96,()=>this.spillRevive?.closeOffer());
    }else if(view.pendingAttempt){
      this.text('revive-status','上次复活广告未得到可信完成确认，未发放。',375,790,22);
      this.button('revive-abandon','放弃并结算',185,560,380,96,()=>void this.spillRevive?.abandonPending());
    }else if(view.block===null){
      this.button('revive-watch','观看广告复活',185,620,380,96,()=>{this.spillRevive?.openOffer();void this.spillRevive?.watch();});
      this.button('revive-end','结束本局（正常结算）',185,490,380,96,()=>this.spillRevive?.closeOffer());
    }else{
      this.button('revive-end','结束本局',185,520,380,96,()=>this.spillRevive?.closeOffer());
    }
    if(view.simulated)this.text('revive-mock','Debug 模拟广告：不会展示真实视频',375,340,20,new Color(170,70,40));
  }
  private reviveBlockText(block:SpillReviveView['block']):string{
    switch(block){
      case 'POLICY_DISABLED':return '洒出复活广告尚未开启';
      case 'AD_UNCONFIGURED':return '未配置真实复活广告位';
      case 'AD_UNSUPPORTED':return '当前环境不支持激励广告';
      case 'NO_ACTIVE_RUN':case 'NOT_SPILL_PENDING':return '当前没有可复活的洒出局';
      case 'RUN_LIMIT':return '本局已使用过复活';
      case 'TUTORIAL_REQUIRED':return '完成教程后可观看复活广告';
      case 'FIRST_RUN_REQUIRED':return '完成一局真实游戏后可观看复活广告';
      case 'FOREGROUND_REQUIRED':return '游戏时间稍短，暂不可观看复活广告';
      case 'PENDING_ATTEMPT':return '有未确认的复活奖励';
      default:return '暂不可复活';
    }
  }
  private async startNew(memoryOnly=false,seedOverride?:number,attemptId?:string):Promise<void>{
    while(this.saveInFlight)await this.waitForSaveIdle();if(this.loading||this.screen==='PLAYING')return;this.loading=true;const owner=++this.ownerEpoch,trace=this.startupTraceId=AppRuntime.startup.beginTrace(owner);
    this.notice='';this.render();
    AppRuntime.startup.stage('START_REQUEST','start',{code:memoryOnly?'memory-only':'start'},owner,trace);
    this.scheduleOnce(()=>{if(this.loading&&this.isOwner()&&owner===this.ownerEpoch)this.showStartupOverlay('正在准备这杯…','正在加载杯子与小料，请稍候。',[]);},0);
    const artBudget=this.art.beginLoadScope(owner,trace,15000,'GAME_ART');
    try{
      if(!this.artReady)throw new Error('START_ART_FAILED: 美术资源尚未就绪');
      AppRuntime.startup.stage('GAME_ART','start',{assetId:`count:${this.art.catalog.ids.length}`},owner,trace);
      await this.loadGameArt();if(!this.isOwner()||owner!==this.ownerEpoch)return;
      this.art.settleLoadScope(artBudget);
      AppRuntime.startup.stage('GAME_ART','ok',{assetId:`loaded:${this.art.loadedCount}`},owner,trace);
      const rules=AppRuntime.rules!;this.runBestScoreAtStart=this.bundle.profile.bestScoresByRules?.[rules.design_rules_version]?.classic?.standard??0;const runId=this.makeUuid();this.attemptedRunId=runId;this.failureContext=null;this.pendingStart=null;const seed=seedOverride??this.seed();if(attemptId)this.diagnosticAttemptId=attemptId;
      AppRuntime.startup.stage('WORLD_CREATE','start',{code:'classic'},owner,trace);
      const adapter=this.createWorld();
      const engine=new RunEngine(adapter,rules,runId,seed,undefined,this.reviveOptions());engine.setTimingDiagnostics(this.probeMode()!=='off');this.adapter=adapter;this.engine=engine;this.baseTick=0;this.lastEvents=[];this.events.clear();this.commands.clear();this.consumedDomainEventIds.clear();this.lastConsumedDomainEvent=null;this.resultSaved=false;this.resultError='';this.screen='PLAYING';
      AppRuntime.startup.stage('RUN_CREATE','ok',{code:runId},owner,trace);
      this.tutorialStep=this.bundle.profile.tutorialRulesVersion===rules.design_rules_version?0:1;this.tutorialReturnScreen='PLAYING';
      this.pauseOwners.clear();const host=HostLifecycleCoordinator.snapshot();if(host.resumeRequired)this.pauseOwners.add('RESUME_REQUIRED');if(host.backgrounded)this.pauseOwners.add('HOST_HIDDEN');if(this.tutorialStep){engine.pause('MODAL');this.pauseOwners.add('MODAL');}
      const snap=engine.snapshot();const pendingReward=this.bundle.profile.rewardedShake.pendingAttempt;const pendingRevive=this.bundle.profile.rewardedRevive.pendingAttempt;const next={...this.bundle,profile:{...this.bundle.profile,activeRunId:runId,revision:this.bundle.profile.revision+1,rewardedShake:pendingReward&&pendingReward.runId!==runId?RewardLedger.clearPending(this.bundle.profile.rewardedShake):this.bundle.profile.rewardedShake,rewardedRevive:pendingRevive&&pendingRevive.runId!==runId?ReviveLedger.clearPending(this.bundle.profile.rewardedRevive):this.bundle.profile.rewardedRevive},run:snap,lastResult:null};
      const repository=this.activeSaveRepository();
      AppRuntime.startup.stage('INITIAL_SAVE','start',{code:`revision:${this.bundleRevision}`},owner,trace);
      if(!memoryOnly&&repository&&this.persistent){const committed=await repository.commitBundle(this.bundleRevision,this.bundle.run?.runId??null,next);
        if(!committed.ok){AppRuntime.startup.stage('INITIAL_SAVE','error',{code:committed.error.code,error:committed.error},owner,trace);engine.dispose();this.engine=null;this.adapter=null;this.world?.destroy();this.world=null;this.clock=null;this.hideOverlay();
          // The run never became active: drop tutorial/pointer holds so the error layer owns input, and keep the
          // exact start intent so a retry re-commits the same run instead of silently starting a second one.
          this.cancelPointer();this.tutorialStep=0;this.tutorialReturnScreen='PLAYING';this.pauseOwners.clear();this.pendingStart={bundle:next,expectedRevision:this.bundleRevision,expectedRunId:this.bundle.run?.runId??null,runId,seed};
          this.notice=`新局存档失败：${committed.error.message}。已保留原有存档，可重试保存或返回菜单。`;this.resultError=this.notice;
          this.showStartupFailure('INITIAL_SAVE_FAILED',committed.error.message,trace,'INITIAL_SAVE');return;}
        this.bundleRevision=committed.data.revision;this.bundle=next;this.pendingStart=null;this.failureContext=null;this.notice=committed.data.warning??'';AppRuntime.startup.stage('INITIAL_SAVE','ok',{code:`revision:${this.bundleRevision}`},owner,trace);
      }else{this.bundle=next;if(!this.debugMode)this.persistent=false;this.notice=this.debugMode?'':'仅内存模式：此局不会跨关闭页面保存。';AppRuntime.startup.stage('INITIAL_SAVE','ok',{code:memoryOnly?'memory-only':'no-repository'},owner,trace);}
      if(!this.isOwner()||owner!==this.ownerEpoch)return;
      this.clock=new FixedClock(rules.physics.fixed_hz,rules.physics.max_catchup_steps,()=>this.advanceRunTick());
      if(this.pauseOwners.size){if(!this.pauseOwners.has('MODAL')){this.engine.pause(this.pauseOwners.has('HOST_HIDDEN')?'HOST_HIDDEN':'RESUME_REQUIRED');this.screen='PAUSED';}this.clock.pause();}
      this.previewX=rules.cup.center_x_du;this.lastSaveTick=0;this.resultFinalized=false;this.resultSaved=false;this.resultError='';this.saveDirty=true;this.bindRewardedShake();this.bindSpillRevive();this.render();if(!this.renderFailureShown)this.hideOverlay();
      AppRuntime.startup.stage('HUD_READY','ok',{assetId:`cup:${this.art.loadedCount}`,bundleName:`screen:${this.screen}`},owner,trace);
    }catch(error){this.art.cancelScope(this.startupErrorCode(error),artBudget);if(this.isOwner()&&owner===this.ownerEpoch){const code=this.startupErrorCode(error);AppRuntime.startup.stage(code==='START_ART_TIMEOUT'?'GAME_ART':'WORLD_CREATE','error',{code,error},owner,trace);this.showStartupFailure(code,String(error),trace,code.startsWith('START_ART')||!this.artReady?'ART':'START');}}
    finally{if(this.isOwner()&&owner===this.ownerEpoch)this.loading=false;}
  }
  private createWorld():CocosPhysicsAdapter{
    if(this.world?.isValid)this.world.destroy();this.ingredientViews.clear();this.shakeArcNodes=[];this.contactPairs.clear();this.contactObjectTicks.clear();this.lastContactFeedbackTick=-60;this.world=new Node('P1BPhysicsWorld');this.node.addChild(this.world);this.world.setSiblingIndex(Math.max(0,this.node.children.length-2));this.worldId=GameRoot.nextWorldId++;
    const rules=AppRuntime.rules!;const adapter=new CocosPhysicsAdapter(this.world,rules,AppRuntime.mapper!);adapter.setTimingDiagnostics(this.probeMode()!=='off');adapter.createCup('classic');
    this.createCupArt();return adapter;
  }
  private createCupArt():void{
    const rules=AppRuntime.rules!;if(this.rear?.isValid)this.rear.destroy();if(this.front?.isValid)this.front.destroy();
    this.rear=new Node('CupRearArt');this.node.addChild(this.rear);this.rear.setSiblingIndex(Math.max(0,this.node.children.length-3));
    this.front=new Node('CupFrontArt');this.node.addChild(this.front);this.front.setSiblingIndex(Math.max(0,this.node.children.length-2));
    if(this.fixedBackground?.isValid)this.fixedBackground.destroy();this.fixedBackground=this.art.createSprite(this.node,'bg_shop_base',rules.viewport.width_du,rules.viewport.height_du,true);this.fixedBackground.name='FixedShopBackground';this.fixedBackground.setPosition(0,0,-10);this.fixedBackground.setSiblingIndex(0);this.coverBackground(this.fixedBackground,'bg_shop_base');
    const shadow=this.art.createSprite(this.rear,'spr_cup_shadow',512,128);shadow.setPosition(0,this.localY(rules.cup.inner_bottom_y_du-30),0);
    // The 1000-DU source layers are mapped only along Y: y' = 360 + (y - 260) * 0.8.
    // This aligns the existing transparent cup art to the new 360..1000 DU physical bowl.
    for(const suffix of ['back','tea','rim_back']){const id=`spr_cup_classic_${suffix}`,variant=this.art.catalog.select(id,1000),size=variant.display_size??variant.size;const n=this.art.createSprite(this.rear,id,size[0],size[1]);n.setPosition(-size[0]/2,this.localY(312),0);n.setScale(1,0.8,1);}
    for(const suffix of ['front','rim_front','base','label']){const id=`spr_cup_classic_${suffix}`,variant=this.art.catalog.select(id,1000),size=variant.display_size??variant.size;const n=this.art.createSprite(this.front,id,size[0],size[1]);n.setPosition(-size[0]/2,this.localY(312),0);n.setScale(1,0.8,1);}
    for(const side of [-1,1])for(let index=0;index<2;index++){
      const node=new Node(`CupShakeArc-${side}-${index}`);this.front.addChild(node);node.setPosition(side*(245+index*18),this.localY(875),2);
      const opacity=node.addComponent(UIOpacity);opacity.opacity=0;const graphics=node.addComponent(Graphics);graphics.lineWidth=5;graphics.strokeColor=new Color(255,232,192,230);
      graphics.arc(0,0,16+index*7,side<0?0.25:Math.PI+0.25,side<0?2.9:Math.PI+2.9,false);graphics.stroke();this.shakeArcNodes.push({node,opacity});
    }
    // Audio nodes are siblings too; keep the full-screen cup art below the player HUD.
    if(this.uiRoot?.isValid)this.uiRoot.setSiblingIndex(this.node.children.length-1);
    if(this.overlayRoot?.isValid)this.overlayRoot.setSiblingIndex(this.node.children.length-1);
  }
  private syncCupArt():void{
    const engine=this.engine;const baseX=engine?.presentationCupOffsetXDu??0;
    const tick=engine?.presentationTick??0;const start=engine?.presentationShakeStartTick??null;const rules=AppRuntime.rules;
    let bumpY=0;
    if(start!==null&&rules){const elapsed=Math.max(0,(tick-start)/rules.physics.fixed_hz),duration=rules.shake.duration_seconds;if(elapsed<duration){
      if(elapsed<0.10)bumpY=-rules.shake.visual_compress_du*(elapsed/0.10);
      else if(elapsed<0.25)bumpY=rules.shake.visual_rebound_du*Math.sin(Math.PI*(elapsed-0.10)/0.15);
      if(this.reducedMotion)bumpY*=0.35;
    }}
    if(this.rear?.isValid)this.rear.setPosition(baseX,bumpY,0);if(this.front?.isValid)this.front.setPosition(baseX,bumpY,0);
    const elapsed=start===null||!rules?-1:(tick-start)/rules.physics.fixed_hz;let alpha=0;
    if(rules&&elapsed>=0&&elapsed<rules.shake.duration_seconds){alpha=Math.min(1,elapsed/0.1,(rules.shake.duration_seconds-elapsed)/0.15);if(this.reducedMotion)alpha=Math.min(0.55,alpha);}
    for(const arc of this.shakeArcNodes)if(arc.node.isValid)arc.opacity.opacity=Math.max(0,Math.round(alpha*255));
  }
  private localY(worldY:number):number{return worldY-(AppRuntime.rules!.viewport.height_du/2);}
  private syncViews(states:readonly import('../contracts/types').IngredientState[]|null):void{
    if(!states||!this.adapter||!this.world?.isValid)return;
    const live=this.liveIngredientIds;live.clear();for(const state of states)live.add(state.entityId);
    for(const [id,node] of this.ingredientViews)if(!live.has(id)||!node.isValid){if(node.isValid)node.destroy();this.ingredientViews.delete(id);}
    for(const state of states){let n=this.ingredientViews.get(state.entityId);if(!n?.isValid){const item=AppRuntime.rules!.ingredients.find(v=>v.level===state.level)!;n=this.art.createSprite(this.world,ArtCatalog.ingredientId(item.id),ArtCatalog.ingredientEdgeDu(item.radius_du),ArtCatalog.ingredientEdgeDu(item.radius_du),true);n.name=`P1BIngredientVisual-${state.entityId}`;this.ingredientViews.set(state.entityId,n);}
      n.setPosition(state.positionDu.x-AppRuntime.rules!.viewport.width_du/2,state.positionDu.y-AppRuntime.rules!.viewport.height_du/2,0);n.angle=state.angleRadians*180/Math.PI;}
  }
  private lastSaveTick=0;
  private lastDangerCueTick=-60;
  private consumedDomainEventIds=new Set<string>();
  private lastConsumedDomainEvent:DomainEvent|null=null;
  private processEvents():void{
    if(!this.lastEvents.length)return;
    for(const event of this.lastEvents){if(this.consumedDomainEventIds.has(event.eventId))continue;this.consumedDomainEventIds.add(event.eventId);this.lastConsumedDomainEvent=event;if(this.consumedDomainEventIds.size>4096)this.consumedDomainEventIds.delete(this.consumedDomainEventIds.values().next().value!);if(this.probeMode()==='full')this.events.append(event);if(event.kind==='IngredientDropped'||event.kind==='MergeCommitted'||event.kind==='ShakeConsumed'||event.kind==='IngredientRemoved')this.saveDirty=true;
      if(event.kind==='IngredientDropped')this.audio?.play('drop');
      if(event.kind==='MergeCommitted'){this.showMergeFeedback(event.positionDu,event.scoreDelta);void this.effects?.play('merge',event.positionDu.x,event.positionDu.y,event.eventId,this.reducedMotion);void this.effects?.play('combo',event.positionDu.x,event.positionDu.y+72,event.eventId,this.reducedMotion);}
      if(event.kind==='MergeCommitted')this.audio?.play(event.childLevel<=4?'merge_small':'merge_large');
      if(event.kind==='ShakeConsumed'){this.showTextFeedback('颠杯',375,1015,new Color(247,192,115));void this.effects?.play('tap',375,1015,event.eventId,this.reducedMotion);this.audio?.play('shake_start');}
      if(event.kind==='IngredientRemoved'){this.showTextFeedback('已夹出',375,1015,new Color(247,192,115));void this.effects?.play('tap',375,1015,event.eventId,this.reducedMotion);this.audio?.play('ui_tap');}
      if(event.kind==='DangerChanged'&&event.dangerTicks>0&&event.tick-this.lastDangerCueTick>=60){this.lastDangerCueTick=event.tick;void this.effects?.play('danger',375,740,event.eventId,true);this.audio?.play('danger_tick');}
      if(event.kind==='SpillReviveOffered'){this.audio?.play('result');void this.effects?.play('result',375,805,event.eventId,this.reducedMotion);this.enterSpillOffer();}
      if(event.kind==='RunEnded'){this.audio?.play('result');void this.effects?.play('result',375,805,event.eventId,this.reducedMotion);this.screen='RESULTS';this.clock?.pause();this.resultSaved=false;this.resultFinalized=false;}}
    this.lastEvents.length=0;
  }
  private async waitForSaveIdle():Promise<void>{if(!this.saveInFlight)return;await new Promise<void>(resolve=>this.saveIdleWaiters.push(resolve));}
  private activeSaveRepository():LocalSaveRepository|null{return this.debugMode?this.debugRepo:this.persistent?this.repo:null;}
  /** Ad services follow the active save repository so debug fixtures persist receipts in their own namespace. */
  private adSaveRepository():IBundleSaveRepository{
    const pick=()=>this.activeSaveRepository()??this.repo;
    return {
      readBundle:()=>pick().readBundle(),
      commitBundle:(expectedRevision,expectedRunId,next)=>pick().commitBundle(expectedRevision,expectedRunId,next),
      acquireWriteLease:()=>pick().acquireWriteLease(),
    };
  }
  private beginSaveTask():number|null{if(this.activeSaveTaskId!==0)return null;const id=++this.saveTaskSequence;this.activeSaveTaskId=id;this.saveInFlight=true;return id;}
  private ownsSaveTask(id:number,owner:number):boolean{return this.activeSaveTaskId===id&&owner===this.ownerEpoch&&this.isOwner();}
  private finishSaveTask(id:number):void{
    if(this.activeSaveTaskId!==id)return;this.activeSaveTaskId=0;this.saveInFlight=false;
    const waiters=this.saveIdleWaiters.splice(0);for(const resolve of waiters)resolve();
    if(!this.isOwner())return;
    if(this.engine?.phase==='SETTLING'){if(!this.resultFinalized)void this.commitResult();else this.saveDirty=false;return;}
    if(this.settingsDirty&&this.activeSaveRepository()){this.settingsDirty=false;void this.persistSettings();return;}
    if(this.saveDirty&&this.activeSaveRepository()&&this.engine){void this.commitCheckpoint(true);}
  }
  private async commitCheckpoint(immediate:boolean):Promise<void>{
    const repository=this.activeSaveRepository();if(!this.engine||!repository){this.saveDirty=false;return;}if(this.saveInFlight){this.saveDirty=true;return;}
    const task=this.beginSaveTask();if(task===null){this.saveDirty=true;return;}this.saveDirty=false;const owner=this.ownerEpoch;const committed=this.engine.snapshot();const runId=committed.runId;const expectedRevision=this.bundleRevision;const expectedRunId=this.bundle.run?.runId??null;const measureSave=this.probeMode()!=='off';const start=measureSave?performance.now():0;
    try{const snap=SaveCodec.sealSnapshot(committed);const score=snap.score;const rulesVersion=snap.rulesVersion;const bucket=snap.boardType==='assisted'?'assisted':'standard';const best=this.bundle.profile.bestScoresByRules?.[rulesVersion]?.classic?.[bucket]??0;
      const profile={...this.bundle.profile,activeRunId:snap.runId,discoveredLevels:Array.from(new Set([...this.bundle.profile.discoveredLevels,...snap.ingredients.map(i=>i.level)] as Level[])).sort(),bestScoresByRules:{...this.bundle.profile.bestScoresByRules,[rulesVersion]:{...this.bundle.profile.bestScoresByRules?.[rulesVersion],classic:{...this.bundle.profile.bestScoresByRules?.[rulesVersion]?.classic,[bucket]:Math.max(best,score)}}},revision:this.bundle.profile.revision+1};
      const next={...this.bundle,profile,run:snap};const result=await repository.commitBundle(expectedRevision,expectedRunId,next);
      if(!this.ownsSaveTask(task,owner)||this.engine?.snapshot().runId!==runId)return;
      if(result.ok){this.bundle=next;this.bundleRevision=result.data.revision;if(result.data.warning)this.notice=result.data.warning;this.lastSaveTick=snap.tick;}
      else{this.saveDirty=false;this.notice=`保存未完成：${result.error.message}`;if(result.error.code==='CONFLICT_REVISION'){this.engine.pause('TECHNICAL_ERROR');this.clock?.pause();this.pauseOwners.add('TECHNICAL_ERROR');this.cancelPointer();this.screen='PAUSED';this.notice='存档版本冲突；为保护现有存档，本局已冻结。请重新开始或重新加载。';}}
    }catch(error){if(this.ownsSaveTask(task,owner)){this.saveDirty=true;this.notice=`保存失败：${String(error)}`;}}finally{if(this.ownsSaveTask(task,owner)){if(measureSave)this.timingSaveMs=performance.now()-start;if(this.screen!=='PLAYING')this.render();}this.finishSaveTask(task);}
  }
  private async commitResult():Promise<void>{
    if(!this.engine||this.saveInFlight||this.resultFinalized)return;const task=this.beginSaveTask();if(task===null)return;const owner=this.ownerEpoch;const runId=this.engine.snapshot().runId;this.screen='RESULTS';this.clock?.pause();this.render();
    const snap=SaveCodec.sealSnapshot(this.engine.snapshot());const reason=snap.terminalReason??'ABANDONED';const rulesVersion=snap.rulesVersion;const bucket=snap.boardType==='assisted'?'assisted':'standard';const pending=this.bundle.profile.rewardedShake.pendingAttempt;const pendingRevive=this.bundle.profile.rewardedRevive.pendingAttempt;const profile={...this.bundle.profile,activeRunId:null,revision:this.bundle.profile.revision+1,firstNaturalRunCompleted:this.bundle.profile.firstNaturalRunCompleted||(snap.boardType==='standard'&&(reason==='CUP_FULL'||reason==='SPILLED')),rewardedShake:pending&&pending.runId===snap.runId?RewardLedger.clearPending(this.bundle.profile.rewardedShake):this.bundle.profile.rewardedShake,rewardedRevive:pendingRevive&&pendingRevive.runId===snap.runId?ReviveLedger.clearPending(this.bundle.profile.rewardedRevive):this.bundle.profile.rewardedRevive,
      bestScoresByRules:{...this.bundle.profile.bestScoresByRules,[rulesVersion]:{...this.bundle.profile.bestScoresByRules?.[rulesVersion],classic:{...this.bundle.profile.bestScoresByRules?.[rulesVersion]?.classic,[bucket]:Math.max(this.bundle.profile.bestScoresByRules?.[rulesVersion]?.classic?.[bucket]??0,snap.score)}}}};
    if (this.persistent && !this.debugMode && snap.mode === 'classic' && snap.stageId === 'classic' && snap.boardType === 'standard'
      && (reason === 'CUP_FULL' || reason === 'SPILLED') && rulesVersion === AppRuntime.rules?.design_rules_version
      && Number.isSafeInteger(snap.score) && snap.score > (profile.classicRankBest?.rulesVersion === rulesVersion ? profile.classicRankBest.score : 0)) {
      profile.classicRankBest = { rulesVersion, score: snap.score };
    }
    const next:LocalSaveBundle={profile,run:null,lastResult:{runId:snap.runId,reason,score:snap.score,maxLevel:snap.maxLevel,dropIndex:snap.dropIndex,baseUsed:snap.shake.baseUsed,extraUsed:snap.shake.extraUsed,boardType:snap.boardType,rulesVersion,topGenerated:snap.topGenerated}};
    try{const repository=this.activeSaveRepository();if(repository){const result=await repository.commitBundle(this.bundleRevision,this.bundle.run?.runId??null,next);if(!this.ownsSaveTask(task,owner)||this.engine?.snapshot().runId!==runId)return;if(!result.ok)throw new Error(result.error.message);this.bundleRevision=result.data.revision;if(result.data.warning)this.resultError=result.data.warning;}
      if(!this.ownsSaveTask(task,owner)||this.engine?.snapshot().runId!==runId)return;this.bundle=next;this.resultSaved=!!this.activeSaveRepository();this.resultFinalized=true;this.resultError=this.resultSaved?this.resultError:'仅内存模式，结果未保存。';}
    catch(error){if(this.ownsSaveTask(task,owner)){this.resultError=`结果尚未保存：${String(error)}`;this.notice=this.resultError;this.resultFinalized=true;}}
    finally{if(this.ownsSaveTask(task,owner)){this.screen='RESULTS';this.render();}this.finishSaveTask(task);}
  }
  private async retryResultSave():Promise<void>{if(this.engine?.phase==='SETTLING'&&!this.saveInFlight&&!this.resultSaved){this.resultFinalized=false;await this.commitResult();}}
  private async continueRun():Promise<void>{
    const recoverableFixtureFault=/FIXTURE_(?:CREATE_CHILD|SECOND_COMMIT)_ONCE/.test(this.engine?.lastTickFault??'');
    if(this.engine?.lastTickFault&&!recoverableFixtureFault){this.notice='本局发生物理事务异常并已冻结。请重新开始；原完整存档边界已保留。';this.render();return;}
    if(this.loading||!this.engine||!this.clock)return;const host=HostLifecycleCoordinator.snapshot();
    if(host.backgrounded||this.pauseOwners.has('HOST_HIDDEN')){this.notice='当前仍在后台，不能继续。';this.render();return;}
    if(this.pauseOwners.has('AD')||this.pauseOwners.has('MODAL')||(this.pauseOwners.has('TECHNICAL_ERROR')&&!recoverableFixtureFault)||this.pauseOwners.has('RESTORING')){this.notice='请先关闭弹窗或处理错误后再继续。';this.render();return;}
    if(recoverableFixtureFault)this.pauseOwners.delete('TECHNICAL_ERROR');
    if(host.resumeRequired){const ack=HostLifecycleCoordinator.confirmUserResume(host.hideEpoch,true,true,true);if(!ack.ok){this.notice=`暂时不能继续：${ack.reason}`;this.render();return;}}
    const resumed=this.engine.resume();if(!resumed.ok){this.notice=resumed.error.message;this.render();return;}
    this.pauseOwners.delete('MANUAL');this.pauseOwners.delete('RENDER_RECOVERY');this.pauseOwners.delete('PICK_OUT');this.pauseOwners.delete('RESUME_REQUIRED');
    this.clock.resume();this.audio?.resumeAfterUserGesture();this.screen='PLAYING';this.notice='已继续；后台时间不会补算。';this.saveDirty=true;this.render();
  }
  private togglePause():void{if(this.screen==='PLAYING'){this.engine?.pause('MANUAL');this.clock?.pause();this.pauseOwners.add('MANUAL');this.cancelPointer();this.screen='PAUSED';this.notice='已暂停。';this.saveDirty=true;void this.commitCheckpoint(true);this.render();}else if(this.screen==='PAUSED')void this.continueRun();}
  private resumeByUser():void{if(this.screen==='PAUSED')void this.continueRun();}
  private isModalScreen():boolean{return this.screen==='SETTINGS'||this.screen==='CONFIRM_RESTART'||this.screen==='CONFIRM_MENU'||this.screen==='REWARD'||this.screen==='REVIVE';}
  private openModal(screen:'SETTINGS'|'CONFIRM_RESTART'|'CONFIRM_MENU'):void{this.cancelPointer();if(screen==='SETTINGS')this.settingsReturnScreen=this.engine?'PAUSED':'MENU';this.pauseOwners.add('MODAL');if(this.engine){this.engine.pause('MODAL');this.clock?.pause();}this.screen=screen;this.render();if(screen==='SETTINGS'){
    // The settings panel owns a dedicated scope. Reusing the startup scope would fail with START_ART_CANCELLED
    // because that batch is already settled; keeping the token means a late settings `finally` can never
    // cancel a newer GAME_ART batch. Loading stays on demand: only ui_* assets are pulled here.
    const owner=this.ownerEpoch,budget=this.art.beginLoadScope(owner,this.startupTraceId,15000,'SETTINGS_UI');this.settingsArtBudget=budget;
    const uiIds=(this.art.catalog?.ids??[]).filter(id=>id.startsWith('ui_'));
    void this.loadArtBatch(uiIds).then(()=>{this.art.settleLoadScope(budget);if(this.settingsArtBudget===budget)this.settingsArtBudget=null;if(this.isOwner()&&owner===this.ownerEpoch&&this.screen==='SETTINGS')this.render();},()=>{this.art.cancelScope('SETTINGS_ART_CANCELLED',budget);if(this.settingsArtBudget===budget)this.settingsArtBudget=null;if(this.isOwner()&&owner===this.ownerEpoch&&this.screen==='SETTINGS'){this.notice='部分设置图片加载失败，文字控件仍可操作。';this.render();}});}}
  /** Drop the settings batch only if it is still the live scope; a replaced token is a no-op by design. */
  private cancelSettingsArtScope():void{const budget=this.settingsArtBudget;this.settingsArtBudget=null;if(budget)this.art.cancelScope('SETTINGS_ART_CANCELLED',budget);}
  private closeModal():void{this.cancelSettingsArtScope();this.pauseOwners.delete('MODAL');this.cancelPointer();this.screen=this.screen==='SETTINGS'?this.settingsReturnScreen:(this.engine?'PAUSED':'MENU');this.render();}
  private async restartConfirmed():Promise<void>{
    const owner=this.ownerEpoch;while(this.saveInFlight)await this.waitForSaveIdle();if(!this.isOwner()||owner!==this.ownerEpoch)return;
    this.engine?.pause('MANUAL');this.clock?.pause();this.engine?.dispose();this.engine=null;this.adapter=null;this.clock=null;
    this.world?.destroy();this.world=null;this.ownerEpoch++;this.screen='MENU';this.render();
    // Keep the durable envelope/revision as the compare-and-swap base. startNew atomically replaces it.
    await this.startNew();
  }
  private async returnToMenuConfirmed():Promise<void>{const owner=this.ownerEpoch;while(this.saveInFlight)await this.waitForSaveIdle();if(!this.isOwner()||owner!==this.ownerEpoch)return;if(this.engine&&!this.resultSaved){const ended=this.engine.abandon();if(ended){this.lastEvents.push(ended);this.processEvents();await this.commitResult();}while(this.saveInFlight)await this.waitForSaveIdle();if(!this.isOwner()||owner!==this.ownerEpoch||!this.resultSaved&&!!this.activeSaveRepository()){this.notice=this.resultError||'结果仍未保存，保留当前局面供重试。';this.render();return;}}this.engine?.dispose();this.engine=null;this.adapter=null;this.clock=null;this.world?.destroy();this.screen='MENU';this.render();}
  private startupErrorCode(error:unknown):string{
    const text=error instanceof Error?error.message:String(error);
    const match=text.match(/START_[A-Z_]+/);return match?match[0]:'START_ART_FAILED';
  }
  private clearOverlay():void{this.overlayButtons=[];this.overlayVisible=false;if(!this.overlayRoot?.isValid)return;for(const child of [...this.overlayRoot.children])child.destroy();}
  private hideOverlay():void{this.clearOverlay();}
  private showStartupOverlay(title:string,detail:string,actions:Array<{id:string;label:string;action:()=>void}>):void{
    if(!this.overlayRoot?.isValid)return;
    // The cup/HUD layer is raised above every other sibling when a run is created, so the overlay must be
    // re-raised here. Otherwise a full-screen error background in the HUD layer hides the only readable
    // failure/retry UI and the host looks like "background only".
    this.overlayRoot.setSiblingIndex(this.node.children.length-1);
    this.clearOverlay();this.overlayVisible=true;
    const size=presentationSize(),root=this.overlayRoot;
    const dim=new Node('StartupOverlayDim');root.addChild(dim);dim.addComponent(UITransform).setContentSize(size.width,size.height);
    const g=dim.addComponent(Graphics);g.fillColor=new Color(24,18,14,205);g.rect(-size.width/2,-size.height/2,size.width,size.height);g.fill();
    const titleNode=new Node('StartupOverlayTitle');root.addChild(titleNode);titleNode.addComponent(UITransform).setContentSize(680,70);titleNode.setPosition(0,180,0);
    const titleLabel=titleNode.addComponent(Label);titleLabel.string=title;titleLabel.fontSize=38;titleLabel.lineHeight=46;titleLabel.isBold=true;titleLabel.color=new Color(255,244,225);
    const detailNode=new Node('StartupOverlayDetail');root.addChild(detailNode);detailNode.addComponent(UITransform).setContentSize(620,150);detailNode.setPosition(0,70,0);
    const detailLabel=detailNode.addComponent(Label);detailLabel.string=detail;detailLabel.fontSize=22;detailLabel.lineHeight=30;detailLabel.color=new Color(235,220,200);
    detailLabel.overflow=Label.Overflow.CLAMP;detailLabel.enableWrapText=true;
    actions.forEach((action,index)=>{
      const node=new Node(`StartupOverlayButton-${action.id}`);root.addChild(node);
      const w=430,h=88,y=70-(index+1)*118;node.setPosition(0,y,0);node.addComponent(UITransform).setContentSize(w,h);
      const bg=node.addComponent(Graphics);bg.fillColor=new Color(255,207,75);bg.roundRect(-w/2,-h/2,w,h,22);bg.fill();
      const labelNode=new Node('Label');node.addChild(labelNode);labelNode.addComponent(UITransform).setContentSize(w-24,h-12);
      const label=labelNode.addComponent(Label);label.string=action.label;label.fontSize=28;label.lineHeight=34;label.isBold=true;
      label.color=new Color(103,58,32);label.overflow=Label.Overflow.SHRINK;label.enableWrapText=true;
      this.overlayButtons.push({id:action.id,label:action.label,rect:{x:375-w/2,y:667+y-h/2,w,h},action:action.action});
    });
  }
  private showStartupFailure(code:string,message:string,trace:number,context:'START'|'RESTORE'|'RENDER'|'ART'|'INITIAL_SAVE'='START'):void{
    // render() is throw-safe (see above), so the overlay below is created even when the normal paint fails.
    if(!this.failureContext)this.failureContext=context;
    this.screen='ERROR';this.notice=`${code}：${message}`;this.loading=false;this.artLoading=false;this.clock?.pause();this.render();
    const active=this.failureContext;
    const retry=active==='INITIAL_SAVE'?()=>void this.retryInitialSave()
      :active==='RESTORE'?()=>void this.restoreRun()
      :active==='RENDER'?()=>this.retryRenderSameRun()
      :code.startsWith('START_ART')||!this.artReady?()=>void this.retryArtAndStart()
      :()=>this.retryStartIntent();
    const label=active==='INITIAL_SAVE'?'重试保存':active==='RESTORE'?'重新载入本局':active==='RENDER'?'重试显示':'重试准备';
    const title=active==='INITIAL_SAVE'?'这局还没保存':active==='RESTORE'?'暂时无法载入本局':'暂时无法开始';
    this.showStartupOverlay(title,`${code}\n${message.slice(0,180)}`, [
      {id:'startup-retry',label,action:retry},
      {id:'startup-menu',label:'返回菜单',action:()=>this.returnToMenuFromError()},
      {id:'startup-diagnostic',label:'查看诊断',action:()=>this.showStartupDiagnostics(trace)},
    ]);
  }
  /**
   * A generic startup retry must honour the original intent: an already committed run is re-adopted from storage
   * (same runId/revision) instead of being replaced by a second new run.
   */
  private retryStartIntent():void{
    if(this.attemptedRunId&&this.bundle.run?.runId===this.attemptedRunId)void this.restoreRun();
    else void this.startNew();
  }
  private retryRenderSameRun():void{
    this.renderFailureShown=false;this.clearOverlay();this.failureContext=null;
    if(this.engine&&this.world?.isValid){this.clock?.pause();this.pauseOwners.add('RENDER_RECOVERY');this.engine.pause('MANUAL');this.screen='PAUSED';this.notice='已恢复同一局画面；点击“继续”后再操作。';}
    this.render();
  }
  /**
   * Retry the exact initial commit that failed. Read back first so an ambiguous write is either accepted as the
   * same committed run or re-attempted with the original CAS expectation; never start a second run.
   */
  private async retryInitialSave():Promise<void>{
    const pending=this.pendingStart;if(!pending||this.loading)return;
    this.loading=true;const owner=++this.ownerEpoch,trace=this.startupTraceId=AppRuntime.startup.beginTrace(owner);
    this.notice='正在核对存档并重试保存…';this.render();
    try{
      const repository=this.activeSaveRepository();if(!repository)throw new Error('没有可用的持久化存档');
      let stored=await repository.readBundle();if(!this.isOwner()||owner!==this.ownerEpoch)return;
      if(!stored.ok)throw new Error(stored.error.message);
      let envelope=stored.data.envelope,committedRevision:number|null=null;
      if(envelope?.payload.run?.runId===pending.runId)committedRevision=envelope.revision;
      else if((envelope?.revision??0)!==pending.expectedRevision||(envelope?.payload.run?.runId??null)!==pending.expectedRunId){
        this.notice='存档已被其他操作更新，本次开局没有写入；请返回菜单后重新开始。';this.render();return;
      }else{
        const result=await repository.commitBundle(pending.expectedRevision,pending.expectedRunId,pending.bundle);
        if(!this.isOwner()||owner!==this.ownerEpoch)return;
        if(result.ok)committedRevision=result.data.revision;
        else if(result.error.code==='SAVE_COMMIT_UNCERTAIN'){
          stored=await repository.readBundle();if(!this.isOwner()||owner!==this.ownerEpoch)return;
          const latest=stored.ok?stored.data.envelope:null;
          if(latest?.payload.run?.runId===pending.runId)committedRevision=latest.revision;
        }
        if(committedRevision===null){this.notice=`重试保存仍未成功：${result.ok?'提交状态不确定':result.error.message}。原有存档未改变。`;this.render();return;}
      }
      const savedRun=pending.bundle.run;if(!savedRun||savedRun.runId!==pending.runId)throw new Error('待保存的新局快照缺失');
      this.bundle=pending.bundle;this.bundleRevision=committedRevision;this.pendingStart=null;
      this.adoptCommittedRun(savedRun);
    }catch(error){if(this.isOwner()&&owner===this.ownerEpoch){this.notice=`重试保存失败：${String(error).slice(0,160)}`;this.render();}}
    finally{if(this.isOwner()&&owner===this.ownerEpoch)this.loading=false;}
  }
  /** Rebuild the just-committed new run from its sealed snapshot, preserving the same runId and revision. */
  private adoptCommittedRun(rawRun:RunSnapshot):void{
    const rules=AppRuntime.rules!;const run=SaveCodec.sealSnapshot(rawRun);
    this.clearOverlay();this.failureContext=null;this.attemptedRunId=null;this.renderFailureShown=false;
    this.engine?.dispose();this.engine=null;this.adapter=null;this.clock=null;this.world?.destroy();this.world=null;this.ingredientViews.clear();this.shakeArcNodes=[];
    const adapter=this.createWorld();let engine:RunEngine;
    try{engine=new RunEngine(adapter,rules,run.runId,run.rng.state,run,this.reviveOptions());}catch(error){adapter.dispose();throw error;}
    engine.setTimingDiagnostics(this.probeMode()!=='off');this.adapter=adapter;this.engine=engine;this.baseTick=run.tick;
    this.lastEvents=[];this.events.clear();this.commands.clear();this.consumedDomainEventIds.clear();this.lastConsumedDomainEvent=null;
    this.resultSaved=false;this.resultError='';this.resultFinalized=false;this.saveDirty=true;this.lastSaveTick=run.tick;
    this.tutorialStep=this.bundle.profile.tutorialRulesVersion===rules.design_rules_version?0:1;this.tutorialReturnScreen='PLAYING';this.screen='PLAYING';
    this.pauseOwners.clear();const host=HostLifecycleCoordinator.snapshot();if(host.resumeRequired)this.pauseOwners.add('RESUME_REQUIRED');if(host.backgrounded)this.pauseOwners.add('HOST_HIDDEN');
    if(this.tutorialStep){engine.pause('MODAL');this.pauseOwners.add('MODAL');}
    this.clock=new FixedClock(rules.physics.fixed_hz,rules.physics.max_catchup_steps,()=>this.advanceRunTick());
    if(this.pauseOwners.size){if(!this.pauseOwners.has('MODAL')){this.engine.pause(this.pauseOwners.has('HOST_HIDDEN')?'HOST_HIDDEN':'RESUME_REQUIRED');this.screen='PAUSED';}this.clock.pause();}
    else{engine.resume();this.screen='PLAYING';}
    this.previewX=rules.cup.center_x_du;this.bindRewardedShake();this.bindSpillRevive();this.notice='新局已保存，接着玩吧。';this.render();if(!this.renderFailureShown)this.hideOverlay();
  }
  /**
   * Leave the error layer for a genuinely usable menu: the overlay, its stale buttons and every pointer/engine
   * hold must be dropped, otherwise `overlayVisible` keeps hijacking input and "开始新局" can never be clicked.
   */
  private returnToMenuFromError():void{
    this.cancelPointer();
    this.clearOverlay();
    this.pauseOwners.clear();
    this.engine?.dispose();this.engine=null;this.adapter=null;this.clock=null;
    this.world?.destroy();this.world=null;
    this.ingredientViews.clear();this.shakeArcNodes=[];this.lastEvents=[];this.events.clear();this.commands.clear();this.consumedDomainEventIds.clear();
    this.tutorialStep=0;this.resultFinalized=false;this.resultSaved=false;this.resultError='';this.saveDirty=false;
    this.failureContext=null;this.pendingStart=null;
    this.renderFailureShown=false;this.screen='MENU';this.notice='';this.render();
  }
  private showStartupDiagnostics(trace:number):void{
    const rows=AppRuntime.startup.latest(32).map(row=>`#${row.value.traceId} ${row.value.phase} ${row.value.result}${row.value.code?` ${row.value.code}`:''}`);
    const text=`构建 ${AppRuntime.buildId}\ntrace ${trace} · 最近 ${rows.length} 条\n${rows.slice(-10).join('\n')}`;
    try{console.info('[startup-trace]',AppRuntime.startup.exportJson());}catch{}
    this.showStartupOverlay('启动诊断',text,[{id:'startup-back',label:'返回',action:()=>this.hideOverlay()}]);
  }
  /**
   * The normal screen paint must never be the only thing standing between a crash and a usable exit. A throw here
   * is caught, recorded as a real startup phase failure, and replaced by the standalone overlay error layer.
   */
  private render():void{
    this.backgroundDirty=true;this.hudShakeLabel=null;
    try{if(DEBUG&&this.debugRenderFaults>0){this.debugRenderFaults--;throw new Error('INJECTED_RENDER_FAULT');}this.renderUnsafe();this.renderFailureShown=false;}
    catch(error){
      if(this.renderFailureShown)return;
      this.renderFailureShown=true;
      try{AppRuntime.startup.stage('RENDER','error',{code:'RENDER_FAILED',error},this.ownerEpoch,this.startupTraceId);}catch{}
      try{if(this.uiRoot?.isValid)for(const child of [...this.uiRoot.children])child.destroy();this.buttons=[];this.buttonSkins.clear();}catch{}
      this.showStartupFailure('RENDER_FAILED',`界面渲染失败：${String(error)}`,this.startupTraceId,'RENDER');
    }
  }
  private renderUnsafe():void{
    if(!this.uiRoot?.isValid)return;this.buttons=[];this.buttonSkins.clear();this.previewGraphic=null;
    for(const child of [...this.uiRoot.children])child.destroy();this.labels.clear();
    if(this.artLoading){this.themeBackground(true);if(this.art.getLoadedVariant('ui_title_logo'))this.themeSprite('ui_title_logo',375,900,640,224);else this.text('loading-brand','奶茶挤挤',375,900,72,new Color(103,58,32));this.text('loading','正在准备杯子与小料…',375,480,28);this.button('loading-start','开始新局',135,330,480,104,()=>{this.pendingStartRequested=true;this.notice='已收到开始请求，准备完成后立即进入游戏。';this.render();});if(this.notice){this.themePanel('ui_panel_toast',375,200,670,96);this.text('loading-notice',this.notice,375,200,22);}this.drawButtons();return;}
    if(this.screen==='MENU'||this.screen==='SETTINGS'||this.screen==='ERROR'||this.screen==='RANKING'||!this.world?.isValid)this.themeBackground(this.screen==='MENU');
    if(this.screen==='MENU')this.renderMenu();else if(this.screen==='PLAYING')this.renderGame();else if(this.screen==='PAUSED')this.renderPause();else if(this.screen==='SETTINGS')this.renderSettings();else if(this.screen==='CONFIRM_RESTART'||this.screen==='CONFIRM_MENU')this.renderConfirm();else if(this.screen==='RESULTS')this.renderResults();else if(this.screen==='REWARD')this.renderReward();else if(this.screen==='REVIVE')this.renderRevive();else if(this.screen==='RANKING')this.renderRanking();else this.renderError();
    if(this.tutorialStep>0&&this.screen!=='ERROR')this.renderTutorial();this.drawButtons();if(this.screen==='MENU')this.effects?.ensureCat(620,820);else this.effects?.hideCat();
  }
  private themeSprite(id:string,x:number,y:number,w:number,h:number,parent:Node=this.uiRoot!):Node|null{
    if(!this.art.getLoadedVariant(id))return null;
    const n=this.art.createSprite(parent,id,w,h,true);n.setPosition(x-375,y-667,0);return n;
  }
  private themeBackground(brand=false):void{
    const id=brand?'bg_brand':'bg_shop_base';const image=this.themeSprite(id,375,667,750,1334);if(image){image.name=`ScreenBackground:${id}`;this.coverBackground(image,id);return;}
    const size=presentationSize(),n=new Node('CreamBackground');this.uiRoot!.addChild(n);n.addComponent(UITransform).setContentSize(size.width,size.height);const g=n.addComponent(Graphics);g.fillColor=new Color(255,244,225);g.rect(-size.width/2,-size.height/2,size.width,size.height);g.fill();
  }
  private coverBackground(node:Node,id:string):void{
    const variant=this.art.getLoadedVariant(id);if(!variant)return;const size=presentationSize(),scale=Math.max(size.width/variant.size[0],size.height/variant.size[1]);
    const ui=node.getComponent(UITransform)!;const w=variant.size[0]*scale,h=variant.size[1]*scale;
    if(Math.abs(ui.width-w)>0.001||Math.abs(ui.height-h)>0.001)ui.setContentSize(w,h);
  }
  private syncViewportBackgrounds():void{
    const size=presentationSize(),signature=`${size.width}x${size.height}`;
    if(signature===this.backgroundSignature&&!this.backgroundDirty)return;
    this.backgroundSignature=signature;this.backgroundDirty=false;
    if(this.fixedBackground?.isValid)this.coverBackground(this.fixedBackground,'bg_shop_base');
    for(const node of this.uiRoot?.children??[]){
      if(node.name.startsWith('ScreenBackground:'))this.coverBackground(node,node.name.substring('ScreenBackground:'.length));
      else if(node.name==='ModalDim'||node.name==='CreamBackground'){const ui=node.getComponent(UITransform),g=node.getComponent(Graphics);if(ui&&g&&(ui.width!==size.width||ui.height!==size.height)){ui.setContentSize(size.width,size.height);g.clear();g.rect(-size.width/2,-size.height/2,size.width,size.height);g.fill();}}
    }
  }
  private themePanel(id:string,x:number,y:number,w:number,h:number,dim=false):void{
    if(dim){const size=presentationSize(),n=new Node('ModalDim');this.uiRoot!.addChild(n);n.addComponent(UITransform).setContentSize(size.width,size.height);const g=n.addComponent(Graphics);g.fillColor=new Color(62,34,21,130);g.rect(-size.width/2,-size.height/2,size.width,size.height);g.fill();}
    this.themeSprite(id,x,y,w,h);
  }
  private setButtonState(id:string,state:'normal'|'pressed'):void{
    const skin=this.buttonSkins.get(id);if(skin?.node.isValid)this.art.setSpriteAsset(skin.node,`ui_btn_${skin.family}_${state}`);
  }
  private renderMenu():void{
    this.themeSprite('ui_title_logo',375,1170,650,228);this.text('subtitle','经典杯 · 挤出一杯好心情',375,1038,28);
    this.themePanel('ui_panel_hud',375,962,460,74);this.text('record',`个人纪录  ${this.bundle.profile.bestScoresByRules?.[AppRuntime.rules?.design_rules_version??'']?.classic?.standard??0}`,375,962,30);
    const legacyRun=!!this.bundle.run&&this.bundle.run.rulesVersion!==AppRuntime.rules?.design_rules_version;
    if(this.bundle.run)this.button('continue',legacyRun?'旧版局已保留':'继续上局',135,354,480,100,()=>{if(legacyRun){this.notice='旧版局已保留，不能放入新杯；开始新杯前可随时返回。';this.render();}else void this.restoreRun();});
    this.button('new','开始新局',135,this.bundle.run?226:354,480,100,()=>legacyRun?this.openModal('CONFIRM_RESTART'):void this.startNew());
    this.button('settings','游戏设置',95,102,260,90,()=>this.openModal('SETTINGS'));
    this.button('rank-menu','全服排行',395,102,260,90,()=>this.openRanking('MENU'));
    if(legacyRun)this.text('legacy-save','旧局已保留，确认新杯后才替换旧局。',375,530,23);
    if(!this.persistent)this.text('storage','当前仅内存模式，关闭后可能无法续局',375,65,22);
    if(this.notice){this.themePanel('ui_panel_toast',375,485,670,96);this.text('notice',this.notice,375,485,23);}
  }
  private renderGame():void{
    const snap=this.engine?.snapshot();if(!snap)return;
    this.themePanel('ui_panel_hud',375,1265,700,88);this.text('score',`分数 ${snap.score}  ·  纪录 ${this.bundle.profile.bestScoresByRules?.[snap.rulesVersion]?.classic?.standard??0}`,375,1265,32);
    this.themePanel('ui_panel_hud',338,1175,600,76);this.text('next',`当前 ${this.levelName(snap.currentLevel)}  ·  最高 ${this.levelName(snap.maxLevel)}`,330,1175,25);
    this.themePanel('ui_panel_next',665,1135,110,110);this.themeSprite(ArtCatalog.ingredientId(AppRuntime.rules!.ingredients[snap.nextLevel-1].id),665,1135,76,76);
    this.text('danger',snap.dangerTicks?`快满了 · ${Math.max(1,3-Math.floor(snap.dangerTicks/60))}`:'同级相遇，合成更大颗',375,1100,25,snap.dangerTicks?new Color(185,54,43):new Color(103,63,38));
    const tg=snap.topGenerated??{pudding:0,taro:0,mochi:0};
    this.themePanel('ui_panel_hud',375,1040,680,60);this.text('topgen',`布丁 ${tg.pudding}  ·  芋泥 ${tg.taro}  ·  麻薯 ${tg.mochi}`,375,1040,22,new Color(103,63,38));
    const due=Math.max(0,snap.autoDrop.nextDueTick-snap.tick);this.themePanel('ui_panel_modal',375,250,620,142);this.text('preview',`自动落料 · ${Math.ceil(due/AppRuntime.rules!.physics.fixed_hz)}秒后下一颗 · 按住杯子左右移动`,375,250,22);const planned=snap.autoDrop.pendingSpawn,mark=new Node('AutoDropSpawnPreview');this.uiRoot!.addChild(mark);mark.setPosition(planned.xDu-375,Math.min(AppRuntime.rules!.cup.spawn_y_du,AppRuntime.rules!.viewport.height_du-130)-667,0);mark.addComponent(UITransform).setContentSize(12,12);const dot=mark.addComponent(Graphics);dot.fillColor=new Color(255,199,93,230);dot.circle(0,0,6);dot.fill();
    this.drawGameIndicators(snap);
    const shake=this.shakeControl(snap);
    this.button('shake',shake.label,42,48,200,96,()=>this.onShakeControl());this.button('pause','暂停',508,48,200,96,()=>this.togglePause());
    if(this.pickOutMode){this.themePanel('ui_panel_toast',375,1000,620,52);this.text('pickout-notice','点一颗杯内小料夹出，或点左上按钮取消。',375,1000,20);}
    if(this.notice&&/失败|错误|异常|冲突|无法|杯里|用完|上限|尚未开启|未配置|不支持|稍短/.test(this.notice)){this.themePanel('ui_panel_toast',375,340,650,52);this.text('notice',this.notice,375,340,20);}
  }
  private shakeControl(snap:import('../contracts/types').RunSnapshot):{label:string;mode:'shake'|'reward'|'pending'|'blocked'|'wait'}{
    const rules=AppRuntime.rules!,durationTicks=Math.round(rules.shake.duration_seconds*rules.physics.fixed_hz);
    const activeLeft=snap.shake.activeStartTick===null?0:Math.max(0,snap.shake.activeStartTick+durationTicks-snap.tick),cooldownLeft=Math.max(0,snap.shake.cooldownUntilTick-snap.tick);
    const baseLeft=Math.max(0,2-snap.shake.baseUsed),extraLeft=Math.max(0,snap.shake.extraGranted-snap.shake.extraUsed),view=this.rewarded?.getView();
    if(activeLeft>0)return {label:'颠杯中…',mode:'wait'};
    if(cooldownLeft>0)return {label:'稍等片刻',mode:'wait'};
    if(this.pickOutMode)return {label:'点小料夹出',mode:'shake'};
    if(baseLeft>0)return {label:`夹出 ${baseLeft}`,mode:'shake'};
    if(extraLeft>0)return {label:`奖励夹出 ${extraLeft}`,mode:'shake'};
    if(view?.pendingAttempt)return {label:'奖励待确认',mode:'pending'};
    if(view?.block===null&&this.rewarded?.policy.enabled)return {label:'看视频 +1 次',mode:'reward'};
    return {label:'本局次数已用完',mode:'blocked'};
  }
  private onShakeControl():void{
    // The button is drawn once per screen; read the live snapshot so a stale
    // render-time shake window cannot block or replay a later click.
    const snap=this.engine?.snapshot();if(!snap)return;
    if(this.pickOutMode){this.cancelPickOut();return;}
    const control=this.shakeControl(snap);
    if(control.mode==='shake'){
      if(!this.engine?.hasShakeTarget()){this.notice='杯里还没有可夹出的小料';this.showTextFeedback('杯里还没有可夹出的小料',375,1015,new Color(247,192,115));this.render();return;}
      this.enterPickOutMode();return;
    }
    if(control.mode==='reward'||control.mode==='pending'){this.openRewardedOffer();return;}
    if(control.mode==='blocked'){this.notice=this.shakeBlockText(this.rewarded?.getView().block??null);this.render();return;}
    this.showTextFeedback(control.label,375,1015,new Color(247,192,115));
  }
  private enterPickOutMode():void{
    if(!this.engine)return;
    this.pickOutMode=true;
    this.pauseOwners.add('PICK_OUT');this.engine.pause('MODAL');this.clock?.pause();
    this.notice='点一颗杯内小料夹出，或点取消。';this.render();
  }
  private cancelPickOut():void{
    this.pickOutMode=false;this.pickOutHighlightIds.clear();
    this.pauseOwners.delete('PICK_OUT');
    this.engine?.resume();this.clock?.resume();
    this.notice='';this.render();
  }
  private pickOutTarget(entityId:number):void{
    if(!this.engine||!this.pickOutMode)return;
    const snap=this.engine.snapshot();
    if(!this.engine.canPickOut(entityId)){this.notice='只能夹出杯内已落下的小料';this.render();return;}
    this.pickOutMode=false;this.pickOutHighlightIds.clear();
    this.pauseOwners.delete('PICK_OUT');
    const source=snap.shake.baseUsed<2?'base':'rewarded_ad';
    this.engine.resume();this.clock?.resume();
    this.enqueueRemove(entityId,source);
  }
  private shakeBlockText(block:string|null):string{
    switch(block){case 'POLICY_DISABLED':return '广告奖励尚未开启';case 'AD_UNCONFIGURED':return '未配置真实广告位';case 'AD_UNSUPPORTED':return '当前环境不支持激励广告';case 'RUN_LIMIT':return '本局奖励夹出已达上限';case 'DAILY_LIMIT':return '今日广告奖励已达上限';case 'TUTORIAL_REQUIRED':return '完成教程后可观看广告';case 'FIRST_RUN_REQUIRED':return '完成一局真实游戏后可观看广告';case 'FOREGROUND_REQUIRED':return '游戏时间稍短，暂不可观看广告';case 'PENDING_ATTEMPT':return '有未确认的广告奖励';default:return '本局夹出次数已用完';}
  }
  private renderPause():void{
    this.themePanel('ui_panel_modal',375,685,620,850,true);this.text('paused','休息一下',375,1010,44);
    this.button('resume','继续游戏',185,800,380,96,()=>void this.continueRun());this.button('settings','设置',185,670,380,96,()=>this.openModal('SETTINGS'));
    this.button('restart','重新开始',185,540,380,96,()=>this.openModal('CONFIRM_RESTART'));this.button('menu','返回菜单',185,410,380,96,()=>this.openModal('CONFIRM_MENU'));
    if(this.notice)this.text('notice',this.notice,375,330,22);
  }
  private renderGameBase():void{const s=this.engine?.snapshot();if(s)this.text('score',`分数 ${s.score}  ·  当前 ${this.levelName(s.currentLevel)} / 下份 ${this.levelName(s.nextLevel)}`,375,1260,30);}
  private drawGameIndicators(snap:import('../contracts/types').RunSnapshot):void{
    const rules=AppRuntime.rules!,cx=rules.viewport.width_du/2,cy=rules.viewport.height_du/2;
    const line=new Node('P1BDangerLine');this.uiRoot!.addChild(line);const lineGraphics=line.addComponent(Graphics);
    lineGraphics.lineWidth=4;lineGraphics.strokeColor=new Color(220,86,54,210);
    const cupX=rules.cup.center_x_du+snap.cupMotion.offsetXDu;const left=cupX-rules.cup.top_width_du/2-cx,right=cupX+rules.cup.top_width_du/2-cx,y=rules.cup.danger_line_y_du-cy;
    for(let x=left;x<right;x+=28){lineGraphics.moveTo(x,y);lineGraphics.lineTo(Math.min(right,x+17),y);}lineGraphics.stroke();
    const radius=rules.ingredients.find(i=>i.level===snap.currentLevel)?.radius_du??18;
    const marker=this.themeSprite(ArtCatalog.ingredientId(rules.ingredients[snap.currentLevel-1].id),this.previewX,rules.cup.spawn_y_du,2*radius/.9,2*radius/.9);
    this.previewGraphic=marker?.getComponent(Sprite)??null;
  }
  private updatePreviewPosition():void{const rules=AppRuntime.rules;if(!rules||!this.previewGraphic?.node?.isValid)return;this.previewGraphic.node.setPosition(this.previewX-rules.viewport.width_du/2,rules.cup.spawn_y_du-rules.viewport.height_du/2,0);}
  private renderSettings():void{
    this.themePanel('ui_panel_modal',375,730,650,1110,true);
    this.text('settings-title','设置',375,1170,48);
    const settings=this.bundle.profile.settings;
    this.drawVolume('music',this.bundle.profile.settings.musicGain,998);
    this.drawVolume('sfx',this.bundle.profile.settings.sfxGain,778);
    this.text('music-gain',`音乐音量  ${Math.round(settings.musicGain*100)}%`,375,1050,30);
    this.button('music-down','−',135,950,100,96,()=>this.changeGain('musicGain',-.1));this.button('music-up','+',515,950,100,96,()=>this.changeGain('musicGain',.1));
    this.text('sfx-gain',`音效音量  ${Math.round(settings.sfxGain*100)}%`,375,830,30);
    this.button('sfx-down','−',135,730,100,96,()=>this.changeGain('sfxGain',-.1));this.button('sfx-up','+',515,730,100,96,()=>this.changeGain('sfxGain',.1));
    this.button('motion',`弱动态：${this.reducedMotion?'开启':'关闭'}`,185,460,380,96,()=>{this.reducedMotion=!this.reducedMotion;this.persistSettings();this.render();});
    this.button('tutorial-replay','重看三步引导',185,340,380,96,()=>this.beginTutorial());
    this.button('back','返回',185,220,380,96,()=>this.closeModal());
    if(this.audioFailure)this.button('retry-audio',this.audioLoading?'正在重试…':'重试声音加载',185,130,380,96,()=>void this.loadAudioClips(true));
    const soundStatus=this.audioFailures.size?`声音资源缺失 ${this.audioFailures.size} 项，可点击重试`:this.audio?'声音已加载':'首次操作后自动加载声音';
    const saveStatus=this.persistent?'设置自动保存到本机':'仅内存模式：设置不保证跨关闭保留';
    this.themePanel('ui_panel_toast',375,105,670,104);this.text('settings-status',`${soundStatus}\n${saveStatus}`,375,105,21);
  }
  private drawVolume(kind:'music'|'sfx',gain:number,y:number):void{
    this.themeSprite('ui_slider_track_empty',375,y,264,25);
    const fill=this.themeSprite('ui_slider_fill_full',375,y,264,25);const sprite=fill?.getComponent(Sprite);
    if(sprite){sprite.type=Sprite.Type.FILLED;sprite.fillType=Sprite.FillType.HORIZONTAL;sprite.fillStart=0;sprite.fillRange=gain;}
    this.themeSprite('ui_slider_knob',251+248*gain,y,42,42);this.themeSprite(kind==='music'?'ui_icon_music_on':'ui_icon_sfx_on',100,y+52,40,40);
  }
  private changeGain(field:'musicGain'|'sfxGain',delta:number):void{const settings=this.bundle.profile.settings,pct=Math.max(0,Math.min(100,Math.round(settings[field]*100+delta*100)));this.bundle={...this.bundle,profile:{...this.bundle.profile,settings:{...settings,[field]:pct/100}}};this.audio?.setVolumes(this.bundle.profile.settings.musicGain,this.bundle.profile.settings.sfxGain);this.persistSettings();this.render();}
  private unlockAudioFromGesture():void{this.audioUnlockRequested=true;if(this.audio){this.audio.requestMusicFromGesture();return;}if(!this.audioLoading&&!this.audioFailures.size)void this.loadAudioClips();}
  private async loadAudioClips(retry=false):Promise<void>{
    if(this.audioLoading)return;this.audioLoading=true;if(retry)this.audioFailures.clear();
    const cues:Array<GameAudioCue|'bgm_classic'>=['bgm_classic','ui_tap','drop','collision_soft','merge_small','merge_large','shake_start','danger_tick','result'];
    const needed=cues.filter(cue=>!this.audioClips[cue]&&(retry||!this.audioFailures.has(cue)));
    try{
      const loaded=await Promise.all(needed.map(async cue=>{try{return{cue,clip:await this.loadAudioClip(cue),error:null};}catch(error){return{cue,clip:null,error:error instanceof Error?error:new Error(String(error))};}}));
      if(!this.isOwner()){for(const item of loaded)if(item.clip)resources.release(`audio/p1c/${item.cue}`,AudioClip);return;}
      if(!this.audio&&loaded.some(item=>item.clip))this.audio=new GameAudio(this.node,{},this.bundle.profile.settings.musicGain,this.bundle.profile.settings.sfxGain);
      for(const item of loaded){if(item.clip){this.audioClips[item.cue]=item.clip;this.audio?.addClip(item.cue,item.clip);}else{this.audioFailures.add(item.cue);this.releaseAudioClip(item.cue);}}
      this.audioFailure=this.audioFailures.size?Array.from(this.audioFailures).join('、'):'';
      if(this.audioUnlockRequested)this.audio?.requestMusicFromGesture();
    }catch(error){this.audioFailure=String(error);}
    finally{this.audioLoading=false;if(this.screen!=='PLAYING')this.render();}
  }
  private async loadAudioClip(cue:GameAudioCue|'bgm_classic'):Promise<AudioClip>{
    const path=`audio/p1c/${cue}`;
    const bundle=resources.getInfoWithPath(path,AudioClip)?resources:await this.loadClassicBundle();
    if(!bundle)throw new Error(`音频包缺失: ${cue}`);
    return await new Promise((resolve,reject)=>bundle.load(path,AudioClip,null,(error,clip)=>error||!clip?reject(error??new Error(`音频缺失: ${cue}`)):resolve(clip)));
  }
  private loadRequiredArt():Promise<void>{
    const rules=AppRuntime.rules;if(!rules)throw new Error('配置未初始化');
    return (async()=>{
      if(this.art.catalog.ids.includes('ui_title_logo')){await this.art.load('ui_title_logo',750);if(this.artLoading&&this.isOwner())this.render();}
      const ids=this.art.catalog.ids.filter(id=>id==='bg_brand'||id==='ui_title_logo'||id==='ui_panel_hud'||id==='ui_panel_toast'||id.startsWith('ui_btn_')||['ui_icon_play','ui_icon_continue','ui_icon_settings','ui_icon_warning','ui_icon_close','ui_icon_back'].includes(id));
      await this.loadArtBatch(ids);
    })();
  }
  private async loadArtBatch(ids:readonly string[]):Promise<void>{for(let start=0;start<ids.length;start+=4)await Promise.all(ids.slice(start,start+4).map(id=>this.art.load(id,id.startsWith('spr_ing_')?700:1000)));}
  private async loadGameArt():Promise<void>{await this.loadArtBatch(this.art.catalog.ids.filter(id=>!id.startsWith('bg_shop_extend_')));}
  private async retryArtAndStart():Promise<void>{
    if(this.artRetryTask)return this.artRetryTask;if(this.loading)return;const owner=this.ownerEpoch,generation=++this.artLoadGeneration,trace=this.startupTraceId=AppRuntime.startup.beginTrace(owner);
    const task=(async()=>{this.loading=true;this.artLoading=true;this.notice='正在重试资源加载…';this.render();const artBudget=this.art.beginLoadScope(owner,trace,15000,'GAME_ART');
      try{
        if(!this.art.catalog){AppRuntime.startup.stage('ART_CATALOG','start',undefined,owner,trace);await this.art.initialize();if(!this.isOwner()||owner!==this.ownerEpoch||generation!==this.artLoadGeneration)return;this.artReady=true;const cat=(this.art as unknown as{catalog:ArtCatalog}).catalog;AppRuntime.startup.stage('ART_CATALOG','ok',{assetId:`ids:${cat.ids.length}`,bundleName:`variants:${cat.variantCount}`},owner,trace);}
        AppRuntime.startup.stage('GAME_ART','start',undefined,owner,trace);await this.loadRequiredArt();if(!this.isOwner()||owner!==this.ownerEpoch||generation!==this.artLoadGeneration)return;
        this.art.settleLoadScope(artBudget);
        this.artLoading=false;this.screen='MENU';this.hideOverlay();this.notice=this.bundle.run?'资源已恢复。请选择继续上局或开始新局。':'';this.render();if(DEBUG)this.publishDiagnostics();void this.loadAudioClips();
        AppRuntime.startup.stage('MENU_READY','ok',{assetId:`loaded:${this.art.loadedCount}`},owner,trace);
      }catch(error){this.art.cancelScope(this.startupErrorCode(error),artBudget);if(this.isOwner()&&owner===this.ownerEpoch&&generation===this.artLoadGeneration){const code=this.startupErrorCode(error);AppRuntime.startup.stage('GAME_ART','error',{code,error},owner,trace);this.showStartupFailure(code,String(error),trace);}}
      finally{if(this.isOwner()&&owner===this.ownerEpoch&&generation===this.artLoadGeneration){this.loading=false;this.artRetryTask=null;}}
    })();this.artRetryTask=task;return task;
  }
  private loadClassicBundle():Promise<AssetManager.Bundle|null>{
    if(this.classicBundle)return Promise.resolve(this.classicBundle);if(this.classicBundleLoad)return this.classicBundleLoad;
    const task=new Promise<AssetManager.Bundle|null>(resolve=>assetManager.loadBundle('classic',(error,bundle)=>resolve(error||!bundle?null:bundle))).then(bundle=>{this.classicBundle=bundle;return bundle;});
    this.classicBundleLoad=task;const clear=():void=>{if(this.classicBundleLoad===task)this.classicBundleLoad=null;};void task.then(clear,clear);return task;
  }
  private releaseAudioClip(cue:GameAudioCue|'bgm_classic'):void{if(this.classicBundle)this.classicBundle.release(`audio/p1c/${cue}`,AudioClip);else resources.release(`audio/p1c/${cue}`,AudioClip);}
  private beginTutorial():void{this.tutorialReturnScreen=this.screen;this.tutorialStep=1;this.cancelPointer();this.pauseOwners.add('MODAL');if(this.engine){this.engine.pause('MODAL');this.clock?.pause();}this.render();}
  private renderTutorial():void{
    this.buttons=[];
    const scrim=new Node('TutorialScrim');this.uiRoot!.addChild(scrim);const tr=scrim.addComponent(UITransform);tr.setContentSize(750,1334);const g=scrim.addComponent(Graphics);g.fillColor=new Color(35,28,22,185);g.rect(-375,-667,750,1334);g.fill();
    this.themePanel('ui_panel_modal',375,850,680,700);
    const copy=[['第 1 步 · 自动落料','小料会定时落下，按住杯子左右移动来接料。'],['第 2 步 · 同级会合成','相同等级的小料相遇会合成，留意杯内危险线。'],['第 3 步 · 夹出与暂停','点一下夹出，选一颗杯内小料移走，周围小料会自然下落。杯满时也可能洒出。']][this.tutorialStep-1];
    this.text('tutorial-title',copy[0],375,1080,33);this.text('tutorial-copy',copy[1],375,950,27);this.labels.get('tutorial-copy')?.node.getComponent(UITransform)?.setContentSize(560,125);this.themeSprite(this.tutorialStep===1?'ui_tutorial_hand_move':this.tutorialStep===2?'fx_merge_ring':'ui_icon_shake',375,805,130,130);
    this.button('tutorial-next',this.tutorialStep===3?'开始这杯':'下一步',80,650,270,96,()=>{if(this.tutorialStep<3){this.tutorialStep++;this.render();}else void this.finishTutorial(true);});
    this.button('tutorial-skip','跳过并开始',400,650,270,96,()=>void this.finishTutorial(true));
  }
  private async finishTutorial(markComplete:boolean):Promise<void>{
    this.tutorialStep=0;this.pauseOwners.delete('MODAL');
    if(markComplete)this.bundle={...this.bundle,profile:{...this.bundle.profile,tutorialRulesVersion:AppRuntime.rules?.design_rules_version,settings:{...this.bundle.profile.settings,tutorialCompleted:true}}};
    const target=this.tutorialReturnScreen;this.screen=target;
    if(target==='PLAYING'&&this.engine&&this.clock){const host=HostLifecycleCoordinator.snapshot();if(!host.backgrounded&&!host.resumeRequired){const resumed=this.engine.resume();if(resumed.ok){this.pauseOwners.clear();this.clock.resume();}}else{this.screen='PAUSED';this.pauseOwners.add(host.backgrounded?'HOST_HIDDEN':'RESUME_REQUIRED');}}
    this.render();if(markComplete)void this.persistSettings();
  }
  private showMergeFeedback(position:PointDu,score:number):void{
    const x=position.x-375,y=position.y-667;this.showTextFeedback(`+${score}`,x,y,new Color(112,57,25));
    const ring=this.themeSprite('fx_merge_ring',position.x,position.y,110,110);if(!ring)return;ring.name=`MergeRing-${++this.feedbackSequence}`;const opacity=ring.addComponent(UIOpacity);
    const end=this.reducedMotion?0.14:0.22;tween(ring).to(end,{scale:new Vec3(this.reducedMotion?1.25:1.7,this.reducedMotion?1.25:1.7,1)}).start();tween(opacity).to(end,{opacity:0}).call(()=>ring.destroy()).start();
  }
  private showTextFeedback(value:string,x:number,y:number,color:Color):void{
    if(!this.uiRoot?.isValid)return;const n=new Node(`Feedback-${++this.feedbackSequence}`);this.uiRoot.addChild(n);n.setPosition(x,y,0);n.addComponent(UITransform).setContentSize(240,64);const label=n.addComponent(Label);label.string=value;label.fontSize=32;label.lineHeight=38;label.color=color;label.isBold=true;const opacity=n.addComponent(UIOpacity);
    const duration=this.reducedMotion?0.12:0.48;tween(n).to(duration,{position:new Vec3(x,y+(this.reducedMotion?8:24),0)}).start();tween(opacity).delay(duration*.45).to(duration*.55,{opacity:0}).call(()=>n.destroy()).start();
  }
  private readContactFeedback():void{
    if(!this.adapter||!this.engine)return;const tick=this.engine.tick,live=new Set(this.engine.snapshot().ingredients.map(item=>item.entityId));
    for(const id of this.contactObjectTicks.keys())if(!live.has(id))this.contactObjectTicks.delete(id);
    const next=new Set<string>(),minimumSpeed=.5*(AppRuntime.rules?.viewport.du_per_spec_physics_unit??100);
    for(const pair of this.adapter.getContacts()){
      next.add(pair.contactId);if(this.contactPairs.has(pair.contactId)||Math.abs(pair.normalSpeed)<minimumSpeed||tick-this.lastContactFeedbackTick<10)continue;
      const objects=[pair.firstId,pair.secondId].filter((id):id is number=>id!==null&&live.has(id));
      if(!objects.length||objects.some(id=>tick-(this.contactObjectTicks.get(id)??-60)<8))continue;
      this.lastContactFeedbackTick=tick;const fxItem=this.engine.snapshot().ingredients.find(i=>objects.includes(i.entityId));if(fxItem)void this.effects?.play(pair.secondId===null?'drop':'collision',fxItem.positionDu.x,fxItem.positionDu.y,`${tick}:${pair.contactId}`,this.reducedMotion);this.audio?.play('collision_soft');for(const id of objects)this.contactObjectTicks.set(id,tick);
      for(const id of objects){const visual=this.world?.getChildByName(`P1BIngredientVisual-${id}`);if(!visual?.isValid)continue;Tween.stopAllByTarget(visual);const squeeze=this.reducedMotion?0.96:0.92;tween(visual).to(.06,{scale:new Vec3(1.04,squeeze,1)}).to(.08,{scale:new Vec3(1,1,1)}).start();}
    }
    this.contactPairs=next;
  }
  private renderConfirm():void{this.themePanel('ui_panel_modal',375,885,660,470,true);const legacyRun=this.screen==='CONFIRM_RESTART'&&!this.engine&&!!this.bundle.run&&this.bundle.run.rulesVersion!==AppRuntime.rules?.design_rules_version;this.text('confirm',legacyRun?'玩法规则已更新。取消会完整保留旧局；确认后新局使用窄杯自动落料，旧纪录与设置保留。':'确认重新开始？未保存进度将按最近完整保存恢复。',375,930,26);
    this.button('yes','确认',60,790,270,96,()=>this.screen==='CONFIRM_RESTART'?void this.restartConfirmed():void this.returnToMenuConfirmed());
    this.button('no','取消',420,790,270,96,()=>this.closeModal());}
  private renderResults():void{this.themePanel('ui_panel_results',375,720,650,1000,true);const r=this.bundle.lastResult;const s=this.engine?.snapshot();if((r?.score??s?.score??0)>this.runBestScoreAtStart)this.themeSprite('ui_badge_record',375,1140,170,85);this.text('result-title',r?.reason==='SPILLED'?'小料洒出来了':'这杯加满了',375,1050,44);
    this.text('result-score',`得分 ${r?.score??s?.score??0}  ·  最高等级 ${r?.maxLevel??s?.maxLevel??1}`,375,940,30);
    this.text('result-drops',`投放 ${r?.dropIndex??s?.dropIndex??0} 次  ·  夹出 ${r?.baseUsed??s?.shake.baseUsed??0}/2`,375,875,24);
    const tg=r?.topGenerated??s?.topGenerated??{pudding:0,taro:0,mochi:0};
    this.text('result-topgen',`布丁 ${tg.pudding}  ·  芋泥 ${tg.taro}  ·  麻薯 ${tg.mochi}`,375,815,24,new Color(103,63,38));
    this.text('save-status',this.resultSaved?'已保存':this.resultError||'正在保存结算…',375,750,22,this.resultSaved?new Color(49,114,72):new Color(160,74,41));
    this.button('again','再来一杯',160,650,430,96,()=>void this.restartConfirmed());this.button('menu','回菜单',160,510,430,96,()=>{this.screen='MENU';this.engine?.dispose();this.engine=null;this.clock=null;this.world?.destroy();this.render();});
    if(!this.resultSaved&&this.activeSaveRepository())this.button('retry-save','重试保存',160,370,430,96,()=>void this.retryResultSave());
    if(this.resultSaved)this.button('rank-results','全服排行',160,370,430,96,()=>this.openRanking('RESULTS'));}
  private rankService(): ClassicLeaderboardService | null {
    return createClassicLeaderboard();
  }
  private rankLocalBest(): number {
    const best = this.bundle.profile.classicRankBest;
    return this.persistent && !this.debugMode && best && best.rulesVersion === AppRuntime.rules?.design_rules_version ? best.score : 0;
  }
  private openRanking(returnTo: RankPage['returnTo']): void {
    if (this.screen !== returnTo || this.loading) return;
    const page: RankPage = { returnTo, rows: [], listStatus: '', selfStatus: '', submitStatus: '', loading: false, confirming: false };
    this.rankPage = page;
    this.screen = 'RANKING';
    void this.refreshRanking(page);
  }
  private closeRanking(page: RankPage): void {
    this.rankPage = null;
    this.screen = page.returnTo;
    this.render();
  }
  private async refreshRanking(page: RankPage): Promise<void> {
    if (page.loading) return;
    const service = this.rankService();
    if (!service) {
      page.listStatus = classicLeaderboardUnavailableMessage();
      this.render();
      return;
    }
    if (service.mode === 'native') {
      page.loading = false;
      page.rows = [];
      page.selfStatus = '';
      page.listStatus = `${service.platformName}排行榜由平台展示；点击“上榜并查看”写入本机纪录后打开。`;
      this.render();
      return;
    }
    page.loading = true;
    page.listStatus = '正在加载全服排行榜…';
    page.selfStatus = '';
    this.render();
    const [top, self] = await Promise.all([
      service.top().then(rows => ({ rows, message: rows.length ? '' : '还没有玩家上榜。' }),
        (error: Error) => ({ rows: [], message: error.message })),
      service.self().then(score => score ? `我的全服排名  ${score.rank}  ·  榜上 ${score.score} 分` : '当前账号尚未上榜。',
        () => '暂时无法读取我的全服排名。'),
    ]);
    if (!this.isOwner() || this.rankPage !== page) return;
    page.loading = false;
    page.rows = top.rows;
    page.listStatus = top.message;
    page.selfStatus = self;
    this.render();
  }
  private async submitRanking(page: RankPage): Promise<void> {
    const service = this.rankService();
    const score = this.rankLocalBest();
    if (!page.confirming || this.rankSubmitting || !service || !score) return;
    this.rankSubmitting = true;
    page.confirming = false;
    page.submitStatus = '正在提交成绩…';
    this.render();
    try {
      await service.submit(score);
      page.submitStatus = service.mode === 'native' ? `已写入成绩并打开${service.platformName}排行榜。` : '成绩已提交。';
    } catch (error) {
      page.submitStatus = error instanceof Error ? error.message : '暂时无法提交，请稍后重试。';
      return;
    } finally {
      this.rankSubmitting = false;
      if (this.isOwner() && this.rankPage) this.render();
    }
    if (service.mode === 'list' && this.isOwner() && this.rankPage === page) await this.refreshRanking(page);
  }
  private renderRanking(): void {
    const page = this.rankPage;
    if (!page) return;
    const best = this.rankLocalBest();
    const service = this.rankService();
    const native = service?.mode === 'native';
    this.themePanel('ui_panel_results',375,683,680,1160,true);
    this.text('rank-title','经典杯 · 全服排行',375,1170,42);
    if (page.confirming && service) {
      this.text('rank-confirm-score',`将本机纪录 ${best} 分${native ? '写入当前' : '提交到当前 '}${service.platformName}${native ? '' : ' '}账号`,375,905,29);
      this.text('rank-confirm-privacy',native?`排行榜由${service.platformName}展示；上榜后其他玩家可以看到你的昵称、分数和名次。`:'上榜后，其他玩家可以看到你的昵称、分数和名次。',375,815,24);
      this.button('rank-confirm','确认上榜',100,590,250,96,()=>void this.submitRanking(page));
      this.button('rank-cancel','取消',400,590,250,96,()=>{page.confirming=false;this.render();});
      return;
    }
    this.text('rank-best',best ? `本机可上榜纪录  ${best} 分` : '本机暂无可上榜纪录',375,1105,27);
    this.text('rank-rule',`标准局最高分 · ${service?.periodLabel ?? '永久榜'} · 仅显示昵称`,375,1057,23);
    if (page.listStatus) this.text('rank-list-status',page.listStatus,375,880,26);
    else page.rows.forEach((row, index) => {
      const y = 987 - index * 47;
      this.text(`rank-row-${index}`,`${row.rank}  ·  ${row.name}  ·  ${row.score} 分`,375,y,25);
    });
    if (page.selfStatus) this.text('rank-self',page.selfStatus,375,485,25);
    const status = page.submitStatus || (best ? '' : '完成一局有得分的标准局后，即可提交成绩。');
    if (status) this.text('rank-submit-status',status,375,420,22);
    this.button('rank-back','返回',80,205,174,88,()=>this.closeRanking(page));
    if (!service || page.loading || this.rankSubmitting) return;
    if (native) {
      if (best) this.button('rank-submit','上榜并查看',400,205,360,88,()=>{page.confirming=true;this.render();});
      return;
    }
    this.button('rank-refresh','刷新',287,205,174,88,()=>void this.refreshRanking(page));
    if (best) this.button('rank-submit','提交成绩',494,205,174,88,()=>{page.confirming=true;this.render();});
  }
  private renderError():void{BootDiagnostics.mark('render-error',this.notice);const physics=this.notice.includes('PHYSICS_');this.themePanel('ui_panel_modal',375,780,670,850,true);this.themeSprite('ui_icon_warning',375,1130,80,80);this.text('error',physics?'本局暂时遇到问题':'暂时无法开始',375,990,40);this.text('error-detail',physics?this.notice:/图片|加载/.test(this.notice)?'图片暂时没加载完成，请点击重试。\n已有存档会保留。':this.notice||'请重试或重新打开游戏。',375,860,26);this.labels.get('error-detail')?.node.getComponent(UITransform)?.setContentSize(560,150);
    if(physics){if(this.engine&&this.recoveryUsedRunId!==this.engine.snapshot().runId&&(this.engine.recoveryCheckpoint||this.activeSaveRepository()))this.button('retry-checkpoint','恢复本局',160,650,430,96,()=>void this.retryTechnicalRecovery());this.button('error-menu','返回菜单',160,510,430,96,()=>this.returnToMenuFromError());this.button('physics-details','查看错误详情',160,390,430,72,()=>{this.showPhysicsDiagnostics=!this.showPhysicsDiagnostics;this.render();});if(this.showPhysicsDiagnostics){const fault=(this.engine?.lastTickFault??'无可用错误摘要').slice(0,240);this.text('physics-diagnostic',`构建 ${AppRuntime.buildId}\n${fault}`,375,290,18);this.labels.get('physics-diagnostic')?.node.getComponent(UITransform)?.setContentSize(560,140);}return;}
    this.button('retry-load','重试资源加载',160,680,430,96,()=>void this.retryArtAndStart());if(this.artReady)this.button('memory-new','仅内存新局',160,540,430,96,()=>void this.startNew(true));}
  private async retryTechnicalRecovery():Promise<void>{
    const failedRunId=this.engine?.snapshot().runId;if(!failedRunId||this.recoveryUsedRunId===failedRunId)return;
    if(this.loading)return;this.loading=true;const owner=this.ownerEpoch;
    try{
      while(this.saveInFlight)await this.waitForSaveIdle();if(!this.isOwner()||owner!==this.ownerEpoch)return;
      let snapshot=this.engine?.recoveryCheckpoint??null;
      if(!snapshot){const repository=this.activeSaveRepository();if(repository){const loaded=await repository.readBundle();if(!this.isOwner()||owner!==this.ownerEpoch)return;const saved=loaded.ok?loaded.data.envelope:null;if(saved?.payload.run?.runId===failedRunId){snapshot=saved.payload.run;this.bundle=saved.payload;this.bundleRevision=saved.revision;}}}
      if(!snapshot||snapshot.runId!==failedRunId){this.notice='本次页面内没有可恢复的完整局面，请返回菜单重新开始。错误编号 PHYSICS_CHECKPOINT_UNAVAILABLE';this.render();return;}
      snapshot=SaveCodec.sealSnapshot(snapshot);const checked=SaveValidator.snapshot(snapshot);if(!checked.valid)throw new Error(`CHECKPOINT_INVALID:${checked.code}`);
      this.engine?.dispose();this.engine=null;this.adapter=null;const adapter=this.createWorld();let engine:RunEngine;
      try{engine=new RunEngine(adapter,AppRuntime.rules!,snapshot.runId,snapshot.rng.state,snapshot,this.reviveOptions());}catch(error){adapter.dispose();throw error;}
      this.adapter=adapter;this.engine=engine;this.baseTick=snapshot.tick;this.clock=new FixedClock(AppRuntime.rules!.physics.fixed_hz,AppRuntime.rules!.physics.max_catchup_steps,()=>this.advanceRunTick());this.clock.pause();
      this.bundle={...this.bundle,profile:{...this.bundle.profile,activeRunId:failedRunId},run:engine.snapshot()};this.recoveryUsedRunId=failedRunId;this.pauseOwners.clear();this.bindRewardedShake();this.bindSpillRevive();this.screen=engine.spillPending?'REVIVE':'PAUSED';this.notice=engine.spillPending?'已恢复洒出局面：可观看广告复活一次，或结束本局。':'已恢复本页最近完整局面；点击“继续游戏”后再操作。';this.render();
    }catch(error){this.clock?.pause();this.screen='ERROR';this.notice=`恢复未完成，请返回菜单；已有存档未覆盖。错误编号 PHYSICS_RECOVERY_FAILED ${String(error).slice(0,120)}`;this.render();}
    finally{if(this.isOwner()&&owner===this.ownerEpoch)this.loading=false;}
  }
  private drawButtons():void{for(const b of this.buttons){
    const n=new Node(`P1BButton-${b.id}`);this.uiRoot!.addChild(n);n.setPosition(b.rect.x-375+b.rect.w/2,b.rect.y-667+b.rect.h/2,0);n.addComponent(UITransform).setContentSize(b.rect.w,b.rect.h);
    const primary=['new','continue','resume','yes','again','tutorial-next','drop'].includes(b.id),circle=b.rect.w<=110,family=circle?'icon':primary?'primary':'secondary',skin=`ui_btn_${family}_${b.enabled===false?'disabled':'normal'}`;
    if(this.art.getLoadedVariant(skin)){const image=this.art.createSprite(n,skin,b.rect.w,b.rect.h,true);image.name='ButtonSkin';this.buttonSkins.set(b.id,{node:image,family});}
    else{const g=n.addComponent(Graphics);g.fillColor=new Color(255,207,75);g.roundRect(-b.rect.w/2,-b.rect.h/2,b.rect.w,b.rect.h,24);g.fill();}
    const icons:Record<string,string>={new:'play',continue:'continue',resume:'continue',settings:'settings',restart:'restart',again:'restart',menu:'home',pause:'pause',shake:'shake',back:'back',yes:'check',no:'close',motion:'reduced_motion','tutorial-replay':'info'};
    const icon=icons[b.id];if(icon&&!circle&&this.art.getLoadedVariant('ui_icon_'+icon)){const image=this.art.createSprite(n,'ui_icon_'+icon,38,38,true);image.setPosition(-b.rect.w/2+43,0,0);}
    const lnode=new Node('Label');n.addChild(lnode);lnode.addComponent(UITransform).setContentSize(b.rect.w-(icon?78:20),b.rect.h-12);lnode.setPosition(icon?19:0,0,0);
    const l=lnode.addComponent(Label);l.string=b.label;l.fontSize=circle?34:28;l.lineHeight=34;l.color=new Color(103,58,32);l.isBold=true;l.overflow=Label.Overflow.SHRINK;l.enableWrapText=true;
  }}
  private text(id:string,value:string,x:number,y:number,size:number,color=new Color(66,48,38)):void{const n=new Node(`P1BText-${id}`);this.uiRoot!.addChild(n);n.setPosition(x-375,y-667,0);n.addComponent(UITransform).setContentSize(700,60);const label=n.addComponent(Label);label.string=value;label.fontSize=size;label.lineHeight=size+8;label.color=color;label.isBold=true;label.overflow=Label.Overflow.SHRINK;label.enableWrapText=true;this.labels.set(id,label);}
  private button(id:string,label:string,x:number,y:number,w:number,h:number,action:()=>void):void{this.buttons.push({id,label,rect:{x,y,w,h},action});}
  private refreshHud():void{if(this.screen!=='PLAYING')return;const snap=this.engine?.snapshot();if(!snap)return;BootDiagnostics.mark('playing',`score:${snap.score}`);const score=this.labels.get('score'),next=this.labels.get('next'),danger=this.labels.get('danger'),topgen=this.labels.get('topgen');const bucket=snap.boardType==='assisted'?'assisted':'standard';this.setLabelText(score,`分数 ${snap.score}  ·  纪录 ${this.bundle.profile.bestScoresByRules?.[snap.rulesVersion]?.classic?.[bucket]??0}`);this.setLabelText(next,`当前 ${this.levelName(snap.currentLevel)}  ·  最高 ${this.levelName(snap.maxLevel)}`);this.setLabelText(danger,snap.dangerTicks?`快满了 · ${Math.max(1,3-Math.floor(snap.dangerTicks/60))}`:'同级相遇，合成更大颗');if(topgen){const tg=snap.topGenerated??{pudding:0,taro:0,mochi:0};this.setLabelText(topgen,`布丁 ${tg.pudding}  ·  芋泥 ${tg.taro}  ·  麻薯 ${tg.mochi}`);}if(!this.hudShakeLabel?.isValid)this.hudShakeLabel=this.uiRoot?.getChildByName('P1BButton-shake')?.getChildByName('Label')?.getComponent(Label)??null;this.setLabelText(this.hudShakeLabel,this.shakeControl(snap).label);}
  private setLabelText(label:Label|null|undefined,value:string):void{if(label&&label.string!==value)label.string=value;}
  private enqueue(kind:'DROP'|'SHAKE',x?:number):void{if(!this.engine||this.screen!=='PLAYING')return;const snap=this.engine.snapshot();if(kind==='SHAKE'&&snap.shake.baseUsed>=2&&Math.max(0,snap.shake.extraGranted-snap.shake.extraUsed)===0){this.openRewardedOffer();return;}const commandId=this.makeUuid();const command:any={kind,runId:snap.runId,commandId,sequence:snap.nextCommandSequence,tick:snap.tick+1};if(kind==='DROP')command.xDu=x??this.previewX;else command.source=snap.shake.baseUsed<2?'base':'rewarded_ad';
    const result=this.engine.dispatch({command,ownerEpoch:snap.epoch});if(!result.ok){this.notice=result.error.message;this.render();return;}if(this.probeMode()==='full')this.commands.append(command);}
  private enqueueRemove(targetEntityId:number,source:'base'|'rewarded_ad'):void{
    if(!this.engine||this.screen!=='PLAYING')return;const snap=this.engine.snapshot();
    const commandId=this.makeUuid();const command:any={kind:'REMOVE',runId:snap.runId,commandId,sequence:snap.nextCommandSequence,tick:snap.tick+1,targetEntityId,source};
    const result=this.engine.dispatch({command,ownerEpoch:snap.epoch});if(!result.ok){this.notice=result.error.message;this.render();return;}
    if(this.probeMode()==='full')this.commands.append(command);
  }
  private onTouchStart(event:any):void{this.ignoreMouseUntil=Date.now()+600;this.beginPointer(event,event.getID?.()??0);}
  private onTouchMove(event:any):void{this.updatePressedState(event);if(this.pointerKind==='cup'&&this.primaryPointer===(event.getID?.()??0))this.moveCup(event);}
  private onTouchEnd(event:any):void{if(this.primaryPointer===(event.getID?.()??0))this.endPointer(event);}
  private onTouchCancel(event:any):void{if(this.primaryPointer===(event.getID?.()??0))this.cancelPointer();}
  private onMouseDown(event:any):void{if(Date.now()<this.ignoreMouseUntil)return;this.beginPointer(event,-1);}
  private onMouseMove(event:any):void{if(Date.now()<this.ignoreMouseUntil)return;this.updatePressedState(event);if(this.pointerKind==='cup'&&this.primaryPointer===-1)this.moveCup(event);}
  private onMouseUp(event:any):void{if(Date.now()<this.ignoreMouseUntil)return;if(this.primaryPointer===-1)this.endPointer(event);}
  private updatePressedState(event:any):void{if(this.pointerKind!=='ui'||!this.startedInButton)return;const b=this.buttons.find(v=>v.id===this.startedInButton),p=this.point(event);if(b)this.setButtonState(b.id,this.contains(b.rect,p.x,p.y)?'pressed':'normal');}
  private inDropBand(p:{x:number;y:number}):boolean{return p.x>=80&&p.x<=670&&p.y>=180&&p.y<=320;}
  private beginPointer(event:any,id:number):void{if(this.primaryPointer!==null)return;const p=this.point(event);
    if(this.overlayVisible){const hit=this.overlayButtons.find(b=>this.contains(b.rect,p.x,p.y));this.primaryPointer=id;this.pointerKind='overlay';this.startedInOverlay=hit?.id??null;return;}
    const hit=this.buttons.find(b=>this.contains(b.rect,p.x,p.y));this.primaryPointer=id;
    if(hit){this.pointerKind='ui';this.startedInButton=hit.id;void this.effects?.play('tap',p.x,p.y,`button:${hit.id}`,this.reducedMotion);if(hit.enabled!==false)this.setButtonState(hit.id,'pressed');return;}
    if(this.pickOutMode){const ingHit=this.hitIngredient(p);this.pointerKind='pickout';this.pickOutStartIng=ingHit;return;}
    if(this.screen==='PLAYING'&&this.hitCup(p)){this.pointerKind='cup';const snap=this.engine!.snapshot();this.cupPointerStartX=p.x;this.cupPointerStartOffset=snap.cupMotion.offsetXDu;return;}this.pointerKind='ui';this.startedInButton=null;}
  private hitCup(p:{x:number;y:number}):boolean{const cup=AppRuntime.rules!.cup,cx=cup.center_x_du+(this.engine?.snapshot().cupMotion.offsetXDu??0),x=Math.abs(p.x-cx);if(p.y>=180&&p.y<=340)return x<=cup.bottom_width_du/2+16;if(p.y<360||p.y>720)return false;const half=cup.bottom_width_du/2+(p.y-360)*(cup.top_width_du-cup.bottom_width_du)/(2*640);return x<=half+16;}
  private hitIngredient(p:{x:number;y:number}):number|null{
    if(!this.engine)return null;const snap=this.engine.snapshot();const centerX=AppRuntime.rules!.cup.center_x_du+snap.cupMotion.offsetXDu;
    let best:number|null=null,bestDist=Infinity;
    for(const ing of snap.ingredients){
      if(!this.engine.canPickOut(ing.entityId))continue;
      const dx=p.x-ing.positionDu.x,dy=p.y-ing.positionDu.y,dist=Math.hypot(dx,dy);
      const cfg=AppRuntime.rules!.ingredients.find(i=>i.level===ing.level);if(!cfg)continue;
      if(dist<=cfg.radius_du+8&&dist<bestDist){best=ing.entityId;bestDist=dist;}
    }
    return best;
  }
  private moveCup(event:any):void{const p=this.point(event);this.engine?.setCupTarget(this.cupPointerStartOffset+(p.x-this.cupPointerStartX)*(AppRuntime.rules?.cup_motion.input_gain??1));}
  private moveDrop(event:any):void{const p=this.point(event);if(this.inDropBand(p)){this.previewX=this.clampPreview(this.dropStartPreviewX+(p.x-this.dropStartX)*2);this.updatePreviewPosition();}}
  private endPointer(event:any):void{const p=this.point(event);if(this.pointerKind==='overlay'){const hit=this.startedInOverlay?this.overlayButtons.find(b=>b.id===this.startedInOverlay&&this.contains(b.rect,p.x,p.y)):null;this.primaryPointer=null;this.pointerKind=null;this.startedInOverlay=null;if(hit){this.unlockAudioFromGesture();this.audio?.play('ui_tap');hit.action();}return;}
    if(this.pointerKind==='ui'&&this.startedInButton){const hit=this.buttons.find(b=>b.id===this.startedInButton&&this.contains(b.rect,p.x,p.y));this.setButtonState(this.startedInButton,'normal');if(hit&&hit.enabled!==false){this.unlockAudioFromGesture();this.audio?.play('ui_tap');hit.action();}}
    else if(this.pointerKind==='cup'&&this.screen==='PLAYING'){this.moveCup(event);this.engine?.releaseCup();this.unlockAudioFromGesture();}
    else if(this.pointerKind==='pickout'&&this.pickOutStartIng!==null){const endHit=this.hitIngredient(p);if(endHit===this.pickOutStartIng){this.unlockAudioFromGesture();this.audio?.play('ui_tap');this.pickOutTarget(this.pickOutStartIng);}}
    else if(this.pointerKind==='drop'&&this.screen==='PLAYING'&&this.inDropBand(p)){const overUi=this.buttons.some(b=>this.contains(b.rect,p.x,p.y));
      if(!overUi){this.previewX=this.clampPreview(this.dropStartPreviewX+(p.x-this.dropStartX)*2);this.updatePreviewPosition();this.unlockAudioFromGesture();if(this.mode==='drag_release')this.enqueue('DROP',this.previewX);}}
    this.primaryPointer=null;this.pointerKind=null;this.startedInButton=null;this.pickOutStartIng=null;}
  private cancelPointer():void{if(this.startedInButton)this.setButtonState(this.startedInButton,'normal');if(this.pointerKind==='cup')this.engine?.cancelCupInput(false);this.primaryPointer=null;this.pointerKind=null;this.startedInButton=null;this.startedInOverlay=null;this.dropStartX=0;this.dropStartPreviewX=this.previewX;}
  private point(event:any):{x:number;y:number}{
    // getUILocation() already removes the pixel scale. Only remove the centered
    // decorative margins; do not apply UITransform or a second scale conversion.
    const loc=event.getUILocation?.()??event.getLocation?.()??new Vec2();
    return gameUiPoint(loc,AppRuntime.rules!.viewport);
  }
  private contains(r:Rect,x:number,y:number):boolean{return x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;}
  private clampPreview(x:number):number{const r=AppRuntime.rules!.ingredients.find(i=>i.level===this.engine?.snapshot().currentLevel)?.radius_du??18;const cup=AppRuntime.rules!.cup;return Math.max(cup.center_x_du-cup.top_width_du/2+r,Math.min(cup.center_x_du+cup.top_width_du/2-r,x));}
  private async restoreRun():Promise<void>{if(this.loading||!this.bundle.run)return;this.runBestScoreAtStart=this.bundle.profile.bestScoresByRules?.[this.bundle.run.rulesVersion]?.classic?.standard??this.bundle.profile.bestScores[this.bundle.run.stageId]?.standard??0;if(this.bundle.run.rulesVersion!==AppRuntime.rules?.design_rules_version){this.notice='这是旧杯型的未完成局，已保留但不会载入新杯。确认开始新杯后才替换。';this.render();return;}this.loading=true;this.screen='PAUSED';this.render();const owner=++this.ownerEpoch,trace=this.startupTraceId=AppRuntime.startup.beginTrace(owner),artBudget=this.art.beginLoadScope(owner,trace,15000,'GAME_ART');
    try{const stored=await this.repo.readBundle();if(!this.isOwner()||owner!==this.ownerEpoch)return;if(!stored.ok)throw new Error(stored.error.message);if(!stored.data.envelope)throw new Error('没有可续局档案');this.bundle=stored.data.envelope.payload;this.bundleRevision=stored.data.envelope.revision;
      AppRuntime.startup.stage('GAME_ART','start',{assetId:`count:${this.art.catalog.ids.length}`},owner,trace);await this.loadGameArt();if(!this.isOwner()||owner!==this.ownerEpoch)return;this.art.settleLoadScope(artBudget);AppRuntime.startup.stage('GAME_ART','ok',{assetId:`loaded:${this.art.loadedCount}`},owner,trace);const rules=AppRuntime.rules!;const run=this.bundle.run!;this.adapter=this.createWorld();this.engine=new RunEngine(this.adapter,rules,run.runId,run.rng.state,run,this.reviveOptions());this.engine.setTimingDiagnostics(this.probeMode()!=='off');this.baseTick=run.tick;this.clock=new FixedClock(rules.physics.fixed_hz,rules.physics.max_catchup_steps,()=>this.advanceRunTick());this.clock.pause();this.pauseOwners=new Set(['RESTORING']);
      this.pauseOwners.delete('RESTORING');if(HostLifecycleCoordinator.snapshot().resumeRequired)this.pauseOwners.add('RESUME_REQUIRED');this.failureContext=null;this.attemptedRunId=null;this.pendingStart=null;this.screen=this.engine.spillPending?'REVIVE':'PAUSED';this.notice=this.engine.spillPending?'已恢复洒出局面：可观看广告复活一次，或结束本局。':'已从最近完整保存恢复；点击“继续”后才推进。';this.bindRewardedShake();this.bindSpillRevive();this.render();if(!this.renderFailureShown)this.hideOverlay();AppRuntime.startup.stage('HUD_READY','ok',{assetId:`screen:${this.screen}`},owner,trace);
    }catch(error){this.art.cancelScope(this.startupErrorCode(error),artBudget);if(this.isOwner()&&owner===this.ownerEpoch){const code=this.startupErrorCode(error);AppRuntime.startup.stage('GAME_ART','error',{code,error},owner,trace);this.showStartupFailure(code,String(error),trace,'RESTORE');}}finally{if(this.isOwner()&&owner===this.ownerEpoch)this.loading=false;}}
  private async persistSettings():Promise<void>{const repository=this.activeSaveRepository();if(!repository){this.notice='设置仅保存在当前页面内存中。';return;}if(this.saveInFlight){this.settingsDirty=true;return;}const task=this.beginSaveTask();if(task===null){this.settingsDirty=true;return;}const owner=this.ownerEpoch,expectedRevision=this.bundleRevision,expectedRunId=this.bundle.run?.runId??null;
    const profile={...this.bundle.profile,settings:{...this.bundle.profile.settings,dropMode:this.mode,reducedMotion:this.reducedMotion},revision:this.bundle.profile.revision+1};const next={...this.bundle,profile};
    try{const r=await repository.commitBundle(expectedRevision,expectedRunId,next);if(!this.ownsSaveTask(task,owner))return;if(r.ok){this.bundle=next;this.bundleRevision=r.data.revision;}else{this.notice=`设置未保存：${r.error.message}`;}}
    catch(error){if(this.ownsSaveTask(task,owner))this.notice=`设置未保存：${String(error)}`;}
    finally{if(this.ownsSaveTask(task,owner)&&this.screen!=='PLAYING')this.render();this.finishSaveTask(task);}}
  private makeFixtureSnapshot(base:RunSnapshot,fixtureId:string,options:Record<string,unknown>):{snapshot:RunSnapshot;spec:Record<string,unknown>}{
    const rules=AppRuntime.rules!,allowedOptions=new Set(['level','xDu','contactOrder']);
    if(fixtureId==='shake-sample')allowedOptions.add('sampleIndex');
    if(fixtureId==='guard-half')allowedOptions.add('layout');
    if(['danger-supported-continuous','danger-supported-continuous-shortcup','danger-reset','grace','danger-line','danger-alternate','merge-before-danger','merge-danger-inherit','danger-during-shake','entered','spill-never-entered','spill-return','spill-child','terminal-priority','side-escape','settlement-retry','restart-confirm','shake-cooldown','shake-drop','shake-pause'].includes(fixtureId)){allowedOptions.add('tick');allowedOptions.add('dangerTicks');}
    for(const key of Object.keys(options))if(!allowedOptions.has(key))throw new Error(`FIXTURE_OPTION_NOT_ALLOWED:${key}`);
    const levelValue=options.level??1;if(!Number.isSafeInteger(levelValue)||Number(levelValue)<1||Number(levelValue)>9)throw new Error('FIXTURE_LEVEL_INVALID');
    if(fixtureId!=='tie-order'&&'contactOrder' in options)throw new Error('CONTACT_ORDER_ONLY_VALID_FOR_TIE_ORDER');
    const level=Number(levelValue) as Level,states:IngredientState[]=[];let tick=0,dangerTicks=0,pattern:string,geometry:Record<string,unknown>={},shake=base.shake;
    const definition=(n:number)=>{const item=rules.ingredients.find(v=>v.level===n);if(!item)throw new Error(`FIXTURE_LEVEL_MISSING:${n}`);return item;};
    const add=(entityId:number,n:number,x:number,y:number,flags:Partial<IngredientState>={})=>{const item=definition(n);states.push({entityId,level:n as Level,positionDu:{x,y},velocityDuPerSecond:{x:0,y:0},angleRadians:0,angularVelocity:0,bornTick:0,dangerEligible:false,hasEnteredCup:false,spillTicks:0,sleeping:false,...flags});};
    const center=rules.cup.center_x_du,floor=rules.cup.inner_bottom_y_du+90;
    const pair=(a:number,b:number,y=floor,offset=0)=>{const ra=definition(a).radius_du,rb=definition(b).radius_du;const d=(ra+rb)*.94;add(states.length+1,a,center+offset-d/2,y);add(states.length+1,b,center+offset+d/2,y);};
    const interiorHalf=(y:number)=>rules.cup.bottom_width_du/2+(y-rules.cup.inner_bottom_y_du)*(rules.cup.top_width_du-rules.cup.bottom_width_du)/(2*(rules.cup.inner_top_y_du-rules.cup.inner_bottom_y_du));
    const ensureInterior=(x:number,y:number,r:number,margin=2)=>{if(y-r<rules.cup.inner_bottom_y_du+margin||y+r>rules.cup.inner_top_y_du-margin||Math.abs(x-center)+r>interiorHalf(y)-margin)throw new Error(`GUARD_FIXTURE_NOT_INSIDE_CUP:${x},${y},${r}`);};
    switch(fixtureId){
      case 'empty':case 'shake-empty':case 'initial-preview':case 'control-pump':case 'control-preempt':case 'clock-restore':
        pattern='empty';break;
      case 'restart-confirm':pattern='empty-paused-run-entry-for-trusted-restart-cancel-and-confirm-transaction';break;
      case 'score-replay':case 'five-substeps':case 'uuid':
        pair(1,1);tick=1;pattern=fixtureId==='score-replay'?'real-contact-pair-for-sealed-merge-event-replay-idempotency':fixtureId==='five-substeps'?'real-contact-pair-for-first-substep-merge-and-next-substep-parent-disposal':'real-contact-pair-for-stable-domain-event-uuid-derivation';break;
      case 'view-only':{
        const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+r+150;
        add(1,1,center,y,{dangerEligible:true,hasEnteredCup:true});pattern='single-real-body-for-comparing-reduced-motion-with-domain-and-force-unchanged';
        geometry={entityId:1,radiusDu:r,centerDu:{x:center,y},initialReducedMotion:this.reducedMotion};break;}
      case 'settlement-retry':{
        const r=definition(1).radius_du,y=rules.cup.inner_top_y_du+r+20;tick=Number(options.tick??29);
        add(1,1,center,y,{bornTick:0,dangerEligible:true,hasEnteredCup:true,spillTicks:29});
        pattern='real-terminal-ready-entered-body-for-three-commit-faults-and-fourth-retry';geometry={entityId:1,spillTicks:29,topYDu:rules.cup.inner_top_y_du,expectedFaultCount:3};break;}
      case 'shake-sample':{
        const j=options.sampleIndex,r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+(rules.cup.inner_top_y_du-rules.cup.inner_bottom_y_du)*.72;
        const shakeSampleLimit=Math.round(rules.shake.duration_seconds*rules.physics.fixed_hz)-1;
        if(!Number.isSafeInteger(j)||Number(j)<0||Number(j)>shakeSampleLimit)throw new Error('SHAKE_SAMPLE_INDEX_INVALID');
        if(y-r<=rules.cup.inner_bottom_y_du||y+r>=rules.cup.inner_top_y_du||Math.abs(center-rules.cup.center_x_du)+r>=rules.cup.top_width_du/2)throw new Error('SHAKE_SAMPLE_BODY_NOT_FINITE_CUP_INTERIOR');
        add(1,1,center,y,{hasEnteredCup:true,dangerEligible:true});tick=0;
        pattern='single-real-level1-body-inside-finite-cup-starting-with-no-shake-for-trusted-player-command';
        geometry={sampleIndex:Number(j),entityId:1,bodyCenterDu:{x:center,y},radiusDu:r,bottomClearanceDu:y-r-rules.cup.inner_bottom_y_du,topClearanceDu:rules.cup.inner_top_y_du-y-r,expectedSamplesThroughIndex:Number(j),initialShake:{...base.shake},cup:{centerXDu:center,bottomYDu:rules.cup.inner_bottom_y_du,topYDu:rules.cup.inner_top_y_du,bottomWidthDu:rules.cup.bottom_width_du,topWidthDu:rules.cup.top_width_du}};break;}
      case 'shake-two':case 'shake-child':pair(1,1);pattern=fixtureId==='shake-child'?'two-real-parents-with-shake-active-for-next-step':'two-real-touching-level1-bodies';if(fixtureId==='shake-child'){tick=1;shake={...shake,baseUsed:1,activeStartTick:1,cooldownUntilTick:61};}break;
      case 'shake-rapid':{const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+150;add(1,1,center,y,{dangerEligible:true,hasEnteredCup:true});pattern='single-no-contact-real-body-for-repeated-trusted-shake-input';geometry={entityId:1,radiusDu:r,centerDu:{x:center,y}};break;}
      case 'shake-cooldown':{const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+150;add(1,1,center,y,{dangerEligible:true,hasEnteredCup:true});tick=120;shake={baseUsed:1,extraGranted:0,extraUsed:0,activeStartTick:60,cooldownUntilTick:120,guardMembers:[],guardStableTicks:0,guardReleased:true};pattern='one-real-body-with-ended-active-shake-and-exact-m-plus-59-m-plus-60-cooldown-boundaries';geometry={acceptedShakeTick:60,rejectAtTick:119,acceptAtTick:120,cooldownUntilTick:120};break;}
      case 'shake-drop':{const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+150;add(1,1,center,y,{dangerEligible:true,hasEnteredCup:true});tick=90;shake={baseUsed:1,extraGranted:0,extraUsed:0,activeStartTick:60,cooldownUntilTick:120,guardMembers:[],guardStableTicks:0,guardReleased:true};pattern='real-drop-active-shake-m-plus-38-reject-and-m-plus-39-accept';geometry={shakeStartTick:60,dropRejectAtTick:98,dropAcceptAtTick:99,spawnXDu:center};break;}
      case 'shake-pause':{const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+r+150;add(1,1,center,y,{dangerEligible:true,hasEnteredCup:true});const durationTicks=Math.round(rules.shake.duration_seconds*rules.physics.fixed_hz);pattern='single-real-body-for-pausing-midway-through-the-current-shake-and-resuming-remaining-steps';geometry={durationTicks,observeAtElapsed:Math.floor(durationTicks/2)};break;}
      case 'shake-mass':{
        const y=rules.cup.inner_bottom_y_du+120;
        add(1,1,center-45,y,{dangerEligible:true,hasEnteredCup:true});add(2,2,center+45,y,{dangerEligible:true,hasEnteredCup:true});
        pattern='two-separated-no-contact-real-level1-and-level2-bodies-for-impulse-mass-measurement';
        geometry={bodyIds:[1,2],centerDistanceDu:90,radiiDu:[definition(1).radius_du,definition(2).radius_du],noInitialContact:true};break;}
      case 'shake-sleep':{
        const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+r;
        add(1,1,center,y,{sleeping:true,dangerEligible:true,hasEnteredCup:true});pattern='one-real-sleeping-level1-body-resting-on-floor-inside-cup';geometry={entityId:1,radiusDu:r,centerDu:{x:center,y}};break;}
      case 'create-fault':pair(1,1);pattern='one-real-contact-pair-with-single-child-create-fault-injection';break;
      case 'commit-fault':[[357,382],[393,382],[357,418],[393,418]].forEach(([x,y],i)=>add(i+1,1,x,y,{dangerEligible:true,hasEnteredCup:true}));pattern='two-independent-real-merge-pairs-with-fault-after-first-commit-during-second';break;
      case 'stale-contact':pair(1,2);pattern='real-mixed-level-contact-before-dispose-and-stale-callback-isolation';break;
      case 'roundtrip':{
        tick=120;dangerTicks=20;const r=definition(1).radius_du;
        add(1,1,250,rules.cup.inner_bottom_y_du+r,{sleeping:true,hasEnteredCup:true});
        add(2,1,center,rules.cup.danger_line_y_du+r+10,{dangerEligible:true,hasEnteredCup:true});
        // 32 DU/s is exactly representable at PTM32 in Box2D; keep the
        // moving-body round-trip check byte-for-byte stable across WASM.
        add(3,1,450,800,{velocityDuPerSecond:{x:32,y:0},dangerEligible:true,hasEnteredCup:true});
        shake={baseUsed:1,extraGranted:0,extraUsed:0,activeStartTick:tick-10,cooldownUntilTick:tick+Math.round((rules.shake.duration_seconds+rules.shake.cooldown_seconds)*rules.physics.fixed_hz)-10,guardMembers:[2],guardStableTicks:0,guardReleased:false};
        const bottomBody=states[0],dangerBody=states[1],movingBody=states[2],shakeTicks=Math.round(rules.shake.duration_seconds*rules.physics.fixed_hz);
        if(dangerBody.positionDu.y+r<=rules.cup.danger_line_y_du||dangerBody.positionDu.y+r>=rules.cup.inner_top_y_du||!bottomBody.sleeping||movingBody.sleeping||shake.activeStartTick===null||tick-shake.activeStartTick>=shakeTicks)throw new Error('SAVE_ROUNDTRIP_STATE_INVALID');
        pattern='valid-sleeping-floor-body-plus-danger-eligible-awake-moving-body-with-active-base-shake';
        geometry={sleepingEntityId:1,dangerEntityId:2,movingEntityId:3,dangerTicks,shakeActiveRemainingTicks:shakeTicks-(tick-shake.activeStartTick),cup:{centerXDu:center,bottomYDu:rules.cup.inner_bottom_y_du,topYDu:rules.cup.inner_top_y_du,bottomWidthDu:rules.cup.bottom_width_du,topWidthDu:rules.cup.top_width_du}};break;}
      case 'cleanup20':pair(1,1);pattern='real-contact-pair-before-owned-world-rebuild';break;
      case 'persistent':{
        const r1=definition(1).radius_du,r2=definition(2).radius_du,y=rules.cup.inner_bottom_y_du+r1;
        add(1,1,center-52,y,{dangerEligible:true,hasEnteredCup:true});add(2,1,center-16,y,{dangerEligible:true,hasEnteredCup:true});
        add(3,1,center+35,y,{dangerEligible:true,hasEnteredCup:true});add(4,2,center+35+r1+r2*.92,y+r2*.1,{dangerEligible:true,hasEnteredCup:true});
        pattern='one-real-same-level-merge-plus-one-separate-persistent-mixed-level-contact';
        geometry={mergePair:[1,2],persistentMixedPair:[3,4],radiiDu:[r1,r2]};break;}
      case 'inheritance':{
        const r=definition(1).radius_du,y=rules.cup.inner_top_y_du+r+20;
        add(1,1,center-r*.94,y,{bornTick:1,dangerEligible:false,hasEnteredCup:true,spillTicks:3});
        add(2,1,center+r*.94,y,{bornTick:40,dangerEligible:true,hasEnteredCup:true,spillTicks:8});tick=100;pattern='same-level-parents-with-distinct-born-eligibility-entered-and-spill-state';
        geometry={expectedBornTick:1,expectedDangerEligible:true,expectedHasEnteredCup:true,expectedSpillTicks:8};break;}
      case 'weighted-state':{
        const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+r;
        add(1,1,center-r*.94,y,{velocityDuPerSecond:{x:6,y:1},angleRadians:.5,angularVelocity:4,dangerEligible:true,hasEnteredCup:true});
        add(2,1,center+r*.94,y,{velocityDuPerSecond:{x:-2,y:-1},angleRadians:2.5,angularVelocity:8,dangerEligible:true,hasEnteredCup:true});
        pattern='equal-mass-parents-with-distinct-linear-and-angular-state';geometry={parents:[1,2],angleRadians:[.5,2.5],angularVelocity:[4,8],maxLinearSpeedDuPerSecond:rules.physics.max_linear_speed*rules.viewport.du_per_spec_physics_unit,maxAngularSpeed:rules.physics.max_angular_speed};break;}
      case 'neighbor-overlap':{
        const r1=definition(1).radius_du,r2=definition(2).radius_du,r3=definition(3).radius_du,y=rules.cup.inner_bottom_y_du+90,d=r1*.94,neighborDistance=r2+r3-.2;
        add(1,1,center-d,y,{dangerEligible:true,hasEnteredCup:true});add(2,1,center+d,y,{dangerEligible:true,hasEnteredCup:true});
        add(3,3,center,y+neighborDistance,{dangerEligible:true,hasEnteredCup:true});
        pattern='legal-level1-parent-pair-and-level3-neighbor-overlapped-by-level2-child';
        geometry={parentCenterDistanceDu:2*d,neighborDistanceDu:neighborDistance,neighborRadiusDu:r3,childRadiusDu:r2,initialOverlapDu:r2+r3-neighborDistance};break;}
      case 'angular-unit':{
        const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+r+140,offset=r+20;
        if(center-offset-r<=center-rules.cup.top_width_du/2||center+offset+r>=center+rules.cup.top_width_du/2)throw new Error('ANGULAR_FIXTURE_NOT_FINITE_CUP_INTERIOR');
        add(1,1,center-offset,y,{angularVelocity:1,dangerEligible:true,hasEnteredCup:true});add(2,1,center+offset,y,{angularVelocity:12,dangerEligible:true,hasEnteredCup:true});
        pattern='two-separated-real-level1-bodies-with-1-and-12-rad-per-second-to-fit-the-finite-cup';geometry={entityIds:[1,2],angularVelocityRadPerSecond:[1,12],maxAngularSpeed:rules.physics.max_angular_speed,noInitialContact:true};break;}
      case 'linear-limit':{
        const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+r,max=rules.physics.max_linear_speed*rules.viewport.du_per_spec_physics_unit;
        add(1,1,center-r*.94,y,{velocityDuPerSecond:{x:max*.7,y:max*.7},dangerEligible:true,hasEnteredCup:true});add(2,1,center+r*.94,y,{velocityDuPerSecond:{x:-max*.7,y:max*.7},dangerEligible:true,hasEnteredCup:true});
        pattern='touching-pair-at-diagonal-configured-linear-speed-limit';geometry={maxLinearSpeedDuPerSecond:max,initialVectorMagnitudeDuPerSecond:max*Math.sqrt(.98)};break;}
      case 'level-pairs':case 'level-pair':{
        if(level>8)throw new Error('FIXTURE_PAIR_LEVEL_MUST_BE_1_TO_8');
        const radius=definition(level).radius_du,bottom=rules.cup.inner_bottom_y_du,top=rules.cup.inner_top_y_du;
        const walls:[{x:number;y:number},{x:number;y:number}][]=[
          [{x:center-rules.cup.bottom_width_du/2,y:bottom},{x:center-rules.cup.top_width_du/2,y:top}],
          [{x:center+rules.cup.bottom_width_du/2,y:bottom},{x:center+rules.cup.top_width_du/2,y:top}],
          [{x:center-rules.cup.bottom_width_du/2,y:bottom},{x:center+rules.cup.bottom_width_du/2,y:bottom}],
        ];
        const endpoints=walls.reduce((all,wall)=>all.concat([wall[0],wall[1]]),[] as {x:number;y:number}[]);
        const segmentDistance=(p:{x:number;y:number},a:{x:number;y:number},b:{x:number;y:number})=>{const vx=b.x-a.x,vy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*vx+(p.y-a.y)*vy)/(vx*vx+vy*vy)));return Math.hypot(p.x-a.x-t*vx,p.y-a.y-t*vy);};
        const legal=(points:{x:number;y:number}[])=>points.every(p=>walls.every(([a,b])=>segmentDistance(p,a,b)>radius)&&endpoints.every(e=>Math.hypot(p.x-e.x,p.y-e.y)>radius));
        const horizontal=[{x:center-radius*.94,y:floor},{x:center+radius*.94,y:floor}];
        const vertical=[{x:center,y:500},{x:center,y:500+2*radius}];
        const points=legal(horizontal)?horizontal:legal(vertical)?vertical:null;
        if(!points)throw new Error(`FIXTURE_PAIR_HAS_NO_LEGAL_CONFIG_LAYOUT:${level}`);
        add(1,level,points[0].x,points[0].y);add(2,level,points[1].x,points[1].y);
        pattern=`pair-${level}-${level}-${points===horizontal?'horizontal':'vertical'}-finite-wall-validated`;
        geometry={layout:points===horizontal?'horizontal':'vertical',parentCentersDu:points.map(p=>({...p})),radiusDu:radius,
          minimumFiniteWallClearanceDu:Math.min(...points.reduce((all,p)=>all.concat(walls.map(([a,b])=>segmentDistance(p,a,b)-radius)),[] as number[])),
          minimumEndpointClearanceDu:Math.min(...points.reduce((all,p)=>all.concat(endpoints.map(e=>Math.hypot(p.x-e.x,p.y-e.y)-radius)),[] as number[]))};
        break;}
      case 'three':{
        const r=definition(1).radius_du;[-1,0,1].forEach((v,i)=>add(i+1,1,center+v*r*.94,floor));pattern='three-overlapping-level1';break;}
      case 'four':{
        // Match the documented square: two horizontal, independent same-level pairs.
        // A four-circle chain made three adjacent contacts and hid the second pair.
        [[357,382],[393,382],[357,418],[393,418]].forEach(([x,y],i)=>add(i+1,1,x,y));pattern='four-level1-square-two-pairs';break;}
      case 'mixed-level':pair(1,2);pattern='touching-level1-level2';break;
      case 'max-level':pair(9,9);pattern='touching-level9-no-next-level';break;
      case 'wall-projection':{
          const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+r,gapDu=.2,approachSpeedDuPerSecond=6;
          add(1,1,center-r-gapDu/2,y,{dangerEligible:true,hasEnteredCup:true,velocityDuPerSecond:{x:approachSpeedDuPerSecond,y:0}});
          add(2,1,center+r+gapDu/2,y,{dangerEligible:true,hasEnteredCup:true,velocityDuPerSecond:{x:-approachSpeedDuPerSecond,y:0}});
          pattern='two-legally-separated-bottom-supported-parents-converge-under-real-gravity-before-finite-wall-child-projection';
          geometry={parentCenterDistanceDu:2*r+gapDu,initialParentGapDu:gapDu,approachSpeedDuPerSecond,parentBottomClearanceDu:y-r-rules.cup.inner_bottom_y_du,projectedChildRadiusDu:definition(2).radius_du,cup:{centerXDu:center,bottomYDu:rules.cup.inner_bottom_y_du,topYDu:rules.cup.inner_top_y_du,bottomWidthDu:rules.cup.bottom_width_du,topWidthDu:rules.cup.top_width_du}};break;}
        case 'next-generation':{
          const r1=definition(1).radius_du,r2=definition(2).radius_du,y=rules.cup.inner_bottom_y_du+90;
          const parentOffset=r1*.94,childNeighborDistance=2*r2-.2,neighborY=y+childNeighborDistance;
          const neighborParentDistance=Math.hypot(parentOffset,childNeighborDistance);
          if(neighborParentDistance<=r1+r2||neighborY+r2>=rules.cup.inner_top_y_du)throw new Error('NEXT_GENERATION_GEOMETRY_NOT_SEPARATED_OR_INSIDE_CUP');
          add(1,1,center-parentOffset,y,{dangerEligible:true,hasEnteredCup:true});add(2,1,center+parentOffset,y,{dangerEligible:true,hasEnteredCup:true});add(3,2,center,neighborY,{dangerEligible:true,hasEnteredCup:true});
          pattern='two-overlapping-level1-parents-plus-one-legally-separated-level2-neighbor-contacted-by-new-child-on-next-real-fixed-step';
          geometry={parentCenterDistanceDu:2*parentOffset,parentGapDu:2*r1-2*parentOffset,childNeighborDistanceDu:childNeighborDistance,childNeighborOverlapDu:2*r2-childNeighborDistance,neighborParentDistanceDu:neighborParentDistance,neighborParentClearanceDu:neighborParentDistance-r1-r2,initialSameLevelPairs:[],cup:{centerXDu:center,bottomYDu:rules.cup.inner_bottom_y_du,topYDu:rules.cup.inner_top_y_du,bottomWidthDu:rules.cup.bottom_width_du,topWidthDu:rules.cup.top_width_du}};break;}
        case 'merge-wall-impact':{
          const r2=definition(2).radius_du,r3=definition(3).radius_du;
          const x2=center+35.81240475177765,y2=293.28369331359863,x3=center+71.86902165412903,y3=327.1127028465271;
          const v2={x:4.274560511112213,y:-0.24879961274564266},v3={x:-13.732048869132996,y:-29.868710041046143};
          add(1,2,x2,y2,{velocityDuPerSecond:v2,dangerEligible:true,hasEnteredCup:true});
          add(2,3,x3,y3,{velocityDuPerSecond:v3,dangerEligible:true,hasEnteredCup:true});
          const centerDistanceDu=Math.hypot(x3-x2,y3-y2),overlapDu=r2+r3-centerDistanceDu;
          if(overlapDu<=0)throw new Error('MERGE_WALL_IMPACT_MUST_PRESERVE_OBSERVED_POST_MERGE_OVERLAP');
          pattern='observed-tick8-merge-child-and-level3-neighbor-post-transaction-state-real-physics-continuation';
          geometry={sourceBuildId:'20261031-p1b-pressure-provenance-wip-46',sourceAttemptId:'WIP46-BUILD07-PRESSURE-OFF-001',sourceTick:8,sourceChildId:236,sourceNeighborId:237,centerDistanceDu,initialOverlapDu:overlapDu,childBottomClearanceDu:y2-r2-rules.cup.inner_bottom_y_du,neighborBottomClearanceDu:y3-r3-rules.cup.inner_bottom_y_du,cup:{centerXDu:center,bottomYDu:rules.cup.inner_bottom_y_du,topYDu:rules.cup.inner_top_y_du,bottomWidthDu:rules.cup.bottom_width_du,topWidthDu:rules.cup.top_width_du}};break;}
      case 'multi-contact':case 'multi-pair':pair(1,1,floor,-definition(2).radius_du*2);pair(2,2,floor,definition(2).radius_du*2);pattern='two-separated-real-contact-pairs';break;
      case 'tie-order':{
        const r=definition(1).radius_du,d=2*r;
        const h=Math.sqrt(d*d-(d/2)*(d/2));
        add(1,1,center-d/2,floor,{dangerEligible:true,hasEnteredCup:true});
        add(2,1,center+d/2,floor,{dangerEligible:true,hasEnteredCup:true});
        add(3,1,center,floor+h,{dangerEligible:true,hasEnteredCup:true});
        if(!['forward','reverse'].includes(String(options.contactOrder??'')))throw new Error('TIE_ORDER_REQUIRES_FORWARD_OR_REVERSE');
        pattern=`equilateral-three-body-real-contact-tie-enumeration-${String(options.contactOrder)}`;break;}
      case 'contact-grace':tick=44;pair(1,1,floor);for(const item of states){item.bornTick=44;item.dangerEligible=false;}pattern='born-at-tick44-real-contact-qualifies-at-tick45-before-age-grace';break;
      case 'grace':{
        const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+r+80;tick=Number(options.tick??45);
        add(1,1,center,y,{bornTick:Math.max(0,tick-44),dangerEligible:false,hasEnteredCup:true});
        pattern='single-no-contact-body-at-explicit-danger-eligibility-age';geometry={requestedTick:tick,bornTick:states[0].bornTick,expectedAge:tick-states[0].bornTick};break;}
      case 'danger-line':{
        const r=definition(1).radius_du;tick=Number(options.tick??100);const exact=rules.cup.danger_line_y_du-r;
        add(1,1,center,exact,{bornTick:0,dangerEligible:true,hasEnteredCup:true});
        add(2,1,center+60,exact+0.01,{bornTick:0,dangerEligible:true,hasEnteredCup:true});
        pattern='eligible-bodies-straddling-strict-danger-line-boundary';geometry={lineYDu:rules.cup.danger_line_y_du,radiusDu:r,bodyTopsDu:states.map(s=>s.positionDu.y+r),expectedTopDeltasDu:[0,.01]};break;}
      case 'danger-alternate':{
        const r=definition(1).radius_du,line=rules.cup.danger_line_y_du;tick=Number(options.tick??178);dangerTicks=Number(options.dangerTicks??178);
        add(1,1,center-40,line-r+1,{bornTick:0,dangerEligible:true,hasEnteredCup:true,velocityDuPerSecond:{x:0,y:-120}});
        add(2,1,center+40,line-r-2,{bornTick:0,dangerEligible:true,hasEnteredCup:true,velocityDuPerSecond:{x:0,y:240}});
        pattern='two-separated-qualified-real-bodies-with-opposing-vertical-trajectories-across-danger-line';geometry={lineYDu:line,radiusDu:r,initialTopDeltasDu:states.map(s=>s.positionDu.y+r-line),initialDangerTicks:dangerTicks,bodyIds:[1,2]};break;}
      case 'danger-during-shake':{
        const r=definition(1).radius_du,line=rules.cup.danger_line_y_du;tick=Number(options.tick??100);dangerTicks=Number(options.dangerTicks??178);
        add(1,1,center,line-r+3,{bornTick:0,dangerEligible:true,hasEnteredCup:true});
        const activeStartTick=tick-12,shakeTicks=Math.round(rules.shake.duration_seconds*rules.physics.fixed_hz);shake={baseUsed:1,extraGranted:0,extraUsed:0,activeStartTick,cooldownUntilTick:activeStartTick+shakeTicks+Math.round(rules.shake.cooldown_seconds*rules.physics.fixed_hz),guardMembers:[1],guardStableTicks:0,guardReleased:false};
        pattern='qualified-real-body-continuously-over-danger-line-during-active-base-shake';geometry={lineYDu:line,radiusDu:r,bodyTopDu:states[0].positionDu.y+r,activeStartTick,activeUntilTick:activeStartTick+shakeTicks,requestedDangerTicks:dangerTicks};break;}
      case 'entered':{
        const r=definition(1).radius_du,top=rules.cup.inner_top_y_du;tick=Number(options.tick??0);
        add(1,1,center-45,top+r+8,{bornTick:tick,dangerEligible:false,hasEnteredCup:false});
        add(2,1,center+45,top-r-1,{bornTick:tick,dangerEligible:false,hasEnteredCup:false});
        pattern='real-bodies-one-wholly-above-open-rim-and-one-fully-crossed-into-cup';geometry={rimYDu:top,radiusDu:r,bodyIds:[1,2],expectedEntered:[false,true],topClearancesDu:states.map(s=>top-(s.positionDu.y+r))};break;}
      case 'merge-before-danger':{
        const r=definition(1).radius_du,initialOverlapDu=0.1,dy=2*r-initialOverlapDu,midY=rules.cup.danger_line_y_du-definition(2).radius_du-8;
        tick=Number(options.tick??179);dangerTicks=Number(options.dangerTicks??179);
        add(1,1,center,midY-dy/2,{bornTick:0,dangerEligible:true,hasEnteredCup:true,velocityDuPerSecond:{x:0,y:30}});
        add(2,1,center,midY+dy/2,{bornTick:0,dangerEligible:true,hasEnteredCup:true,velocityDuPerSecond:{x:0,y:-30}});
        pattern='qualified-same-level-parent-contact-with-0.1du-overlap-inside-cup-and-real-opposing-velocity-before-180th-danger-step';geometry={parentIds:[1,2],parentRadiusDu:r,initialOverlapDu,initialNoWallPenetration:true,parentTopDeltasDu:states.map(s=>s.positionDu.y+r-rules.cup.danger_line_y_du),initialCenterDistanceDu:dy,relativeClosingSpeedDuPerSecond:60,childRadiusDu:definition(2).radius_du,projectedChildTopDeltaDu:midY+definition(2).radius_du-rules.cup.danger_line_y_du,requestedDangerTicks:dangerTicks};break;}
      case 'merge-danger-inherit':{
        tick=Number(options.tick??80);dangerTicks=Number(options.dangerTicks??0);const r=definition(1).radius_du,y=rules.cup.inner_bottom_y_du+r+150;
        add(1,1,center-r*.94,y,{bornTick:1,dangerEligible:true,hasEnteredCup:true});
        add(2,1,center+r*.94,y,{bornTick:40,dangerEligible:false,hasEnteredCup:true});
        pattern='real-contact-parent-pair-with-distinct-danger-age-and-explicit-eligibility-before-merge';geometry={parentIds:[1,2],parentBornTicks:[1,40],parentEligibility:[true,false],requestedTick:tick,childBornTick:1,childEligibility:true};break;}
      case 'spill-child':{
        tick=Number(options.tick??29);const r=definition(1).radius_du,y=rules.cup.inner_top_y_du+r+20;
        add(1,1,center-r*.94,y,{bornTick:0,dangerEligible:true,hasEnteredCup:true,spillTicks:29});
        add(2,1,center+r*.94,y,{bornTick:0,dangerEligible:true,hasEnteredCup:true,spillTicks:27});
        pattern='real-contact-parents-outside-open-rim-at-spill-boundary-child-inherits-max-counter';geometry={parentIds:[1,2],parentSpillTicks:[29,27],expectedInheritedSpillTicks:29,childRadiusDu:definition(2).radius_du,childBottomClearanceDu:y-definition(2).radius_du-rules.cup.inner_top_y_du};break;}
      case 'terminal-priority':{
        tick=Number(options.tick??179);dangerTicks=Number(options.dangerTicks??179);const r=definition(1).radius_du,y=rules.cup.inner_top_y_du+r+20;
        add(1,1,center,y,{bornTick:0,dangerEligible:true,hasEnteredCup:true,spillTicks:29});
        pattern='single-qualified-entered-body-satisfies-cup-full-and-spill-threshold-on-same-fixed-step';geometry={entityId:1,requestedDangerTicks:dangerTicks,spillTicks:29,bodyTopDu:y+r,bodyBottomDu:y-r,topYDu:rules.cup.inner_top_y_du,dangerLineYDu:rules.cup.danger_line_y_du};break;}
      case 'mochi-milestone':{
        const r=definition(9).radius_du,y=rules.cup.inner_bottom_y_du+r+120;
        add(1,9,center,y,{bornTick:0,dangerEligible:true,hasEnteredCup:true});
        pattern='real-level9-milestone-body-remains-active-and-can-receive-subsequent-player-commands';geometry={entityId:1,level:9,radiusDu:r,positionDu:{x:center,y},initialScore:base.score,terminalReason:null};break;}
      case 'side-escape':{
        const r=definition(1).radius_du;tick=Number(options.tick??100);
        add(1,1,center-rules.cup.top_width_du/2-r-5,rules.cup.inner_bottom_y_du+100,{bornTick:0,dangerEligible:true,hasEnteredCup:true});
        pattern='debug-only-finite-body-injected-beyond-left-finite-wall-for-technical-freeze-not-natural-escape';geometry={entityId:1,radiusDu:r,sideClearanceDu:-5,injectionKind:'debug-fixture-state',naturalPhysicsClaim:false};break;}
      case 'spill-never-entered':{
        const r=definition(1).radius_du;tick=100;add(1,1,center,rules.cup.inner_top_y_du+r+8,{bornTick:0,dangerEligible:false,hasEnteredCup:false});
        pattern='eligible-age-pending-body-above-rim-that-never-entered-cup';geometry={entityId:1,hasEnteredCup:false,spillTicks:0};break;}
      case 'spill-return':{
        const r=definition(1).radius_du;tick=Number(options.tick??29);add(1,1,center,rules.cup.inner_top_y_du+r+2,{velocityDuPerSecond:{x:0,y:-400},bornTick:0,dangerEligible:true,hasEnteredCup:true,spillTicks:29});
        pattern='previously-entered-body-at-29-spill-ticks-returning-across-rim';geometry={entityId:1,spillTicks:29,topYDu:rules.cup.inner_top_y_du};break;}
      case 'danger-reset':{
        const r9=definition(9).radius_du,r8=definition(8).radius_du,y9=rules.cup.inner_bottom_y_du+r9,y8=y9+r9+r8;
        tick=Number(options.tick??179);dangerTicks=Number(options.dangerTicks??179);
        if(!Number.isSafeInteger(tick)||tick<179||!Number.isSafeInteger(dangerTicks)||dangerTicks!==179)throw new Error('DANGER_RESET_FIXTURE_BOUNDARY_INVALID');
        add(1,9,center,y9,{dangerEligible:true,hasEnteredCup:true});add(2,8,center,y8,{dangerEligible:true,hasEnteredCup:true});
        const bodyTop=y8+r8,lineClearance=rules.cup.danger_line_y_du-bodyTop;
        if(lineClearance<=0)throw new Error('DANGER_RESET_GEOMETRY_NOT_SAFE');
        geometry={requestedTick:tick,requestedDangerTicks:dangerTicks,levels:[9,8],supportGapDu:y8-y9-r9-r8,bodyTopDu:bodyTop,dangerLineYDu:rules.cup.danger_line_y_du,dangerClearanceDu:lineClearance,centerXDu:center};
        pattern='config-derived-real-9-8-supported-column-resetting-danger-on-next-step';break;}      case 'danger-supported-continuous':case 'danger-supported-continuous-shortcup':{
        const tickOption=options.tick??0,dangerOption=options.dangerTicks??0;
        if(typeof tickOption!=='number'||typeof dangerOption!=='number'||!Number.isSafeInteger(tickOption)||tickOption<0||!Number.isSafeInteger(dangerOption)||dangerOption<0||dangerOption>179||dangerOption>tickOption)throw new Error('DANGER_SUPPORTED_FIXTURE_TICK_INVALID');
        tick=tickOption;dangerTicks=dangerOption;
        const r9=definition(9).radius_du,r8=definition(8).radius_du,topLevel=fixtureId==='danger-supported-continuous-shortcup'?4:9,rTop=definition(topLevel).radius_du;
        const y9=rules.cup.inner_bottom_y_du+r9,y8=y9+r9+r8,yTop=y8+r8+rTop;
        const wallSlope=(rules.cup.top_width_du-rules.cup.bottom_width_du)/(2*(rules.cup.inner_top_y_du-rules.cup.inner_bottom_y_du));
        const wallMargin=(rules.cup.bottom_width_du/2+Math.abs(wallSlope)*(yTop-rules.cup.inner_bottom_y_du)-rTop)/Math.sqrt(1+wallSlope*wallSlope);
        const endpointPoints=[{x:center-rules.cup.bottom_width_du/2,y:rules.cup.inner_bottom_y_du},{x:center+rules.cup.bottom_width_du/2,y:rules.cup.inner_bottom_y_du},{x:center-rules.cup.top_width_du/2,y:rules.cup.inner_top_y_du},{x:center+rules.cup.top_width_du/2,y:rules.cup.inner_top_y_du}];
        const endpointClearances:number[]=[];for(const c of [{x:center,y:y9,r:r9},{x:center,y:y8,r:r8},{x:center,y:yTop,r:rTop}])for(const p of endpointPoints)endpointClearances.push(Math.hypot(c.x-p.x,c.y-p.y)-c.r);
        const endpointMargin=Math.min(...endpointClearances);
        const dangerClearance=yTop+rTop-rules.cup.danger_line_y_du,topClearance=rules.cup.inner_top_y_du-(yTop+rTop);
        if(wallMargin<=0||yTop+rTop>=rules.cup.inner_top_y_du||yTop+rTop<=rules.cup.danger_line_y_du)throw new Error('DANGER_SUPPORT_GEOMETRY_INVALID');
        if(endpointMargin<=0||dangerClearance<=0||topClearance<=0)throw new Error('DANGER_SUPPORT_ENDPOINT_OR_BOUNDARY_INVALID');
        add(1,9,center,y9,{dangerEligible:true,hasEnteredCup:true});
        add(2,8,center,y8,{dangerEligible:true,hasEnteredCup:true});
        add(3,topLevel,center,yTop,{dangerEligible:true,hasEnteredCup:true});
        geometry={levels:[9,8,topLevel],sideWallClearanceDu:wallMargin,endpointClearanceDu:endpointMargin,dangerClearanceDu:dangerClearance,topClearanceDu:topClearance,lowerSupportGapDu:y8-y9-r9-r8,upperSupportGapDu:yTop-y8-r8-rTop,outerSameLevelGapDu:yTop-y9-2*r9,outerSurfaceGapDu:yTop-y9-r9-rTop,requestedTick:tickOption,requestedDangerTicks:dangerOption};
        pattern=`config-derived-9-8-${topLevel}-real-contact-support-column`;break;}
      case 'danger179':case 'danger180':{
        const r=definition(1).radius_du;tick=fixtureId==='danger179'?179:180;dangerTicks=fixtureId==='danger179'?179:0;
        add(1,1,center,rules.cup.danger_line_y_du+r+Math.max(2,r*.05),{dangerEligible:true,hasEnteredCup:true});pattern=`supplemental-seeded-danger-boundary-${tick}`;break;}
      case 'revive-candidate':{
        const r=definition(1).radius_du,r3=definition(3).radius_du,top=rules.cup.inner_top_y_du,floor=rules.cup.inner_bottom_y_du;
        tick=29;add(1,3,center,floor+r3,{dangerEligible:true,hasEnteredCup:true});
        add(2,1,center,top+r+12,{bornTick:0,dangerEligible:true,hasEnteredCup:true,spillTicks:29});
        pattern='one-safe-supported-item-inside-plus-one-spilling-item-for-local-revive-flow';geometry={safeLevel:3,spilledEntityId:2,spilledSpillTicks:29,topYDu:top};break;}
      case 'spill-threshold':{
        const r=definition(1).radius_du;tick=29;add(1,1,center,rules.cup.inner_top_y_du+r+12,{hasEnteredCup:true,spillTicks:29});pattern='entered-body-one-tick-before-spill-terminal';break;}
      case 'blocked-spawn':{
        const r=definition(1).radius_du;add(1,1,center,rules.cup.spawn_y_du,{hasEnteredCup:false});pattern='real-body-blocking-spawn-center';break;}
      case 'spawn-boundary':pattern='empty-spawn-boundary-command-fixture';break;
      case 'spawn-tangent':{
        const x=options.xDu??rules.cup.center_x_du,r=definition(level).radius_du;
        if(typeof x!=='number'||!Number.isFinite(x))throw new Error('FIXTURE_X_INVALID');
        add(1,level,x+2*r,rules.cup.spawn_y_du);pattern='real-body-exactly-tangent-to-requested-spawn';break;}
      case 'save-cost-220':{
        const count=Number(options.count??220);if(count!==220)throw new Error('SAVE_COST_FIXTURE_REQUIRES_EXACTLY_220');
        const r=definition(1).radius_du,clearanceGapDu=0.5,boundaryClearanceDu=3,dx=2*r+clearanceGapDu,dy=Math.sqrt(3)*r+clearanceGapDu;
        const bottomY=rules.cup.inner_bottom_y_du,topY=rules.cup.inner_top_y_du;
        const leftBottom={x:center-rules.cup.bottom_width_du/2,y:bottomY},leftTop={x:center-rules.cup.top_width_du/2,y:topY};
        const rightBottom={x:center+rules.cup.bottom_width_du/2,y:bottomY},rightTop={x:center+rules.cup.top_width_du/2,y:topY};
        const segmentDistance=(p:{x:number;y:number},a:{x:number;y:number},b:{x:number;y:number})=>{const vx=b.x-a.x,vy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*vx+(p.y-a.y)*vy)/(vx*vx+vy*vy)));return Math.hypot(p.x-a.x-t*vx,p.y-a.y-t*vy);};
        const slope=(rules.cup.top_width_du-rules.cup.bottom_width_du)/(2*(topY-bottomY)),normalScale=Math.sqrt(1+slope*slope);
        const leftInteriorMargin=(p:{x:number;y:number})=>((p.x-leftBottom.x)+slope*(p.y-bottomY))/normalScale;
        const rightInteriorMargin=(p:{x:number;y:number})=>((rightBottom.x-p.x)+slope*(p.y-bottomY))/normalScale;
        const candidates:{x:number;y:number;row:number}[]=[];let row=0;
        for(let y=bottomY+r+boundaryClearanceDu;y<=topY-r-boundaryClearanceDu&&candidates.length<count;y+=dy,row++){
          const offset=row%2?dx/2:0;
          for(let x=center-rules.cup.top_width_du/2+r+boundaryClearanceDu+offset;x<=center+rules.cup.top_width_du/2-r-boundaryClearanceDu;x+=dx){
            const p={x,y};if(leftInteriorMargin(p)<r+boundaryClearanceDu||rightInteriorMargin(p)<r+boundaryClearanceDu)continue;
            if(segmentDistance(p,leftBottom,leftTop)<=r+boundaryClearanceDu||segmentDistance(p,rightBottom,rightTop)<=r+boundaryClearanceDu)continue;
            if(Math.hypot(p.x-leftBottom.x,p.y-leftBottom.y)<=r+boundaryClearanceDu||Math.hypot(p.x-rightBottom.x,p.y-rightBottom.y)<=r+boundaryClearanceDu)continue;
            if(y-bottomY<=r+boundaryClearanceDu||topY-y<=r+boundaryClearanceDu)continue;
            if(candidates.some(q=>(q.x-x)**2+(q.y-y)**2<(2*r+0.5)**2))continue;
            candidates.push({x,y,row});if(candidates.length===count)break;
          }
        }
        if(candidates.length!==count)throw new Error(`SAVE_COST_FIXTURE_PACKING_FAILED:${candidates.length}/${count}`);
        for(const [i,p] of candidates.entries())add(i+1,1,p.x,p.y,{velocityDuPerSecond:{x:((p.row%3)-1)*0.25,y:0},hasEnteredCup:true,dangerEligible:false});
        const minPairDistance=Math.min(...candidates.reduce((all,p,i)=>all.concat(candidates.slice(i+1).map(q=>Math.hypot(p.x-q.x,p.y-q.y))),[] as number[]));
        const minInteriorSideMargin=Math.min(...candidates.reduce((all,p)=>all.concat([leftInteriorMargin(p),rightInteriorMargin(p)]),[] as number[]));
        const minEndpointClearance=Math.min(...candidates.reduce((all,p)=>all.concat([leftBottom,rightBottom,leftTop,rightTop].map(e=>Math.hypot(p.x-e.x,p.y-e.y)-r)),[] as number[]));
        const minWallClearance=Math.min(...candidates.reduce((all,p)=>all.concat([segmentDistance(p,leftBottom,leftTop),segmentDistance(p,rightBottom,rightTop),p.y-bottomY,topY-p.y].map(d=>d-r)),[] as number[]));
        if(minPairDistance<2*r||minWallClearance<boundaryClearanceDu||minInteriorSideMargin<r+boundaryClearanceDu||minEndpointClearance<boundaryClearanceDu)throw new Error('SAVE_COST_FIXTURE_GEOMETRY_INVALID');
        pattern='220-config-derived-level1-dynamic-bodies-nonoverlap-finite-cup-interior-and-endpoint-clearance';geometry={count:candidates.length,radiusDu:r,clearanceGapDu,boundaryClearanceDu,minPairDistanceDu:minPairDistance,minWallClearanceDu:minWallClearance,minInteriorSideMarginDu:minInteriorSideMargin,minEndpointClearanceDu:minEndpointClearance,gridSpacingDu:{x:dx,y:dy},allCentersInsideFiniteCup:true};break;}
      case 'guard-half':{
        const layout=Number(options.layout??1);if(![1,2,3].includes(layout))throw new Error('GUARD_HALF_LAYOUT_INVALID');
        const rows:Array<[number,number,number]>=layout===1?[[4,270,406],[1,330,382],[2,376,388],[3,436,396],[1,500,382]]
          :layout===2?[[1,340,382],[1,376,382],[2,358,424],[3,440,396],[1,500,382]]
          :[[3,257,396],[2,375,388],[1,330,382],[1,420,382],[4,480,406]];
        for(const [n,x,y] of rows){ensureInterior(x,y,definition(n).radius_du,3);add(states.length+1,n,x,y,{dangerEligible:false,hasEnteredCup:true});}
        pattern=`half-cup-mixed-layout-${layout}`;geometry={layout,bodyIds:states.map(s=>s.entityId),levels:rows.map(r=>r[0])};break;}
      case 'guard-near-full':{
        const put=(n:number,x:number,y:number,entered=true)=>{const r=definition(n).radius_du;if(entered)ensureInterior(x,y,r,2);else ensureInterior(x,y,0,2);add(states.length+1,n,x,y,{dangerEligible:true,hasEnteredCup:true});};
        for(const x of [255,335,415,495])put(2,x,387);
        for(const x of [305,375,445])put(3,x,441);
        for(const x of [330,420])put(4,x,513);
        put(5,375,608);put(6,375,731);put(7,375,888);
        // Centre still inside the finite rim while the top edge protrudes above it.
        const protrudeEntityId=states.length+1;put(1,505,985,false);
        // 1 DU overlap between two level-1 bodies: the merge child must inherit this guard window.
        put(1,520,950);put(1,555,950);
        pattern='near-full-mixed-radius-pyramid-with-rim-protrusion-and-same-level-merge-pair';
        geometry={rimYDu:rules.cup.inner_top_y_du,protrudeEntityId,mergePairIds:[protrudeEntityId+1,protrudeEntityId+2],bodyCount:states.length};break;}
      default:throw new Error(`FIXTURE_NOT_IMPLEMENTED:${fixtureId}`);
    }
    const next={...base,state:'PAUSED' as const,tick,dangerTicks,shake,ingredients:states,nextEntityId:states.length+1,
      maxLevel:Math.max(1,...states.map(s=>s.level)) as Level,terminalReason:null,settleStartedTick:null,
      lastDropTick:null,dropIndex:0,rng:{...base.rng,drawCount:2},checksum:''};
    return {snapshot:SaveCodec.sealSnapshot(next),spec:{fixtureId,pattern,level,options:{...options},tick,dangerTicks,ingredients:states,geometry,configRulesHash:AppRuntime.configRulesHash}};
  }
  private recordFrame(dt:number,steps:number,before:number,cost:number,tick:number):void{if(this.probeMode()==='off')return;const collectorStart=performance.now();const wall=Date.now();const row:any={renderDt:dt,wallClock:wall,wallClockIntervalMs:this.priorFrameWall?wall-this.priorFrameWall:0,stepsThisFrame:steps,logicalTick:tick,engineTick:tick,
      adapterStep:this.adapter?.stepCount??0,physicsMs:this.framePhysicsMs,logicMs:this.frameLogicMs,presentationMs:this.lastPresentationMs,probeMs:0,collectorMs:0,updateMs:cost,entities:this.adapter?.entityCount??0,contacts:this.adapter?.contactCount??0,saveMs:this.timingSaveMs,pauseReasons:Array.from(this.pauseOwners),ringOverflow:this.frames.overflowCount,screen:this.screen,hidden:HostLifecycleCoordinator.snapshot().backgrounded};this.priorFrameWall=wall;
    const record=this.frames.append(row);row.seq=record.seq;row.probeMs=performance.now()-collectorStart;row.collectorMs=row.probeMs;}
  private recordPressureStep(events:readonly DomainEvent[]):void{
    if(!this.pressureStepTraceEnabled||!this.engine||!AppRuntime.rules)return;
    const snap=this.engine.snapshot(),segments=this.adapter?.cupSegments??[];
    const mapper=AppRuntime.mapper!,linearSlopDu=mapper.box2DMetersToDu(0.008),polygonSkinDu=mapper.box2DMetersToDu(0.016);
    const solverResidualAllowanceDu=Math.max(0,3*linearSlopDu-polygonSkinDu),persistenceTicks=Math.max(1,Math.round((AppRuntime.rules as unknown as {danger:{spill_grace_seconds:number}}).danger.spill_grace_seconds*AppRuntime.rules.physics.fixed_hz));
    let minSignedShape=Infinity,minSweep=Infinity,allFinite=true,fullyEscaped=false,finiteWallCrossing=false;const violations:string[]=[],entities:number[][]=[],geometry:any[]=[],penetrationCounts=new Map<string,number>();
    const walls=segments.map(s=>({a:s.innerStart,b:s.innerEnd,outward:s.outward,thickness:s.thicknessDu,kind:s.kind}));
    const current=new Map<number,PointDu>();
    for(const item of snap.ingredients){
      const def=AppRuntime.rules.ingredients.find(x=>x.level===item.level),radius=def?.radius_du??NaN,p={...item.positionDu},previous=this.pressurePreviousPositions.get(item.entityId);
      current.set(item.entityId,p);const finite=[p.x,p.y,item.velocityDuPerSecond.x,item.velocityDuPerSecond.y,item.angleRadians,item.angularVelocity,radius].every(Number.isFinite);allFinite&&=finite;
      if(!finite){violations.push(`non-finite:${item.entityId}`);entities.push([item.entityId,item.level,p.x,p.y,item.velocityDuPerSecond.x,item.velocityDuPerSecond.y,radius]);continue;}
      const wallRows=walls.map(w=>{const signedShapeClearanceDu=circleBoxClearance(p,w.a,w.b,w.outward,w.thickness,radius),centerOutwardDu=(p.x-w.a.x)*w.outward.x+(p.y-w.a.y)*w.outward.y;
        const length=Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y),alongSegmentDu=length===0?NaN:((p.x-w.a.x)*(w.b.x-w.a.x)+(p.y-w.a.y)*(w.b.y-w.a.y))/length;
        const key=`${item.entityId}:${w.kind}`,classification=classifyWallPenetration(signedShapeClearanceDu,solverResidualAllowanceDu,this.pressurePenetrationTicks.get(key)??0,persistenceTicks);
        const {penetrationDepthDu,consecutiveTicks}=classification;
        if(consecutiveTicks)this.pressurePenetrationTicks.set(key,consecutiveTicks);else this.pressurePenetrationTicks.delete(key);
        penetrationCounts.set(key,consecutiveTicks);
        if(classification.persistent)violations.push(`persistent-wall-penetration:${item.entityId}:${w.kind}`);
        if(centerOutwardDu>radius)violations.push(`body-center-entered-wall:${item.entityId}:${w.kind}`);
        if(previous&&crossesFiniteCupWall(previous,p,w.a,w.b,w.outward,w.thickness,radius)){finiteWallCrossing=true;violations.push(`finite-wall-crossing:${item.entityId}:${w.kind}`);}
        const endpointMarginDu=Math.min(Math.hypot(p.x-w.a.x,p.y-w.a.y),Math.hypot(p.x-w.b.x,p.y-w.b.y))-radius;
        const completeEscape=centerOutwardDu>w.thickness+radius&&alongSegmentDu>=-w.thickness/2-radius&&alongSegmentDu<=length+w.thickness/2+radius;
        fullyEscaped||=completeEscape;
        if(completeEscape)violations.push(`complete-wall-escape:${item.entityId}:${w.kind}`);
        return{kind:w.kind,signedShapeClearanceDu,penetrationDepthDu,solverResidualAllowanceDu,consecutivePenetratingTicks:consecutiveTicks,
          centerOutwardDu,alongSegmentDu,endpointMarginDu,thicknessDu:w.thickness,completeEscape};});
      const clearance=Math.min(...wallRows.map(w=>w.signedShapeClearanceDu));minSignedShape=Math.min(minSignedShape,clearance);let entitySweep=Infinity;
      if(previous)for(const w of walls){const sweep=segmentDistance(previous,p,w.a,w.b)-radius;entitySweep=Math.min(entitySweep,sweep);minSweep=Math.min(minSweep,sweep);}
      geometry.push({entityId:item.entityId,level:item.level,walls:wallRows,conservativeSweptClearanceDu:entitySweep,conservativeSweepIntersection:entitySweep<0});
      entities.push([item.entityId,item.level,p.x,p.y,item.velocityDuPerSecond.x,item.velocityDuPerSecond.y,radius]);
    }
    this.pressurePreviousPositions=current;const legacyToleranceDu=0.75;
    this.pressureStepTrace.append({logicalTick:snap.tick,adapterStep:this.adapter?.stepCount??0,entityCount:entities.length,allFinite,
      minActualShapeClearanceDu:minSignedShape,legacy075Exceeded:minSignedShape < -legacyToleranceDu,legacyToleranceDu,
      backendContact:{sourcePackage:'@cocos/box2d@1.0.2',linearSlopMeters:0.008,linearSlopDu,polygonSkinMeters:0.016,polygonSkinDu,
        positionSolverMinSeparationLimitSlop:3,solverResidualAllowanceDu,persistenceTicks,persistenceSeconds:persistenceTicks/AppRuntime.rules.physics.fixed_hz},
      persistentPenetrationCounts:Array.from(penetrationCounts.entries()).reduce((result,[key,value])=>{result[key]=value;return result;},{} as Record<string,number>),completeWallEscape:fullyEscaped,finiteWallCrossing,
      conservativeSweptCenterlineDistanceMinusRadiusDu:minSweep,geometry,
      actualContacts:this.adapter?.getContacts().map(c=>({...c}))??[],tickEvents:events.map(event=>({...event})),violations});
    if(!allFinite||violations.length){this.clock?.pause();this.pauseOwners.add('TECHNICAL_ERROR');this.engine.pause('TECHNICAL_ERROR');this.screen='PAUSED';this.notice=`压力轨迹首次几何异常，已冻结于tick ${snap.tick}`;this.render();}
  }
  private advanceRunTick():boolean{const events=this.engine?.advanceOneTick()??[];if(this.engine){this.readContactFeedback();this.framePhysicsMs+=this.engine.lastPhysicsMs;this.frameLogicMs+=this.engine.lastLogicMs;if(this.engine.phase==='SETTLING'||this.engine.spillPending)this.clock?.pause();this.recordPressureStep(events);if(this.engine.lastTickFault){this.clock?.pause();this.pauseOwners.add('TECHNICAL_ERROR');this.cancelPointer();this.screen='ERROR';const rollbackFailed=this.engine.lastTickFault.includes('|ROLLBACK:');this.notice=rollbackFailed?'本局恢复未完成，原存档保持不变。错误编号 PHYSICS_ROLLBACK_FAILED':'本局遇到问题，已恢复到上一个完整物理步。错误编号 PHYSICS_TICK_ROLLED_BACK';if(rollbackFailed)this.saveDirty=false;else{this.saveDirty=true;void this.commitCheckpoint(true);}this.frames.append({kind:'technical-fault',code:rollbackFailed?'PHYSICS_ROLLBACK_FAILED':'PHYSICS_TICK_ROLLED_BACK',tick:this.engine.tick});this.render();return false;}
      if(this.dangerStepTraceEnabled){const snap=this.engine.snapshot();const dangerBodies=snap.ingredients.filter(i=>i.dangerEligible&&i.positionDu.y+(AppRuntime.rules!.ingredients.find(v=>v.level===i.level)?.radius_du??0)>AppRuntime.rules!.cup.danger_line_y_du).map(i=>({entityId:i.entityId,level:i.level,topY:i.positionDu.y+(AppRuntime.rules!.ingredients.find(v=>v.level===i.level)?.radius_du??0),eligible:i.dangerEligible}));this.dangerStepTrace.append({logicalTick:snap.tick,adapterStep:this.adapter?.stepCount??0,dangerTicks:snap.dangerTicks,phase:snap.state,terminalReason:snap.terminalReason,runEnded:events.filter(e=>e.kind==='RunEnded').map(e=>({eventId:e.eventId,reason:(e as any).reason,tick:e.tick})),dangerBodies,ingredients:snap.ingredients.map(i=>({entityId:i.entityId,level:i.level,x:i.positionDu.x,y:i.positionDu.y,vx:i.velocityDuPerSecond.x,vy:i.velocityDuPerSecond.y,eligible:i.dangerEligible,sleeping:i.sleeping})),contactCount:this.adapter?.contactCount??0,contactBeginEvents:this.adapter?.contactBeginEvents??0,physicsMs:this.engine.lastPhysicsMs,logicMs:this.engine.lastLogicMs});}}
    if(this.startupTraceId!==this.firstTickTraceId&&this.engine){this.firstTickTraceId=this.startupTraceId;AppRuntime.startup.stage('FIRST_TICK','ok',{code:`tick:${this.engine.tick}`},this.ownerEpoch,this.startupTraceId);}
    this.lastEvents.push(...events);return true;}
  private publishDiagnostics():void{const w=globalThis as any;w.__P1B_DIAGNOSTICS__={identity:()=>({buildId:AppRuntime.buildId,attemptId:this.diagnosticAttemptId??new URLSearchParams(location.search).get('attemptId'),probeVersion:'p1b-probe-v3',sceneId:this.sceneId,cocos:'3.8.8',box2d:'1.0.2',ptm:AppRuntime.mapper?.cocosPtmRatio,autoSimulation:false,configRulesHash:AppRuntime.configRulesHash,worldId:this.worldId}),snapshot:()=>this.engine?.snapshot()??null,
      readFrames:(after=0,limit=256)=>this.frames.page(after,limit).records.map(row=>({seq:row.seq,...row.value})),
      readCommands:(after=0,limit=256)=>this.commands.page(after,limit).records.map(row=>({seq:row.seq,command:row.value})),
      readEvents:(after=0,limit=256)=>this.events.page(after,limit).records.map(row=>({seq:row.seq,event:row.value})),
      readFramePage:(cursor=0,limit=256)=>{const p=this.frames.page(cursor,limit);return {...p,records:p.records.map(row=>({seq:row.seq,...row.value}))};},
      readCommandPage:(cursor=0,limit=256)=>{const p=this.commands.page(cursor,limit);return {...p,records:p.records.map(row=>({seq:row.seq,command:row.value}))};},
      readEventPage:(cursor=0,limit=256)=>{const p=this.events.page(cursor,limit);return {...p,records:p.records.map(row=>({seq:row.seq,event:row.value}))};},
      readDangerStepPage:(cursor=0,limit=256)=>{const p=this.dangerStepTrace.page(cursor,limit);return {...p,records:p.records.map(row=>({seq:row.seq,...row.value}))};},
      readPressureStepPage:(cursor=0,limit=128)=>{const p=this.pressureStepTrace.page(cursor,limit);return {...p,records:p.records.map(row=>({seq:row.seq,...row.value}))};},
      readFixtureImpulseProbe:()=>this.adapter?.readFixtureImpulseProbe()??[],
      readFixtureMergeProbe:()=>this.adapter?.readFixtureMergeProbe()??[],
      readFixtureWallProbe:()=>this.adapter?.readFixtureWallProbe()??[],
      readFixtureWallGeometry:()=>this.adapter?.readFixtureWallGeometry()??[],
      readLifecycle:()=>HostLifecycleCoordinator.snapshot(),status:()=>({screen:this.screen,phase:this.engine?.phase??'MENU',paused:!!this.clock?.paused,pauseReasons:Array.from(this.pauseOwners),stepCount:this.adapter?.stepCount??0,clockTick:this.clock?.tick??0,baseTick:this.baseTick,tick:this.engine?.tick??0,lastCommandOutcome:this.engine?.currentOutcome??null,lastTickFault:this.engine?.lastTickFault??null,contactCount:this.adapter?.contactCount??0,contactBeginEvents:this.adapter?.contactBeginEvents??0,contactEndEvents:this.adapter?.contactEndEvents??0,contactEnumeration:this.adapter?.fixtureContactEnumeration??null,listenerCount:this.adapter?.listenerCount??0,worldId:this.worldId,notice:this.notice,saveRevision:this.bundleRevision,saveMode:this.debugMode?'attempt-scoped-debug':this.persistent?'persistent':'memory-only'}),
      enqueue:(command:RunCommand)=>this.engine?.dispatch({command,ownerEpoch:this.engine.snapshot().epoch})??{ok:false,error:{code:'NO_RUN',message:'no active run',retryable:false}},verifyResumeTransitions:()=>HostLifecycleCoordinator.verifyResumeTransitionsForTests(),
      replayLastConsumedMerge:()=>{if(!this.debugMode||this.lastConsumedDomainEvent?.kind!=='MergeCommitted')throw new Error('SEALED_MERGE_EVENT_REQUIRED');const event=this.lastConsumedDomainEvent,before={eventSeq:this.events.latestSeq,score:this.engine?.snapshot().score,saveRevision:this.bundleRevision,saveDirty:this.saveDirty};this.lastEvents.push(event);this.processEvents();return{eventId:event.eventId,before,after:{eventSeq:this.events.latestSeq,score:this.engine?.snapshot().score,saveRevision:this.bundleRevision,saveDirty:this.saveDirty}};}};
    w.__P1B_FIXTURES__={version:'p1b-fixture-v13',supported:['empty','shake-empty','shake-sample','initial-preview','control-pump','control-preempt','clock-restore','restart-confirm','score-replay','five-substeps','uuid','view-only','settlement-retry','shake-two','shake-child','shake-rapid','shake-cooldown','shake-drop','shake-pause','shake-mass','shake-sleep','create-fault','commit-fault','stale-contact','roundtrip','cleanup20','level-pairs','level-pair','three','four','mixed-level','max-level','wall-projection','next-generation','merge-wall-impact','multi-contact','multi-pair','tie-order','persistent','inheritance','weighted-state','neighbor-overlap','angular-unit','linear-limit','contact-grace','grace','danger-line','danger-supported-continuous','danger-supported-continuous-shortcup','danger-reset','danger-alternate','danger-during-shake','entered','merge-before-danger','merge-danger-inherit','spill-child','terminal-priority','side-escape','mochi-milestone','danger179','danger180','spill-never-entered','spill-return','spill-threshold','revive-candidate','blocked-spawn','spawn-boundary','spawn-tangent','save-cost-220','guard-half','guard-near-full'],start:async({attemptId,seed=1,fixtureId='empty',storageNamespace,fixtureOptions={}}:{attemptId:string;seed?:number;fixtureId?:string;storageNamespace?:string;fixtureOptions?:Record<string,unknown>})=>{
      if(!attemptId||!/^[A-Za-z0-9._-]+$/.test(attemptId))throw new Error('valid attemptId required');
      if(!w.__P1B_FIXTURES__.supported.includes(fixtureId))throw new Error(`FIXTURE_NOT_IMPLEMENTED:${fixtureId}`);
      const namespace=storageNamespace??`attempt-${attemptId}`;if(namespace!==`attempt-${attemptId}`)throw new Error('debug storage namespace must be attempt scoped');
      if(!Number.isSafeInteger(seed)||seed<=0||seed>0xffffffff)throw new Error('seed must be uint32 nonzero');
      this.debugLease?.();this.debugLease=null;this.debugRepo=new LocalSaveRepository(namespace);this.debugNamespace=namespace;
      const lease=await this.debugRepo.acquireWriteLease();if(!lease.ok||lease.data.mode!=='persistent'){this.debugRepo=null;this.debugNamespace=null;throw new Error(`DEBUG_LEASE_UNAVAILABLE:${lease.ok?'memory-only':lease.error.code}`);}
      this.debugLease=lease.data.release;this.debugMode=true;this.diagnosticAttemptId=attemptId;await this.startNew(true,seed,attemptId);
      if(!this.engine||!this.adapter)throw new Error('FIXTURE_START_DID_NOT_CREATE_OWNER');
      const base=this.engine.snapshot(),created=this.makeFixtureSnapshot(base,fixtureId,fixtureOptions);
      this.clock?.pause();this.engine.dispose();const runId=created.snapshot.runId,adapter=this.createWorld();
      if(['shake-sample','shake-mass','shake-child','shake-sleep','shake-pause','guard-half','guard-near-full'].includes(fixtureId))adapter.enableFixtureImpulseProbe();
      if(['inheritance','weighted-state','neighbor-overlap','linear-limit','merge-danger-inherit','spill-child','score-replay','five-substeps','uuid','wall-projection'].includes(fixtureId))adapter.enableFixtureMergeProbe();
      if(fixtureId==='wall-projection')adapter.enableFixtureWallProbe();
      if(fixtureId==='tie-order')adapter.setContactEnumerationReversedForFixture(fixtureOptions.contactOrder==='reverse');
      this.adapter=adapter;this.engine=new RunEngine(adapter,AppRuntime.rules!,runId,seed,created.snapshot,this.reviveOptions());this.engine.setTimingDiagnostics(this.probeMode()!=='off');this.baseTick=created.snapshot.tick;
      if(fixtureId==='create-fault')adapter.setFixtureMergeFaultOnce('create-child-once');
      if(fixtureId==='commit-fault')adapter.setFixtureMergeFaultOnce('second-commit-once');
      this.clock=new FixedClock(AppRuntime.rules!.physics.fixed_hz,AppRuntime.rules!.physics.max_catchup_steps,()=>this.advanceRunTick());this.clock.pause();
      this.pauseOwners.clear();const host=HostLifecycleCoordinator.snapshot();if(host.resumeRequired)this.pauseOwners.add('RESUME_REQUIRED');if(host.backgrounded)this.pauseOwners.add('HOST_HIDDEN');
      if(host.backgrounded)this.engine.pause('HOST_HIDDEN');else if(host.resumeRequired)this.engine.pause('RESUME_REQUIRED');
      this.bundle={...this.bundle,run:created.snapshot};this.lastSaveTick=created.snapshot.tick;this.screen='PAUSED';this.render();
      this.dangerStepTrace.clear();this.dangerStepTraceEnabled=this.probeMode()==='full'&&['danger-supported-continuous','danger-supported-continuous-shortcup','danger-reset','danger-alternate','danger-during-shake','entered','merge-before-danger','merge-danger-inherit','grace','danger-line','spill-never-entered','spill-return','spill-child','terminal-priority'].includes(fixtureId);
      this.pressureStepTrace.clear();this.pressureStepTraceEnabled=this.probeMode()==='full'&&(fixtureId==='save-cost-220'||fixtureId==='merge-wall-impact'||fixtureId==='wall-projection'||fixtureId==='side-escape');this.pressurePreviousPositions=new Map(created.snapshot.ingredients.map(i=>[i.entityId,{...i.positionDu}]));this.pressurePenetrationTicks.clear();
      const snapshot=this.engine.snapshot();const fixtureBundle:LocalSaveBundle={...this.bundle,profile:{...this.bundle.profile,activeRunId:snapshot.runId},run:snapshot,lastResult:null};
      const fixtureCommit=await this.debugRepo.commitBundle(0,null,fixtureBundle);if(!fixtureCommit.ok)throw new Error(`DEBUG_FIXTURE_INITIAL_SAVE_FAILED:${fixtureCommit.error.message}`);
      this.bundleRevision=fixtureCommit.data.revision;const fixtureHash=sha256Utf8(SaveCodec.canonicalJson({seed,namespace,spec:created.spec,version:'p1b-fixture-v13'}));
      return {attemptId,fixtureId,seed,namespace,fixtureHash,fixtureSpec:created.spec,buildId:AppRuntime.buildId,debugRevision:fixtureCommit.data.revision,owner:{sceneLifetimeId:this.sceneId,runId:snapshot.runId,epoch:snapshot.epoch,worldId:this.worldId},
        status:'started-paused',storageMode:'attempt-scoped-debug-repository',snapshot};
    },enqueue:(command:RunCommand)=>w.__P1B_DIAGNOSTICS__.enqueue(command),injectFault:({point}:{point:string})=>{if(!this.debugRepo)throw new Error('DEBUG_FIXTURE_NOT_STARTED');this.debugRepo.injectFaultOnce(point);},
      injectActiveFault:({point}:{point:string})=>{this.repo.injectFaultOnce(point);},
      readActiveBundle:async()=>this.repo.readBundle(),
      injectRenderFault:({count=1}:{count?:number}={})=>{this.debugRenderFaults=count;},
      readDebugBundle:async()=>{if(!this.debugRepo)throw new Error('DEBUG_FIXTURE_NOT_STARTED');return this.debugRepo.readBundle();},
      commitDebugBundle:async({expectedRevision,expectedRunId,next}:{expectedRevision:number;expectedRunId:string|null;next:LocalSaveBundle})=>{if(!this.debugRepo)throw new Error('DEBUG_FIXTURE_NOT_STARTED');return this.debugRepo.commitBundle(expectedRevision,expectedRunId,next);},
      rebuildOwnedWorld:()=>{
        if(!this.debugMode||!this.engine||!this.adapter||!this.clock)throw new Error('DEBUG_REBUILD_OWNER_REQUIRED');
        const prior=this.engine.snapshot(),oldAdapter=this.adapter,oldWorldId=this.worldId;
        this.clock.pause();this.engine.dispose();
        const staleAfterDispose=oldAdapter.replayStaleContactCallbacksForTest();
        const adapter=this.createWorld();this.adapter=adapter;
        this.engine=new RunEngine(adapter,AppRuntime.rules!,prior.runId,prior.rng.state,prior,this.reviveOptions());this.engine.setTimingDiagnostics(this.probeMode()!=='off');
        this.baseTick=prior.tick;this.clock=new FixedClock(AppRuntime.rules!.physics.fixed_hz,AppRuntime.rules!.physics.max_catchup_steps,()=>this.advanceRunTick());this.clock.pause();
        this.pauseOwners=new Set(['MANUAL']);this.engine.pause('MANUAL');this.screen='PAUSED';this.bundle={...this.bundle,run:this.engine.snapshot()};this.render();
        return {oldWorldId,newWorldId:this.worldId,oldRunId:prior.runId,staleAfterDispose,restored:this.engine.snapshot(),status:w.__P1B_DIAGNOSTICS__.status()};
      },
      stop:()=>{this.cancelPointer();this.dangerStepTraceEnabled=false;this.pressureStepTraceEnabled=false;this.pressurePreviousPositions.clear();this.pressurePenetrationTicks.clear();this.clock?.pause();this.engine?.pause('TECHNICAL_ERROR');this.debugLease?.();this.debugLease=null;this.debugRepo=null;this.debugNamespace=null;this.debugMode=false;}};
  }
  private probeMode():'off'|'summary'|'full'{return this.probeSetting;}
  private levelName(level:Level):string{return AppRuntime.rules!.ingredients.find(i=>i.level===level)?.name??`等级${level}`;}
  private makeUuid():string{const c=globalThis.crypto;if(c?.randomUUID)return c.randomUUID();const bytes=new Uint8Array(16);if(c?.getRandomValues)c.getRandomValues(bytes);else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256);bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const h=Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;}
  // Run IDs and initial gameplay seeds are local identities, never account or authentication tokens.
  private seed():number{const a=new Uint32Array(1);if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(a);else a[0]=Math.floor(Math.random()*0x100000000);return a[0]||1;}
  private enterTechnicalError(message:string):void{this.clock?.pause();this.engine?.pause('TECHNICAL_ERROR');this.pauseOwners.add('TECHNICAL_ERROR');this.screen='ERROR';this.notice=`物理/运行错误已冻结现场：${message}`;void this.commitCheckpoint(true);this.render();}
}
