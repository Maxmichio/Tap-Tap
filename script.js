(function(){
  var arena=document.getElementById('arena'), big=document.getElementById('big'), msg=document.getElementById('msg');
  var bestEl=document.getElementById('best'), avgEl=document.getElementById('avg'), countEl=document.getElementById('count');
  var chips=document.getElementById('chips'), resetBtn=document.getElementById('reset');
  var barsEl=document.getElementById('bars'), shareBtn=document.getElementById('share'), roundEl=document.getElementById('roundinfo');
  var field=document.getElementById('field'), popup=document.getElementById('popup'), pcard=document.getElementById('pcard');
  var pTitle=document.getElementById('pTitle'), pMsg=document.getElementById('pMsg'), pAgain=document.getElementById('pAgain'), pClose=document.getElementById('pClose');
  var state='idle', timer=null, goTime=0, times=[], best=null, count=0;
  var minWait=1500, rangeWait=2500;
  var mode='free', series=[], lastShare='', level='Normal';
  var top5=[];
  try{ top5=JSON.parse(localStorage.getItem('quicktap-top5')||'[]'); if(!Array.isArray(top5)) top5=[]; }catch(e){ top5=[]; }
  top5=top5.filter(function(r){ return r && typeof r.ms==='number'; });
  var audioCtx=null;

  function beep(freq,duration){
    try{
      if(!audioCtx) audioCtx=new (window.AudioContext||window.webkitAudioContext)();
      var osc=audioCtx.createOscillator();
      var gain=audioCtx.createGain();
      osc.frequency.value=freq;
      gain.gain.value=0.15;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime+duration);
    }catch(e){}
  }

  function burst(){
    var emojis=['🎉','⚡','✨','🔥','⭐'];
    for(var i=0;i<24;i++){
      var s=document.createElement('span');
      s.className='bit';
      s.textContent=emojis[Math.floor(Math.random()*emojis.length)];
      s.style.left=(Math.random()*100)+'vw';
      s.style.animationDuration=(1.2+Math.random()*1.2)+'s';
      document.body.appendChild(s);
      setTimeout(function(el){ el.remove(); }.bind(null,s),2600);
    }
  }

  try{ var saved=parseInt(localStorage.getItem('quicktap-best'),10); if(saved>0) best=saved; }catch(e){}

  // Shows "Round 2 of 5" in best of 5 mode
  function updateRound(){
    if(mode!=='bo5'){ roundEl.textContent='Free play'; return; }
    roundEl.textContent = state==='final' ? 'Series complete' : 'Round '+(series.length+1)+' of 5';
  }

  // The circle shows a short label. Outcomes (result, too early, final) open the pop-up.
  function setState(s,b,m){
    state=s; arena.setAttribute('data-state',s);
    clearDecoy();
    big.textContent = s==='early' ? '😅' : b;
    if(s==='result'||s==='early'||s==='final'){
      msg.textContent='Tap anywhere in the box to play again.';
      showPopup(s,b,m);
    } else {
      msg.textContent=m;
      hidePopup();
    }
    updateRound();
  }

  function rating(ms){
    if(ms<200) return '⚡ EEEEH BOYZZZ.';
    if(ms<250) return '🔥 Kijana ni wa Eastttt...';
    if(ms<350) return '👍 Train..Fanya Fanya ma vitu zako zote...';
    return '🐢 Kua Mjasiri';
  }

  function render(){
    renderTop();
    bestEl.textContent = best===null ? '–' : best;
    countEl.textContent = count;
    var last=times.slice(-10);
    if(last.length){
      var sum=0; last.forEach(function(t){sum+=t;});
      avgEl.textContent=Math.round(sum/last.length);
      chips.innerHTML='';
      last.slice().reverse().forEach(function(t){
        var c=document.createElement('span');
        c.className='chip'+(t===best?' best':'');
        c.textContent=t+' ms';
        chips.appendChild(c);
      });
      // Progress chart: one bar per time, oldest on the left
      var mx=Math.max.apply(null,last);
      barsEl.innerHTML='';
      last.forEach(function(t){
        var b=document.createElement('div');
        b.className='bar'+(t===best?' best':'');
        b.style.height=Math.max(8,t/mx*100)+'%';
        b.title=t+' ms';
        barsEl.appendChild(b);
      });
    } else {
      avgEl.textContent='–';
      chips.innerHTML='<span class="empty">Your times will show up here.</span>';
      barsEl.innerHTML='<span class="empty">Play a round to see your chart.</span>';
    }
  }

  function startRound(){
    setState('wait','Wait…','Don’t tap yet. Wait for green.');
    var delay=minWait+Math.random()*rangeWait;
    timer=setTimeout(function(){
      goTime=performance.now();
      setState('go','Tap!','');
      beep(880,0.15);
    }, delay);
    scheduleDecoy(delay);
  }

  function press(){
    if(state==='idle'||state==='result'||state==='early'||state==='final'){
      if(state==='final') series=[];
      startRound(); return;
    }
    if(state==='wait'){
      clearTimeout(timer);
      if(decoyFake) setState('early','Decoy got you 🎭','Only the main circle counts. Huss Huss Huss');
      else setState('early','Kiherehere ni ya nn Boiz','Huss Huss Huss');
      beep(180,0.3);
      if(navigator.vibrate) navigator.vibrate(200);
      return;
    }
    if(state==='go'){
      var ms=Math.round(performance.now()-goTime);
      times.push(ms); count++;
      addTop(ms);
      if(best===null||ms<best){
        best=ms;
        burst();
        try{ localStorage.setItem('quicktap-best',String(best)); }catch(e){}
      }
      if(mode==='bo5'){
        // BEST OF 5: collect 5 rounds, then show the final score
        series.push(ms);
        if(series.length===5){
          var tot=0; series.forEach(function(t){tot+=t;});
          var avg=Math.round(tot/5), top=Math.min.apply(null,series);
          lastShare='I averaged '+avg+' ms over 5 rounds on Tap Tap (best round '+top+' ms). Can you beat it?';
          setState('final',avg+' ms','Average of 5. Best round: '+top+' ms. Tap to play again.');
          burst();
        } else {
          setState('result',ms+' ms',rating(ms)+' Tap for the next round.');
        }
      } else {
        lastShare='I got '+ms+' ms on Tap Tap! My best is '+best+' ms. Can you beat it?';
        setState('result',ms+' ms',rating(ms)+' Tap to go again.');
      }
      render();
    }
  }

  // Tap anywhere in the square (the circle is inside it, so taps on the circle count too)
  field.addEventListener('pointerdown',function(e){ e.preventDefault(); press(); });
  arena.addEventListener('keydown',function(e){
    if((e.key===' '||e.key==='Enter')&&!e.repeat){ e.preventDefault(); press(); }
  });
  arena.addEventListener('click',function(e){ e.preventDefault(); });

  resetBtn.addEventListener('click',function(){
    clearTimeout(timer); times=[]; series=[]; best=null; count=0; lastShare=''; top5=[];
    try{ localStorage.removeItem('quicktap-best'); localStorage.removeItem('quicktap-top5'); }catch(e){}
    setState('idle','Ready?','Tap anywhere in the box to start. Press space on a keyboard.');
    render();
  });

  var lvls=document.querySelectorAll('.lvl');
  lvls.forEach(function(b){
    b.addEventListener('click',function(){
      lvls.forEach(function(x){x.classList.remove('on');});
      b.classList.add('on');
      minWait=parseInt(b.dataset.min,10);
      rangeWait=parseInt(b.dataset.range,10);
      // Ball speed, size and decoy for this level (see applyLevel below)
      level=b.textContent;
      applyLevel(b);
    });
  });

  // Free play / Best of 5 buttons
  var modeBtns=document.querySelectorAll('.mode');
  modeBtns.forEach(function(b){
    b.addEventListener('click',function(){
      modeBtns.forEach(function(x){x.classList.remove('on');});
      b.classList.add('on');
      mode=b.dataset.mode; series=[];
      clearTimeout(timer);
      setState('idle','Ready?','Tap anywhere in the box to start. Press space on a keyboard.');
    });
  });

  // Share score: phone share sheet if available, otherwise copy to clipboard
  function flash(t){ shareBtn.textContent=t; setTimeout(function(){ shareBtn.textContent='Share score'; },1500); }
  shareBtn.addEventListener('click',function(){
    var text=(lastShare||'Test your reflexes on Tap Tap!')+' '+location.href;
    if(navigator.share){ navigator.share({text:text}).catch(function(){}); return; }
    try{
      navigator.clipboard.writeText(text).then(function(){ flash('Copied!'); },function(){ flash('Couldn’t copy'); });
    }catch(e){ flash('Couldn’t copy'); }
  });

  // POP-UP: shows after every tap, whatever the outcome
  function showPopup(s,b,m){
    pcard.setAttribute('data-s',s);
    pTitle.textContent=b; pMsg.textContent=m;
    popup.hidden=false;
  }
  function hidePopup(){ popup.hidden=true; }
  pAgain.addEventListener('click',function(){ press(); });
  pClose.addEventListener('click',hidePopup);
  popup.addEventListener('pointerdown',function(e){ if(e.target===popup) hidePopup(); });

  // TOP 5: your five fastest times, saved in the browser
  function addTop(ms){
    top5.push({ms:ms,lvl:level});
    top5.sort(function(a,b){ return a.ms-b.ms; });
    top5=top5.slice(0,5);
    try{ localStorage.setItem('quicktap-top5',JSON.stringify(top5)); }catch(e){}
  }
  function renderTop(){
    var ol=document.getElementById('top5');
    ol.innerHTML='';
    if(!top5.length){ ol.innerHTML='<li class="empty">No times yet.</li>'; return; }
    top5.forEach(function(r){
      var li=document.createElement('li');
      li.textContent=r.ms+' ms ('+r.lvl+')';
      ol.appendChild(li);
    });
  }

  // BOUNCING BALLS: the main circle, plus a grey decoy ball on Hard
  var SPEED=150, JITTER=0.6, lastT=0, decoyOn=false, decoyFake=false, decoyTimers=[];
  var reduceMotion=window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var main={el:arena,d:110,x:0,y:0,vx:0,vy:0};
  var decoy={el:document.getElementById('decoy'),d:70,x:0,y:0,vx:0,vy:0};

  function aim(b,a){ b.vx=Math.cos(a)*SPEED; b.vy=Math.sin(a)*SPEED; }
  function place(b){ b.el.style.left=b.x+'px'; b.el.style.top=b.y+'px'; }
  function step(b,dt){
    var w=field.clientWidth-b.d, h=field.clientHeight-b.d, hit=false;
    b.x+=b.vx*dt; b.y+=b.vy*dt;
    if(b.x<0){b.x=0;b.vx=Math.abs(b.vx);hit=true;} else if(b.x>w){b.x=w;b.vx=-Math.abs(b.vx);hit=true;}
    if(b.y<0){b.y=0;b.vy=Math.abs(b.vy);hit=true;} else if(b.y>h){b.y=h;b.vy=-Math.abs(b.vy);hit=true;}
    if(hit) aim(b,Math.atan2(b.vy,b.vx)+(Math.random()-0.5)*JITTER);
    place(b);
  }
  function tick(t){
    var dt=Math.min((t-lastT)/1000,0.05); lastT=t;
    step(main,dt);
    if(decoyOn) step(decoy,dt);
    requestAnimationFrame(tick);
  }

  // Each level sets the ball speed, bounce randomness, circle size and whether the decoy appears
  function applyLevel(btn){
    SPEED=parseInt(btn.dataset.speed,10); JITTER=parseFloat(btn.dataset.jitter);
    main.d=parseInt(btn.dataset.size,10);
    arena.style.width=main.d+'px'; arena.style.height=main.d+'px';
    arena.classList.toggle('small',main.d<90);
    clearDecoy();
    decoyOn=btn.dataset.decoy==='1';
    decoy.el.hidden=!decoyOn;
    if(decoyOn){
      decoy.x=Math.random()*(field.clientWidth-decoy.d);
      decoy.y=Math.random()*(field.clientHeight-decoy.d);
      aim(decoy,Math.random()*Math.PI*2); place(decoy);
    }
    if(!reduceMotion) aim(main,Math.atan2(main.vy,main.vx));
  }

  // DECOY: while you wait, it sometimes flashes green. Tapping then is a mistake.
  function clearDecoy(){
    decoyTimers.forEach(clearTimeout); decoyTimers=[];
    decoyFake=false; decoy.el.classList.remove('fake');
  }
  function scheduleDecoy(delay){
    if(!decoyOn||delay<900) return;
    var at=250+Math.random()*(delay-900);
    decoyTimers.push(setTimeout(function(){ decoyFake=true; decoy.el.classList.add('fake'); },at));
    decoyTimers.push(setTimeout(function(){ decoyFake=false; decoy.el.classList.remove('fake'); },at+350));
  }

  main.x=(field.clientWidth-main.d)/2; main.y=(field.clientHeight-main.d)/2; place(main);
  if(!reduceMotion){ aim(main,Math.random()*Math.PI*2); lastT=performance.now(); requestAnimationFrame(tick); }

  render();
})();