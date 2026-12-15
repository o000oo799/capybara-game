'use strict';
const $ = id => document.getElementById(id);
const button = action => document.querySelector('[data-do="'+action+'"]');
const money = n => n.toLocaleString('ru-RU')+' ₽';
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
const stakes = [100,500,1000,3000,5000];
const rates = [1.4,2.4,3.5,2.5,5,8,12];
const faces = ['⚀','⚁','⚂','⚃','⚄','⚅'];
let balance=10000, selected=2, step=0, active=false, busy=false, auto=false, timer;
const history=[];
const stake=()=>stakes[selected];
const value=i=>Math.round(stake()*rates[i]);
const coins=rates.map((rate,i)=>{
  const coin=document.createElement('div');
  coin.className='coin';
  coin.style.setProperty('--n',i);
  coin.innerHTML='<b>×'+rate.toFixed(1)+'</b>';
  $('road').append(coin);
  return coin;
});
const chips=stakes.map((n,i)=>{
  const b=document.createElement('button');
  b.dataset.do='chip';
  b.dataset.index=i;
  b.textContent=n;
  $('chips').append(b);
  return b;
});
// Each lane has its own passing vehicle and a separate stopping point.
const lanes=coins.map((coin,i)=>{
  const lane=document.createElement('div');
  lane.className='lane';
  lane.style.setProperty('--n',i);
  lane.style.setProperty('--delay',[-1.2,-2.05,-.2,-1.7,-.85,-2.6,-.4][i]+'s');
  lane.style.setProperty('--duration',[3.4,2.7,3.8,3.1,2.9,3.6,3.2][i]+'s');
  const model=[0,1,3,2,1,0,3][i];
  lane.innerHTML='<div class="passing"><div class="car model'+model+'"></div></div>'+
    '<div class="stopped car model'+model+'"></div>'+
    '<div class="gate"><span>×'+rates[i].toFixed(2)+'</span></div><div class="bus"></div>';
  $('road').append(lane);
  return lane;
});
let position=0;
function moveTo(n){
  position=n;
  const shift=Math.max(0,n-2)*16.05;
  $('world').classList.toggle('moved',n>2);
  $('world').style.translate=-shift+'cqw 0';
  $('hero').style.translate=(n?18.85+(n-1)*16.05-shift:0)+'cqw 0';
}
function resetScene(){
  $('game').classList.remove('lost','paid');
  $('hero').classList.remove('running','fall');
  for(const lane of lanes)lane.className='lane';
  for(const coin of coins)coin.classList.remove('gold','hole');
  moveTo(0);
}
async function crossLane(safe){
  const lane=lanes[step], coin=coins[step];
  lane.classList.add('clear');
  await wait(180);
  if(step)coins[step-1].classList.add('gold');
  $('hero').classList.add('running');
  moveTo(step+1);
  if(!safe)lane.classList.add('collision');
  await wait(510);
  $('hero').classList.remove('running');
  if(safe){
    lane.classList.add('safe');
    step++;
    paint();
    await wait(310);
  }else{
    coin.classList.add('hole');
    $('hero').classList.add('fall');
    $('game').classList.add('lost');
    $('message').innerHTML='ТЫ ПРОИГРАЛ<strong>0 ₽</strong>';
    await wait(870);
  }
}

function paint(){
  const locked=active||busy;
  $('cash').textContent=money(balance);
  $('stake').textContent=money(stake());
  $('steps').textContent=rates.length-step;
  $('rate').textContent='×'+(rates[step-1]||0).toFixed(2);
  $('potential').textContent=money(value(Math.min(step,6)));
  $('take').querySelector('span').textContent=money(step?value(step-1):0);
  $('go').textContent=busy?'•••':active?'ШАГ':'СТАРТ';
  $('go').disabled=busy||auto;
  $('take').disabled=!active||busy||!step;
  $('auto').setAttribute('aria-pressed',String(auto));
  $('auto').textContent=auto?'Ⅱ':'Ⓐ';
  button('dec').disabled=locked||selected===0;
  button('inc').disabled=locked||selected===stakes.length-1;
  chips.forEach((b,i)=>{b.disabled=locked;b.setAttribute('aria-pressed',String(i===selected))});
  coins.forEach((c,i)=>{
    c.classList.toggle('past',i<step);
    c.classList.toggle('next',i===step && (active || !position));
  });
}
function stopAuto(){clearTimeout(timer);auto=false}
function finish(payout){
  if(!active)return;
  stopAuto();
  balance+=payout;
  history.unshift({stake:stake(),step,payout});
  active=false;
  if(payout){
    $('game').classList.add('paid');
    $('message').innerHTML='ВЫИГРЫШ<strong>+'+money(payout)+'</strong>';
    coins[step-1].classList.add('gold');
  }
  paint();
}
function dice(){return Math.floor(Math.random()*6)}
async function advance(){
  if(busy||$('modal').open)return;
  busy=true;
  if(!active){
    if(balance<stake()){busy=false;stopAuto();paint();return panel('wallet')}
    balance-=stake();
    const wasPlaying=position>0;
    step=0;
    resetScene();
    active=true;
    $('message').textContent='';
    paint();
    await wait(wasPlaying?540:180);
  }
  paint();
  const a=dice(),b=dice();
  for(let n=0;n<6;n++){
    $('dice').textContent=faces[(a+n)%6]+faces[(b+n*2)%6];
    await wait(70);
  }
  $('dice').textContent=faces[a]+faces[b];
  const safe=a+b+2>=6;
  await crossLane(safe);
  busy=false;
  if(!safe){
    finish(0);
    step=0;
    paint();
    return;
  }
  if(step===rates.length)return finish(value(step-1));
  paint();
  if(auto)timer=setTimeout(advance,1400);
}
function panel(which){
  stopAuto();paint();
  const action=(id,label)=>'<button data-do="'+id+'">'+label+'</button>';
  const content={
    rules:['Правила игры','<p>Выберите виртуальную ставку и нажмите «Старт». Ставка списывается один раз. На каждом шаге бросаются два кубика.</p><p>Сумма от 6 до 12 позволяет перейти на следующую монету. При сумме от 2 до 5 раунд завершается без выплаты.</p><p>После перехода можно забрать ставку, умноженную на текущий коэффициент. На четвёртом шаге коэффициент снижается с ×3,5 до ×2,5. На седьмом выплата автоматическая.</p><p>Ⓐ запускает автошаги до конца раунда. Нажмите ещё раз, чтобы остановить. Все средства виртуальные.</p>'],
    wallet:['Виртуальный баланс','<p>'+money(balance)+'</p><p>Демо без реальных денег. При перезагрузке баланс и история сбрасываются.</p>'+(!busy&&!active?action('reset','Восстановить 10 000 ₽'):'')],
    menu:['Меню',action('rules','Правила игры')+action('history','История')+action('wallet','Баланс')],
    history:['История',history.map(r=>'<p class="entry">'+money(r.stake)+' · Шаг '+r.step+' · Выплата '+money(r.payout)+'</p>').join('')||'Завершённых раундов пока нет.']
  }[which];
  $('modal').querySelector('h2').textContent=content[0];
  $('modal').querySelector('article').innerHTML=content[1];
  if(!$('modal').open)$('modal').showModal();
}
$('game').addEventListener('click',async e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled)return;
  const action=b.dataset.do;
  switch(action){
    case 'go':return advance();
    case 'take':if(!busy&&active&&step)finish(value(step-1));return;
    case 'auto':
      if(auto)stopAuto();
      else{auto=true;if(!busy)advance()}
      break;
    case 'inc':selected++;break;
    case 'dec':selected--;break;
    case 'chip':selected=Number(b.dataset.index);break;
    case 'close':$('modal').close();return;
    case 'reset':if(!active&&!busy){balance=10000;$('modal').close()}break;
    case 'full':
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
      catch{$('message').textContent='Полный экран недоступен'}
      return;
    default:return panel(action);
  }
  paint();
});
$('dice').textContent='⚀⚁';
paint();
