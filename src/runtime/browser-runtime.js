(function attachBrowserRuntime(root) {
  "use strict";

  function createBrowserRuntime(dependencies) {
    const requiredDependencies = [
      "$", "defaultProject", "DEFAULT_PRINT_FONT", "normalizePrintFontName", "state",
      "isDesktopUI", "ensureProjectData", "setLastRunError", "clamp", "makeCanvas",
      "parseSpriteRef", "previewSound", "playMusicEntry", "pauseRuntimeMusicPlayback",
      "resumeRuntimeMusicPlayback", "currentMusicSuppressedSignatures",
      "resolveAnimatedTileFolderIndex", "LUA_RUNTIME_HELPERS", "getPrimaryCodeFileIndex",
      "getMainCodeFileIndex", "extractInspectorCodeOverridesFromSource",
      "updateRuntimeLayoutSaveState", "replaceLuaCallArgumentsInLine",
      "replaceLuaCallArgumentInLine", "replaceProjectSourceLine", "goToCodeLocation",
      "getProjectLua", "codeFilesForRuntimeSearch", "escapeRegExp", "splitLuaLineComment",
      "goToCodeLine", "openRuntimeVarsForInspectorSelection", "mapResolvedLuaLine",
      "refreshRuntimeVarsPanel", "runtimeVarsPanelHasFocusedEditor", "runtimeVars",
      "isEmojiLike", "isSpriteIndexLike", "isImageLike", "toast", "escapeHtml"
    ];
    const missing = requiredDependencies.filter(name => dependencies == null || dependencies[name] == null);
    if (missing.length) throw new TypeError(`Browser runtime dependencies missing: ${missing.join(", ")}`);
    const {
      $,
      defaultProject,
      DEFAULT_PRINT_FONT,
      normalizePrintFontName,
      state,
      isDesktopUI,
      ensureProjectData,
      setLastRunError,
      clamp,
      makeCanvas,
      parseSpriteRef,
      previewSound,
      playMusicEntry,
      pauseRuntimeMusicPlayback,
      resumeRuntimeMusicPlayback,
      currentMusicSuppressedSignatures,
      resolveAnimatedTileFolderIndex,
      LUA_RUNTIME_HELPERS,
      getPrimaryCodeFileIndex,
      getMainCodeFileIndex,
      extractInspectorCodeOverridesFromSource,
      updateRuntimeLayoutSaveState,
      replaceLuaCallArgumentsInLine,
      replaceLuaCallArgumentInLine,
      replaceProjectSourceLine,
      goToCodeLocation,
      getProjectLua,
      codeFilesForRuntimeSearch,
      escapeRegExp,
      splitLuaLineComment,
      goToCodeLine,
      openRuntimeVarsForInspectorSelection,
      mapResolvedLuaLine,
      refreshRuntimeVarsPanel,
      runtimeVarsPanelHasFocusedEditor,
      isEmojiLike,
      isSpriteIndexLike,
      isImageLike,
      toast,
      escapeHtml
    } = dependencies;
    const runtimeVars = dependencies.runtimeVars;

  const RESOLUTION_PRESETS={
    normal:{w:480,h:270},
    hd_2x:{w:960,h:540},
    hd_3x:{w:1440,h:810},
    hd_4x:{w:1920,h:1080},
    mobile_fullscreen:{w:270,h:480}
  };
  const canvas=$("screen"), stage=canvas.parentElement, ctx=canvas.getContext('2d'); let GAME_W=RESOLUTION_PRESETS.normal.w, GAME_H=RESOLUTION_PRESETS.normal.h; ctx.imageSmoothingEnabled=false; const assets={}, spriteCache=new Map(), tileCache=new Map(); let projectRef=defaultProject(), L=null, lastCode="", pendingCode="", rebuildTimer=0, builtOk=false, runtimeActivityClock=0; const runtimeActivity=new Map(), runtimeSnapshots=new Map();
  const profilerStats=new Map(); let profilerStack=[], profilerEnabled=false, profilerPanelOpen=false;
  const runtimeFrameSamples=[]; let lastRuntimeFrameAt=0;
  let hasStarted=false, pendingRunMode='load', runtimeActive=false, runtimePaused=false;
  const dialogKeyboardInput=document.createElement('input');
  dialogKeyboardInput.type='text';
  dialogKeyboardInput.autocomplete='off';
  dialogKeyboardInput.spellcheck=false;
  dialogKeyboardInput.autocapitalize='none';
  dialogKeyboardInput.style.position='fixed';
  dialogKeyboardInput.style.left='-9999px';
  dialogKeyboardInput.style.top='-9999px';
  dialogKeyboardInput.style.width='1px';
  dialogKeyboardInput.style.height='1px';
  dialogKeyboardInput.style.opacity='0';
  dialogKeyboardInput.style.pointerEvents='none';
  document.body.appendChild(dialogKeyboardInput);
  const input={btn:Array(12).fill(0),btnp:Array(12).fill(0),btnPrev:Array(12).fill(0),btnFace:[0,0,0,0],btnDpad:[0,0,0,0],btnSystem:[0,0,0,0],btnGamepad:Array(12).fill(0),touchJoy:[{x:0,y:0,down:false},{x:0,y:0,down:false}],gamepadJoy:[{x:0,y:0,down:false},{x:0,y:0,down:false}],joy:[{x:0,y:0,down:false},{x:0,y:0,down:false}],mouse:{x:0,y:0,buttons:0,pressed:0,released:0,down:false,pointers:new Map()}}; canvas.width=GAME_W; canvas.height=GAME_H;
  const keyDown=new Set(), keyPressed=new Set();
  const UI_BOX_KINDS=['message','confirm','entry'];
  const uiBoxDefaultStyle={x:null,y:null,w:260,h:null,bg:'#fff7e8',border:'#6f3d20',text:'#352012',title:'#8a1c1c',button:'#f0d7a2',buttonText:'#352012',inputBg:'#fffaf1',inputText:'#352012'};
  const makeUiBoxStyles=()=>Object.fromEntries(UI_BOX_KINDS.map(kind=>[kind,{...uiBoxDefaultStyle}]));
  let uiBoxStyles=makeUiBoxStyles();
  const dialogState={active:null,results:new Map(),caretBlinkAt:0};
  const BUTTON_ALIASES={up:0,u:0,down:1,d:1,left:2,l:2,right:3,r:3,a:4,b:5,x:6,y:7,leftshoulder:8,lb:8,l1:8,rightshoulder:9,rb:9,r1:9,select:10,back:10,start:11};
  const persistPrefix=()=>`trycode_runtime_save:${state.currentProjectName||'project'}:`;
  const saveData=(key,values)=>{ const k=String(key??'').trim(); if(!k||values==null||typeof values!=='object') return false; try{ localStorage.setItem(persistPrefix()+k, JSON.stringify(values)); return true; }catch(_){ return false; } };
  const loadData=key=>{ const k=String(key??'').trim(); if(!k) return null; try{ const raw=localStorage.getItem(persistPrefix()+k); if(raw==null) return null; const parsed=JSON.parse(raw); return (parsed&&typeof parsed==='object')?parsed:null; }catch(_){ return null; } };
  const normalizeButtonIndex=value=>{ if(typeof value==='number'&&Number.isFinite(value)){ const i=value|0; return i>=0&&i<12?i:-1; } const s=String(value??'').trim().toLowerCase(); if(!s) return -1; if(/^(?:[0-9]|1[01])$/.test(s)) return parseInt(s,10); return Object.prototype.hasOwnProperty.call(BUTTON_ALIASES,s)?BUTTON_ALIASES[s]:-1; };
  const normalizeKeyName=value=>{ const s=String(value??'').trim().toLowerCase(); if(!s) return ''; const aliases={spacebar:'space',' ':'space',esc:'escape',return:'enter',ctrl:'ctrl',control:'ctrl',left:'left',right:'right',up:'up',down:'down'}; return aliases[s]||s; };
  const eventKeyNames=e=>{ const names=new Set(); const key=normalizeKeyName(e.key); if(key) names.add(key); const code=String(e.code||''); if(/^Key[A-Z]$/.test(code)) names.add(code.slice(3).toLowerCase()); else if(/^Digit\d$/.test(code)) names.add(code.slice(5)); else if(/^Numpad\d$/.test(code)) names.add(code.slice(6)); const codeMap={Space:['space'],Tab:['tab'],Enter:['enter'],Escape:['escape'],Backspace:['backspace'],Delete:['delete'],Insert:['insert'],Home:['home'],End:['end'],PageUp:['pageup'],PageDown:['pagedown'],ArrowUp:['up'],ArrowDown:['down'],ArrowLeft:['left'],ArrowRight:['right'],Minus:['-'],Equal:['='],BracketLeft:['['],BracketRight:[']'],Backslash:['\\'],Semicolon:[';'],Quote:["'"],Comma:[','],Period:['.'],Slash:['/'],Backquote:['`'],ControlLeft:['lctrl','ctrl'],ControlRight:['rctrl','ctrl'],ShiftLeft:['lshift','shift'],ShiftRight:['rshift','shift'],AltLeft:['lalt','alt'],AltRight:['ralt','alt'],MetaLeft:['lmeta','meta'],MetaRight:['rmeta','meta']}; (codeMap[code]||[]).forEach(name=>names.add(name)); if(/^F\d{1,2}$/.test(code)) names.add(code.toLowerCase()); return names; };
  const isHtmlElement=target=>{
    if(!target || typeof target!=='object') return false;
    if(typeof HTMLElement==='function') return target instanceof HTMLElement;
    return typeof target.tagName==='string';
  };
  const isEditableRuntimeTarget=target=>{
    if(!isHtmlElement(target)) return false;
    if(target.isContentEditable) return true;
    const tag=String(target.tagName||'').toUpperCase();
    return tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT';
  };
  const isInactiveViewEditableTarget=target=>{
    if(!isEditableRuntimeTarget(target)) return false;
    const targetView=typeof target.closest==='function' ? target.closest('.view') : null;
    return !!(targetView && !targetView.classList.contains('active'));
  };
  const shouldCaptureRuntimeKeyboard=e=>{
    if(state.activeView!=='runtime' || dialogState.active) return false;
    const target=e.target;
    if(!isHtmlElement(target)) return true;
    if(!isEditableRuntimeTarget(target)) return true;
    return isInactiveViewEditableTarget(target);
  };
  const recomputeVirtualInput=()=>{ for(let i=0;i<4;i++){ input.btn[i]=(input.btnDpad[i]||input.btnGamepad[i])?1:0; input.btn[i+4]=(input.btnFace[i]||input.btnGamepad[i+4])?1:0; input.btn[i+8]=(input.btnSystem[i]||input.btnGamepad[i+8])?1:0; } const mode=(projectRef.settings&&projectRef.settings.movementInput)==='dpad'?'dpad':'left_joystick'; for(let i=0;i<2;i++){ const touch=input.touchJoy[i], gp=input.gamepadJoy[i], digitalX=i===0&&mode==='dpad'?((input.btn[3]?1:0)-(input.btn[2]?1:0)):0, digitalY=i===0&&mode==='dpad'?((input.btn[1]?1:0)-(input.btn[0]?1:0)):0; const useGp=Math.abs(gp.x)>0.14||Math.abs(gp.y)>0.14; const baseX=useGp?gp.x:touch.x, baseY=useGp?gp.y:touch.y; input.joy[i].x=clamp(Math.abs(baseX)>0.001?baseX:digitalX,-1,1); input.joy[i].y=clamp(Math.abs(baseY)>0.001?baseY:digitalY,-1,1); input.joy[i].down=!!(touch.down||useGp||digitalX||digitalY); } };
  const setBtnSource=(source,i,pressed)=>{ if(source==="btnFace") input.btnFace[i]=pressed?1:0; else if(source==="btnSystem") input.btnSystem[i]=pressed?1:0; else input.btnDpad[i]=pressed?1:0; recomputeVirtualInput(); };
  const setKnobCenter=knob=>{ knob.style.left='calc(50% + 0px)'; knob.style.top='calc(50% + 0px)'; knob.style.transform='translate(-50%,-50%)'; };
  const applyInputModeUI=()=>{ const mode=(projectRef.settings&&projectRef.settings.movementInput)||'left_joystick'; const noControls=mode==='none'; $('joyL').classList.toggle('hidden', noControls || mode==='dpad' || isDesktopUI()); $('dpadL').classList.toggle('hidden', noControls || mode!=='dpad' || isDesktopUI()); $('joyR').classList.toggle('hidden', noControls || isDesktopUI()); document.querySelector('.btnCluster')?.classList.toggle('hidden', noControls || isDesktopUI()); document.querySelector('.sysCluster')?.classList.toggle('hidden', noControls || isDesktopUI()); recomputeVirtualInput(); if(mode==='dpad') setKnobCenter($('knobL')); };
  const normalizeControlMode=value=>{ const mode=String(value??'').trim().toLowerCase(); if(mode==='dpad' || mode==='d-pad') return 'dpad'; if(mode==='none' || mode==='off' || mode==='no controls' || mode==='no onscreen controls') return 'none'; if(mode==='joystick' || mode==='left_joystick' || mode==='left joystick') return 'left_joystick'; return (projectRef.settings&&projectRef.settings.movementInput)||'left_joystick'; };
  const default_controls=value=>{ ensureProjectData(); const normalized=normalizeControlMode(value); projectRef.settings.movementInput=normalized; state.appProject.settings.movementInput=normalized; if($("inputModeSelect")) $("inputModeSelect").value=normalized; applyInputModeUI(); return normalized; };
  const coerceUiNumber=value=>{ if(value==null) return null; const n=Number(value); return Number.isFinite(n)?n:null; };
  const coerceUiColor=value=>{ if(value==null) return null; const s=String(value).trim(); return s||null; };
  const normalizeUiBoxKind=value=>{ const s=String(value??'').trim().toLowerCase(); return UI_BOX_KINDS.includes(s)?s:null; };
  const stylePatchFromLuaTable=index=>{ const fieldNumber=name=>{ lua.lua_getfield(L,index,to_luastring(name)); const value=lua.lua_isnumber(L,-1)?lua.lua_tonumber(L,-1):null; lua.lua_pop(L,1); return value; }; const fieldString=name=>{ lua.lua_getfield(L,index,to_luastring(name)); const value=lua.lua_isstring(L,-1)?to_jsstring(lua.lua_tolstring(L,-1)):null; lua.lua_pop(L,1); return value; }; return {x:fieldNumber('x'),y:fieldNumber('y'),w:fieldNumber('w'),h:fieldNumber('h'),bg:fieldString('bg'),border:fieldString('border'),text:fieldString('text'),title:fieldString('title'),button:fieldString('button'),buttonText:fieldString('button_text'),inputBg:fieldString('input_bg'),inputText:fieldString('input_text')}; };
  const dialogTextLines=text=>String(text??'').split(/\r?\n/);
  const dialogComputeLayout=active=>{ const style=uiBoxStyles[active.kind]||uiBoxDefaultStyle; const width=Math.max(180, Math.min(GAME_W-28, style.w!=null?Number(style.w)||260:260)); const messageLines=dialogTextLines(active.message); const contentH=Math.max(20, messageLines.length*13); const inputH=active.kind==='entry'?18:0; const buttonH=18; const totalH=Math.max(90, style.h!=null?Number(style.h)||0:(42+contentH+inputH+buttonH)); const x=style.x!=null?Math.round(style.x):Math.round((GAME_W-width)/2); const y=style.y!=null?Math.round(style.y):Math.round((GAME_H-totalH)/2); return {x,y,w:width,h:totalH,style,messageLines}; };
  const pointInRect=(mx,my,r)=>mx>=r.x&&mx<=r.x+r.w&&my>=r.y&&my<=r.y+r.h;
  const syncDialogKeyboardInput=()=>{ const active=dialogState.active; if(active&&active.kind==='entry'){ dialogKeyboardInput.value=String(active.value||''); return; } dialogKeyboardInput.value=''; try{ dialogKeyboardInput.blur(); }catch{} };
  const focusDialogKeyboardInput=()=>{ if(!(dialogState.active&&dialogState.active.kind==='entry')) return; syncDialogKeyboardInput(); try{ dialogKeyboardInput.focus({preventScroll:true}); }catch{ try{ dialogKeyboardInput.focus(); }catch{} } };
  const closeDialog=result=>{ if(!dialogState.active) return; dialogState.results.set(dialogState.active.signature,result); dialogState.active=null; syncDialogKeyboardInput(); };
  const drawRuntimeDialog=()=>{ const active=dialogState.active; if(!active) return; const {x,y,w,h,style,messageLines}=dialogComputeLayout(active); ctx.save(); ctx.fillStyle='rgba(20,12,7,0.58)'; ctx.fillRect(0,0,GAME_W,GAME_H); ctx.fillStyle=style.bg; ctx.fillRect(x,y,w,h); ctx.strokeStyle=style.border; ctx.lineWidth=2; ctx.strokeRect(x,y,w,h); ctx.fillStyle=style.title; ctx.font='11px '+DEFAULT_PRINT_FONT; ctx.textBaseline='top'; ctx.fillText(String(active.title||active.kind||'dialog').toUpperCase(),x+10,y+8); ctx.fillStyle=style.text; ctx.font='12px '+DEFAULT_PRINT_FONT; let textY=y+26; messageLines.forEach(line=>{ ctx.fillText(line,x+10,textY); textY+=13; }); if(active.kind==='entry'){ const inputRect={x:x+10,y:y+h-52,w:w-20,h:16}; active.inputRect=inputRect; ctx.fillStyle=style.inputBg; ctx.fillRect(inputRect.x,inputRect.y,inputRect.w,inputRect.h); ctx.strokeStyle=style.border; ctx.strokeRect(inputRect.x,inputRect.y,inputRect.w,inputRect.h); const caretVisible=((performance.now()-dialogState.caretBlinkAt)%800)<400; const shown=String(active.value||''); ctx.fillStyle=style.inputText; ctx.font='11px '+DEFAULT_PRINT_FONT; ctx.fillText(shown+(caretVisible?'_':''),inputRect.x+4,inputRect.y+3); }
    const buttons=[]; const mkBtn=(label,kind,index,total)=>{ const btnW=active.kind==='message'?74:70; const gap=8; const rowW=btnW*total+gap*(total-1); const bx=x+Math.max(10,w-rowW-10)+index*(btnW+gap); const by=y+h-24; const rect={x:bx,y:by,w:btnW,h:16,label,kind}; buttons.push(rect); ctx.fillStyle=style.button; ctx.fillRect(rect.x,rect.y,rect.w,rect.h); ctx.strokeStyle=style.border; ctx.strokeRect(rect.x,rect.y,rect.w,rect.h); ctx.fillStyle=style.buttonText; ctx.font='11px '+DEFAULT_PRINT_FONT; ctx.fillText(label,rect.x+6,rect.y+3); };
    if(active.kind==='message'){ mkBtn('OK','ok',0,1); }
    if(active.kind==='confirm'){ mkBtn('Cancel','cancel',0,2); mkBtn('OK','ok',1,2); }
    if(active.kind==='entry'){ mkBtn('Cancel','cancel',0,2); mkBtn('OK','ok',1,2); }
    active.buttons=buttons;
    const click=(input.mouse.pressed&1)!==0;
    if(click){ const mx=input.mouse.x,my=input.mouse.y; const hit=buttons.find(btn=>pointInRect(mx,my,btn)); if(hit){ if(active.kind==='message') closeDialog(true); else if(active.kind==='confirm') closeDialog(hit.kind==='ok'); else if(active.kind==='entry') closeDialog(hit.kind==='ok'?String(active.value||''):false); } }
    if(click&&active.kind==='entry'&&active.inputRect&&pointInRect(input.mouse.x,input.mouse.y,active.inputRect)) focusDialogKeyboardInput();
    ctx.restore(); };
  const dialogSignature=(kind,message,title,initial='')=>JSON.stringify([kind,String(title??''),String(message??''),String(initial??'')]);
  const resetUiBoxStyle=kind=>{ if(kind==null){ uiBoxStyles=makeUiBoxStyles(); return; } const normalizedKind=normalizeUiBoxKind(kind); if(!normalizedKind) return; uiBoxStyles[normalizedKind]={...uiBoxDefaultStyle}; };
  const applyUiBoxStyle=(kind,patch)=>{ const normalizedKind=normalizeUiBoxKind(kind); if(!normalizedKind||!patch) return; const next={...uiBoxStyles[normalizedKind]}; ['x','y','w','h'].forEach(key=>{ const value=coerceUiNumber(patch[key]); if(value!=null) next[key]=value; }); [['bg','bg'],['border','border'],['text','text'],['title','title'],['button','button'],['buttonText','buttonText'],['inputBg','inputBg'],['inputText','inputText']].forEach(([src,dst])=>{ const value=coerceUiColor(patch[src]); if(value!=null) next[dst]=value; }); uiBoxStyles[normalizedKind]=next; };
  const openDialog=(kind,message,title,initial='')=>{ dialogState.active={kind,message:String(message??''),title:String(title??''),value:String(initial??''),signature:dialogSignature(kind,message,title,initial),buttons:[],inputRect:null}; dialogState.caretBlinkAt=performance.now(); syncDialogKeyboardInput(); if(kind==='entry') setTimeout(()=>focusDialogKeyboardInput(),0); };
  const runDialog=(kind,message,title,initial='')=>{ const signature=dialogSignature(kind,message,title,initial); if(dialogState.results.has(signature)){ const result=dialogState.results.get(signature); dialogState.results.delete(signature); return {done:true,result}; } if(dialogState.active&&dialogState.active.signature===signature) return {done:false}; if(!dialogState.active) openDialog(kind,message,title,initial); return {done:false}; };
  const clientToMouse=(clientX,clientY)=>{ const rect=canvas.getBoundingClientRect(); const scaleX=rect.width>0?GAME_W/rect.width:1, scaleY=rect.height>0?GAME_H/rect.height:1; return {x:clamp(Math.floor((clientX-rect.left)*scaleX),0,GAME_W-1),y:clamp(Math.floor((clientY-rect.top)*scaleY),0,GAME_H-1)}; };
  const pointerButtonsToMask=(e,isUp=false)=>{ const buttons=Number(isUp?0:e.buttons)||0; let mask=0; if(buttons&1) mask|=1; if(buttons&4) mask|=2; if(buttons&2) mask|=4; if(!mask && !isUp && (e.pointerType==='touch'||e.pointerType==='pen')) mask|=1; return mask; };
  const refreshMouseButtons=()=>{ let mask=0; input.mouse.pointers.forEach(value=>{ mask|=value; }); input.mouse.down=mask!==0; input.mouse.buttons=mask; };
  const updateMouseFromPointer=(e,isUp=false)=>{ const hasCoords=Number.isFinite(e.clientX)&&Number.isFinite(e.clientY); if(!isUp&&hasCoords){ const pos=clientToMouse(e.clientX,e.clientY); input.mouse.x=pos.x; input.mouse.y=pos.y; } if(typeof e.pointerId==='number'){ const prev=input.mouse.pointers.get(e.pointerId)||0; const next=pointerButtonsToMask(e,isUp); if(isUp||next===0) input.mouse.pointers.delete(e.pointerId); else input.mouse.pointers.set(e.pointerId,next); const pressed=(~prev)&next; const released=prev&(~next); if(pressed>0) input.mouse.pressed|=pressed; if(released>0) input.mouse.released|=released; } refreshMouseButtons(); };
  function resizeDisplay(){
    const rect=stage.getBoundingClientRect();
    const stageW=Math.max(1,Math.floor(rect.width||0));
    const stageH=Math.max(1,Math.floor(rect.height||0));
    const displayMode=(projectRef.settings&&projectRef.settings.displayMode)||'normal';
    const preset=RESOLUTION_PRESETS[displayMode]||RESOLUTION_PRESETS.normal;
    const targetW=preset.w;
    const targetH=preset.h;
    if(canvas.width!==targetW || canvas.height!==targetH){
      GAME_W=targetW;
      GAME_H=targetH;
      canvas.width=targetW;
      canvas.height=targetH;
      ctx.imageSmoothingEnabled=false;
      resetViewTransform();
    }
    stage.classList.toggle('mobile-fullscreen', displayMode==='mobile_fullscreen');
    const runtimeShell=$("view-runtime")?.querySelector('.runtimeView');
    runtimeShell?.classList.toggle('mobile-fullscreen', displayMode==='mobile_fullscreen');
    const aspect=GAME_W/GAME_H;
    let w=stageW, h=Math.floor(w/aspect);
    if(h>stageH){
      h=stageH;
      w=Math.floor(h*aspect);
    }
    canvas.style.width=`${Math.max(1,Math.floor(w))}px`;
    canvas.style.height=`${Math.max(1,Math.floor(h))}px`;
    if(inspectorCanvas) renderInspectorOverlay();
    applyInputModeUI();
  }
  window.addEventListener('resize',resizeDisplay);
  function getImg(file){ if(!file||isEmojiLike(file)||isSpriteIndexLike(file)) return null; if(!assets[file]){ const img=new Image(); img.src=file; assets[file]={img,loaded:false}; img.onload=()=>assets[file].loaded=true; img.onerror=()=>assets[file].loaded=false; } return assets[file]; }
  function attachJoy(rootId,knobId,idx){ const root=$(rootId), knob=$(knobId); function getRadius(){ const rect=root.getBoundingClientRect(); return Math.max(1,Math.min(rect.width,rect.height)/2); } function setKnob(nx,ny){ const R=getRadius(); knob.style.left=`calc(50% + ${nx*R}px)`; knob.style.top=`calc(50% + ${ny*R}px)`; knob.style.transform='translate(-50%,-50%)'; } function updateFromClient(clientX,clientY){ const rect=root.getBoundingClientRect(); const R=getRadius(); const cx=rect.left+rect.width/2, cy=rect.top+rect.height/2, dx=clientX-cx, dy=clientY-cy; const len=Math.hypot(dx,dy)||1, m=Math.min(R,len), nx=(dx/len)*(m/R), ny=(dy/len)*(m/R); input.touchJoy[idx].x=clamp(nx,-1,1); input.touchJoy[idx].y=clamp(ny,-1,1); setKnob(nx,ny); recomputeVirtualInput(); } function up(){input.touchJoy[idx].down=false; input.touchJoy[idx].x=0; input.touchJoy[idx].y=0; setKnob(0,0); recomputeVirtualInput(); } root.addEventListener('pointerdown',e=>{root.setPointerCapture(e.pointerId); input.touchJoy[idx].down=true; updateFromClient(e.clientX,e.clientY); e.preventDefault();}); root.addEventListener('pointermove',e=>{ if(!input.touchJoy[idx].down) return; updateFromClient(e.clientX,e.clientY); e.preventDefault(); }); ['pointerup','pointercancel','pointerleave','lostpointercapture'].forEach(type=>root.addEventListener(type,e=>{up(); e.preventDefault();})); setKnob(0,0); return { reset:up }; }
  const leftJoy=attachJoy('joyL','knobL',0), rightJoy=attachJoy('joyR','knobR',1);
  function attachSlidingButtons(selector,source,getId){
    const activePointers=new Map();
    const trackingPointers=new Set();
    const buttons=[...document.querySelectorAll(selector)];
    const releasePointer=pointerId=>{
      if(!trackingPointers.has(pointerId)) return;
      const pressedId=activePointers.get(pointerId);
      if(pressedId!=null) setBtnSource(source,pressedId,false);
      activePointers.delete(pointerId);
      trackingPointers.delete(pointerId);
    };
    const buttonAt=(clientX,clientY)=>{
      let el=document.elementFromPoint(clientX,clientY);
      while(el&&el!==document){
        if(el.matches&&el.matches(selector)) return el;
        el=el.parentElement;
      }
      return null;
    };
    const updatePointer=e=>{
      const nextButton=buttonAt(e.clientX,e.clientY);
      const nextId=nextButton?getId(nextButton):null;
      const prevId=activePointers.has(e.pointerId)?activePointers.get(e.pointerId):null;
      if(nextId===prevId) return;
      if(prevId!=null) setBtnSource(source,prevId,false);
      if(nextId!=null) setBtnSource(source,nextId,true);
      activePointers.set(e.pointerId,nextId);
    };
    buttons.forEach(btn=>{
      btn.addEventListener('pointerdown',e=>{
        btn.setPointerCapture(e.pointerId);
        trackingPointers.add(e.pointerId);
        updatePointer(e);
        e.preventDefault();
      });
      btn.addEventListener('pointermove',e=>{
        if(!trackingPointers.has(e.pointerId)) return;
        updatePointer(e);
        e.preventDefault();
      });
      ['pointerup','pointercancel','lostpointercapture'].forEach(type=>btn.addEventListener(type,e=>{
        releasePointer(e.pointerId);
        e.preventDefault();
      }));
    });
  }
  attachSlidingButtons('.symbtn','btnFace',btn=>(parseInt(btn.dataset.btn,10)||4)-4);
  attachSlidingButtons('.sysbtn','btnSystem',btn=>Math.max(0,Math.min(3,(parseInt(btn.dataset.btn,10)||10)-8)));
  attachSlidingButtons('.dpadBtn','btnDpad',btn=>parseInt(btn.dataset.dpadBtn,10)||0);
  const movementKeyMap={ArrowUp:0,KeyW:0,ArrowDown:1,KeyS:1,ArrowLeft:2,KeyA:2,ArrowRight:3,KeyD:3};
  const actionKeyMap={KeyZ:0,KeyX:1,KeyC:2,KeyV:3};
  window.addEventListener('keydown',e=>{
    if(!shouldCaptureRuntimeKeyboard(e)) return;
    const inactiveEditableTarget=isInactiveViewEditableTarget(e.target);
    eventKeyNames(e).forEach(name=>keyDown.add(name));
    if(!e.repeat) eventKeyNames(e).forEach(name=>keyPressed.add(name));
    if(inactiveEditableTarget) e.preventDefault();
    if(projectRef.settings&&projectRef.settings.touchOnly) return;
    const moveKey=movementKeyMap[e.code], actionKey=actionKeyMap[e.code];
    if(moveKey!=null){ setBtnSource('btnDpad',moveKey,true); e.preventDefault(); }
    if(actionKey!=null){ setBtnSource('btnFace',actionKey,true); e.preventDefault(); }
  },{passive:false});
  window.addEventListener('keyup',e=>{
    if(!shouldCaptureRuntimeKeyboard(e)) return;
    const inactiveEditableTarget=isInactiveViewEditableTarget(e.target);
    eventKeyNames(e).forEach(name=>keyDown.delete(name));
    if(inactiveEditableTarget) e.preventDefault();
    if(projectRef.settings&&projectRef.settings.touchOnly) return;
    const moveKey=movementKeyMap[e.code], actionKey=actionKeyMap[e.code];
    if(moveKey!=null){ setBtnSource('btnDpad',moveKey,false); e.preventDefault(); }
    if(actionKey!=null){ setBtnSource('btnFace',actionKey,false); e.preventDefault(); }
  },{passive:false});
  ['pointerdown','pointermove'].forEach(type=>canvas.addEventListener(type,e=>{ updateMouseFromPointer(e,false); if(type==='pointerdown'){ try{ canvas.setPointerCapture(e.pointerId); }catch{} if(dialogState.active&&dialogState.active.kind==='entry'&&dialogState.active.inputRect){ const pos=clientToMouse(e.clientX,e.clientY); if(pointInRect(pos.x,pos.y,dialogState.active.inputRect)) focusDialogKeyboardInput(); } } if(type==='pointerdown' || e.pointerType==='touch') e.preventDefault(); },{passive:false}));
  ['pointerup','pointercancel','lostpointercapture'].forEach(type=>canvas.addEventListener(type,e=>{ updateMouseFromPointer(e,true); e.preventDefault(); },{passive:false}));
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  dialogKeyboardInput.addEventListener('input',()=>{ if(!(dialogState.active&&dialogState.active.kind==='entry')) return; dialogState.active.value=dialogKeyboardInput.value; dialogState.caretBlinkAt=performance.now(); });
  dialogKeyboardInput.addEventListener('keydown',e=>{ if(!(dialogState.active&&dialogState.active.kind==='entry')) return; if(e.key==='Enter'){ closeDialog(String(dialogState.active.value||'')); e.preventDefault(); return; } if(e.key==='Escape'){ closeDialog(false); e.preventDefault(); } });
  window.addEventListener('keydown',e=>{ if(!dialogState.active) return; if(e.key==='Escape'){ if(dialogState.active.kind==='message') closeDialog(true); else closeDialog(false); e.preventDefault(); return; } if(e.key==='Enter'){ if(dialogState.active.kind==='confirm') closeDialog(true); else if(dialogState.active.kind==='entry') closeDialog(String(dialogState.active.value||'')); e.preventDefault(); return; } if(dialogState.active.kind!=='entry') return; if(e.key==='Backspace'){ dialogState.active.value=String(dialogState.active.value||'').slice(0,-1); dialogState.caretBlinkAt=performance.now(); e.preventDefault(); return; } if(e.key==='Tab') return; if(e.key.length===1 && !e.ctrlKey && !e.metaKey){ dialogState.active.value=String(dialogState.active.value||'')+e.key; dialogState.caretBlinkAt=performance.now(); e.preventDefault(); } },{passive:false});
  const pollGamepads=()=>{ input.btnGamepad.fill(0); input.gamepadJoy.forEach(joy=>{ joy.x=0; joy.y=0; joy.down=false; }); const pads=navigator.getGamepads?navigator.getGamepads():[]; for(const pad of pads){ if(!pad) continue; const buttons=pad.buttons||[]; const axes=pad.axes||[]; input.btnGamepad[0]=input.btnGamepad[0]||(buttons[12]?.pressed?1:0); input.btnGamepad[1]=input.btnGamepad[1]||(buttons[13]?.pressed?1:0); input.btnGamepad[2]=input.btnGamepad[2]||(buttons[14]?.pressed?1:0); input.btnGamepad[3]=input.btnGamepad[3]||(buttons[15]?.pressed?1:0); input.btnGamepad[4]=input.btnGamepad[4]||(buttons[0]?.pressed?1:0); input.btnGamepad[5]=input.btnGamepad[5]||(buttons[1]?.pressed?1:0); input.btnGamepad[6]=input.btnGamepad[6]||(buttons[2]?.pressed?1:0); input.btnGamepad[7]=input.btnGamepad[7]||(buttons[3]?.pressed?1:0); input.btnGamepad[8]=input.btnGamepad[8]||(buttons[4]?.pressed?1:0); input.btnGamepad[9]=input.btnGamepad[9]||(buttons[5]?.pressed?1:0); input.btnGamepad[10]=input.btnGamepad[10]||((buttons[8]?.pressed||buttons[16]?.pressed)?1:0); input.btnGamepad[11]=input.btnGamepad[11]||((buttons[9]?.pressed||buttons[17]?.pressed)?1:0); const lx=clamp(Number(axes[0])||0,-1,1), ly=clamp(Number(axes[1])||0,-1,1), rx=clamp(Number(axes[2])||0,-1,1), ry=clamp(Number(axes[3])||0,-1,1); if(Math.abs(lx)>Math.abs(input.gamepadJoy[0].x)) input.gamepadJoy[0].x=lx; if(Math.abs(ly)>Math.abs(input.gamepadJoy[0].y)) input.gamepadJoy[0].y=ly; if(Math.abs(rx)>Math.abs(input.gamepadJoy[1].x)) input.gamepadJoy[1].x=rx; if(Math.abs(ry)>Math.abs(input.gamepadJoy[1].y)) input.gamepadJoy[1].y=ry; }
    input.gamepadJoy.forEach(joy=>{ if(Math.abs(joy.x)<0.14) joy.x=0; if(Math.abs(joy.y)<0.14) joy.y=0; joy.down=!!(joy.x||joy.y); }); recomputeVirtualInput(); };
  window.addEventListener('blur',()=>{ input.btnDpad.fill(0); input.btnFace.fill(0); input.btnSystem.fill(0); input.btn.fill(0); input.btnPrev.fill(0); input.btnp.fill(0); input.btnGamepad.fill(0); input.touchJoy.forEach(joy=>{ joy.x=0; joy.y=0; joy.down=false; }); input.gamepadJoy.forEach(joy=>{ joy.x=0; joy.y=0; joy.down=false; }); input.mouse.buttons=0; input.mouse.pressed=0; input.mouse.released=0; input.mouse.down=false; input.mouse.pointers.clear(); keyDown.clear(); keyPressed.clear(); leftJoy.reset(); rightJoy.reset(); recomputeVirtualInput(); }); applyInputModeUI();
  let col={r:255,g:255,b:255}, lastColorCall=null, camx=0, camy=0, viewZoom=1, zoomOffX=0, zoomOffY=0, clipRect=null, palIndexRemap=new Map(), palColorRemap=new Map(), palVersion=0;
  const defaultPrintState={font:null,size:null,color:null};
  function resetRuntimeDefaults(){
    col={r:255,g:255,b:255};
    lastColorCall=null;
    resetViewTransform();
    clipRect=null;
    defaultPrintState.font=null;
    defaultPrintState.size=null;
    defaultPrintState.color=null;
    palIndexRemap.clear();
    palColorRemap.clear();
    palVersion++;
    resetUiBoxStyle();
  }
  const sx=x=>Math.round((((Number(x)||0)-camx-(GAME_W/2))*viewZoom)+(GAME_W/2)+zoomOffX), sy=y=>Math.round((((Number(y)||0)-camy-(GAME_H/2))*viewZoom)+(GAME_H/2)+zoomOffY); function resetViewTransform(){ viewZoom=1; zoomOffX=0; zoomOffY=0; camx=0; camy=0; } function zoom(z,ox,oy){ if(z!=null) viewZoom=Math.max(0.1, Number(z)||1); if(ox!=null) zoomOffX=Number(ox)||0; if(oy!=null) zoomOffY=Number(oy)||0; return viewZoom; }
  let layoutOverrides={}, layoutSavedSnapshot={version:1,overrides:{},savedAt:0}, inspectorCodeOverrides={}, layoutDirty=false, inspectorEnabled=false, inspectorCanvas=null, inspectorCtx=null, inspectorPanel=null, inspectorPanelTextEl=null, inspectorPanelResetBtn=null, inspectorObjects=[], inspectorStaticObjects=[], inspectorSeq={}, inspectorOrder=0, inspectorHover=null, inspectorSelected=null, inspectorPage=0, inspectorDrag=null, inspectorKeyNudge=null, inspectorCaptureMode='frame', pendingPrintSourceInfo=null;
  const cloneLayoutOverrides=source=>{
    try{ return JSON.parse(JSON.stringify(source&&typeof source==='object'&&!Array.isArray(source)?source:{})); }
    catch(_){ return {}; }
  };
  const cloneLayoutSnapshot=source=>({version:1,overrides:cloneLayoutOverrides(source?.overrides),savedAt:Number(source?.savedAt)||0});
  const loadRuntimeLayoutOverrides=()=>{
    layoutSavedSnapshot=cloneLayoutSnapshot(projectRef.runtimeLayout);
    layoutOverrides=cloneLayoutOverrides(layoutSavedSnapshot.overrides);
    inspectorCodeOverrides=extractInspectorCodeOverridesFromSource((projectRef.codeFiles||[])[getPrimaryCodeFileIndex(projectRef)]?.content||'');
    layoutDirty=false;
    updateRuntimeLayoutSaveState?.();
  };
  const markLayoutDirty=()=>{
    layoutDirty=true;
    updateRuntimeLayoutSaveState?.();
  };
  const markLayoutSaved=()=>{
    layoutSavedSnapshot=cloneLayoutSnapshot(projectRef.runtimeLayout);
    layoutOverrides=cloneLayoutOverrides(layoutSavedSnapshot.overrides);
    layoutDirty=false;
    updateRuntimeLayoutSaveState?.();
  };
  const resetLayoutEdits=()=>{
    layoutOverrides=cloneLayoutOverrides(layoutSavedSnapshot.overrides);
    const snapshot=cloneLayoutSnapshot(layoutSavedSnapshot);
    projectRef.runtimeLayout=snapshot;
    if(state.appProject){
      ensureProjectData();
      state.appProject.runtimeLayout=cloneLayoutSnapshot(snapshot);
    }
    layoutDirty=false;
    inspectorDrag=null;
    inspectorSelected=inspectorSelected?.key ? inspectorObjects.find(obj=>obj.key===inspectorSelected.key)||null : null;
    inspectorHover=inspectorHover?.key ? inspectorObjects.find(obj=>obj.key===inspectorHover.key)||null : null;
    renderInspectorOverlay?.();
    updateRuntimeLayoutSaveState?.();
    return Object.keys(layoutOverrides||{}).length;
  };
  const layoutOverrideCount=()=>Object.keys(layoutOverrides||{}).length;
  const hasUnsavedObjectOverride=key=>JSON.stringify(layoutOverrides?.[key]||null)!==JSON.stringify(layoutSavedSnapshot?.overrides?.[key]||null);
  const resetObjectLayoutEdits=key=>{
    if(!key || !hasUnsavedObjectOverride(key)) return false;
    const saved=layoutSavedSnapshot?.overrides?.[key];
    if(saved && typeof saved==='object') layoutOverrides[key]=cloneLayoutOverrides({[key]:saved})[key];
    else delete layoutOverrides[key];
    layoutDirty=JSON.stringify(layoutOverrides||{})!==JSON.stringify(layoutSavedSnapshot?.overrides||{});
    inspectorSelected=inspectorSelected?.key===key ? (inspectorObjects.find(obj=>obj.key===key)||inspectorSelected) : inspectorSelected;
    inspectorHover=inspectorHover?.key===key ? (inspectorObjects.find(obj=>obj.key===key)||inspectorHover) : inspectorHover;
    renderInspectorOverlay?.();
    updateRuntimeLayoutSaveState?.();
    return true;
  };
  const getInspectorCodeOverride=key=>{
    if(!key || !inspectorCodeOverrides || typeof inspectorCodeOverrides!=='object') return null;
    const value=inspectorCodeOverrides[key];
    return value && typeof value==='object' && !Array.isArray(value) ? value : null;
  };
  const getMergedInspectorOverride=key=>{
    const saved=getInspectorCodeOverride(key);
    const live=layoutOverrides[key];
    if(!saved && !live) return null;
    return {...(saved||{}), ...(live||{})};
  };
  const getInspectorRecordStatus=obj=>{
    const saved=!!getInspectorCodeOverride(obj?.key);
    const edited=!!layoutOverrides[obj?.key];
    if(saved && edited) return 'saved + edited';
    if(saved) return 'saved';
    return edited ? 'edited' : 'live';
  };
  const flushLayoutToProject=(options={})=>{
    const entries=Object.entries(layoutOverrides||{});
    let applied=0;
    for(const [key,override] of entries){
      const obj=inspectorObjects.find(item=>item.key===key)||inspectorStaticObjects.find(item=>item.key===key)||inspectorSelected;
      if(!obj || obj.key!==key) continue;
      if(applyInspectorOverrideToSource(obj,override)){
        delete layoutOverrides[key];
        applied++;
      }
    }
    layoutDirty=Object.keys(layoutOverrides||{}).length>0;
    const snapshot={version:1,overrides:{},savedAt:Date.now()};
    projectRef.runtimeLayout=cloneLayoutOverrides(snapshot);
    if(state.appProject){
      ensureProjectData();
      state.appProject.runtimeLayout=snapshot;
    }
    if(options.markClean!==false) markLayoutSaved();
    else updateRuntimeLayoutSaveState?.();
    if(applied) setLua(getProjectLua());
    return applied;
  };
  const inspectorSlug=value=>{
    const clean=String(value??'').trim().toLowerCase().replace(/[^a-z0-9_ -]+/g,'').replace(/\s+/g,'_');
    return clean.slice(0,48)||'item';
  };
  const nextInspectorSequence=kind=>{
    const key=`${inspectorCaptureMode}:${String(kind||'item')}`;
    inspectorSeq[key]=(inspectorSeq[key]||0)+1;
    return inspectorSeq[key];
  };
  const nextInspectorSubSequence=key=>{
    const seqKey=`${inspectorCaptureMode}:sub:${String(key||'item')}`;
    inspectorSeq[seqKey]=(inspectorSeq[seqKey]||0)+1;
    return inspectorSeq[seqKey];
  };
  const drawInspectorKey=(kind,seq)=>`draw:${inspectorCaptureMode==='static'?'static:':''}${kind}:${seq}`;
  const sourceInspectorKey=(kind,sourceInfo,fallbackSeq,signature='')=>{
    if(!sourceInfo) return drawInspectorKey(kind,fallbackSeq);
    const mapped=sourceInfo.mapped||sourceInfo;
    const filePart=Number.isInteger(mapped.fileIndex)?`file${mapped.fileIndex}`:inspectorSlug(sourceInfo.shortSource||sourceInfo.source||'source');
    const linePart=Number(mapped.line||sourceInfo.currentLine)||0;
    const sig=signature?`:${inspectorSlug(signature)}`:'';
    const base=`draw:${inspectorCaptureMode==='static'?'static:':''}${kind}:src:${filePart}:line${linePart}${sig}`;
    const sub=nextInspectorSubSequence(base);
    return sub>1 ? `${base}:call${sub}` : base;
  };
  const widgetInspectorKey=(kind,seq,label,explicitId)=>explicitId ? `widget:${inspectorCaptureMode==='static'?'static:':''}${kind}:${inspectorSlug(explicitId)}` : `widget:${inspectorCaptureMode==='static'?'static:':''}${kind}:${seq}:${inspectorSlug(label)}`;
  const screenToWorld=(x,y)=>({
    x:(((Number(x)||0)-(GAME_W/2)-zoomOffX)/viewZoom)+(GAME_W/2)+camx,
    y:(((Number(y)||0)-(GAME_H/2)-zoomOffY)/viewZoom)+(GAME_H/2)+camy
  });
  const worldToScreenRect=obj=>{
    const zoomSafe=Math.max(0.001,viewZoom);
    if(obj.shape==='circle'){
      const cx=sx(obj.x), cy=sy(obj.y), r=Math.max(1,(Number(obj.r)||1)*zoomSafe);
      return {x:cx-r,y:cy-r,w:r*2,h:r*2,cx,cy,r};
    }
    if(obj.shape==='line'){
      const x0=sx(obj.x), y0=sy(obj.y), x1=sx((Number(obj.x)||0)+(Number(obj.w)||0)), y1=sy((Number(obj.y)||0)+(Number(obj.h)||0));
      return {x:Math.min(x0,x1),y:Math.min(y0,y1),w:Math.abs(x1-x0),h:Math.abs(y1-y0),x0,y0,x1,y1};
    }
    const x=sx(obj.x), y=sy(obj.y);
    return {x,y,w:Math.max(1,(Number(obj.w)||1)*zoomSafe),h:Math.max(1,(Number(obj.h)||1)*zoomSafe)};
  };
  const addInspectorObject=obj=>{
    if(inspectorCaptureMode!=='static' && (!inspectorEnabled || state.activeView!=='runtime')) return obj;
    const next={...obj,order:++inspectorOrder};
    next.screen=worldToScreenRect(next);
    if(inspectorCaptureMode==='static') inspectorStaticObjects.push(next);
    else inspectorObjects.push(next);
    return next;
  };
  const colorLabel=value=>{
    if(value==null) return 'nil';
    const raw=String(value);
    const resolved=resolveDrawColor(value);
    return resolved&&resolved!==raw ? `${raw} (${resolved})` : raw;
  };
  const inspectorParamLabel=(key,value)=>/^(?:bg|border|text|hover_bg|hover_border|pressed_bg|pressed_border|color|fill|outline)$/i.test(String(key||''))?colorLabel(value):String(value??'nil');
  const geometryFromObject=obj=>({x:Number(obj.x)||0,y:Number(obj.y)||0,w:Number(obj.w)||0,h:Number(obj.h)||0,r:Number(obj.r)||0,fontSize:Number(obj.fontSize)||0});
  const inspectorEditableKeys=obj=>{
    const keys=['x','y','w','h'];
    if(obj?.shape==='circle' || obj?.r) keys.push('r');
    if(obj?.fontSize) keys.push('fontSize');
    Object.keys(obj?.colors||{}).forEach(key=>{ if(!keys.includes(key)) keys.push(key); });
    if(obj?.text!=null && !keys.includes('text')) keys.push('text');
    Object.keys(obj?.sourceVars||{}).forEach(key=>{ if(!keys.includes(key)) keys.push(key); });
    if(obj?.kind && !keys.includes('kind')) keys.push('kind');
    return keys;
  };
  const currentInspectorObject=()=>inspectorSelected?.key ? (inspectorObjects.find(obj=>obj.key===inspectorSelected.key)||inspectorSelected) : null;
  const coerceInspectorInput=(current,raw)=>{
    const text=String(raw??'');
    if(typeof current==='boolean') return /^(true|1|yes|on)$/i.test(text.trim());
    if(current==null || typeof current==='number'){
      const n=Number(text);
      if(Number.isFinite(n)) return Math.round(n*100)/100;
    }
    return text;
  };
  const buildInspectorCodeRecord=obj=>{
    const record={kind:String(obj?.kind||'item')};
    ['x','y','w','h','r','fontSize'].forEach(key=>{
      const value=Number(obj?.[key]);
      if(Number.isFinite(value)) record[key]=Math.round(value*100)/100;
    });
    if(obj?.kind==='print'){
      if(obj.text!=null) record.text=String(obj.text);
      ['fill','outline','font'].forEach(key=>{ if(obj.colors?.[key]!=null) record[key]=obj.colors[key]; });
      return record;
    }
    if(obj?.kind==='spr' || obj?.kind==='sspr' || obj?.kind==='r_spr' || obj?.kind==='animate'){
      if(obj.source!=null) record.source=obj.source;
      if(obj.flip!=null) record.flip=!!obj.flip;
      if(obj.angle!=null && Number.isFinite(Number(obj.angle))) record.angle=Math.round(Number(obj.angle)*100)/100;
      return record;
    }
    if(String(obj?.key||'').startsWith('widget:')){
      if(obj.text!=null) record.label=String(obj.text);
      ['bg','border','text','hover_bg','hover_border','pressed_bg','pressed_border','text_size','label_x','label_y'].forEach(key=>{ if(obj.colors?.[key]!=null) record[key]=obj.colors[key]; });
      return record;
    }
    if(obj?.colors?.color!=null) record.color=obj.colors.color;
    return record;
  };

  const sourceValuesForInspectorOverride=(obj,override={})=>{
    const values={};
    const map=obj?.sourceArgMap||{};
    const merged={...obj,...override};
    const put=(name,value)=>{ const arg=map[name]; if(Number.isInteger(arg) && arg>0 && value!==undefined) values[arg]=value; };
    if(obj?.kind==='rect' || obj?.kind==='rectfill'){
      const x=Number(merged.x), y=Number(merged.y), w=Number(merged.w), h=Number(merged.h);
      if(Number.isFinite(x)) put('x',Math.round(x*100)/100);
      if(Number.isFinite(y)) put('y',Math.round(y*100)/100);
      if(Number.isFinite(x)&&Number.isFinite(w)) put('x2',Math.round((x+w-1)*100)/100);
      if(Number.isFinite(y)&&Number.isFinite(h)) put('y2',Math.round((y+h-1)*100)/100);
    }else if(obj?.kind==='line'){
      const x=Number(merged.x), y=Number(merged.y), w=Number(merged.w), h=Number(merged.h);
      if(Number.isFinite(x)) put('x',Math.round(x*100)/100);
      if(Number.isFinite(y)) put('y',Math.round(y*100)/100);
      if(Number.isFinite(x)&&Number.isFinite(w)) put('x2',Math.round((x+w)*100)/100);
      if(Number.isFinite(y)&&Number.isFinite(h)) put('y2',Math.round((y+h)*100)/100);
    }else{
      Object.keys(override||{}).forEach(name=>put(name,override[name]));
    }
    Object.keys(override||{}).forEach(name=>put(name,override[name]));
    return values;
  };
  const applyInspectorOverrideToSource=(obj,override={})=>{
    if(!obj?.sourceArgMap) return false;
    const foundLoc=obj?.sourceInfo ? null : findInspectorObjectInProject(obj);
    const loc=(obj.sourceInfo?.mapped || obj.sourceInfo || foundLoc);
    if(!loc) return false;
    const fileIndex=Number.isInteger(loc.fileIndex)?loc.fileIndex:getMainCodeFileIndex();
    const lineNumber=Number(loc.line||loc.currentLine)||0;
    const file=state.appProject?.codeFiles?.[fileIndex];
    if(!file || lineNumber<1) return false;
    const lines=String(file.content||'').split(/\r?\n/);
    const currentLine=lines[lineNumber-1];
    if(currentLine==null) return false;
    const callNames=obj.sourceCallNames||({print:['print','print_'],spr:['spr'],sspr:['sspr'],r_spr:['r_spr'],animate:['animate'],line:['line'],rect:['rect'],rectfill:['rectfill'],circ:['circ'],circfill:['circfill']}[obj.kind]||[obj.kind].filter(Boolean));
    const values=sourceValuesForInspectorOverride(obj,override);
    const nextLine=replaceLuaCallArgumentsInLine(currentLine,callNames,values);
    if(nextLine==null || nextLine===currentLine) return false;
    return replaceProjectSourceLine(fileIndex,lineNumber,nextLine);
  };
  const saveInspectorObjectToCode=obj=>{
    if(!obj?.key || !state.appProject) return null;
    const override=layoutOverrides[obj.key]||buildInspectorCodeRecord(obj);
    if(!applyInspectorOverrideToSource(obj,override)) return null;
    delete layoutOverrides[obj.key];
    layoutDirty=layoutOverrideCount()>0;
    inspectorCodeOverrides={};
    updateRuntimeLayoutSaveState?.();
    const loc=(obj.sourceInfo?.mapped||obj.sourceInfo)||null;
    if(loc) goToCodeLocation(Number.isInteger(loc.fileIndex)?loc.fileIndex:getMainCodeFileIndex(), Number(loc.line||loc.currentLine)||1);
    setLua(getProjectLua());
    return loc ? {fileIndex:Number.isInteger(loc.fileIndex)?loc.fileIndex:getMainCodeFileIndex(),line:Number(loc.line||loc.currentLine)||1} : null;
  };
  const setObjectOverride=(obj,next)=>{
    if(!obj?.key) return;
    const value={...(layoutOverrides[obj.key]||{})};
    ['x','y','w','h','r','fontSize'].forEach(key=>{
      if(next[key]!=null && Number.isFinite(Number(next[key]))) value[key]=Math.round(Number(next[key])*100)/100;
    });
    Object.keys(next||{}).forEach(key=>{
      if(['x','y','w','h','r','fontSize'].includes(key)) return;
      if(next[key]!==undefined) value[key]=next[key];
    });
    layoutOverrides[obj.key]=value;
    markLayoutDirty();
  };
  const getInspectorVariables=()=>{
    const obj=currentInspectorObject();
    if(!inspectorEnabled || !obj) return {items:[]};
    const ov=layoutOverrides[obj.key]||{};
    const items=inspectorEditableKeys(obj).map(key=>{
      const current=ov[key]!==undefined ? ov[key] : (key in obj ? obj[key] : (obj.colors?.[key] ?? obj.sourceVars?.[key]));
      const type=key==='kind'?'string':(current==null?'nil':Array.isArray(current)?'table':typeof current);
      return {name:key,type,value:current==null?'':current,readonly:key==='kind',canGoTo:true};
    });
    items.unshift({name:'key',type:'string',value:obj.key,readonly:true,canGoTo:false});
    return {key:obj.key,label:obj.label||obj.kind,items};
  };
  const replaceInspectorObjectSourceValue=(obj,name,value)=>{
    if(!obj?.sourceInfo || !obj?.sourceArgMap) return false;
    const argIndex=obj.sourceArgMap[name];
    if(!Number.isInteger(argIndex) || argIndex<1) return false;
    const loc=obj.sourceInfo.mapped || obj.sourceInfo;
    const fileIndex=Number.isInteger(loc.fileIndex)?loc.fileIndex:getMainCodeFileIndex();
    const lineNumber=Number(loc.line||loc.currentLine)||0;
    const file=state.appProject?.codeFiles?.[fileIndex];
    if(!file || lineNumber<1) return false;
    const lines=String(file.content||'').split(/\r?\n/);
    const currentLine=lines[lineNumber-1];
    if(currentLine==null) return false;
    const callNames=obj.sourceCallNames||({print:['print','print_'],spr:['spr'],sspr:['sspr'],r_spr:['r_spr'],animate:['animate']}[obj.kind]||[obj.kind].filter(Boolean));
    const nextLine=replaceLuaCallArgumentInLine(currentLine, callNames, argIndex, value);
    if(nextLine==null || nextLine===currentLine) return false;
    return replaceProjectSourceLine(fileIndex,lineNumber,nextLine);
  };
  const setInspectorVariable=(name,raw)=>{
    const obj=currentInspectorObject();
    if(!inspectorEnabled || !obj || !name || name==='key' || name==='kind') return false;
    const current=(layoutOverrides[obj.key]||{})[name] ?? (name in obj ? obj[name] : (obj.colors?.[name] ?? obj.sourceVars?.[name]));
    const value=coerceInspectorInput(current,raw);
    const sourceUpdated=replaceInspectorObjectSourceValue(obj,name,value);
    const nextSelected={...obj,[name]:value,colors:{...(obj.colors||{})},sourceVars:{...(obj.sourceVars||{})}};
    if(name in (obj.colors||{})) nextSelected.colors[name]=value;
    if(name in (obj.sourceVars||{})) nextSelected.sourceVars[name]=value;
    if(!sourceUpdated){
      setObjectOverride(obj,{[name]:value});
      saveInspectorObjectToCode(nextSelected);
    }
    inspectorSelected=nextSelected;
    inspectorSelected.screen=worldToScreenRect(inspectorSelected);
    return true;
  };
  const findInspectorObjectInProject=obj=>{
    if(!obj) return null;
    const files=codeFilesForRuntimeSearch();
    const terms=[];
    const addTerm=value=>{ const text=String(value??'').trim(); if(text && !terms.includes(text)) terms.push(text); };
    addTerm(obj.key);
    addTerm(obj.text);
    addTerm(obj.source);
    addTerm(String(obj.key||'').split(':').pop());
    const functionNames={rectfill:['rectfill'],rect:['rect'],line:['line'],circ:['circ'],circfill:['circfill'],print:['print','print_'],button:['ui_button','ui_buttons'],dropdown:['ui_dropdown'],arrange:['arrange'],spr:['spr'],sspr:['sspr'],r_spr:['r_spr'],animate:['animate']};
    const calls=functionNames[obj.kind]||[obj.kind].filter(Boolean);
    const termChecks=terms.filter(term=>term && term.length>1).map(term=>new RegExp(escapeRegExp(term)));
    const callChecks=calls.map(name=>new RegExp(`(^|[^A-Za-z0-9_])${escapeRegExp(name)}\\s*\\(`));
    for(const entry of files){
      const lines=entry.content.split(/\r?\n/);
      for(let i=0;i<lines.length;i++){
        const code=splitLuaLineComment(lines[i]).code;
        if(termChecks.some(re=>re.test(code))) return {fileIndex:entry.index,line:i+1,fileName:entry.name};
      }
    }
    for(const entry of files){
      const lines=entry.content.split(/\r?\n/);
      for(let i=0;i<lines.length;i++){
        const code=splitLuaLineComment(lines[i]).code;
        if(callChecks.some(re=>re.test(code))) return {fileIndex:entry.index,line:i+1,fileName:entry.name};
      }
    }
    return null;
  };
  const goToInspectorSelection=()=>{
    const obj=currentInspectorObject();
    if(!obj){ toast('No inspector element selected.'); return false; }
    const found=findInspectorObjectInProject(obj);
    if(found){
      goToCodeLine(found.line, found.fileIndex);
      toast(`Jumped to ${escapeHtml(obj.label||obj.kind||'element')} in ${escapeHtml(found.fileName)} at line ${found.line}.`);
      return true;
    }
    toast(`<b>Source unavailable:</b> Could not find ${escapeHtml(obj.label||obj.kind||'element')} in code. Add a stable id/key near the widget or draw call to make it easier to locate.`);
    return false;
  };
  const applyOverrideToRect=(key,geom)=>{
    const ov=getMergedInspectorOverride(key);
    if(!ov) return geom;
    return {...geom,x:Number.isFinite(Number(ov.x))?Number(ov.x):geom.x,y:Number.isFinite(Number(ov.y))?Number(ov.y):geom.y,w:Math.max(1,Number.isFinite(Number(ov.w))?Number(ov.w):geom.w),h:Math.max(1,Number.isFinite(Number(ov.h))?Number(ov.h):geom.h)};
  };
  const applyOverrideToLine=(key,geom)=>{
    const ov=getMergedInspectorOverride(key);
    if(!ov) return geom;
    return {...geom,x:Number.isFinite(Number(ov.x))?Number(ov.x):geom.x,y:Number.isFinite(Number(ov.y))?Number(ov.y):geom.y,w:Number.isFinite(Number(ov.w))?Number(ov.w):geom.w,h:Number.isFinite(Number(ov.h))?Number(ov.h):geom.h};
  };
  const applyOverrideToCircle=(key,geom)=>{
    const ov=getMergedInspectorOverride(key);
    if(!ov) return geom;
    const r=Number.isFinite(Number(ov.r))?Number(ov.r):(Number.isFinite(Number(ov.w))?Number(ov.w)/2:geom.r);
    return {...geom,x:Number.isFinite(Number(ov.x))?Number(ov.x):geom.x,y:Number.isFinite(Number(ov.y))?Number(ov.y):geom.y,r:Math.max(1,r)};
  };
  function inspectorTransformRect(kind,x0,y0,x1,y1,colorIndex,options={}){
    const seq=nextInspectorSequence(kind);
    const key=drawInspectorKey(kind,seq);
    const left=Math.min(Number(x0)||0,Number(x1)||0), right=Math.max(Number(x0)||0,Number(x1)||0);
    const top=Math.min(Number(y0)||0,Number(y1)||0), bottom=Math.max(Number(y0)||0,Number(y1)||0);
    const geom=applyOverrideToRect(key,{x:left,y:top,w:Math.abs(right-left)+1,h:Math.abs(bottom-top)+1});
    const ov=getMergedInspectorOverride(key)||{};
    const nextColor=ov.color!=null ? ov.color : colorIndex;
    addInspectorObject({key,kind,label:`${kind} #${seq}`,shape:'rect',priority:2,x:geom.x,y:geom.y,w:geom.w,h:geom.h,canResize:true,sourceInfo:options.sourceInfo||null,sourceArgMap:options.sourceArgMap||{},sourceCallNames:options.sourceCallNames||[kind],colors:{color:nextColor}});
    return {x0:geom.x,y0:geom.y,x1:geom.x+geom.w-1,y1:geom.y+geom.h-1,colorIndex:nextColor};
  }
  function inspectorTransformRectFill(x0,y0,a,b,colorIndex,options={}){
    const seq=nextInspectorSequence('rectfill');
    const key=drawInspectorKey('rectfill',seq);
    const hasColor=colorIndex!=null;
    const left=Number(x0)||0, top=Number(y0)||0;
    const right=hasColor?(Number(a)||0):left+(Number(a)||0);
    const bottom=hasColor?(Number(b)||0):top+(Number(b)||0);
    const geom=applyOverrideToRect(key,{x:Math.min(left,right),y:Math.min(top,bottom),w:Math.abs(right-left)+(hasColor?1:0),h:Math.abs(bottom-top)+(hasColor?1:0)});
    const ov=getMergedInspectorOverride(key)||{};
    const nextColor=ov.color!=null ? ov.color : colorIndex;
    addInspectorObject({key,kind:'rectfill',label:`rectfill #${seq}`,shape:'rect',priority:2,x:geom.x,y:geom.y,w:geom.w,h:geom.h,canResize:true,sourceInfo:options.sourceInfo||null,sourceArgMap:options.sourceArgMap||{},sourceCallNames:options.sourceCallNames||['rectfill'],colors:{color:nextColor}});
    return hasColor ? {x0:geom.x,y0:geom.y,a:geom.x+geom.w-1,b:geom.y+geom.h-1,colorIndex:nextColor} : {x0:geom.x,y0:geom.y,a:geom.w,b:geom.h,colorIndex:nextColor};
  }
  function inspectorTransformLine(x0,y0,x1,y1,colorIndex,options={}){
    const seq=nextInspectorSequence('line');
    const key=drawInspectorKey('line',seq);
    const geom=applyOverrideToLine(key,{x:Number(x0)||0,y:Number(y0)||0,w:(Number(x1)||0)-(Number(x0)||0),h:(Number(y1)||0)-(Number(y0)||0)});
    const ov=getMergedInspectorOverride(key)||{};
    const nextColor=ov.color!=null ? ov.color : colorIndex;
    addInspectorObject({key,kind:'line',label:`line #${seq}`,shape:'line',priority:2,x:geom.x,y:geom.y,w:geom.w,h:geom.h,canResize:true,sourceInfo:options.sourceInfo||null,sourceArgMap:options.sourceArgMap||{},sourceCallNames:options.sourceCallNames||['line'],colors:{color:nextColor}});
    return {x0:geom.x,y0:geom.y,x1:geom.x+geom.w,y1:geom.y+geom.h,colorIndex:nextColor};
  }
  function inspectorTransformCircle(kind,x,y,r,colorIndex,options={}){
    const seq=nextInspectorSequence(kind);
    const key=drawInspectorKey(kind,seq);
    const geom=applyOverrideToCircle(key,{x:Number(x)||0,y:Number(y)||0,r:Math.max(1,Number(r)||1)});
    const ov=getMergedInspectorOverride(key)||{};
    const nextColor=ov.color!=null ? ov.color : colorIndex;
    addInspectorObject({key,kind,label:`${kind} #${seq}`,shape:'circle',priority:2,x:geom.x,y:geom.y,w:geom.r*2,h:geom.r*2,r:geom.r,canResize:true,sourceInfo:options.sourceInfo||null,sourceArgMap:options.sourceArgMap||{},sourceCallNames:options.sourceCallNames||[kind],colors:{color:nextColor}});
    return {x:geom.x,y:geom.y,r:geom.r,colorIndex:nextColor};
  }
  function inspectorPreparePrint(text,x,y,fontSize,fill,outline,font,options={}){
    const seq=nextInspectorSequence('print');
    const sourceInfo=options.sourceInfo||null;
    const signature=[text,x,y,fontSize].map(value=>String(value??'')).join(':');
    const key=sourceInspectorKey('print',sourceInfo,seq,signature);
    const ov=getMergedInspectorOverride(key)||{};
    return {key,seq,sourceInfo,sourceArgMap:options.sourceArgMap||{},text:ov.text!==undefined?String(ov.text):String(text??''),x:Number.isFinite(Number(ov.x))?Number(ov.x):(Number(x)||0),y:Number.isFinite(Number(ov.y))?Number(ov.y):(Number(y)||0),fontSize:Math.max(1,Number.isFinite(Number(ov.fontSize))?Number(ov.fontSize):(Number.isFinite(Number(ov.h))?Number(ov.h):(Number(fontSize)||12))),fill:ov.fill!==undefined?ov.fill:fill,outline:ov.outline!==undefined?ov.outline:outline,font:ov.font!==undefined?ov.font:font};
  }
  function inspectorRecordPrint(info,width,height){
    addInspectorObject({key:info.key,kind:'print',label:`print #${info.seq}`,shape:'rect',priority:1,x:info.x,y:info.y,w:Math.max(1,width),h:Math.max(1,height),fontSize:info.fontSize,canResize:true,text:info.text,sourceInfo:info.sourceInfo||null,sourceArgMap:info.sourceArgMap||{},colors:{fill:info.fill,outline:info.outline,font:info.font}});
  }
  function inspectorPrepareSprite(kind,source,x,y,width,height,options={}){
    const seq=nextInspectorSequence(kind);
    const sourceInfo=options.sourceInfo||null;
    const signature=[source,x,y,width,height,options.flip,options.angle].map(value=>String(value??'')).join(':');
    const key=sourceInspectorKey(kind,sourceInfo,seq,signature);
    const ov=getMergedInspectorOverride(key)||{};
    const geom=applyOverrideToRect(key,{
      x:Number.isFinite(Number(ov.x))?Number(ov.x):(Number(x)||0),
      y:Number.isFinite(Number(ov.y))?Number(ov.y):(Number(y)||0),
      w:Math.max(1,Number.isFinite(Number(ov.w))?Number(ov.w):(Number(width)||1)),
      h:Math.max(1,Number.isFinite(Number(ov.h))?Number(ov.h):(Number(height)||1))
    });
    return {
      key,
      seq,
      kind,
      sourceInfo,
      source:String(source??''),
      x:geom.x,
      y:geom.y,
      w:geom.w,
      h:geom.h,
      sourceVars:{...(options.sourceVars||{})},
      sourceArgMap:{...(options.sourceArgMap||{})},
      sourceCallNames:options.sourceCallNames||[kind],
      flip:ov.flip!==undefined ? !!ov.flip : !!options.flip,
      angle:Number.isFinite(Number(ov.angle)) ? Number(ov.angle) : (Number(options.angle)||0)
    };
  }
  function inspectorRecordSprite(info){
    addInspectorObject({key:info.key,kind:info.kind,label:`${info.kind} #${info.seq}`,shape:'rect',priority:2,x:info.x,y:info.y,w:Math.max(1,info.w),h:Math.max(1,info.h),canResize:true,source:info.source,flip:!!info.flip,angle:Number(info.angle)||0,sourceVars:{...(info.sourceVars||{})},sourceArgMap:{...(info.sourceArgMap||{})},sourceCallNames:info.sourceCallNames||[info.kind],colors:{flip:!!info.flip}});
  }
  function inspectLuaWidgetFromStack(kind,index){
    if(!L || !lua || !lua.lua_istable(L,index)) return;
    const read=name=>{
      lua.lua_getfield(L,index,to_luastring(name));
      let value=null;
      if(lua.lua_isnumber(L,-1)) value=lua.lua_tonumber(L,-1);
      else if(lua.lua_isboolean(L,-1)) value=!!lua.lua_toboolean(L,-1);
      else if(lua.lua_isstring(L,-1)){ const raw=lua.lua_tolstring(L,-1); value=raw?to_jsstring(raw):''; }
      lua.lua_pop(L,1);
      return value;
    };
    const write=(name,value)=>{
      if(value==null) return;
      if(typeof value==='number' || Number.isFinite(Number(value))) lua.lua_pushnumber(L,Number(value));
      else if(typeof value==='boolean') lua.lua_pushboolean(L,value?1:0);
      else lua.lua_pushstring(L,to_luastring(String(value)));
      lua.lua_setfield(L,index,to_luastring(name));
    };
    const explicitId=read('id')||read('layout_id')||read('layoutId');
    const initialLabel=read('label')||read('name')||read('text')||'';
    const seq=nextInspectorSequence(kind);
    const key=widgetInspectorKey(kind,seq,initialLabel,explicitId);
    const ov=getMergedInspectorOverride(key)||{};
    const label=ov.text!==undefined ? String(ov.text) : (ov.label!==undefined ? String(ov.label) : initialLabel);
    const widgetType=String(read('type')||'rect').toLowerCase();
    let x=Number(read('x'))||0, y=Number(read('y'))||0;
    let w=Math.max(1,Number(read('w'))||84), h=Math.max(1,Number(read('h'))||18);
    let r=Math.max(1,Number(read('r')||read('radius'))||8);
    let bg=read('bg'), border=read('border'), textColor=read('text'), hoverBg=read('hover_bg'), hoverBorder=read('hover_border'), pressedBg=read('pressed_bg'), pressedBorder=read('pressed_border'), textSize=read('text_size'), labelX=read('label_x'), labelY=read('label_y');
    const isCircle=widgetType==='circ'||widgetType==='circle';
    if(isCircle){
      const geom=applyOverrideToCircle(key,{x,y,r});
      x=geom.x; y=geom.y; r=geom.r; w=r*2; h=r*2;
      write('x',x); write('y',y); write('r',r);
    }else{
      const geom=applyOverrideToRect(key,{x,y,w,h});
      x=geom.x; y=geom.y; w=geom.w; h=geom.h;
      write('x',x); write('y',y); write('w',w); write('h',h);
    }
    const colorKeys=['bg','border','text','hover_bg','hover_border','pressed_bg','pressed_border','text_size','label_x','label_y','font','func'];
    const colors={};
    colorKeys.forEach(field=>{
      const value=ov[field]!==undefined ? ov[field] : read(field);
      colors[field]=value;
      if(ov[field]!==undefined) write(field,value);
    });
    const displayText=label;
    if(ov.label!==undefined || ov.text!==undefined){
      write('label',displayText);
      if(read('text')!=null || ov.text!==undefined) write('text',displayText);
    }
    addInspectorObject({key,kind,label:`${kind}${displayText?`: ${displayText}`:''}`,shape:isCircle?'circle':'rect',priority:kind==='arrange'?3:5,x,y,w,h,r:isCircle?r:0,canResize:true,text:displayText,colors});
  }
  function inspectorBeginFrame(){ inspectorCaptureMode='frame'; inspectorSeq={}; inspectorOrder=0; inspectorObjects=(inspectorEnabled && state.activeView==='runtime') ? inspectorStaticObjects.map(obj=>{ const next={...obj,order:++inspectorOrder}; next.screen=worldToScreenRect(next); return next; }) : []; }
  function inspectorBeginStaticCapture(){ inspectorCaptureMode='static'; inspectorStaticObjects=[]; inspectorSeq={}; inspectorOrder=0; }
  function inspectorEndStaticCapture(){ inspectorCaptureMode='frame'; inspectorSeq={}; inspectorOrder=0; }
  const hitInspectorObject=(obj,point)=>{
    const s=obj.screen||worldToScreenRect(obj), px=point.x, py=point.y;
    if(obj.shape==='circle') return Math.hypot(px-s.cx,py-s.cy)<=s.r+5;
    if(obj.shape==='line'){
      const dx=s.x1-s.x0, dy=s.y1-s.y0, len2=dx*dx+dy*dy;
      if(len2<=0) return Math.hypot(px-s.x0,py-s.y0)<=5;
      const t=clamp(((px-s.x0)*dx+(py-s.y0)*dy)/len2,0,1);
      return Math.hypot(px-(s.x0+t*dx),py-(s.y0+t*dy))<=5;
    }
    return px>=s.x-3 && px<=s.x+s.w+3 && py>=s.y-3 && py<=s.y+s.h+3;
  };
  const findInspectorObjectsAt=point=>{
    const matches=[];
    for(const obj of inspectorObjects) if(hitInspectorObject(obj,point)) matches.push(obj);
    matches.sort((a,b)=>b.priority-a.priority || b.order-a.order);
    return matches;
  };
  const findInspectorObjectAt=point=>{
    return findInspectorObjectsAt(point)[0]||null;
  };
  const cycleInspectorObjectAt=point=>{
    const matches=findInspectorObjectsAt(point);
    if(!matches.length) return null;
    const currentIndex=inspectorSelected?matches.findIndex(obj=>obj.key===inspectorSelected.key):-1;
    const next=matches[(currentIndex+1+matches.length)%matches.length]||matches[0];
    inspectorSelected=next;
    inspectorHover=next;
    inspectorPage=0;
    openRuntimeVarsForInspectorSelection?.();
    return next;
  };
  const isInspectorResizeHit=(obj,point)=>{
    if(!obj?.canResize) return false;
    const s=obj.screen||worldToScreenRect(obj);
    if(obj.shape==='circle') return Math.abs(Math.hypot(point.x-s.cx,point.y-s.cy)-s.r)<=8;
    const hx=(obj.shape==='line')?s.x1:s.x+s.w, hy=(obj.shape==='line')?s.y1:s.y+s.h;
    return Math.abs(point.x-hx)<=8 && Math.abs(point.y-hy)<=8;
  };
  const inspectorPanelEntries=obj=>{
    const page=inspectorPage%3, status=getInspectorRecordStatus(obj);
    if(page===1){
      const rows=Object.entries(obj.colors||{}).map(([k,v])=>[k,inspectorParamLabel(k,v)]);
      return {title:`INSPECT COLORS (${status})`, label:obj.label||obj.kind, rows:rows.length?rows:[['info','no color params']], hint:'Right-click overlapping objects to cycle selection.'};
    }
    if(page===2){
      return {title:`INSPECT SOURCE (${status})`, label:obj.label||obj.kind, rows:[['kind',obj.kind],['key',obj.key],['mode','go to & save'],['left click','cycle data'],['drag','move'],['corner/edge','resize']], hint:'Go to & Save writes the current inspected values into editable code.'};
    }
    const rows=[['x',Math.round((Number(obj.x)||0)*100)/100],['y',Math.round((Number(obj.y)||0)*100)/100],['w',Math.round((Number(obj.w)||0)*100)/100],['h',Math.round((Number(obj.h)||0)*100)/100]];
    if(obj.r) rows.push(['r',Math.round(obj.r*100)/100]);
    if(obj.fontSize) rows.push(['font_size',Math.round(obj.fontSize*100)/100]);
    if(obj.kind==='spr' || obj.kind==='sspr' || obj.kind==='r_spr' || obj.kind==='animate') rows.push(['source',obj.source||'']);
    return {title:`INSPECT POSITION (${status})`, label:obj.label||obj.kind, rows, hint:'Left-click the selected object again to cycle position, color, and source data.'};
  };
  const getInspectorPointerInfo=()=>{
    if(!inspectorEnabled) return null;
    const mx=input.mouse.x|0;
    const my=input.mouse.y|0;
    const info={x:mx,y:my,mode:inspectorPage%3===1?'color':'coords'};
    if(info.mode==='color'){
      const data=ctx.getImageData(clamp(mx,0,GAME_W-1),clamp(my,0,GAME_H-1),1,1).data;
      let paletteIndex=-1;
      if(data[3]!==0){
        for(let i=0;i<projectRef.palette.length;i++){
          const rgb=hexToRgb(projectRef.palette[i]);
          if(rgb && rgb.r===data[0] && rgb.g===data[1] && rgb.b===data[2]){
            paletteIndex=i;
            break;
          }
        }
      }
      info.paletteIndex=paletteIndex;
      info.r=data[0]|0;
      info.g=data[1]|0;
      info.b=data[2]|0;
      info.hex=`#${[data[0],data[1],data[2]].map(value=>value.toString(16).padStart(2,'0')).join('')}`;
    }
    return info;
  };
  function ensureInspectorOverlay(){
    if(inspectorCanvas) return;
    inspectorCanvas=document.createElement('canvas');
    inspectorCanvas.className='runtimeInspectorCanvas';
    inspectorCanvas.setAttribute('aria-hidden','true');
    inspectorCtx=inspectorCanvas.getContext('2d');
    stage.appendChild(inspectorCanvas);
    const pointerPoint=e=>clientToMouse(e.clientX,e.clientY);
    inspectorCanvas.addEventListener('contextmenu',e=>{ e.preventDefault(); e.stopPropagation(); },{passive:false});
    inspectorCanvas.addEventListener('pointerdown',e=>{
      if(!inspectorEnabled) return;
      const point=pointerPoint(e);
      if(e.button===2){
        const nextObj=cycleInspectorObjectAt(point);
        inspectorHover=nextObj;
        inspectorSelected=nextObj;
        inspectorPage=0;
        inspectorDrag=null;
        inspectorCanvas.classList.remove('dragging');
        renderInspectorOverlay(point);
        e.preventDefault(); e.stopPropagation();
        return;
      }
      const obj=findInspectorObjectAt(point);
      const touchCycleMatches=e.pointerType==='touch' ? findInspectorObjectsAt(point) : [];
      const previousSelectedKey=inspectorSelected?.key||null;
      inspectorHover=obj;
      if(!obj){
        inspectorSelected=null;
        renderInspectorOverlay();
        e.preventDefault(); e.stopPropagation();
        return;
      }
      const sameSelection=inspectorSelected?.key===obj.key;
      inspectorSelected=obj;
      inspectorDrag={key:obj.key,sameSelection,mode:isInspectorResizeHit(obj,point)?'resize':'move',startPoint:point,startWorld:screenToWorld(point.x,point.y),startGeom:geometryFromObject(obj),moved:false,touchCycleMatches,previousSelectedKey};
      inspectorCanvas.classList.add('dragging');
      try{ inspectorCanvas.setPointerCapture(e.pointerId); }catch(_){}
      renderInspectorOverlay();
      e.preventDefault(); e.stopPropagation();
    },{passive:false});
    inspectorCanvas.addEventListener('pointermove',e=>{
      if(!inspectorEnabled) return;
      const point=pointerPoint(e);
      if(inspectorDrag && inspectorSelected){
        const world=screenToWorld(point.x,point.y), dx=world.x-inspectorDrag.startWorld.x, dy=world.y-inspectorDrag.startWorld.y;
        if(Math.abs(point.x-inspectorDrag.startPoint.x)>1 || Math.abs(point.y-inspectorDrag.startPoint.y)>1) inspectorDrag.moved=true;
        const base=inspectorDrag.startGeom, next={...base};
        if(inspectorDrag.mode==='move'){ next.x=base.x+dx; next.y=base.y+dy; }
        else if(inspectorSelected.shape==='circle'){ next.r=Math.max(1,Math.hypot(world.x-base.x,world.y-base.y)); next.w=next.r*2; next.h=next.r*2; }
        else if(inspectorSelected.kind==='print'){ next.w=Math.max(1,world.x-base.x); next.h=Math.max(1,world.y-base.y); next.fontSize=Math.max(1,next.h); }
        else{ next.w=inspectorSelected.shape==='line'?world.x-base.x:Math.max(1,world.x-base.x); next.h=inspectorSelected.shape==='line'?world.y-base.y:Math.max(1,world.y-base.y); }
        setObjectOverride(inspectorSelected,next);
        inspectorSelected={...inspectorSelected,...next};
        inspectorSelected.screen=worldToScreenRect(inspectorSelected);
      }else{
        inspectorHover=findInspectorObjectAt(point);
      }
      renderInspectorOverlay(point);
      e.preventDefault(); e.stopPropagation();
    },{passive:false});
    inspectorCanvas.addEventListener('pointerup',e=>{
      if(!inspectorEnabled) return;
      const point=pointerPoint(e), clicked=inspectorDrag && !inspectorDrag.moved;
      if(clicked && inspectorSelected){
        const touchMatches=inspectorDrag.touchCycleMatches||[];
        const previousKey=inspectorDrag.previousSelectedKey;
        const previousIndex=previousKey ? touchMatches.findIndex(obj=>obj.key===previousKey) : -1;
        if(e.pointerType==='touch' && touchMatches.length>=2 && previousIndex>=0){
          const next=touchMatches[(previousIndex+1)%touchMatches.length]||touchMatches[0];
          inspectorSelected=next;
          inspectorHover=next;
          inspectorPage=0;
        }else{
          inspectorPage=inspectorDrag.sameSelection?((inspectorPage+1)%3):0;
        }
        openRuntimeVarsForInspectorSelection?.();
      }
      inspectorDrag=null;
      inspectorCanvas.classList.remove('dragging');
      inspectorHover=findInspectorObjectAt(point);
      renderInspectorOverlay(point);
      e.preventDefault(); e.stopPropagation();
    },{passive:false});
    inspectorCanvas.addEventListener('contextmenu',e=>{
      if(!inspectorEnabled) return;
      e.preventDefault(); e.stopPropagation();
    },{passive:false});
    ['pointercancel','lostpointercapture'].forEach(type=>inspectorCanvas.addEventListener(type,e=>{
      inspectorDrag=null;
      inspectorCanvas.classList.remove('dragging');
      e.preventDefault(); e.stopPropagation();
    },{passive:false}));
  }
  function positionInspectorOverlay(){
    ensureInspectorOverlay();
    const stageRect=stage.getBoundingClientRect(), canvasRect=canvas.getBoundingClientRect();
    inspectorCanvas.width=GAME_W;
    inspectorCanvas.height=GAME_H;
    inspectorCanvas.style.left=`${Math.round(canvasRect.left-stageRect.left)}px`;
    inspectorCanvas.style.top=`${Math.round(canvasRect.top-stageRect.top)}px`;
    inspectorCanvas.style.width=`${Math.round(canvasRect.width)}px`;
    inspectorCanvas.style.height=`${Math.round(canvasRect.height)}px`;
  }
  function renderInspectorOverlay(){
    ensureInspectorOverlay();
    positionInspectorOverlay();
    inspectorCanvas.classList.toggle('active', inspectorEnabled && state.activeView==='runtime');
    if(!inspectorEnabled || state.activeView!=='runtime'){
      inspectorCtx?.clearRect(0,0,inspectorCanvas.width,inspectorCanvas.height);
      return;
    }
    const ctxi=inspectorCtx;
    ctxi.clearRect(0,0,GAME_W,GAME_H);
    ctxi.lineWidth=1;
    for(const obj of inspectorObjects){
      const s=obj.screen||worldToScreenRect(obj), active=obj.key===(inspectorSelected?.key), hover=obj.key===(inspectorHover?.key);
      ctxi.save();
      ctxi.strokeStyle=active?'rgba(255,214,102,.95)':hover?'rgba(91,216,255,.95)':'rgba(255,255,255,.26)';
      ctxi.fillStyle=active?'rgba(255,214,102,.12)':hover?'rgba(91,216,255,.10)':'rgba(255,255,255,.035)';
      ctxi.setLineDash(active||hover?[]:[4,3]);
      if(obj.shape==='circle'){ ctxi.beginPath(); ctxi.arc(s.cx,s.cy,s.r,0,Math.PI*2); ctxi.fill(); ctxi.stroke(); }
      else if(obj.shape==='line'){ ctxi.beginPath(); ctxi.moveTo(s.x0,s.y0); ctxi.lineTo(s.x1,s.y1); ctxi.stroke(); }
      else{ ctxi.fillRect(s.x,s.y,s.w,s.h); ctxi.strokeRect(s.x,s.y,s.w,s.h); }
      if(active||hover){
        const hx=obj.shape==='line'?s.x1:(obj.shape==='circle'?s.cx+s.r:s.x+s.w), hy=obj.shape==='line'?s.y1:(obj.shape==='circle'?s.cy:s.y+s.h);
        ctxi.setLineDash([]); ctxi.fillStyle=active?'#ffd666':'#5bd8ff'; ctxi.fillRect(Math.round(hx)-3,Math.round(hy)-3,6,6);
      }
      ctxi.restore();
    }
  }
  const nudgeInspectorSelection=(dx,dy)=>{
    const obj=currentInspectorObject();
    if(!inspectorEnabled || state.activeView!=='runtime' || !obj) return false;
    const next={x:(Number(obj.x)||0)+dx,y:(Number(obj.y)||0)+dy};
    setObjectOverride(obj,next);
    inspectorSelected={...obj,...next};
    inspectorSelected.screen=worldToScreenRect(inspectorSelected);
    renderInspectorOverlay();
    return true;
  };
  const INSPECTOR_NUDGE_DELAYS=[220,170,130,105,82,64,50,38,28,20,16];
  const stopInspectorKeyNudge=key=>{
    if(!inspectorKeyNudge) return;
    if(!key || inspectorKeyNudge.key===key) inspectorKeyNudge=null;
  };
  const startInspectorKeyNudge=(key,dx,dy)=>{
    if(!inspectorEnabled || state.activeView!=='runtime' || !currentInspectorObject()) return false;
    if(inspectorKeyNudge?.key===key && inspectorKeyNudge.dx===dx && inspectorKeyNudge.dy===dy) return true;
    inspectorKeyNudge={key,dx,dy,steps:1,nextAt:performance.now()+INSPECTOR_NUDGE_DELAYS[0]};
    nudgeInspectorSelection(dx,dy);
    return true;
  };
  const tickInspectorNudge=now=>{
    if(!inspectorKeyNudge || !inspectorEnabled || state.activeView!=='runtime' || !currentInspectorObject()) return;
    if(now<inspectorKeyNudge.nextAt) return;
    nudgeInspectorSelection(inspectorKeyNudge.dx,inspectorKeyNudge.dy);
    const nextStep=Math.min(INSPECTOR_NUDGE_DELAYS.length-1, inspectorKeyNudge.steps);
    inspectorKeyNudge.steps++;
    inspectorKeyNudge.nextAt=now+INSPECTOR_NUDGE_DELAYS[nextStep];
  };
  const updateInspectorControlNudge=()=>{
    if(!inspectorEnabled || state.activeView!=='runtime' || !currentInspectorObject()) return stopInspectorKeyNudge();
    const digitalDx=(input.btn[3]?1:0)-(input.btn[2]?1:0);
    const digitalDy=(input.btn[1]?1:0)-(input.btn[0]?1:0);
    const joy=input.joy[0]||{x:0,y:0};
    const joyDx=Math.abs(joy.x)>=0.35 ? (joy.x>0?1:-1) : 0;
    const joyDy=Math.abs(joy.y)>=0.35 ? (joy.y>0?1:-1) : 0;
    const dx=digitalDx||joyDx;
    const dy=digitalDy||joyDy;
    if(!dx && !dy) return stopInspectorKeyNudge();
    if(inspectorKeyNudge && !String(inspectorKeyNudge.key||'').startsWith('pad:') && inspectorKeyNudge.dx===dx && inspectorKeyNudge.dy===dy) return;
    const key=`pad:${dx},${dy}`;
    startInspectorKeyNudge(key,dx,dy);
  };
  const handleInspectorKey=(key,down)=>{
    const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(!dirs[key]) return false;
    if(!down){ stopInspectorKeyNudge(key); return true; }
    if(!inspectorEnabled || state.activeView!=='runtime' || !currentInspectorObject()) return false;
    const [dx,dy]=dirs[key];
    return startInspectorKeyNudge(key,dx,dy);
  };
  function setInspectorEnabled(next){
    inspectorEnabled=!!next;
    syncProfilerHook();
    ensureInspectorOverlay();
    if(!inspectorEnabled){ inspectorSelected=null; inspectorHover=null; inspectorDrag=null; stopInspectorKeyNudge(); }
    renderInspectorOverlay();
    updateRuntimeLayoutSaveState?.();
    return inspectorEnabled;
  }
  function inspectorFinishFrame(){
    if(inspectorEnabled){
      if(inspectorSelected) inspectorSelected=inspectorObjects.find(obj=>obj.key===inspectorSelected.key)||inspectorSelected;
      if(inspectorHover) inspectorHover=inspectorObjects.find(obj=>obj.key===inspectorHover.key)||inspectorHover;
      renderInspectorOverlay();
    }else if(inspectorCanvas){
      renderInspectorOverlay();
    }
  }
  loadRuntimeLayoutOverrides();
  function clip(x,y,w,h){ if(arguments.length===0||x==null){ clipRect=null; return 0; } clipRect={x:Number(x)||0,y:Number(y)||0,w:Math.max(0,Number(w)||0),h:Math.max(0,Number(h)||0)}; return 0; }
  function clipPush(){ if(!clipRect) return false; ctx.save(); ctx.beginPath(); ctx.rect(Math.round(clipRect.x),Math.round(clipRect.y),Math.round(clipRect.w),Math.round(clipRect.h)); ctx.clip(); return true; }
  function clipPop(active){ if(active) ctx.restore(); }
  function cls(clearColor){ const fill=resolvePrintColor(clearColor)||'rgb(0,0,0)'; ctx.fillStyle=fill; ctx.fillRect(0,0,GAME_W,GAME_H); if(lastColorCall&&clearColor!=null&&String(clearColor).trim()===lastColorCall.value){ col.r=lastColorCall.prev.r; col.g=lastColorCall.prev.g; col.b=lastColorCall.prev.b; } lastColorCall=null; }
  function camera(x,y){ if(x==null&&y==null){ camx=0; camy=0; return 0; } camx=(x==null?0:Number(x)||0); camy=(y==null?0:Number(y)||0); return 0; }
  function toColorByte(value,fallback){ const n=Number(value); if(!Number.isFinite(n)) return fallback|0; return Math.max(0,Math.min(255,Math.round(n)))|0; }
  function color(r,g,b){ const prev={r:col.r,g:col.g,b:col.b}; col.r=toColorByte(r,col.r); col.g=toColorByte(g,col.g); col.b=toColorByte(b,col.b); const next=`rgb(${col.r},${col.g},${col.b})`; lastColorCall={value:next,prev}; return next; }
  function sty(){ return `rgb(${col.r},${col.g},${col.b})`; }
  function normalizePalColorToken(value){ return String(value||'').trim().toLowerCase(); }
  function basePaletteColor(index){ const value=projectRef.palette[index|0]; return value||sty(); }
  function applyPalRemap(index,colorValue){
    if(Number.isFinite(index) && palIndexRemap.has(index|0)) return palIndexRemap.get(index|0);
    const token=normalizePalColorToken(colorValue);
    if(token && palColorRemap.has(token)) return palColorRemap.get(token);
    return colorValue;
  }
  function paletteColor(index){ return applyPalRemap(index|0, basePaletteColor(index)); }
  function resolveDrawColor(value){
    if(value==null||value==="") return null;
    if(typeof value==="number"&&Number.isFinite(value)) return paletteColor(value|0);
    const s=String(value).trim();
    if(/^\d+$/.test(s)) return paletteColor(parseInt(s,10));
    const token=normalizePalColorToken(s);
    return (token && palColorRemap.has(token)) ? palColorRemap.get(token) : (s||null);
  }
  function pal(from,to){
    if(arguments.length===0 || (from==null&&to==null)){
      if(palIndexRemap.size || palColorRemap.size){
        palIndexRemap.clear();
        palColorRemap.clear();
        palVersion++;
        tileCache.clear();
      }
      return 0;
    }
    const sourceRaw=String(from??'').trim();
    if(!sourceRaw) return 0;
    const sourceIsIndex=/^-?\d+$/.test(sourceRaw);
    if(to==null || String(to).trim()===''){
      const removed=sourceIsIndex
        ? palIndexRemap.delete(parseInt(sourceRaw,10)|0)
        : palColorRemap.delete(normalizePalColorToken(sourceRaw));
      if(removed){
        palVersion++;
        tileCache.clear();
      }
      return 0;
    }
    const targetColor=resolveDrawColor(to);
    if(!targetColor) return 0;
    if(sourceIsIndex){
      const sourceIndex=parseInt(sourceRaw,10)|0;
      if(palIndexRemap.get(sourceIndex)!==targetColor){
        palIndexRemap.set(sourceIndex, targetColor);
        palVersion++;
        tileCache.clear();
      }
    }else{
      const sourceToken=normalizePalColorToken(sourceRaw);
      if(palColorRemap.get(sourceToken)!==targetColor){
        palColorRemap.set(sourceToken, targetColor);
        palVersion++;
        tileCache.clear();
      }
    }
    return 0;
  }
  function resolvePrintColor(value){ if(value==null) return null; if(typeof value==='string'&&value.trim().toLowerCase()==='nil') return null; return resolveDrawColor(value); }
  function resolvePrintFont(value, fallbackFont){ const raw=String(value??'').trim(); if(!raw||raw.toLowerCase()==='nil') return fallbackFont||DEFAULT_PRINT_FONT; return normalizePrintFontName(raw); }
  function hexToRgb(value){
    const s=String(value||'').trim();
    if(/^#([0-9a-f]{3})$/i.test(s)){
      const m=s.slice(1);
      return {r:parseInt(m[0]+m[0],16),g:parseInt(m[1]+m[1],16),b:parseInt(m[2]+m[2],16)};
    }
    if(/^#([0-9a-f]{6})$/i.test(s)){
      return {r:parseInt(s.slice(1,3),16),g:parseInt(s.slice(3,5),16),b:parseInt(s.slice(5,7),16)};
    }
    const rgb=s.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/i);
    return rgb ? {r:parseInt(rgb[1],10),g:parseInt(rgb[2],10),b:parseInt(rgb[3],10)} : null;
  }
  function pixelFillStyle(colorValue){ return resolveDrawColor(colorValue) || sty(); }
  function pset(x,y,colorIndex){
    const _cp=clipPush();
    const size=Math.max(1,Math.round(viewZoom));
    ctx.fillStyle=pixelFillStyle(colorIndex);
    ctx.fillRect(sx(x),sy(y),size,size);
    clipPop(_cp);
  }
  function pget(x,y){
    const px=clamp(sx(x),0,GAME_W-1), py=clamp(sy(y),0,GAME_H-1);
    const data=ctx.getImageData(px,py,1,1).data;
    if(data[3]===0) return -1;
    for(let i=0;i<projectRef.palette.length;i++){
      const rgb=hexToRgb(projectRef.palette[i]);
      if(rgb && rgb.r===data[0] && rgb.g===data[1] && rgb.b===data[2]) return i;
    }
    return -1;
  }
  function line(x0,y0,x1,y1,colorIndex){
    const _cp=clipPush();
    let ax=Math.round(Number(x0)||0), ay=Math.round(Number(y0)||0), bx=Math.round(Number(x1)||0), by=Math.round(Number(y1)||0);
    const dx=Math.abs(bx-ax), sxStep=ax<bx?1:-1, dy=-Math.abs(by-ay), syStep=ay<by?1:-1;
    let err=dx+dy;
    const size=Math.max(1,Math.round(viewZoom));
    ctx.fillStyle=pixelFillStyle(colorIndex);
    while(true){
      ctx.fillRect(sx(ax),sy(ay),size,size);
      if(ax===bx && ay===by) break;
      const e2=err*2;
      if(e2>=dy){ err+=dy; ax+=sxStep; }
      if(e2<=dx){ err+=dx; ay+=syStep; }
    }
    clipPop(_cp);
  }
  function rect(x0,y0,x1,y1,colorIndex){
    const _cp=clipPush();
    const left=Math.round(Math.min(Number(x0)||0,Number(x1)||0));
    const right=Math.round(Math.max(Number(x0)||0,Number(x1)||0));
    const top=Math.round(Math.min(Number(y0)||0,Number(y1)||0));
    const bottom=Math.round(Math.max(Number(y0)||0,Number(y1)||0));
    const style=colorIndex==null?sty():paletteColor(colorIndex);
    ctx.fillStyle=style;
    for(let x=left;x<=right;x++){ pset(x,top,colorIndex); pset(x,bottom,colorIndex); }
    for(let y=top;y<=bottom;y++){ pset(left,y,colorIndex); pset(right,y,colorIndex); }
    clipPop(_cp);
  }
  function rectfill(x0,y0,a,b,colorIndex,outlineColor){
    const _cp=clipPush();
    const hasPaletteColor=colorIndex!=null;
    const left=Number(x0)||0, top=Number(y0)||0;
    const right=hasPaletteColor?(Number(a)||0):left+(Number(a)||0);
    const bottom=hasPaletteColor?(Number(b)||0):top+(Number(b)||0);
    const x=Math.min(left,right), y=Math.min(top,bottom);
    const w=Math.abs(right-left)+(hasPaletteColor?1:0);
    const h=Math.abs(bottom-top)+(hasPaletteColor?1:0);
    ctx.fillStyle=hasPaletteColor?(resolveDrawColor(colorIndex)||sty()):sty();
    ctx.fillRect(sx(x),sy(y),Math.max(1,Math.round(w*viewZoom)),Math.max(1,Math.round(h*viewZoom)));
    if(outlineColor!=null) rect(x,y,x+w-1,y+h-1,outlineColor);
    clipPop(_cp);
  }
  function circ(x,y,r,colorIndex){
    const _cp=clipPush();
    let cx=Math.round(Number(x)||0), cy=Math.round(Number(y)||0), rr=Math.max(0,Math.round(Number(r)||0));
    let px=rr, py=0, err=1-rr;
    while(px>=py){
      pset(cx+px,cy+py,colorIndex); pset(cx+py,cy+px,colorIndex); pset(cx-py,cy+px,colorIndex); pset(cx-px,cy+py,colorIndex);
      pset(cx-px,cy-py,colorIndex); pset(cx-py,cy-px,colorIndex); pset(cx+py,cy-px,colorIndex); pset(cx+px,cy-py,colorIndex);
      py++;
      if(err<0){ err += 2*py+1; } else { px--; err += 2*(py-px+1); }
    }
    clipPop(_cp);
  }
  function circfill(x,y,r,colorIndex,outlineColor){
    const _cp=clipPush();
    const cx=Math.round(Number(x)||0), cy=Math.round(Number(y)||0), rr=Math.max(0,Math.round(Number(r)||0));
    for(let dy=-rr;dy<=rr;dy++){
      const span=Math.floor(Math.sqrt(Math.max(0,rr*rr-dy*dy)));
      line(cx-span,cy+dy,cx+span,cy+dy,colorIndex);
    }
    if(outlineColor!=null) circ(cx,cy,rr,outlineColor);
    clipPop(_cp);
  }
  function default_font(font,size,colorValue){ const fileMenuFont=normalizePrintFontName(projectRef.settings&&projectRef.settings.defaultPrintFont); defaultPrintState.font=resolvePrintFont(font, fileMenuFont); if(font==null || (typeof font==='string'&&font.trim().toLowerCase()==='nil')) defaultPrintState.font=null; if(size==null || (typeof size==='string'&&size.trim().toLowerCase()==='nil')) defaultPrintState.size=null; else defaultPrintState.size=Math.max(1, Number(size)||12); if(colorValue==null || (typeof colorValue==='string'&&colorValue.trim().toLowerCase()==='nil')) defaultPrintState.color=null; else { const parsed=resolvePrintColor(colorValue); defaultPrintState.color=parsed!=null?parsed:null; } return 0; }
  function printTextSegments(text,fill){
    const source=String(text);
    const segments=[];
    let segment='', segmentFill=fill;
    const flush=()=>{ if(segment){ segments.push({text:segment,fill:segmentFill}); segment=''; } };
    for(let i=0;i<source.length;i++){
      const code=source.charCodeAt(i);
      if(code>=0 && code<=31 && projectRef.palette[code]){
        flush();
        segmentFill=paletteColor(code);
      } else {
        segment+=source[i];
      }
    }
    flush();
    return segments.length?segments:[{text:'',fill}];
  }
  function print(t,a,b,c,d,e,f,g){
    const _cp=clipPush();
    const oldFill=ctx.fillStyle, oldStroke=ctx.strokeStyle;
    const fileMenuFont=normalizePrintFontName(projectRef.settings&&projectRef.settings.defaultPrintFont);
    const defaultFont=defaultPrintState.font||fileMenuFont;
    const defaultFontSize=defaultPrintState.size==null?12:defaultPrintState.size;
    const defaultFill=defaultPrintState.color??sty();
    let text=t, x=0, y=0, fontSize=defaultFontSize, fill=defaultFill, outline=null, font=defaultFont;
    const sourceArgMap={text:1};
    if(arguments.length>=4&&typeof a==='number'&&typeof b==='number'&&typeof c==='number'){
      fontSize=(a==null||String(a).trim().toLowerCase()==='nil')?defaultFontSize:(Number(a)||defaultFontSize);
      x=b;
      y=c;
      sourceArgMap.fontSize=2; sourceArgMap.x=3; sourceArgMap.y=4; sourceArgMap.fill=5; sourceArgMap.outline=6; sourceArgMap.font=7;
      const parsedFill=resolvePrintColor(d);
      if(parsedFill!=null) fill=parsedFill;
      outline=resolvePrintColor(e);
      font=resolvePrintFont(f, defaultFont);
    } else if(a!=null&&b!=null&&c!=null&&typeof a==='number'&&typeof b==='number'&&typeof c==='number'){
      x=0;
      y=0;
      fill=`rgb(${a|0},${b|0},${c|0})`;
    } else if(typeof a==='string' || (typeof a==='number' && (b==null||typeof b!=='number'||c!=null))){
      sourceArgMap.fill=2; sourceArgMap.outline=3;
      const parsedFill=resolvePrintColor(a);
      if(parsedFill!=null) fill=parsedFill;
      outline=resolvePrintColor(b);
    } else {
      if(typeof a==='number'){
        x=a;
        y=(typeof b==='number')?b:0;
        sourceArgMap.x=2; sourceArgMap.y=3;
      } else {
        if(a!=null) fontSize=(Number(a)||defaultFontSize);
        x=(typeof b==='number')?b:0;
        y=(typeof c==='number')?c:0;
        sourceArgMap.fontSize=2; sourceArgMap.x=3; sourceArgMap.y=4;
      }
      if(typeof a!=='number'){
        sourceArgMap.outline=3; sourceArgMap.fill=4;
        outline=resolvePrintColor(b);
        const parsedFill=resolvePrintColor(c);
        if(parsedFill!=null) fill=parsedFill;
      }
    }
    const sourceInfo=pendingPrintSourceInfo||luaCallerSourceInfo(2);
    pendingPrintSourceInfo=null;
    const inspectInfo=inspectorPreparePrint(text,x,y,fontSize,fill,outline,font,{sourceInfo,sourceArgMap});
    x=inspectInfo.x;
    y=inspectInfo.y;
    fontSize=inspectInfo.fontSize;
    fill=inspectInfo.fill;
    outline=inspectInfo.outline;
    font=inspectInfo.font;
    const baseFontSize=Math.max(1,fontSize);
    fontSize=Math.max(1,Math.round(baseFontSize*viewZoom));
    const fontFamily=String.fromCharCode(34)+String(font).replace(new RegExp(String.fromCharCode(34),'g'),String.fromCharCode(92,34))+String.fromCharCode(34);
    ctx.font=fontSize+'px '+fontFamily;
    ctx.textAlign='left';
    ctx.textBaseline='top';
    const dx=Math.round(sx(x)), dy=Math.round(sy(y));
    ctx.lineWidth=Math.max(1,Math.round(viewZoom));
    let cursorX=dx;
    const textSegments=printTextSegments(text, fill);
    for(const part of textSegments){
      if(!part.text) continue;
      if(outline!=null){ ctx.strokeStyle=outline; ctx.strokeText(part.text,cursorX,dy); }
      ctx.fillStyle=part.fill;
      ctx.fillText(part.text,cursorX,dy);
      cursorX+=ctx.measureText(part.text).width;
    }
    inspectorRecordPrint(inspectInfo, (cursorX-dx)/Math.max(0.001,viewZoom), baseFontSize);
    ctx.fillStyle=oldFill;
    ctx.strokeStyle=oldStroke;
    clipPop(_cp);
  }
  const print_ = print;
  function drawImageRuntime(image,x,y,scaleX=1,scaleY=1,angleDeg=0,flip=false){
    if(!image) return false;
    scaleX=Number(scaleX); scaleY=Number(scaleY);
    if(!Number.isFinite(scaleX)||scaleX===0) scaleX=1;
    if(!Number.isFinite(scaleY)||scaleY===0) scaleY=1;
    const absScaleX=Math.abs(scaleX), absScaleY=Math.abs(scaleY);
    const dx=Math.round(sx(x)), dy=Math.round(sy(y));
    const w=Math.max(1,Math.round(image.width*absScaleX*viewZoom));
    const h=Math.max(1,Math.round(image.height*absScaleY*viewZoom));
    const hasRotate=Math.abs(Number(angleDeg)||0)>0.0001;
    const scaleFlipX=(scaleX<0?-1:1), scaleFlipY=(scaleY<0?-1:1);
    const shouldFlip=!!flip;
    ctx.imageSmoothingEnabled=false;
    if(!hasRotate && !shouldFlip && scaleFlipX===1 && scaleFlipY===1){ ctx.drawImage(image,dx,dy,w,h); return true; }
    const cx=dx+(w/2), cy=dy+(h/2);
    ctx.save();
    ctx.translate(cx,cy);
    if(hasRotate) ctx.rotate((Number(angleDeg)||0)*Math.PI/180);
    ctx.scale((shouldFlip?-1:1)*scaleFlipX,scaleFlipY);
    ctx.drawImage(image,Math.round(-w/2),Math.round(-h/2),w,h);
    ctx.restore();
    return true;
  }
  function drawInternalSpriteRuntime(ref,x,y,scaleX=1,scaleY=1,angleDeg=0,flip=false){
    scaleX=Number(scaleX); scaleY=Number(scaleY);
    if(!Number.isFinite(scaleX)||scaleX===0) scaleX=1;
    if(!Number.isFinite(scaleY)||scaleY===0) scaleY=1;
    const r=(typeof ref==='object')?ref:parseSpriteRef(ref);
    if(!r) return false;
    const folder=projectRef.spriteFolders[r.folder],s=folder&&folder.frames[r.frame];
    if(!s) return false;
    const absScaleX=Math.abs(scaleX), absScaleY=Math.abs(scaleY);
    const drawW=Math.max(1,Math.round(s.w*absScaleX*viewZoom));
    const drawH=Math.max(1,Math.round(s.h*absScaleY*viewZoom));
    const spriteCanvas=getRuntimeSpriteCanvas(r,drawW,drawH);
    if(!spriteCanvas) return false;
    const dx=Math.round(sx(x)), dy=Math.round(sy(y));
    const hasRotate=Math.abs(Number(angleDeg)||0)>0.0001;
    const scaleFlipX=(scaleX<0?-1:1), scaleFlipY=(scaleY<0?-1:1);
    const shouldFlip=!!flip;
    ctx.imageSmoothingEnabled=false;
    if(!hasRotate && !shouldFlip && scaleFlipX===1 && scaleFlipY===1){ ctx.drawImage(spriteCanvas,dx,dy); return true; }
    const cx=dx+(drawW/2), cy=dy+(drawH/2);
    ctx.save();
    ctx.translate(cx,cy);
    if(hasRotate) ctx.rotate((Number(angleDeg)||0)*Math.PI/180);
    ctx.scale((shouldFlip?-1:1)*scaleFlipX,scaleFlipY);
    ctx.drawImage(spriteCanvas,Math.round(-drawW/2),Math.round(-drawH/2));
    ctx.restore();
    return true;
  }
  const runtimeSpriteCache=new Map();
  function spriteRuntimeCacheKey(ref,w=null,h=null){
    const r=(typeof ref==='object')?ref:parseSpriteRef(ref);
    if(!r) return null;
    return `${r.folder}:${r.frame}:${w||0}x${h||0}:${palVersion}`;
  }
  function getRuntimeSpriteCanvas(ref,w=null,h=null){
    const r=(typeof ref==='object')?ref:parseSpriteRef(ref);
    if(!r) return null;
    const folder=projectRef.spriteFolders[r.folder],s=folder&&folder.frames[r.frame];
    if(!s) return null;
    const canvasW=Math.max(1,Math.round(w||s.w)), canvasH=Math.max(1,Math.round(h||s.h));
    const cacheKey=spriteRuntimeCacheKey(r,canvasW,canvasH);
    if(cacheKey&&runtimeSpriteCache.has(cacheKey)) return runtimeSpriteCache.get(cacheKey);
    const spriteCanvas=makeCanvas(canvasW,canvasH), spriteCtx=spriteCanvas.getContext('2d');
    spriteCtx.imageSmoothingEnabled=false;
    for(let yy=0;yy<s.h;yy++) for(let xx=0;xx<s.w;xx++){
      const p=s.pixels[yy][xx];
      if(p>=0&&projectRef.palette[p]){
        const x0=Math.round((xx*canvasW)/s.w), x1=Math.round(((xx+1)*canvasW)/s.w);
        const y0=Math.round((yy*canvasH)/s.h), y1=Math.round(((yy+1)*canvasH)/s.h);
        spriteCtx.fillStyle=paletteColor(p);
        spriteCtx.fillRect(x0,y0,Math.max(1,x1-x0),Math.max(1,y1-y0));
      }
    }
    if(cacheKey) runtimeSpriteCache.set(cacheKey,spriteCanvas);
    return spriteCanvas;
  }
  function palCacheKey(){ return String(palVersion); }
  function percentScale(value){ const n=Number(value); if(!Number.isFinite(n)||n===0) return 1; if(n>0) return Math.max(0.001,1+(n*0.09)); return Math.max(0.001,1+(n/100)); }
  function spr(fileOrIndex,x,y,flip=false){ const _cp=clipPush(); const s=String(fileOrIndex??'').trim(); const sourceInfo=luaCallerSourceInfo(2); const sourceVars={source:fileOrIndex,x:Number(x)||0,y:Number(y)||0,flip:!!flip}; const sourceArgMap={source:1,x:2,y:3,flip:4}; const sourceCallNames=['spr']; const ref=(typeof fileOrIndex==='number'&&Number.isFinite(fileOrIndex))?{folder:fileOrIndex|0,frame:0}:parseSpriteRef(s); if(ref){ const folder=projectRef.spriteFolders[ref.folder], sp=folder&&folder.frames[ref.frame]; if(sp){ const inspect=inspectorPrepareSprite('spr',fileOrIndex,Number(x)||0,Number(y)||0,sp.w,sp.h,{sourceInfo,flip,sourceVars,sourceArgMap,sourceCallNames}); drawInternalSpriteRuntime(ref,inspect.x,inspect.y,inspect.w/Math.max(1,sp.w),inspect.h/Math.max(1,sp.h),0,inspect.flip); inspectorRecordSprite(inspect); } clipPop(_cp); return; } if(isImageLike(s)){ const a=getImg(s); if(a&&a.loaded){ const inspect=inspectorPrepareSprite('spr',s,Number(x)||0,Number(y)||0,a.img.width,a.img.height,{sourceInfo,flip,sourceVars:{...sourceVars,source:s},sourceArgMap,sourceCallNames}); drawImageRuntime(a.img,inspect.x,inspect.y,inspect.w/Math.max(1,a.img.width),inspect.h/Math.max(1,a.img.height),0,inspect.flip); inspectorRecordSprite(inspect); } clipPop(_cp); return; } clipPop(_cp); }
  function sspr(fileOrIndex,x,y,w,h,center=false,flip=false){ const _cp=clipPush(); const s=String(fileOrIndex??'').trim(); const sourceInfo=luaCallerSourceInfo(2); const sourceVars={source:fileOrIndex,x:Number(x)||0,y:Number(y)||0,'w%':Number(w)||0,'h%':Number(h)||0,center:!!center,flip:!!flip}; const sourceArgMap={source:1,x:2,y:3,'w%':4,'h%':5,center:6,flip:7}; const sourceCallNames=['sspr']; const ref=(typeof fileOrIndex==='number'&&Number.isFinite(fileOrIndex))?{folder:fileOrIndex|0,frame:0}:parseSpriteRef(s); if(ref){ const folder=projectRef.spriteFolders[ref.folder], sp=folder&&folder.frames[ref.frame]; if(sp){ const scaleX=percentScale(w), scaleY=percentScale(h); let dx=Number(x)||0, dy=Number(y)||0; const drawW=Math.max(1,sp.w*Math.abs(scaleX)); const drawH=Math.max(1,sp.h*Math.abs(scaleY)); if(center===true){ dx-=((drawW)-sp.w)/2; dy-=((drawH)-sp.h)/2; } const inspect=inspectorPrepareSprite('sspr',fileOrIndex,dx,dy,drawW,drawH,{sourceInfo,flip,sourceVars,sourceArgMap,sourceCallNames}); drawInternalSpriteRuntime(ref,inspect.x,inspect.y,inspect.w/Math.max(1,sp.w),inspect.h/Math.max(1,sp.h),0,inspect.flip); inspectorRecordSprite(inspect); } clipPop(_cp); return; } if(isImageLike(s)){ const a=getImg(s); if(a&&a.loaded){ const sxScale=Math.abs(percentScale(w)), syScale=Math.abs(percentScale(h)); const inspect=inspectorPrepareSprite('sspr',s,Number(x)||0,Number(y)||0,Math.max(1,a.img.width*sxScale),Math.max(1,a.img.height*syScale),{sourceInfo,flip,sourceVars:{...sourceVars,source:s},sourceArgMap,sourceCallNames}); drawImageRuntime(a.img,inspect.x,inspect.y,inspect.w/Math.max(1,a.img.width),inspect.h/Math.max(1,a.img.height),0,inspect.flip); inspectorRecordSprite(inspect); } clipPop(_cp); return; } clipPop(_cp); }
  function r_spr(fileOrIndex,x,y,angle,flip=false){ const _cp=clipPush(); const s=String(fileOrIndex??'').trim(); const sourceInfo=luaCallerSourceInfo(2); const sourceVars={source:fileOrIndex,x:Number(x)||0,y:Number(y)||0,angle:Number(angle)||0,flip:!!flip}; const sourceArgMap={source:1,x:2,y:3,angle:4,flip:5}; const sourceCallNames=['r_spr']; const ref=(typeof fileOrIndex==='number'&&Number.isFinite(fileOrIndex))?{folder:fileOrIndex|0,frame:0}:parseSpriteRef(s); if(ref){ const folder=projectRef.spriteFolders[ref.folder], sp=folder&&folder.frames[ref.frame]; if(sp){ const inspect=inspectorPrepareSprite('r_spr',fileOrIndex,Number(x)||0,Number(y)||0,sp.w,sp.h,{sourceInfo,flip,angle,sourceVars,sourceArgMap,sourceCallNames}); drawInternalSpriteRuntime(ref,inspect.x,inspect.y,inspect.w/Math.max(1,sp.w),inspect.h/Math.max(1,sp.h),inspect.angle,inspect.flip); inspectorRecordSprite(inspect); } clipPop(_cp); return; } if(isImageLike(s)){ const a=getImg(s); if(a&&a.loaded){ const inspect=inspectorPrepareSprite('r_spr',s,Number(x)||0,Number(y)||0,a.img.width,a.img.height,{sourceInfo,flip,angle,sourceVars:{...sourceVars,source:s},sourceArgMap,sourceCallNames}); drawImageRuntime(a.img,inspect.x,inspect.y,inspect.w/Math.max(1,a.img.width),inspect.h/Math.max(1,a.img.height),inspect.angle,inspect.flip); inspectorRecordSprite(inspect); } clipPop(_cp); return; } clipPop(_cp); }
  function animate(ref,x,y,speed){ const _cp=clipPush(); const s=String(ref||'').trim(); const sourceInfo=luaCallerSourceInfo(2); const sourceVars={source:ref,x:Number(x)||0,y:Number(y)||0,speed:Number(speed)||0}; const sourceArgMap={source:1,x:2,y:3,speed:4}; const sourceCallNames=['animate']; const m=s.match(/^(\d+)/); const base=m?parseInt(m[1],10):(typeof ref==='number'?ref:NaN); if(!Number.isFinite(base)){ spr(ref,x,y); clipPop(_cp); return; } const folder=projectRef.spriteFolders[base]; if(!folder||!folder.frames||!folder.frames.length){ spr(ref,x,y); clipPop(_cp); return; } const spd=Math.max(0.01,Number(speed)||6); const idx=Math.floor((performance.now()/1000)*spd)%folder.frames.length; const sp=folder.frames[idx]; if(sp){ const inspect=inspectorPrepareSprite('animate',ref,Number(x)||0,Number(y)||0,sp.w,sp.h,{sourceInfo,sourceVars,sourceArgMap,sourceCallNames}); drawInternalSpriteRuntime({folder:base,frame:idx},inspect.x,inspect.y,inspect.w/Math.max(1,sp.w),inspect.h/Math.max(1,sp.h),0,false); inspectorRecordSprite(inspect); } clipPop(_cp); }
  function getRuntimeTileCanvas(def,w,h,id,showId=false){ const key=`${id}:${w}x${h}:${showId?1:0}:${String(def.source||'').trim()}:${def.bg||''}:${def.bgEnabled===false?0:1}:${def.animated?1:0}:${resolveAnimatedTileFolderIndex(def,projectRef.spriteFolders)??''}:${Number(def.animSpeed)||0}:${palCacheKey()}`; if(tileCache.has(key)) return tileCache.get(key); const tileCanvas=makeCanvas(w,h), tileCtx=tileCanvas.getContext('2d'); if(def.bgEnabled!==false){ tileCtx.fillStyle=def.bg||'#444'; tileCtx.fillRect(0,0,w,h); } const source=String(def.source||'').trim(); let spriteRef=parseSpriteRef(source); if(def.animated){ const folderIndex=resolveAnimatedTileFolderIndex(def,projectRef.spriteFolders); const folder=folderIndex==null?null:projectRef.spriteFolders[folderIndex]; const speed=Math.max(0.1,Number(def.animSpeed)||6); if(folder&&folder.frames&&folder.frames.length) spriteRef={folder:folderIndex,frame:Math.floor((performance.now()/1000)*speed)%folder.frames.length}; } if(spriteRef){ const spriteCanvas=getRuntimeSpriteCanvas(spriteRef); if(spriteCanvas) tileCtx.drawImage(spriteCanvas,0,0,w,h); } else if(isImageLike(source)){ const a=getImg(source); if(a&&a.loaded) tileCtx.drawImage(a.img,0,0,w,h); } if(showId){ tileCtx.fillStyle='rgba(255,255,255,.45)'; tileCtx.font='11px monospace'; tileCtx.textAlign='center'; tileCtx.textBaseline='middle'; tileCtx.fillText(String(id),w/2,h/2); } tileCache.set(key,tileCanvas); return tileCanvas; }
  function drawTileRuntime(def,x,y,w,h,id,showId=false){ const x0=sx(x), y0=sy(y), x1=sx(x+w), y1=sy(y+h); ctx.drawImage(getRuntimeTileCanvas(def,w,h,id,showId),x0,y0,Math.max(1,x1-x0),Math.max(1,y1-y0)); }
  function mget(x,y,layer,mapIndex){ x=Math.floor(Number(x)||0);y=Math.floor(Number(y)||0);layer=layer==null?0:layer|0;mapIndex=mapIndex==null?0:mapIndex|0; if(x<0||y<0||x>=projectRef.project.map_w||y>=projectRef.project.map_h) return 0; const mapObj=projectRef.maps[mapIndex]; if(!mapObj) return 0; const lay=mapObj.layers[layer]; if(!lay) return 0; return lay.data[y][x]||0; }
  function mset(x,y,tile,layer,mapIndex){ x|=0;y|=0;tile|=0;layer=layer==null?0:layer|0;mapIndex=mapIndex==null?0:mapIndex|0; if(x<0||y<0||x>=projectRef.project.map_w||y>=projectRef.project.map_h) return; const mapObj=projectRef.maps[mapIndex]; if(!mapObj) return; const lay=mapObj.layers[layer]; if(!lay) return; lay.data[y][x]=tile; }
  function fget(tile,flag){ tile|=0;flag|=0; const def=projectRef.tileDefs[tile]; if(!def||!def.flags) return false; return !!def.flags[flag]; }
  function tileAt(x,y,layer,mapIndex){ return mget(Math.floor((Number(x)||0)/projectRef.project.tile_w),Math.floor((Number(y)||0)/projectRef.project.tile_h),layer,mapIndex); }
  function solid(x,y,layer,mapIndex){
    mapIndex=mapIndex==null?0:mapIndex|0;
    const mapObj=projectRef.maps[mapIndex];
    if(!mapObj) return false;
    if(layer!=null) return fget(tileAt(x,y,layer,mapIndex),0);
    for(let i=0;i<mapObj.layers.length;i++){
      const layerObj=mapObj.layers[i];
      if(!layerObj||layerObj.visible===false) continue;
      if(fget(tileAt(x,y,i,mapIndex),0)) return true;
    }
    return false;
  }
  const wall = solid;
  function pmap(mapIndex,mx,my,sx0,sy0,mw,mh,startLayer,endLayer){
    mapIndex=mapIndex==null?0:mapIndex|0;
    const mapObj=projectRef.maps[mapIndex];
    if(!mapObj) return;
    const totalLayers=mapObj.layers.length;
    mx=mx==null?0:mx|0; my=my==null?0:my|0; sx0=Number(sx0)||0; sy0=Number(sy0)||0; mw=mw==null?projectRef.project.map_w:mw|0; mh=mh==null?projectRef.project.map_h:mh|0; startLayer=startLayer==null?0:startLayer|0; endLayer=endLayer==null?Math.max(0,totalLayers-1):endLayer|0;
    for(let li=startLayer;li<=endLayer;li++){ const layer=mapObj.layers[li]; if(!layer||layer.visible===false) continue; for(let yy=0;yy<mh;yy++) for(let xx=0;xx<mw;xx++){ const gx=mx+xx, gy=my+yy; if(gx<0||gy<0||gx>=projectRef.project.map_w||gy>=projectRef.project.map_h) continue; const tid=layer.data[gy][gx]||0, def=projectRef.tileDefs[tid]; if(!tid||!def) continue; const wx=sx0+xx*projectRef.project.tile_w, wy=sy0+yy*projectRef.project.tile_h; if(def.animated){ const folderIndex=resolveAnimatedTileFolderIndex(def,projectRef.spriteFolders), folder=folderIndex==null?null:projectRef.spriteFolders[folderIndex], speed=Math.max(0.1,Number(def.animSpeed)||6); if(folder&&folder.frames&&folder.frames.length){ const frame=Math.floor((performance.now()/1000)*speed)%folder.frames.length; drawTileRuntime({...def,source:`${folderIndex}${String.fromCharCode(97+frame)}`},wx,wy,projectRef.project.tile_w,projectRef.project.tile_h,tid,false); continue; } } drawTileRuntime(def,wx,wy,projectRef.project.tile_w,projectRef.project.tile_h,tid,false); } }
  }
  function map(mapIndex,sx0,sy0,layer){
    mapIndex=mapIndex==null?0:mapIndex|0;
    const mapObj=projectRef.maps[mapIndex];
    if(!mapObj) return;
    const totalLayers=mapObj.layers.length;
    const startLayer=layer==null?0:layer|0;
    const endLayer=layer==null?Math.max(0,totalLayers-1):startLayer;
    pmap(mapIndex,0,0,sx0,sy0,projectRef.project.map_w,projectRef.project.map_h,startLayer,endLayer);
  }
  function sfxPlay(index, loop=false){ previewSound(index|0, loop); }
  function musicPlay(src, action='play', loop=true){
    const normalizedAction=String(action??'play').trim().toLowerCase();
    if(runtimePaused && normalizedAction!=='stop') return;
    if(normalizedAction==='stop'){
      playMusicEntry(src, action, loop, projectRef);
      return;
    }
    if(state.activeView!=='runtime') return;
    playMusicEntry(src, action, loop, projectRef);
  }
  function luaKeyToString(index){
    if(!L || !lua) return null;
    if(lua.lua_isnumber(L,index)) return String(lua.lua_tonumber(L,index));
    // lua_tolstring converts numeric keys in-place, which breaks lua_next iteration.
    if(lua.lua_isstring(L,index)){ const raw=lua.lua_tolstring(L,index); return raw?to_jsstring(raw):''; }
    return null;
  }
  function luaKeyDescriptor(index){
    if(!L || !lua) return null;
    if(lua.lua_isnumber(L,index)){
      const value=lua.lua_tonumber(L,index);
      return {type:'number',value,display:`[${Number.isInteger(value)?value:String(value)}]`,label:String(value)};
    }
    if(lua.lua_isstring(L,index)){
      const raw=lua.lua_tolstring(L,index), value=raw?to_jsstring(raw):'';
      const safe=/^[A-Za-z_][A-Za-z0-9_]*$/.test(value);
      return {type:'string',value,display:safe?`.${value}`:`[${JSON.stringify(value)}]`,label:value};
    }
    return null;
  }
  function luaFunctionSourceInfo(index){
    if(!L || !lua || !to_luastring || !to_jsstring || !lua.lua_getglobal || !lua.lua_getfield || !lua.lua_pushvalue) return null;
    const absIndex=index<0 ? lua.lua_gettop(L)+index+1 : index;
    lua.lua_getglobal(L,to_luastring('debug'));
    if(!lua.lua_istable(L,-1)){ lua.lua_pop(L,1); return null; }
    lua.lua_getfield(L,-1,to_luastring('getinfo'));
    if(!lua.lua_isfunction(L,-1)){ lua.lua_pop(L,2); return null; }
    lua.lua_pushvalue(L,absIndex);
    lua.lua_pushstring(L,to_luastring('Su'));
    if(lua.lua_pcall(L,2,1,0)!==lua.LUA_OK){ lua.lua_pop(L,2); return null; }
    if(!lua.lua_istable(L,-1)){ lua.lua_pop(L,2); return null; }
    const readNumber=name=>{ lua.lua_getfield(L,-1,to_luastring(name)); const value=lua.lua_isnumber(L,-1)?lua.lua_tonumber(L,-1):0; lua.lua_pop(L,1); return value; };
    const readString=name=>{ lua.lua_getfield(L,-1,to_luastring(name)); const raw=lua.lua_isstring(L,-1)?lua.lua_tolstring(L,-1):null; const value=raw?to_jsstring(raw):''; lua.lua_pop(L,1); return value; };
    const info={source:readString('source'),shortSource:readString('short_src'),lineDefined:readNumber('linedefined'),lastLineDefined:readNumber('lastlinedefined'),nparams:readNumber('nparams'),isvararg:!!readNumber('isvararg')};
    lua.lua_pop(L,2);
    return info;
  }
  function luaCallerSourceInfo(level=2){
    if(!L || !lua || !to_luastring || !to_jsstring) return null;
    lua.lua_getglobal(L,to_luastring('debug'));
    if(!lua.lua_istable(L,-1)){ lua.lua_pop(L,1); return null; }
    lua.lua_getfield(L,-1,to_luastring('getinfo'));
    if(!lua.lua_isfunction(L,-1)){ lua.lua_pop(L,2); return null; }
    lua.lua_pushinteger(L,Math.max(1,Number(level)||2));
    lua.lua_pushstring(L,to_luastring('Sl'));
    if(lua.lua_pcall(L,2,1,0)!==lua.LUA_OK){ lua.lua_pop(L,2); return null; }
    if(!lua.lua_istable(L,-1)){ lua.lua_pop(L,2); return null; }
    const readNumber=name=>{ lua.lua_getfield(L,-1,to_luastring(name)); const value=lua.lua_isnumber(L,-1)?lua.lua_tonumber(L,-1):0; lua.lua_pop(L,1); return value; };
    const readString=name=>{ lua.lua_getfield(L,-1,to_luastring(name)); const raw=lua.lua_isstring(L,-1)?lua.lua_tolstring(L,-1):null; const value=raw?to_jsstring(raw):''; lua.lua_pop(L,1); return value; };
    const currentLine=readNumber('currentline');
    const source=readString('source');
    const shortSource=readString('short_src');
    lua.lua_pop(L,2);
    const mapped=currentLine>0 ? mapResolvedLuaLine(currentLine) : null;
    return {source,shortSource,currentLine,line:currentLine,mapped};
  }
  function luaValueForInspector(index){
    if(!L || !lua) return {type:'nil',value:'nil'};
    if(lua.lua_isnil(L,index)) return {type:'nil',value:'nil'};
    if(lua.lua_isboolean(L,index)) return {type:'boolean',value:!!lua.lua_toboolean(L,index)};
    if(lua.lua_isnumber(L,index)) return {type:'number',value:lua.lua_tonumber(L,index)};
    if(lua.lua_isstring(L,index)){ const raw=lua.lua_tolstring(L,index); return {type:'string',value:raw?to_jsstring(raw):''}; }
    if(lua.lua_isfunction(L,index)){
      const info=luaFunctionSourceInfo(index);
      const sourceLine=Number(info?.lineDefined)||0;
      const source=info?.source||'';
      return {type:'function',value:'[function]',sourceLine:sourceLine>0?sourceLine:null,sourceLastLine:Number(info?.lastLineDefined)||null,source,shortSource:info?.shortSource||'',paramCount:Number.isFinite(Number(info?.nparams))?Number(info.nparams):null,isVararg:!!info?.isvararg,profile:getProfilerMetric(source,sourceLine)};
    }
    if(lua.lua_istable(L,index)) return {type:'table',value:'[table]'};
    return {type:'value',value:'[value]'};
  }
  function runtimePathLabel(path){
    if(!Array.isArray(path)||!path.length) return '_G';
    return path.map(part=>String(part?.display||'')).join('').replace(/^\./,'');
  }

  const runtimeActivityKey=pathOrName=>Array.isArray(pathOrName)?runtimePathLabel(pathOrName):String(pathOrName||'');
  const markRuntimeActivity=(pathOrName,reason='changed')=>{
    const key=runtimeActivityKey(pathOrName);
    if(!key) return 0;
    const at=++runtimeActivityClock;
    runtimeActivity.set(key,{at,reason});
    return at;
  };
  function luaInspectorSignature(index,depth=0){
    if(!L || !lua) return 'unavailable';
    const abs=index<0 ? lua.lua_gettop(L)+index+1 : index;
    if(lua.lua_isnil(L,abs)) return 'nil';
    if(lua.lua_isboolean(L,abs)) return `boolean:${lua.lua_toboolean(L,abs)?1:0}`;
    if(lua.lua_isnumber(L,abs)) return `number:${lua.lua_tonumber(L,abs)}`;
    if(lua.lua_isstring(L,abs)){ const raw=lua.lua_tolstring(L,abs); return `string:${raw?to_jsstring(raw):''}`; }
    if(lua.lua_isfunction(L,abs)){
      const info=luaFunctionSourceInfo(abs);
      return `function:${info?.shortSource||info?.source||''}:${info?.lineDefined||0}:${info?.lastLineDefined||0}`;
    }
    if(lua.lua_istable(L,abs)){
      const parts=[];
      let count=0;
      lua.lua_pushnil(L);
      while(lua.lua_next(L,abs)!==0){
        count++;
        const key=luaKeyToString(-2) ?? `key${count}`;
        let valueSig=luaValueForInspector(-1).type;
        if(depth<1 && !lua.lua_istable(L,-1)) valueSig=luaInspectorSignature(-1,depth+1);
        parts.push(`${key}:${valueSig}`);
        lua.lua_pop(L,1);
      }
      parts.sort();
      return `table:${count}:${parts.slice(0,40).join('|')}`;
    }
    return luaValueForInspector(abs).type;
  }
  const annotateRuntimeActivity=(item,signature)=>{
    const key=runtimeActivityKey(item.path||item.pathLabel||item.name);
    const previous=runtimeSnapshots.get(key);
    if(previous!==signature) markRuntimeActivity(item.path||key, previous==null?'added':'changed');
    runtimeSnapshots.set(key,signature);
    const activity=runtimeActivity.get(key);
    item.activityAt=activity?.at||0;
    item.activityReason=activity?.reason||'';
    item.activityLabel=item.activityAt ? `Most recently ${item.activityReason || 'affected'} #${item.activityAt}` : '';
    return item;
  };
  function pushLuaKey(part){
    if(!part) return false;
    if(part.type==='number') lua.lua_pushnumber(L,Number(part.value)||0);
    else lua.lua_pushstring(L,to_luastring(String(part.value??'')));
    return true;
  }
  function pushRuntimePathValue(path){
    if(!L || !lua || !to_luastring) return false;
    const parts=Array.isArray(path)?path:[];
    if(!parts.length){ lua.lua_getglobal(L,to_luastring('_G')); return true; }
    const first=parts[0];
    if(first.type!=='string') return false;
    lua.lua_getglobal(L,to_luastring(String(first.value??'')));
    for(let i=1;i<parts.length;i++){
      if(!lua.lua_istable(L,-1)){ lua.lua_pop(L,1); return false; }
      pushLuaKey(parts[i]);
      lua.lua_gettable(L,-2);
      lua.lua_remove(L,-2);
    }
    return true;
  }
  function captureGlobalNames(){
    const names=new Set();
    if(!L || !lua || !to_luastring) return names;
    lua.lua_getglobal(L,to_luastring('_G'));
    lua.lua_pushnil(L);
    while(lua.lua_next(L,-2)!==0){
      const key=luaKeyToString(-2);
      if(key) names.add(key);
      lua.lua_pop(L,1);
    }
    lua.lua_pop(L,1);
    return names;
  }
  function getRuntimeVariables(path=[]){
    if(!L || !builtOk || !lua || !to_luastring) return {items:[],parentPath:[]};
    const basePath=Array.isArray(path)?path:[];
    const vars=[];
    if(!pushRuntimePathValue(basePath)) return {items:[],parentPath:basePath.slice(0,-1)};
    if(!lua.lua_istable(L,-1)){
      lua.lua_pop(L,1);
      return {items:[],parentPath:basePath.slice(0,-1)};
    }
    lua.lua_pushnil(L);
    while(lua.lua_next(L,-2)!==0){
      const key=luaKeyDescriptor(-2);
      if(key){
        const isRoot=!basePath.length;
        const name=key.label;
        if(!isRoot || (key.type==='string' && name && !baselineGlobals.has(name) && !name.startsWith('__tc_'))){
          const signature=luaInspectorSignature(-1);
          const info=luaValueForInspector(-1);
          const nextPath=isRoot ? [{...key,display:name}] : basePath.concat(key);
          vars.push(annotateRuntimeActivity({name,...info,path:nextPath,pathLabel:runtimePathLabel(nextPath)},signature));
        }
      }
      lua.lua_pop(L,1);
    }
    lua.lua_pop(L,1);
    vars.sort((a,b)=>{
      const activity=(Number(b.activityAt)||0)-(Number(a.activityAt)||0);
      if(activity) return activity;
      const an=Number(a.name), bn=Number(b.name), aNum=Number.isFinite(an), bNum=Number.isFinite(bn);
      if(aNum&&bNum) return an-bn;
      if(aNum!==bNum) return aNum?-1:1;
      return String(a.name).localeCompare(String(b.name));
    });
    return {items:vars,parentPath:basePath.slice(0,-1)};
  }
  function parseRuntimeVariableInput(raw){
    const text=String(raw??'');
    const trimmed=text.trim();
    if(/^nil$/i.test(trimmed)) return {type:'nil',value:null};
    if(/^true$/i.test(trimmed)) return {type:'boolean',value:true};
    if(/^false$/i.test(trimmed)) return {type:'boolean',value:false};
    if(trimmed!=='' && Number.isFinite(Number(trimmed))) return {type:'number',value:Number(trimmed)};
    const quoted=(trimmed.match(/^"([\s\S]*)"$/) || trimmed.match(/^'([\s\S]*)'$/));
    if(quoted) return {type:'string',value:quoted[1].replace(/\\"/g,'"').replace(/\\'/g,"'").replace(/\\n/g,'\n').replace(/\\\\/g,'\\')};
    return {type:'string',value:text};
  }
  function pushParsedRuntimeValue(rawValue){
    const text=String(rawValue??'');
    const trimmed=text.trim();
    const expressionLike=/^(function\b|\{|\[|require\b)/.test(trimmed);
    if(expressionLike && lauxlib?.luaL_loadstring){
      const status=lauxlib.luaL_loadstring(L,to_luastring(`return ${trimmed}`));
      if(status===lua.LUA_OK && lua.lua_pcall(L,0,1,0)===lua.LUA_OK) return true;
      const err=to_jsstring(lua.lua_tostring(L,-1));
      lua.lua_pop(L,1);
      setLastRunError(`Inspector value error: ${err}`);
      return false;
    }
    const parsed=parseRuntimeVariableInput(rawValue);
    if(parsed.type==='nil') lua.lua_pushnil(L);
    else if(parsed.type==='boolean') lua.lua_pushboolean(L,parsed.value?1:0);
    else if(parsed.type==='number') lua.lua_pushnumber(L,parsed.value);
    else lua.lua_pushstring(L,to_luastring(String(parsed.value??'')));
    return true;
  }
  function setRuntimeVariable(pathOrName,rawValue){
    if(!L || !builtOk || !lua || !to_luastring) return false;
    const path=Array.isArray(pathOrName)?pathOrName:[{type:'string',value:String(pathOrName||'').trim(),display:String(pathOrName||'').trim()}];
    if(!path.length || !path[0].value) return false;
    if(path.length===1 && path[0].type==='string'){
      if(!pushParsedRuntimeValue(rawValue)) return false;
      lua.lua_setglobal(L,to_luastring(String(path[0].value)));
      markRuntimeActivity(path,'changed');
      return true;
    }
    const parentPath=path.slice(0,-1), last=path[path.length-1];
    if(!pushRuntimePathValue(parentPath)) return false;
    if(!lua.lua_istable(L,-1)){ lua.lua_pop(L,1); return false; }
    pushLuaKey(last);
    if(!pushParsedRuntimeValue(rawValue)){ lua.lua_pop(L,2); return false; }
    lua.lua_settable(L,-3);
    lua.lua_pop(L,1);
    markRuntimeActivity(path,'changed');
    markRuntimeActivity(parentPath,'affected');
    return true;
  }
  const getFengariApi=()=>{
    const root=(typeof window!=='undefined'&&window)||globalThis;
    return root.fengari || root.fengariWeb?.fengari || root.Fengari?.fengari || null;
  };
  const FENGARI_FALLBACK_SRCS=[
    'https://unpkg.com/fengari-web/dist/fengari-web.js',
    'https://cdn.jsdelivr.net/npm/fengari-web/dist/fengari-web.js'
  ];
  let fengariLoadPromise=null;
  const loadExternalScript=(src)=>new Promise((resolve,reject)=>{
    if(!src){ reject(new Error('Missing script URL')); return; }
    const existing=[...document.querySelectorAll('script[src]')].find(el=>el.src===src);
    if(existing && existing.dataset.tcLoaded==='1'){ resolve(true); return; }
    const script=existing||document.createElement('script');
    let settled=false;
    const settle=(fn,value)=>{
      if(settled) return;
      settled=true;
      cleanup();
      fn(value);
    };
    const onLoad=()=>{ script.dataset.tcLoaded='1'; settle(resolve,true); };
    const onError=()=>settle(reject,new Error(`Failed to load ${src}`));
    const timeout=setTimeout(()=>settle(reject,new Error(`Timed out loading ${src}`)),12000);
    const cleanup=()=>{
      clearTimeout(timeout);
      script.removeEventListener('load',onLoad);
      script.removeEventListener('error',onError);
    };
    script.addEventListener('load',onLoad,{once:true});
    script.addEventListener('error',onError,{once:true});
    if(!existing){
      script.src=src;
      script.async=true;
      script.crossOrigin='anonymous';
      document.head.appendChild(script);
    }
  });
  const ensureFengariApi=()=>{
    const cached=getFengariApi();
    if(cached) return Promise.resolve(cached);
    if(fengariLoadPromise) return fengariLoadPromise;
    const existingSrc=(document.querySelector('script[src*="fengari-web"]')||{}).src||null;
    const uniqueSources=[...new Set([existingSrc,...FENGARI_FALLBACK_SRCS].filter(Boolean))];
    fengariLoadPromise=(async()=>{
      for(const src of uniqueSources){
        try{
          await loadExternalScript(src);
          const api=getFengariApi();
          if(api) return api;
        }catch(_){}
      }
      throw new Error('Unable to load the Lua runtime dependency (fengari-web).');
    })().finally(()=>{ fengariLoadPromise=null; });
    return fengariLoadPromise;
  };
  let lua, lauxlib, lualib, to_luastring, to_jsstring, baselineGlobals=new Set();
  const profilerKey=(source,line)=>`${String(source||'')}|${Number(line)||0}`;
  function resetProfiler(){ profilerStats.clear(); profilerStack=[]; }
  function profilerEvent(event,name,source,line){
    if(!profilerEnabled) return;
    const now=performance.now();
    const finish=()=>{
      const frame=profilerStack.pop();
      if(!frame) return;
      const elapsed=Math.max(0,now-frame.started);
      if(frame.line>0 && frame.source && !String(frame.source).includes('LUA_RUNTIME_HELPERS')){
        const stat=profilerStats.get(frame.key)||{selfMs:0,totalMs:0,calls:0};
        stat.totalMs+=elapsed;
        stat.selfMs+=Math.max(0,elapsed-frame.childMs);
        profilerStats.set(frame.key,stat);
      }
      if(profilerStack.length) profilerStack[profilerStack.length-1].childMs+=elapsed;
    };
    if(event==='return' || event==='tail call') finish();
    if(event==='call' || event==='tail call'){
      const numericLine=Number(line)||0;
      const frame={key:profilerKey(source,numericLine),source:String(source||''),line:numericLine,name:String(name||'anonymous'),started:now,childMs:0};
      profilerStack.push(frame);
      if(numericLine>0){
        const stat=profilerStats.get(frame.key)||{selfMs:0,totalMs:0,calls:0};
        stat.calls++;
        profilerStats.set(frame.key,stat);
      }
    }
  }
  function getProfilerMetric(source,line){
    const stat=profilerStats.get(profilerKey(source,line))||{selfMs:0,totalMs:0,calls:0};
    const measured=[...profilerStats.values()].reduce((sum,item)=>sum+item.selfMs,0);
    const percent=measured>0?(stat.selfMs/measured)*100:0;
    return {selfMs:stat.selfMs,totalMs:stat.totalMs,calls:stat.calls,percent,percentLabel:`${percent.toFixed(1)}% runtime`};
  }
  function recordRuntimeFrame(busyMs,now){
    const intervalMs=lastRuntimeFrameAt ? Math.min(250,Math.max(0,now-lastRuntimeFrameAt)) : 0;
    lastRuntimeFrameAt=now;
    runtimeFrameSamples.push({at:now,busyMs:Math.max(0,busyMs),intervalMs});
    while(runtimeFrameSamples.length && now-runtimeFrameSamples[0].at>2000) runtimeFrameSamples.shift();
  }
  function getRuntimeCpuMetric(){
    const totals=runtimeFrameSamples.reduce((out,sample)=>({busyMs:out.busyMs+sample.busyMs,intervalMs:out.intervalMs+sample.intervalMs}),{busyMs:0,intervalMs:0});
    const percent=totals.intervalMs>0?Math.min(100,(totals.busyMs/totals.intervalMs)*100):0;
    return {...totals,percent,windowMs:2000};
  }
  function syncProfilerHook(){
    // The variables panel is also a profiler consumer. Previously the hook was
    // only installed by the canvas inspector toggle, so opening Variables on
    // its own could never collect a sample and every function stayed at 0.0%.
    const shouldEnable=!!((inspectorEnabled || profilerPanelOpen) && L && lua && lauxlib && to_luastring);
    profilerEnabled=shouldEnable;
    profilerStack=[];
    if(!L || !lauxlib || !to_luastring) return;
    const source=shouldEnable
      ? `debug.sethook(function(event) local info=debug.getinfo(2, "nS") __tc_profile_event(event, info.name or "anonymous", info.source or "", info.linedefined or 0) end, "cr")`
      : `debug.sethook()`;
    const status=lauxlib.luaL_dostring(L,to_luastring(source));
    if(status!==lua.LUA_OK) lua.lua_pop(L,1);
  }
  function setProfilerPanelOpen(open){
    const next=!!open;
    if(profilerPanelOpen===next) return;
    profilerPanelOpen=next;
    syncProfilerHook();
  }
  function pushProjectTable(){ lua.lua_newtable(L); lua.lua_pushinteger(L,projectRef.project.tile_w); lua.lua_setfield(L,-2,to_luastring('tile_w')); lua.lua_pushinteger(L,projectRef.project.tile_h); lua.lua_setfield(L,-2,to_luastring('tile_h')); lua.lua_pushinteger(L,projectRef.project.map_w); lua.lua_setfield(L,-2,to_luastring('map_w')); lua.lua_pushinteger(L,projectRef.project.map_h); lua.lua_setfield(L,-2,to_luastring('map_h')); lua.lua_pushinteger(L,projectRef.maps.length); lua.lua_setfield(L,-2,to_luastring('map_count')); lua.lua_pushinteger(L,projectRef.spriteFolders.length); lua.lua_setfield(L,-2,to_luastring('sprite_count')); lua.lua_pushinteger(L,projectRef.sounds.length); lua.lua_setfield(L,-2,to_luastring('sound_count')); lua.lua_pushinteger(L,projectRef.music.length); lua.lua_setfield(L,-2,to_luastring('music_count')); lua.lua_setglobal(L,to_luastring('project')); }
  function build(code, options={}){
    if(rebuildTimer){ clearTimeout(rebuildTimer); rebuildTimer=0; }
    lastCode=code||'';
    inspectorCodeOverrides=extractInspectorCodeOverridesFromSource(lastCode);
    const suppressAudio=!!options.suppressAudio;
    builtOk=false;
    inspectorStaticObjects=[]; inspectorObjects=[];
    runtimeActivity.clear(); runtimeSnapshots.clear(); runtimeActivityClock=0;
    resetProfiler();
    resetRuntimeDefaults();
    const fengariApi=getFengariApi();
    if(!fengariApi){
      L=null;
      setLastRunError('Loading Lua runtime dependency\u2026');
      cls();
      ensureFengariApi().then(api=>{
        if(!api) throw new Error('Lua runtime API not found after script load.');
        setLastRunError('');
        build(lastCode||pendingCode||'');
      }).catch(err=>{
        const message=`Lua runtime unavailable: ${err?.message||String(err)}`;
        setLastRunError(message);
      });
      return;
    }
    ({ lua, lauxlib, lualib, to_luastring, to_jsstring } = fengariApi);
    L=lauxlib.luaL_newstate();
    lualib.luaL_openlibs(L);
    const push=(name,fn)=>{ lua.lua_pushjsfunction(L,fn); lua.lua_setglobal(L,to_luastring(name)); };
    const readLuaArg=(stack,index)=>lua.lua_isnoneornil(stack,index)?null:(lua.lua_isnumber(stack,index)?lua.lua_tonumber(stack,index):to_jsstring(lua.lua_tolstring(stack,index)));
    push('cls',L=>{ const argc=lua.lua_gettop(L); if(argc===0){ cls(); return 0; } const clearColor=lua.lua_isnumber(L,1)?lua.lua_tonumber(L,1):to_jsstring(lua.lua_tolstring(L,1)); cls(clearColor); return 0; });
    push('camera',L=>{ const argc=lua.lua_gettop(L); if(argc===0) camera(); else camera(lua.lua_tonumber(L,1),lua.lua_tonumber(L,2)); return 0; });
    push('zoom',L=>{ const argc=lua.lua_gettop(L); if(argc>=1){ zoom(lua.lua_tonumber(L,1), argc>=2?lua.lua_tonumber(L,2):undefined, argc>=3?lua.lua_tonumber(L,3):undefined); return 0; } lua.lua_pushnumber(L, zoom()); return 1;});
    push('clip',L=>{ const argc=lua.lua_gettop(L); if(argc===0){ clip(); return 0; } clip(lua.lua_tonumber(L,1),lua.lua_tonumber(L,2),lua.lua_tonumber(L,3),lua.lua_tonumber(L,4)); return 0; });
    push('color',L=>{ const readColorArg=i=>lua.lua_isnoneornil(L,i)?undefined:lua.lua_tonumber(L,i); lua.lua_pushstring(L,to_luastring(String(color(readColorArg(1),readColorArg(2),readColorArg(3))))); return 1;});
    push('pal',L=>{ const argc=lua.lua_gettop(L); if(argc===0){ pal(); return 0; } const readArg=i=>lua.lua_isnoneornil(L,i)?null:(lua.lua_isnumber(L,i)?lua.lua_tonumber(L,i):to_jsstring(lua.lua_tolstring(L,i))); pal(readArg(1),argc>=2?readArg(2):null); return 0; });
    push('pset',L=>{ const argc=lua.lua_gettop(L); pset(lua.lua_tonumber(L,1),lua.lua_tonumber(L,2),argc>=3?(lua.lua_isnumber(L,3)?lua.lua_tonumber(L,3):to_jsstring(lua.lua_tolstring(L,3))):undefined); return 0;});
    push('pget',L=>{ lua.lua_pushinteger(L,pget(lua.lua_tonumber(L,1),lua.lua_tonumber(L,2))); return 1;});
    push('line',L=>{ const t=inspectorTransformLine(lua.lua_tonumber(L,1),lua.lua_tonumber(L,2),lua.lua_tonumber(L,3),lua.lua_tonumber(L,4),lua.lua_gettop(L)>=5?readLuaArg(L,5):undefined,{sourceInfo:luaCallerSourceInfo(2),sourceArgMap:{x:1,y:2,x2:3,y2:4,color:5},sourceCallNames:['line']}); line(t.x0,t.y0,t.x1,t.y1,t.colorIndex); return 0;});
    push('rect',L=>{ const t=inspectorTransformRect('rect',lua.lua_tonumber(L,1),lua.lua_tonumber(L,2),lua.lua_tonumber(L,3),lua.lua_tonumber(L,4),lua.lua_gettop(L)>=5?readLuaArg(L,5):undefined,{sourceInfo:luaCallerSourceInfo(2),sourceArgMap:{x:1,y:2,x2:3,y2:4,color:5},sourceCallNames:['rect']}); rect(t.x0,t.y0,t.x1,t.y1,t.colorIndex); return 0;});
    push('rectfill',L=>{ const t=inspectorTransformRectFill(lua.lua_tonumber(L,1),lua.lua_tonumber(L,2),lua.lua_tonumber(L,3),lua.lua_tonumber(L,4),lua.lua_gettop(L)>=5?readLuaArg(L,5):undefined,{sourceInfo:luaCallerSourceInfo(2),sourceArgMap:{x:1,y:2,x2:3,y2:4,color:5,outlineColor:6},sourceCallNames:['rectfill']}); rectfill(t.x0,t.y0,t.a,t.b,t.colorIndex,lua.lua_gettop(L)>=6?readLuaArg(L,6):undefined); return 0;});
    push('circ',L=>{ const t=inspectorTransformCircle('circ',lua.lua_tonumber(L,1),lua.lua_tonumber(L,2),lua.lua_tonumber(L,3),lua.lua_gettop(L)>=4?readLuaArg(L,4):undefined,{sourceInfo:luaCallerSourceInfo(2),sourceArgMap:{x:1,y:2,r:3,color:4},sourceCallNames:['circ']}); circ(t.x,t.y,t.r,t.colorIndex); return 0;});
    push('circfill',L=>{ const t=inspectorTransformCircle('circfill',lua.lua_tonumber(L,1),lua.lua_tonumber(L,2),lua.lua_tonumber(L,3),lua.lua_gettop(L)>=4?readLuaArg(L,4):undefined,{sourceInfo:luaCallerSourceInfo(2),sourceArgMap:{x:1,y:2,r:3,color:4,outlineColor:5},sourceCallNames:['circfill']}); circfill(t.x,t.y,t.r,t.colorIndex,lua.lua_gettop(L)>=5?readLuaArg(L,5):undefined); return 0;});
    push('print',L=>{ const argc=lua.lua_gettop(L); const readArg=i=>lua.lua_isnoneornil(L,i)?null:(lua.lua_isnumber(L,i)?lua.lua_tonumber(L,i):to_jsstring(lua.lua_tolstring(L,i))); const args=[]; for(let i=1;i<=argc;i++) args.push(readArg(i)); pendingPrintSourceInfo=luaCallerSourceInfo(2); print(...args); return 0;});
    push('print_',L=>{ const argc=lua.lua_gettop(L); const readArg=i=>lua.lua_isnoneornil(L,i)?null:(lua.lua_isnumber(L,i)?lua.lua_tonumber(L,i):to_jsstring(lua.lua_tolstring(L,i))); const args=[]; for(let i=1;i<=argc;i++) args.push(readArg(i)); pendingPrintSourceInfo=luaCallerSourceInfo(2); print(...args); return 0;});
    push('default_font',L=>{ const readArg=i=>lua.lua_isnoneornil(L,i)?null:(lua.lua_isnumber(L,i)?lua.lua_tonumber(L,i):to_jsstring(lua.lua_tolstring(L,i))); default_font(readArg(1),readArg(2),readArg(3)); return 0;});
    push('default_controls',L=>{ const raw=lua.lua_gettop(L)>=1?(lua.lua_isnumber(L,1)?String(lua.lua_tonumber(L,1)):to_jsstring(lua.lua_tolstring(L,1))):null; lua.lua_pushstring(L,to_luastring(default_controls(raw))); return 1;});
    push('__tc_profile_event',L=>{ profilerEvent(to_jsstring(lua.lua_tolstring(L,1)),to_jsstring(lua.lua_tolstring(L,2)),to_jsstring(lua.lua_tolstring(L,3)),lua.lua_tonumber(L,4)); return 0; });
    push('__tc_runtime_inspect_widget',L=>{ const kind=lua.lua_gettop(L)>=1?String(readLuaArg(L,1)||'widget'):'widget'; if(lua.lua_gettop(L)>=2) inspectLuaWidgetFromStack(kind,2); return 0; });
    push('spr',L=>{ const source=lua.lua_isnumber(L,1)?lua.lua_tonumber(L,1):to_jsstring(lua.lua_tolstring(L,1)); const flip=lua.lua_gettop(L)>=4?!!lua.lua_toboolean(L,4):false; spr(source,lua.lua_tonumber(L,2),lua.lua_tonumber(L,3),flip); return 0; });
    push('sspr',L=>{ const source=lua.lua_isnumber(L,1)?lua.lua_tonumber(L,1):to_jsstring(lua.lua_tolstring(L,1)); const readPercent=i=>lua.lua_gettop(L)>=i&&lua.lua_isnumber(L,i)?lua.lua_tonumber(L,i):0; const center=lua.lua_gettop(L)>=6?!!lua.lua_toboolean(L,6):false; const flip=lua.lua_gettop(L)>=7?!!lua.lua_toboolean(L,7):false; sspr(source,lua.lua_tonumber(L,2),lua.lua_tonumber(L,3),readPercent(4),readPercent(5),center,flip); return 0; });
    push('r_spr',L=>{ const source=lua.lua_isnumber(L,1)?lua.lua_tonumber(L,1):to_jsstring(lua.lua_tolstring(L,1)); const angle=lua.lua_gettop(L)>=4?lua.lua_tonumber(L,4):0; const flip=lua.lua_gettop(L)>=5?!!lua.lua_toboolean(L,5):false; r_spr(source,lua.lua_tonumber(L,2),lua.lua_tonumber(L,3),angle,flip); return 0; });
    push('animate',L=>{ const ref=lua.lua_isnumber(L,1)?lua.lua_tointeger(L,1):to_jsstring(lua.lua_tolstring(L,1)); animate(ref,lua.lua_tonumber(L,2),lua.lua_tonumber(L,3),lua.lua_tonumber(L,4)); return 0; });
    push('mget',L=>{ lua.lua_pushinteger(L,mget(lua.lua_tointeger(L,1),lua.lua_tointeger(L,2),lua.lua_gettop(L)>=3?lua.lua_tointeger(L,3):0,lua.lua_gettop(L)>=4?lua.lua_tointeger(L,4):0)); return 1; });
    push('mset',L=>{ mset(lua.lua_tointeger(L,1),lua.lua_tointeger(L,2),lua.lua_tointeger(L,3),lua.lua_gettop(L)>=4?lua.lua_tointeger(L,4):0,lua.lua_gettop(L)>=5?lua.lua_tointeger(L,5):0); return 0; });
    push('fget',L=>{ lua.lua_pushboolean(L,fget(lua.lua_tointeger(L,1),lua.lua_tointeger(L,2))?1:0); return 1; });
    push('solid',L=>{ lua.lua_pushboolean(L,solid(lua.lua_tonumber(L,1),lua.lua_tonumber(L,2),lua.lua_gettop(L)>=3?lua.lua_tointeger(L,3):undefined,lua.lua_gettop(L)>=4?lua.lua_tointeger(L,4):0)?1:0); return 1; });
    push('wall',L=>{ lua.lua_pushboolean(L,solid(lua.lua_tonumber(L,1),lua.lua_tonumber(L,2),lua.lua_gettop(L)>=3?lua.lua_tointeger(L,3):undefined,lua.lua_gettop(L)>=4?lua.lua_tointeger(L,4):0)?1:0); return 1; });
    push('map',L=>{ const argc=lua.lua_gettop(L); map(argc>=1?lua.lua_tointeger(L,1):0, argc>=2?lua.lua_tonumber(L,2):0, argc>=3?lua.lua_tonumber(L,3):0, argc>=4?lua.lua_tointeger(L,4):undefined); return 0; });
    push('pmap',L=>{ pmap(lua.lua_gettop(L)>=1?lua.lua_tointeger(L,1):0, lua.lua_gettop(L)>=2?lua.lua_tointeger(L,2):0, lua.lua_gettop(L)>=3?lua.lua_tointeger(L,3):0, lua.lua_gettop(L)>=4?lua.lua_tonumber(L,4):0, lua.lua_gettop(L)>=5?lua.lua_tonumber(L,5):0, lua.lua_gettop(L)>=6?lua.lua_tointeger(L,6):undefined, lua.lua_gettop(L)>=7?lua.lua_tointeger(L,7):undefined, lua.lua_gettop(L)>=8?lua.lua_tointeger(L,8):undefined, lua.lua_gettop(L)>=9?lua.lua_tointeger(L,9):undefined); return 0; });
    push('btn',L=>{ const raw=lua.lua_isnumber(L,1)?lua.lua_tonumber(L,1):to_jsstring(lua.lua_tolstring(L,1)); const i=normalizeButtonIndex(raw); lua.lua_pushboolean(L,i>=0&&input.btn[i]?1:0); return 1;});
    push('btnp',L=>{ const raw=lua.lua_isnumber(L,1)?lua.lua_tonumber(L,1):to_jsstring(lua.lua_tolstring(L,1)); const i=normalizeButtonIndex(raw); lua.lua_pushboolean(L,i>=0&&input.btnp[i]?1:0); return 1;});
    push('mouse',L=>{ lua.lua_pushinteger(L,input.mouse.x|0); lua.lua_pushinteger(L,input.mouse.y|0); lua.lua_pushinteger(L,input.mouse.buttons|0); lua.lua_pushinteger(L,input.mouse.pressed|0); return 4; });
    push('key',L=>{ const name=normalizeKeyName(to_jsstring(lua.lua_tolstring(L,1))); lua.lua_pushboolean(L,name!==''&&keyDown.has(name)?1:0); return 1;});
    push('keyp',L=>{ const name=normalizeKeyName(to_jsstring(lua.lua_tolstring(L,1))); lua.lua_pushboolean(L,name!==''&&keyPressed.has(name)?1:0); return 1;});
    push('joyx',L=>{ const j=lua.lua_tointeger(L,1); lua.lua_pushnumber(L,input.joy[j]?input.joy[j].x:0); return 1;});
    push('joyy',L=>{ const j=lua.lua_tointeger(L,1); lua.lua_pushnumber(L,input.joy[j]?input.joy[j].y:0); return 1;});
    push('message_box',L=>{ const message=lua.lua_gettop(L)>=1?to_jsstring(lua.lua_tolstring(L,1)):""; const title=lua.lua_gettop(L)>=2?to_jsstring(lua.lua_tolstring(L,2)):"message"; const status=runDialog('message',message,title); lua.lua_pushboolean(L,status.done?1:0); return 1; });
    push('confirm_box',L=>{ const message=lua.lua_gettop(L)>=1?to_jsstring(lua.lua_tolstring(L,1)):""; const title=lua.lua_gettop(L)>=2?to_jsstring(lua.lua_tolstring(L,2)):"confirm"; const status=runDialog('confirm',message,title); if(!status.done){ lua.lua_pushnil(L); return 1; } lua.lua_pushboolean(L,status.result?1:0); return 1; });
    push('entry_box',L=>{ const message=lua.lua_gettop(L)>=1?to_jsstring(lua.lua_tolstring(L,1)):""; const initial=lua.lua_gettop(L)>=2?to_jsstring(lua.lua_tolstring(L,2)):""; const title=lua.lua_gettop(L)>=3?to_jsstring(lua.lua_tolstring(L,3)):"entry"; const status=runDialog('entry',message,title,initial); if(!status.done){ lua.lua_pushnil(L); return 1; } if(status.result===false){ lua.lua_pushboolean(L,0); return 1; } lua.lua_pushstring(L,to_luastring(String(status.result??''))); return 1; });
    push('keyboard_box',L=>{ const message=lua.lua_gettop(L)>=1?to_jsstring(lua.lua_tolstring(L,1)):""; const initial=lua.lua_gettop(L)>=2?to_jsstring(lua.lua_tolstring(L,2)):""; const title=lua.lua_gettop(L)>=3?to_jsstring(lua.lua_tolstring(L,3)):"keyboard"; const status=runDialog('entry',message,title,initial); if(!status.done){ lua.lua_pushnil(L); return 1; } if(status.result===false){ lua.lua_pushboolean(L,0); return 1; } lua.lua_pushstring(L,to_luastring(String(status.result??''))); return 1; });
    push('save_data',L=>{ const key=lua.lua_gettop(L)>=1?to_jsstring(lua.lua_tolstring(L,1)):''; if(!lua.lua_istable(L,2)){ lua.lua_pushboolean(L,0); return 1; } const out={}; lua.lua_pushnil(L); while(lua.lua_next(L,2)!==0){ const k=lua.lua_isnumber(L,-2)?String(lua.lua_tonumber(L,-2)):to_jsstring(lua.lua_tolstring(L,-2)); if(lua.lua_isnumber(L,-1)) out[k]=lua.lua_tonumber(L,-1); else if(lua.lua_isboolean(L,-1)) out[k]=!!lua.lua_toboolean(L,-1); else if(lua.lua_isstring(L,-1)) out[k]=to_jsstring(lua.lua_tolstring(L,-1)); lua.lua_pop(L,1); } lua.lua_pushboolean(L,saveData(key,out)?1:0); return 1; });
    push('load_data',L=>{ const key=lua.lua_gettop(L)>=1?to_jsstring(lua.lua_tolstring(L,1)):''; const value=loadData(key); if(value==null){ lua.lua_pushnil(L); return 1; } lua.lua_newtable(L); Object.keys(value).forEach(k=>{ const v=value[k]; if(typeof v==='number') lua.lua_pushnumber(L,v); else if(typeof v==='boolean') lua.lua_pushboolean(L,v?1:0); else lua.lua_pushstring(L,to_luastring(String(v??''))); lua.lua_setfield(L,-2,to_luastring(String(k))); }); return 1; });
    const defaultBoxFromLua=L=>{ const argc=lua.lua_gettop(L); if(argc===0 || lua.lua_isnoneornil(L,1)){ resetUiBoxStyle(); return 0; } if(lua.lua_istable(L,1)){ const patch=stylePatchFromLuaTable(1); UI_BOX_KINDS.forEach(kind=>applyUiBoxStyle(kind, patch)); return 0; } const kind=normalizeUiBoxKind(to_jsstring(lua.lua_tolstring(L,1))); if(!kind) return 0; if(argc===1 || lua.lua_isnoneornil(L,2)){ resetUiBoxStyle(kind); return 0; } if(lua.lua_istable(L,2)){ applyUiBoxStyle(kind, stylePatchFromLuaTable(2)); return 0; } applyUiBoxStyle(kind,{x:lua.lua_isnumber(L,2)?lua.lua_tonumber(L,2):null,y:lua.lua_isnumber(L,3)?lua.lua_tonumber(L,3):null,w:lua.lua_isnumber(L,4)?lua.lua_tonumber(L,4):null,h:lua.lua_isnumber(L,5)?lua.lua_tonumber(L,5):null}); return 0; };
    push('default_box',defaultBoxFromLua);
    push('ui_box',defaultBoxFromLua);
    push('clock',L=>{ lua.lua_pushnumber(L, performance.now()/1000); return 1;});
    push('abs',L=>{ lua.lua_pushnumber(L,Math.abs(lua.lua_tonumber(L,1))); return 1;});
    push('flr',L=>{ lua.lua_pushinteger(L,Math.floor(lua.lua_tonumber(L,1))); return 1;});
    push('upper',L=>{ let text=''; if(lua.lua_gettop(L)>=1&&!lua.lua_isnoneornil(L,1)){ if(lua.lua_isboolean(L,1)) text=lua.lua_toboolean(L,1)?'true':'false'; else if(lua.lua_isnumber(L,1)) text=String(lua.lua_tonumber(L,1)); else { const raw=lua.lua_tolstring(L,1); text=raw?to_jsstring(raw):''; } } lua.lua_pushstring(L,to_luastring(String(text).toUpperCase())); return 1;});
    push('sfx',L=>{ if(suppressAudio) return 0; const idx=lua.lua_tointeger(L,1); const loop=lua.lua_toboolean(L,2); sfxPlay(idx,!!loop); return 0;});
    push('music',L=>{ if(suppressAudio) return 0; const argc=lua.lua_gettop(L); const readArg=i=>lua.lua_isnoneornil(L,i)?null:(lua.lua_isnumber(L,i)?lua.lua_tonumber(L,i):to_jsstring(lua.lua_tolstring(L,i))); if(argc===0){ musicPlay(0,'stop',false); return 0; } const src=readArg(1); const srcText=String(src??'').trim().toLowerCase(); if(argc<=1&&srcText==='stop'){ musicPlay(0,'stop',false); return 0; } const action=String((argc>=2?readArg(2):'play')??'play').trim().toLowerCase()||'play'; const loop=argc>=3?!!lua.lua_toboolean(L,3):true; musicPlay(src,action,loop); return 0;});
    const helperStatus=lauxlib.luaL_dostring(L,to_luastring(LUA_RUNTIME_HELPERS));
    if(helperStatus!==lua.LUA_OK){ const err=to_jsstring(lua.lua_tostring(L,-1)); setLastRunError(`Lua helper error: ${err}`); cls(); return; }
    pushProjectTable(); baselineGlobals=captureGlobalNames(); inspectorBeginStaticCapture(); const status=lauxlib.luaL_dostring(L,to_luastring(code||'')); inspectorEndStaticCapture(); if(status!==lua.LUA_OK){ inspectorStaticObjects=[]; inspectorObjects=[]; const err=to_jsstring(lua.lua_tostring(L,-1)); setLastRunError(`Lua error: ${err}`); cls(); return; }
    lua.lua_getglobal(L,to_luastring('_init')); if(lua.lua_isfunction(L,-1)){ if(lua.lua_pcall(L,0,0,0)!==lua.LUA_OK){ inspectorStaticObjects=[]; inspectorObjects=[]; const err=to_jsstring(lua.lua_tostring(L,-1)); setLastRunError(`_init error: ${err}`); cls(); return; } } else lua.lua_pop(L,1); setLastRunError(''); builtOk=true; syncProfilerHook(); }
  function queueBuild(mode='load',codeOverride){
    const source=(codeOverride!=null?codeOverride:lastCode);
    const resolvedSource=(source!=null&&source!=='')?source:getProjectLua();
    if(mode==='load') currentMusicSuppressedSignatures.clear();
    if(!hasStarted){ pendingRunMode=mode; return; }
    build(resolvedSource, mode==='load'?{suppressAudio:true}:undefined);
  }
  function setActive(nextActive){ runtimeActive=!!nextActive; if(!runtimeActive) setPaused(false); }
  function setPaused(nextPaused){ runtimePaused=!!nextPaused && hasStarted; if(runtimePaused) pauseRuntimeMusicPlayback(); else if(runtimeActive && state.activeView==='runtime') resumeRuntimeMusicPlayback(); updateRuntimeLayoutSaveState?.(); }
  function startRuntime(mode='run'){
    runtimeActive=true;
    if(hasStarted) return;
    hasStarted=true;
    pendingRunMode=mode||pendingRunMode||'run';
    queueBuild(pendingRunMode||'run');
  }
  function setLua(code){ pendingCode=code||''; lastCode=pendingCode; if(rebuildTimer) clearTimeout(rebuildTimer); rebuildTimer=setTimeout(()=>queueBuild('load',pendingCode),80); }
  function loadEditor(codeOverride){ queueBuild('load',codeOverride); }
  function rerun(codeOverride){ queueBuild('run',codeOverride); }
  function reset(codeOverride){ queueBuild('run',codeOverride); }
  function callMaybe(name){ if(!L||!builtOk) return false; lua.lua_getglobal(L,to_luastring(name)); if(lua.lua_isfunction(L,-1)){ markRuntimeActivity(name,'called'); const ok=lua.lua_pcall(L,0,0,0); if(ok!==lua.LUA_OK){ const err=to_jsstring(lua.lua_tostring(L,-1)); setLastRunError(`${name} error: ${err}`); builtOk=false; L=null; return false; } return true; } lua.lua_pop(L,1); return true; }
  function hasLuaFunction(name){ if(!L||!builtOk) return false; lua.lua_getglobal(L,to_luastring(name)); const exists=lua.lua_isfunction(L,-1); lua.lua_pop(L,1); return exists; }
  function callFrameCallbacks(){ if(hasLuaFunction('_tick')) return callMaybe('_tick'); return callMaybe('_update') && callMaybe('_draw'); }
  function callPausedDrawCallbacks(){ if(hasLuaFunction('_draw')){ if(!callMaybe('_draw')) return false; callMaybe('__tc_ui_flush_overlay'); drawRuntimeDialog(); return true; } return false; }
  function tick(){ const frameAt=performance.now(); pollGamepads(); for(let i=0;i<input.btn.length;i++){ input.btnp[i]=input.btn[i]&&!input.btnPrev[i]?1:0; input.btnPrev[i]=input.btn[i]; } updateInspectorControlNudge(); tickInspectorNudge(frameAt); if(!runtimePaused || (runtimePaused && inspectorEnabled && runtimeActive)) inspectorBeginFrame(); const runtimeWorkStarted=performance.now(); if(runtimeActive && !runtimePaused){ if(callFrameCallbacks()) callMaybe('__tc_ui_flush_overlay'); drawRuntimeDialog(); } else if(runtimeActive && runtimePaused && inspectorEnabled){ callPausedDrawCallbacks(); } else if(!runtimeActive){ inspectorBeginFrame(); } recordRuntimeFrame(runtimeActive ? performance.now()-runtimeWorkStarted : 0,frameAt); inspectorFinishFrame(); if($('runtimeVarsPanel')?.classList.contains('show') && !runtimeVars.getFunctionDetail() && performance.now()-runtimeVars.getRefreshAt()>500){ runtimeVars.setRefreshAt(performance.now()); if(!runtimeVarsPanelHasFocusedEditor()) refreshRuntimeVarsPanel(); } keyPressed.clear(); input.mouse.pressed=0; input.mouse.released=0; requestAnimationFrame(tick); }
  requestAnimationFrame(tick); resizeDisplay(); return {setLua,loadEditor,rerun,reset,startRuntime,setActive,setPaused,isPaused(){ return !!runtimePaused; },resizeDisplay,hasActiveDialog(){ return !!dialogState.active; },renderInspectorOverlay,toggleInspector(){ return setInspectorEnabled(!inspectorEnabled); },setInspectorEnabled,isInspectorEnabled(){ return !!inspectorEnabled; },setProfilerPanelOpen,getRuntimeCpuMetric,hasLayoutEdits(){ return !!layoutDirty; },getLayoutOverrideCount:layoutOverrideCount,flushLayoutToProject,markLayoutSaved,resetLayoutEdits,getRuntimeVariables,setRuntimeVariable,getInspectorVariables,setInspectorVariable,goToInspectorSelection,getInspectorPointerInfo,handleInspectorKey,stopInspectorKeyNudge,syncProject(p){ projectRef=JSON.parse(JSON.stringify(p)); spriteCache.clear(); tileCache.clear(); runtimeSpriteCache.clear(); ensureProjectData(); resetRuntimeDefaults(); loadRuntimeLayoutOverrides(); leftJoy.reset(); rightJoy.reset(); input.btnFace.fill(0); input.btnDpad.fill(0); input.btn.fill(0); input.btnPrev.fill(0); input.btnp.fill(0); input.btnGamepad.fill(0); input.touchJoy.forEach(joy=>{ joy.x=0; joy.y=0; joy.down=false; }); input.gamepadJoy.forEach(joy=>{ joy.x=0; joy.y=0; joy.down=false; }); input.mouse.x=0; input.mouse.y=0; input.mouse.buttons=0; input.mouse.pressed=0; input.mouse.released=0; input.mouse.down=false; input.mouse.pointers.clear(); dialogState.active=null; dialogState.results.clear(); keyDown.clear(); keyPressed.clear(); recomputeVirtualInput(); applyInputModeUI(); }}; 
  }

  root.TryCodeRuntime = Object.assign(root.TryCodeRuntime || {}, { createBrowserRuntime });
})(typeof globalThis !== "undefined" ? globalThis : this);
