/* Page « Tester la librairie » : cases et valeurs enregistrées dans ce navigateur */
(function(){
  'use strict';
  var CLE='pqc-tester',st={};
  try{st=JSON.parse(localStorage.getItem(CLE))||{};}catch(e){st={};}
  st.k=st.k||{};st.v=st.v||{};
  function save(){try{localStorage.setItem(CLE,JSON.stringify(st));}catch(e){}}
  function jour(iso){var d=new Date(iso);return ('0'+d.getDate()).slice(-2)+'/'+('0'+(d.getMonth()+1)).slice(-2)+'/'+d.getFullYear();}

  var boxes=[].slice.call(document.querySelectorAll('.chk input[data-k]'));
  var champs=[].slice.call(document.querySelectorAll('[data-v]'));

  function etat(){
    var parts={};
    boxes.forEach(function(b){var p=b.closest('.chk').getAttribute('data-p');(parts[p]=parts[p]||[]).push(b.getAttribute('data-k'));});
    [].forEach.call(document.querySelectorAll('[data-etat]'),function(td){
      var ks=parts[td.getAttribute('data-etat')]||[],faits=ks.filter(function(k){return st.k[k];});
      if(faits.length&&faits.length===ks.length){var der=faits.map(function(k){return st.k[k];}).sort().pop();td.textContent='effectuée le '+jour(der);td.className='f';}
      else if(faits.length){td.textContent='en cours ('+faits.length+' sur '+ks.length+')';td.className='c';}
      else{td.textContent='à faire';td.className='';}
    });
  }
  function compare(){
    [['cmp768','m768'],['cmpc768','c768']].forEach(function(r){
      var tr=document.getElementById(r[0]);if(!tr)return;
      ['ek','dk','ct','k'].forEach(function(x,i){
        var td=tr.children[i+1];if(!td)return;
        var n=(st.v['n768'+x]||'').replace(/\s/g,''),m=(st.v[r[1]+x]||'').replace(/\s/g,'');
        if(!n||!m){td.textContent='';td.className='';return;}
        var ok=n===m;td.textContent=ok?'égal':'différent';td.className=ok?'ok':'ko';
      });
    });
  }
  function rendu(){
    boxes.forEach(function(b){
      var k=b.getAttribute('data-k'),l=b.closest('.chk'),d=l.querySelector('.d');
      b.checked=!!st.k[k];l.classList.toggle('on',b.checked);
      if(d)d.remove();
      if(b.checked){d=document.createElement('span');d.className='d';d.textContent=jour(st.k[k]);l.querySelector('span').appendChild(d);}
    });
    champs.forEach(function(c){c.value=st.v[c.getAttribute('data-v')]||'';});
    etat();compare();
  }

  boxes.forEach(function(b){b.addEventListener('change',function(){var k=b.getAttribute('data-k');if(b.checked)st.k[k]=new Date().toISOString();else delete st.k[k];save();rendu();});});
  champs.forEach(function(c){c.addEventListener('input',function(){st.v[c.getAttribute('data-v')]=c.value;save();compare();});});
  var raz=document.getElementById('raz');
  if(raz)raz.addEventListener('click',function(){if(confirm('Effacer toutes les cases, les valeurs et les notes de cette page ?')){st={k:{},v:{}};save();rendu();}});
  rendu();
})();
