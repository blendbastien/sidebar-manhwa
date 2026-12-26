"""Contrôle du volet Playlists dans Chromium, sans connexion à un monde Foundry."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parent.parent
html = """<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{font-family:sans-serif;color:white;background:#20232b}#playlists{width:292px}li{list-style:none}ol{padding:0}h3{margin:0}header{display:flex}</style><link rel="stylesheet" href="/styles/sidebar.css"><link rel="stylesheet" href="/styles/folders-view.css">
<main id="sidebar"><div class="directory" id="playlists"><header class="directory-header"></header><ol class="directory-list" data-application-part="directory"></ol></div></main>"""


def route(r):
    p = r.request.url.split("localhost/")[-1].split("?")[0]
    if not p:
        return r.fulfill(content_type="text/html", body=html)
    fn = repo / p
    if not fn.is_file():
        return r.abort()
    r.fulfill(
        content_type="text/javascript" if p.endswith(".js") else "text/css", path=fn
    )


with sync_playwright() as pl:
    br = pl.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    page = br.new_page(viewport={"width": 944, "height": 736})
    page.set_default_timeout(2500)
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on(
        "console",
        lambda m: (
            print(m.type, m.text[:290]) if m.type in ["error", "warning"] else None
        ),
    )
    page.route("**/*", route)
    page.goto("http://localhost/")
    e = page.evaluate
    e(r"""async()=>{
  const callbacks={}, regs={}, data={}, writes=[], updates=[], acts=[];
  const register=(k,v)=>(callbacks[k]??=[]).push(v);
  globalThis.Hooks={on:register,once:register,callAll(h,...a){for(const f of (callbacks[h]||[]))f(...a)}};
  class PD {
    render() {
      this.renders++;
      Hooks.callAll('renderPlaylistDirectory', this, this.element, {}, {});
    }
  }
  globalThis.foundry={applications:{instances:new Map(),api:{ApplicationV2:class{},DialogV2:{async wait(o){
   const el=document.createElement('div');el.className=o.classes.join(' ');el.innerHTML='<form>'+o.content+'</form>';document.body.appendChild(el);
   o.render(null,{element:el});
   globalThis.dlg=el;
   return new Promise(r=>globalThis.closeDialog=arg=>{el.remove();r(arg)})
  }}},sidebar:{tabs:{PlaylistDirectory:PD}}},utils:{deepClone:o=>structuredClone(o)}};
  const coll=(...v)=>Object.assign(v,{get:id=>v.find(s=>s.id===id),has:id=>v.some(s=>s.id===id),get size(){return v.length}});
  const f={id:'f',name:'Éos',type:'Playlist',color:'#bbddee'};
  const make=(id,name,folder,names)=>{
    const p={id,name,folder,playing:false,updateEmbeddedDocuments(k,v){updates.push(v)},playAll(){acts.push('all')},stopAll(){acts.push('stopall')},playSound(s){acts.push('play-'+s.id)},stopSound(s){acts.push('stop-'+s.id)}};
    p.sounds=coll(...names.map((name,i)=>({name,id:id+i,parent:p,playing:false,repeat:false,update(v){Object.assign(this,v);Hooks.callAll('updatePlaylistSound',this,v);if ('repeat' in v) app.render()}})));
    return p;
  }
  const p1=make('p1','Zèbre',f,['Zulu','Bataille à l’aube','Astre']),p2=make('p2','Alchimie',f,['Saphir','Cloche']);
  const root=document.querySelector('#playlists');
  const app=Object.assign(new PD(),{element:root,documentName:'Playlist',rendered:true,renders:0});
  const pl=coll(p1,p2);pl.playing=[];
  globalThis.game={user:{id:'gm',isGM:true},folders:coll(f),playlists:pl,settings:{register(ns,k,o){regs[k]=o;data[k]=o.default},registerMenu(){},get(ns,k){return data[k]},async set(ns,k,v){data[k]=v;writes.push(k);regs[k]?.onChange?.(v)}}};
  globalThis.ui={playlists:app,notifications:{info(){}}};
  const old={folders:{},playlists:{p2:{fav:true,tags:['AncienTag']}},sounds:{'p1.p12':{fav:true,tags:['Alerte']}},tags:{AncienTag:{group:'Mood',color:'#fa9012'},Alerte:{group:'Mood',color:'#fa9012'}},v:1};
  await import('/scripts/main.js');
  Hooks.callAll('init');Hooks.callAll('setup');
  Object.assign(data,{store:structuredClone(old),sortMode:'fav',favFirst:true,tools:true,defs:{lock:{'p1.p11':1}},globalPlaylistVolume:0.5});
  const list=root.querySelector('ol');
  const raw='<li class="directory-item folder" data-folder-id="f"><header class="folder-header"><span class="folder-name">Éos</span></header><ol class="subdirectory">'+pl.map(p=>'<li class="playlist" data-entry-id="'+p.id+'"><header><i class="expand"></i><h3 class="playlist-name">'+p.name+'</h3><div class="playlist-controls"></div></header><ol class="playlist-sounds">'+p.sounds.map(s=>'<li class="sound" data-playlist-id="'+p.id+'" data-sound-id="'+s.id+'"><header><label>'+s.name+'</label><div class="sound-controls"><button type="button" class="inactive" data-action="soundRepeat"><i class="fa-solid fa-rotate">↻</i></button></div></header></li>').join('')+'</ol></li>').join('')+'</ol></li>';
  // L’action native de Foundry déclenche une mise à jour, puis une demande de rendu.
  list.addEventListener('click', event => {
    const row = event.target.closest('[data-action="soundRepeat"]')?.closest('li.sound');
    if (!row) return;
    const sound = pl.get(row.dataset.playlistId).sounds.get(row.dataset.soundId);
    sound.update({repeat: !sound.repeat});
  });
  list.innerHTML=raw;app.render();
  const nativeRow = list.querySelector('[data-sound-id="p11"]');
  const nativeButton = nativeRow.querySelector('[data-action="soundRepeat"]');
  function loopState(on, result) {
    return p1.sounds[1].repeat === on &&
      nativeRow.isConnected && nativeButton.isConnected &&
      nativeRow.classList.contains('sbm-loop') === on &&
      nativeButton.getAttribute('aria-pressed') === String(on) &&
      (!result || (result.isConnected && result.getAttribute('aria-pressed') === String(on)));
  }
  function quietLoop(button) {
    const neon = color => {
      const [r,g,b] = color.match(/[0-9.]+/g)?.map(Number) || [];
      return g >= 220 && g - r > 70 && g - b > 45;
    };
    return [button, ...button.querySelectorAll('i')].every(node => {
      const style = getComputedStyle(node);
      return style.textShadow === 'none' && style.boxShadow === 'none' &&
        style.filter === 'none' && style.animationName === 'none' &&
        !neon(style.color) && !neon(style.backgroundColor);
    });
  }
  Object.assign(window, {nativeRow, nativeButton, loopState, quietLoop});
  const po=[],so=[];Hooks.callAll('getPlaylistContextOptions',app,po);Hooks.callAll('getPlaylistSoundContextOptions',app,so);
  const none=el=>!el.querySelector('.sbm-dot,.sbm-star,.sbm-fav,.sbm-tagbox,[data-t=tags],[data-t=fav],[data-a=fav],[data-a=unfav],[data-a=tags],[data-act=stags],[name=favFirst],.fa-tags,.sbm-drawer') && !/favori|étiquette|AncienTag|Alerte/i.test(el.innerHTML);
  Object.assign(window,{none,po,so,p1,p2,app,root,list,old,regs,data,writes,acts,updates,menu:(e)=>document.querySelector(e)});
 }""")
    n = 0

    def check(s):
        global n
        assert e("Boolean(" + s + ")"), (s, errs)
        n += 1

    def click(s):
        e(f"document.querySelector('{s}').click()")

    def search(text):
        page.locator(".sbm-search input").fill(text)
        page.wait_for_timeout(175)

    check('root.classList.contains("sbm") && none(root)')
    check('!("favFirst" in regs)&&!writes.length')
    check('document.querySelector(".sbm-sort select").value==="core"')
    check(
        'list.querySelector("li.playlist").style.order===list.querySelector("li.playlist:nth-child(2)").style.order'
    )
    check('list.querySelector("[data-sound-id=p11] .fa-lock")')
    check(
        "po.length===4 && so.length===1 && [...po,...so].every(o=>!/étiquette|favori/i.test(o.name))"
    )
    check("JSON.stringify(data.store)===JSON.stringify(old)")
    for width in [245, 300, 400, 540]:
        e(f"root.style.width='{width}px'")
        check(
            'menu(".sbm-bar").scrollWidth<=menu(".sbm-bar").clientWidth && menu(".sbm-bar").clientHeight<50 && menu(".sbm-search input").clientWidth>=60'
        )
        check('menu(".sbm-sort select").getBoundingClientRect().width>=24')
    page.select_option("select", "alpha")
    check(
        'Number(menu("li.playlist[data-entry-id=p2]").style.order)<Number(menu("li.playlist[data-entry-id=p1]").style.order)'
    )
    check("menu('.sbm-sort').dataset.tooltip.endsWith('A → Z')")
    page.select_option("select", "recent")
    e("Hooks.callAll('updatePlaylistSound',p2.sounds[1],{playing:true});app.render()")
    check(
        'Number(menu("li.playlist[data-entry-id=p2]").style.order)<Number(menu("li.playlist[data-entry-id=p1]").style.order)'
    )
    page.select_option("select", "core")
    check(
        'menu("li.playlist[data-entry-id=p2]").style.order===menu("li.playlist[data-entry-id=p1]").style.order'
    )
    check('writes.every(k=>k==="sortMode")')
    click("[data-t=select]")
    check(
        'none(root)&&root.classList.contains("sbm-select")&&menu("[data-t=select]").getAttribute("aria-pressed")==="true"'
    )
    click("li.playlist [data-sbm-action=all]")
    check('root.querySelectorAll("li.sound.sbm-sel").length===3')
    click("[data-a=fade]")
    check(
        "updates.length===1&&updates[0].length===3&&updates[0].every(x=>x.fade===2000)"
    )
    click("[data-a=done]")
    check(
        '!root.classList.contains("sbm-select")&&!root.querySelector("[data-sbm-action=select]")'
    )
    search("AncienTag")
    check('menu(".sbm-empty") && none(root)')
    # Le bouton natif doit fonctionner avant même que les résultats existent.
    click(".sbm-clear")
    check("loopState(false) && quietLoop(nativeButton)")
    e("window.rendersBefore = app.renders")
    page.locator('[data-sound-id=p11] [data-action=soundRepeat]').click()
    check("loopState(true) && quietLoop(nativeButton) && app.renders === rendersBefore")
    search("eos zebre aube")
    check(
        'root.querySelectorAll(".sbm-srow").length===1 && menu(".sbm-srow").dataset.sid==="p11" && none(root)'
    )
    click("[data-act=play]")
    check("acts[0]==='play-p11'")
    # Même piste dans les deux vues, sans remplacer la ligne ni le bouton.
    repeat = ".sbm-srow[data-sid=p11] .sbm-rep[data-act=repeat]"
    e(f"window.resultButton = menu('{repeat}'); window.resultRow = resultButton.closest('.sbm-srow')")
    check("loopState(true, resultButton) && quietLoop(resultButton)")
    for on in ("false", "true"):
        page.locator(repeat).click()
        check(f"loopState({on}, resultButton)")
        check("app.renders === rendersBefore && resultRow.isConnected")
        check("quietLoop(nativeButton) && quietLoop(resultButton)")
    # Le clic natif est simulé dans l’arbre masqué afin de contrôler la propagation inverse.
    e("nativeButton.click()")
    check("loopState(false, resultButton) && app.renders === rendersBefore")
    check("!list.querySelector('.sbm-loop') && resultRow.isConnected")
    check('writes.every(k=>k==="sortMode")')
    click("[data-t=select]")
    click("[data-a=all]")
    check('menu(".sbm-srow").classList.contains("sbm-sel")&&none(root)')
    click("[data-a=done]")
    page.locator(".sbm-search input").press("Escape")
    check('!root.querySelector(".sbm-view")')
    search("eos")
    check("root.querySelectorAll('.sbm-srow').length===5")
    click(".sbm-clear")
    check('!root.querySelector(".sbm-view")')
    click("[data-t=config]")
    check(
        'none(dlg)&&dlg.querySelector(".sbm-vis")&&dlg.querySelector("[name=fadeDefault]")'
    )
    e("closeDialog('save')")
    page.wait_for_timeout(90)
    check(
        'writes.every(k=>k==="sortMode")&&JSON.stringify(data.store)===JSON.stringify(old)'
    )
    e("po.find(o=>o.name==='Cacher aux joueurs').callback(menu('[data-entry-id=p2]'))")
    check(
        "data.store.playlists.p2.hidePlayers&&data.store.playlists.p2.fav &&data.store.playlists.p2.tags[0]==='AncienTag'"
    )
    click("[data-t=config]")
    click("[name=unhide]")
    e("closeDialog('save')")
    page.wait_for_timeout(80)
    check("JSON.stringify(data.store)===JSON.stringify(old)")
    e(
        "for(let i=0;i<510;i++)p1.sounds.push({name:'index'+i,id:'i'+i,parent:p1});app.render()"
    )
    search("index")
    check("root.querySelectorAll('.sbm-srow').length===400")
    e("game.settings.set('sidebar-manhwa','tools',false)")
    check("!root.querySelector('.sbm-view,.sbm-bar')")
    e(
        "game.user.isGM=false;game.settings.set('sidebar-manhwa','playerTitles','mask');p2.playing=true;p2.sounds[0].playing=true;game.playlists.playing=[p2];game.settings.set('sidebar-manhwa','playerWidget',true)"
    )
    check(
        "menu('#sbm-np').textContent.includes('Alchimie')&&!menu('#sbm-np').textContent.includes('Saphir')&&none(menu('#sbm-np'))"
    )
    assert not errs, errs
    print("OK", n, "contrôles")
    br.close()
