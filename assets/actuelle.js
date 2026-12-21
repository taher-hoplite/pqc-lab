(function(){
  'use strict';
  var $=function(id){return document.getElementById(id);};
  var hx=function(b){return (b<16?'0':'')+b.toString(16);};

  /* ---------- pas à pas générique ---------- */
  function box(x,y,w,t,c,sub){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="30" fill="var(--bg-elev)" stroke="var('+c+')"/><text x="'+(x+w/2)+'" y="'+(y+19)+'" text-anchor="middle">'+t+'</text>'+(sub?'<text class="s" x="'+(x+w/2)+'" y="'+(y+46)+'" text-anchor="middle">'+sub+'</text>':'');}
  function arr(x1,x2,y){var d=x2>x1?-1:1;return '<line x1="'+x1+'" y1="'+y+'" x2="'+x2+'" y2="'+y+'" stroke="var(--fg-3)"/><path d="M'+x2+' '+y+' l'+(8*d)+' -4 v8 z" fill="var(--fg-3)"/>';}
  function varr(x,y1,y2){return '<line x1="'+x+'" y1="'+y1+'" x2="'+x+'" y2="'+y2+'" stroke="var(--fg-3)"/><path d="M'+x+' '+y2+' l-4 -8 h8 z" fill="var(--fg-3)"/>';}
  function txt(x,y,t,cl){return '<text'+(cl?' class="'+cl+'"':'')+' x="'+x+'" y="'+y+'" text-anchor="middle">'+t+'</text>';}
  function stepper(id,S){
    var el=$(id);if(!el)return;var i=0,o=el.querySelector('.obj'),c=el.querySelector('.cap'),d=el.querySelector('.dots');
    S.forEach(function(){d.appendChild(document.createElement('i'));});
    function r(){o.innerHTML=typeof S[i].o==='function'?S[i].o():S[i].o;c.innerHTML='<strong>Étape '+(i+1)+' sur '+S.length+'.</strong> '+S[i].c;[].forEach.call(d.children,function(x,k){x.className=k<=i?'on':'';});}
    el.querySelector('.next').onclick=function(){i=(i+1)%S.length;r();};
    el.querySelector('.prev').onclick=function(){i=(i+S.length-1)%S.length;r();};r();
  }

  /* ---------- XOR ---------- */
  var xk=[];function newKey(){xk=[];for(var i=0;i<16;i++)xk.push(Math.floor(Math.random()*256));}
  function xorRun(){
    var t=($('xor-in').value||'').slice(0,12),m=[].map.call(t,function(ch){return ch.charCodeAt(0)&255;});
    if(!m.length){$('xor-out').innerHTML='';return;}
    var c=m.map(function(b,i){return b^xk[i];}),bin=function(b){return ('0000000'+b.toString(2)).slice(-8);};
    $('xor-out').innerHTML='<tr><td>Message</td><td>'+m.map(hx).join(' ')+'</td></tr><tr class="k"><td>Clé</td><td><b>'+xk.slice(0,m.length).map(hx).join(' ')+'</b></td></tr><tr><td>Chiffré</td><td><b>'+c.map(hx).join(' ')+'</b></td></tr><tr><td>Chiffré ⊕ clé</td><td>'+c.map(function(b,i){return hx(b^xk[i]);}).join(' ')+' = « '+t.replace(/</g,'&lt;')+' »</td></tr>'+
      '<tr><td>Détail, 1<sup>er</sup> octet</td><td>'+bin(m[0])+' ⊕ '+bin(xk[0])+' = <b>'+bin(c[0])+'</b></td></tr>';
  }
  if($('xor-in')){newKey();$('xor-in').oninput=xorRun;$('xor-new').onclick=function(){newKey();xorRun();};xorRun();}

  /* ---------- AES-128, calcul réel ---------- */
  function gm(a,b){var p=0;while(b){if(b&1)p^=a;a=(a<<1)^(a&128?0x11b:0);b>>=1;}return p&255;}
  var SB=[];(function(){for(var x=0;x<256;x++){var inv=0;if(x)for(var y=1;y<256;y++)if(gm(x,y)===1){inv=y;break;}var s=inv,r=inv;for(var k=0;k<4;k++){r=((r<<1)|(r>>7))&255;s^=r;}SB[x]=s^0x63;}})();
  function expand(key){var w=key.slice(),rc=1;for(var i=16;i<176;i+=4){var t=w.slice(i-4,i);if(i%16===0){t=[SB[t[1]]^rc,SB[t[2]],SB[t[3]],SB[t[0]]];rc=gm(rc,2);}for(var j=0;j<4;j++)w[i+j]=w[i-16+j]^t[j];}return w;}
  function ark(s,w,r){return s.map(function(b,i){return b^w[16*r+i];});}
  function sub(s){return s.map(function(b){return SB[b];});}
  function shift(s){var o=[];for(var c=0;c<4;c++)for(var r=0;r<4;r++)o[4*c+r]=s[4*((c+r)%4)+r];return o;}
  function mix(s){var o=[];for(var c=0;c<4;c++){var a=s.slice(4*c,4*c+4);o[4*c]=gm(a[0],2)^gm(a[1],3)^a[2]^a[3];o[4*c+1]=a[0]^gm(a[1],2)^gm(a[2],3)^a[3];o[4*c+2]=a[0]^a[1]^gm(a[2],2)^gm(a[3],3);o[4*c+3]=gm(a[0],3)^a[1]^a[2]^gm(a[3],2);}return o;}
  function bytes(t){var b=[];for(var i=0;i<16;i++)b.push(i<t.length?t.charCodeAt(i)&255:32);return b;}
  function aes(m,k){var w=expand(k),s=ark(m,w,0),st=[m,s];for(var r=1;r<=10;r++){s=sub(s);if(r===1)st.push(s);s=shift(s);if(r===1)st.push(s);if(r<10){s=mix(s);if(r===1)st.push(s);}s=ark(s,w,r);if(r===1)st.push(s);}st.push(s);return st;}
  function grid(s,x0,lab,hi){var g='';for(var c=0;c<4;c++)for(var r=0;r<4;r++){var b=s[4*c+r],x=x0+c*44,y=34+r*36;g+='<rect x="'+x+'" y="'+y+'" width="40" height="32" fill="var(--bg-elev)" stroke="var('+(hi&&hi(r,c)?'--accent':'--line-strong')+')"/><text x="'+(x+20)+'" y="'+(y+21)+'" text-anchor="middle">'+(lab?(b>31&&b<127?String.fromCharCode(b).replace('<','&lt;'):'·'):hx(b))+'</text>';}return g;}
  var AK=bytes('cle-de-16-octets'),AM=bytes('Bonjour le monde'),AS=aes(AM,AK);
  function two(a,b,la,lb,hi){return grid(a,40,false)+txt(128,22,la,'s')+arr(222,268,104)+grid(b,384,false,hi)+txt(472,22,lb,'s');}
  stepper('stp-aes',[
    {c:"Le bloc à chiffrer compte 16 octets, ici le texte « Bonjour le monde ». AES les range dans une grille de 4 × 4, colonne par colonne. À droite, la valeur hexadécimale de chaque octet.",o:function(){return grid(AM,40,true)+txt(128,22,'texte','s')+arr(222,268,104)+grid(AM,384,false)+txt(472,22,'octets (hexadécimal)','s');}},
    {c:"Ajout de la clé : chaque octet est combiné par XOR avec l'octet correspondant de la clé « cle-de-16-octets ». Sans la clé, le résultat ne révèle plus rien du texte.",o:function(){return two(AS[0],AS[1],'avant','après XOR avec la clé',function(){return true;});}},
    {c:"Substitution : chaque octet est remplacé par un autre selon une table fixe, la S-box. Cette opération est non linéaire : elle empêche de résoudre AES comme un système d'équations simples.",o:function(){return two(AS[1],AS[2],'avant','après substitution',function(){return true;});}},
    {c:"Décalage des lignes : la ligne 1 reste en place, la ligne 2 est décalée d'une case vers la gauche, la ligne 3 de deux cases, la ligne 4 de trois. Les octets d'une même colonne proviennent désormais de quatre colonnes différentes.",o:function(){return two(AS[2],AS[3],'avant','après décalage',function(r){return r>0;});}},
    {c:"Mélange des colonnes : chaque colonne est remplacée par une combinaison de ses quatre octets. Un octet modifié en entrée modifie ainsi toute la colonne en sortie.",o:function(){return two(AS[3],AS[4],'avant','après mélange',function(){return true;});}},
    {c:"Ajout de la clé du tour : une nouvelle clé de 16 octets, dérivée de la clé d'origine, est combinée par XOR. Le premier tour est terminé.",o:function(){return two(AS[4],AS[5],'avant','fin du tour 1',function(){return true;});}},
    {c:"AES-128 répète ce tour 10 fois, chacun avec sa propre clé dérivée. Le résultat est le bloc chiffré. Avec la clé, chaque opération s'inverse et le texte est retrouvé ; sans elle, aucune méthode connue ne fait mieux que d'essayer les 2<sup>128</sup> clés.",o:function(){return grid(AM,40,true)+txt(128,22,'texte','s')+arr(222,268,104)+grid(AS[6],384,false,function(){return true;})+txt(472,22,'bloc chiffré, après 10 tours','s');}}
  ]);

  /* ---------- SHA-256 ---------- */
  var prev=null;
  function hashRun(){
    if(!(window.crypto&&crypto.subtle)){$('h-out').innerHTML='<tr><td>SHA-256</td><td>indisponible dans ce navigateur</td></tr>';return;}
    var t=$('h-in').value;crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)).then(function(buf){
      var b=new Uint8Array(buf),h=[].map.call(b,hx).join(''),diff='-';
      if(prev){var n=0;for(var i=0;i<32;i++){var x=b[i]^prev[i];while(x){n+=x&1;x>>=1;}}diff=n+' bits sur 256';}
      $('h-out').innerHTML='<tr><td>Entrée</td><td>'+t.length+' caractères</td></tr><tr class="k"><td>Empreinte</td><td><b>'+h.slice(0,32)+'<br>'+h.slice(32)+'</b></td></tr><tr><td>Bits modifiés</td><td>'+diff+'</td></tr>';
      prev=b;
    });
  }
  if($('h-in')){$('h-in').oninput=hashRun;hashRun();}

  /* ---------- cadenas, signature ---------- */
  var priv=box(40,150,100,'clé privée','--amber');
  stepper('stp-cad',[
    {c:"Alice fabrique deux objets liés : un cadenas ouvert, sa clé publique, et la petite clé qui l'ouvre, sa clé privée. Elle conserve la clé privée.",o:box(30,20,120,'cadenas ouvert','--accent')+priv},
    {c:"Alice envoie le cadenas ouvert à Bob. L'attaquant le voit passer, mais un cadenas ouvert ne permet d'ouvrir aucune boîte.",o:box(240,30,120,'cadenas ouvert','--accent')+arr(362,436,45)+priv},
    {c:"Bob tire une clé AES au hasard, la place dans une boîte et la ferme avec le cadenas d'Alice. Fermer le cadenas ne demande aucune clé.",o:box(450,150,120,'clé AES','--amber')+box(450,20,120,'boîte fermée','--accent-2')+priv},
    {c:"Bob envoie la boîte fermée. L'attaquant la voit passer, mais ne peut pas l'ouvrir : seule la clé privée d'Alice le permet.",o:box(240,30,120,'boîte fermée','--accent-2')+arr(238,164,45)+box(450,150,120,'clé AES','--amber')+priv},
    {c:"Alice ouvre la boîte avec sa clé privée. Alice et Bob possèdent la même clé AES, l'attaquant ne possède rien. La suite de l'échange est chiffrée avec AES.",o:box(30,150,120,'clé AES','--amber')+box(450,150,120,'clé AES','--amber')+txt(300,40,'même clé des deux côtés','s')}
  ]);
  var spriv=box(40,150,100,'clé privée','--amber'),spub=box(460,150,100,'clé publique','--accent');
  stepper('stp-sig',[
    {c:"L'éditeur d'un logiciel publie sa clé publique, une fois pour toutes. Les utilisateurs la conservent ; la clé privée ne quitte jamais l'éditeur.",o:spriv+spub},
    {c:"L'éditeur calcule l'empreinte de la mise à jour, puis la signe avec sa clé privée. Seul le détenteur de la clé privée peut produire cette signature.",o:spriv+spub+box(30,20,120,'mise à jour','--fg-3')+box(160,150,110,'signature','--accent')},
    {c:"La mise à jour et sa signature sont publiées. Un attaquant peut les lire, mais toute modification de la mise à jour change son empreinte.",o:spriv+spub+box(220,30,160,'mise à jour + signature','--accent')+arr(382,436,45)},
    {c:"L'utilisateur recalcule l'empreinte et vérifie la signature avec la clé publique. Si la vérification réussit, la mise à jour vient bien de l'éditeur et n'a pas été modifiée ; sinon, elle est refusée.",o:spriv+spub+box(450,20,120,'signature valide','--accent')}
  ]);

  /* ---------- RSA ---------- */
  function pw(b,e,m){var r=1;b%=m;while(e>0){if(e&1)r=r*b%m;b=b*b%m;e>>=1;}return r;}
  function gcd(a,b){while(b){var t=a%b;a=b;b=t;}return a;}
  function inv(e,f){for(var d=1;d<f;d++)if(e*d%f===1)return d;return 0;}
  var P=[5,7,11,13,17,19,23,29,31],sp=$('rsa-p'),sq=$('rsa-q'),sm=$('rsa-m'),rsaN=0;
  if(sp){
    P.forEach(function(x){sp.add(new Option(x,x));sq.add(new Option(x,x));});sp.value=11;sq.value=13;
    var rsa=function(){
      var p=+sp.value,q=+sq.value,out=$('rsa-out'),v=$('rsa-verdict');$('rsa-f').textContent='';
      if(p===q){out.innerHTML='';v.className='verdict bad';v.textContent='p et q doivent être deux nombres premiers différents.';return;}
      var n=p*q,f=(p-1)*(q-1),e=3;while(gcd(e,f)!==1)e+=2;var d=inv(e,f);rsaN=n;
      sm.max=n-1;if(+sm.value>n-1)sm.value=n-1;var m=+sm.value;$('rsa-m-v').textContent=m;
      var c=pw(m,e,n),m2=pw(c,d,n);
      out.innerHTML='<tr><td>1. Produit</td><td>n = '+p+' × '+q+' = <b>'+n+'</b></td></tr>'+
        '<tr><td>2. Indicatrice</td><td>φ(n) = '+(p-1)+' × '+(q-1)+' = '+f+'</td></tr>'+
        '<tr><td>3. Exposants</td><td>e = <b>'+e+'</b> (premier avec '+f+'), d = '+d+' car '+e+' × '+d+' = '+(e*d)+' = '+Math.floor(e*d/f)+' × '+f+' + 1</td></tr>'+
        '<tr class="k"><td>4. Clés</td><td>publique (n, e) = <b>('+n+', '+e+')</b>, privée d = <b>'+d+'</b></td></tr>'+
        '<tr><td>5. Chiffrement</td><td>c = '+m+'<sup>'+e+'</sup> mod '+n+' = <b>'+c+'</b></td></tr>'+
        '<tr><td>6. Déchiffrement</td><td>'+c+'<sup>'+d+'</sup> mod '+n+' = <b>'+m2+'</b></td></tr>';
      v.className='verdict ok';v.textContent='Message retrouvé : '+m2+'. L\'attaquant connaît n = '+n+' et e = '+e+', mais pas d.';
    };
    sp.onchange=sq.onchange=sm.oninput=rsa;rsa();
    $('rsa-fact').onclick=function(){var n=rsaN,k=0;for(var t=2;t*t<=n;t++){k++;if(n%t===0){$('rsa-f').textContent='Attaquant : '+n+' = '+t+' × '+(n/t)+', trouvé en '+k+' divisions d\'essai. Il en déduit φ(n), puis d : la clé privée est retrouvée.';return;}}};
  }

  /* ---------- Diffie-Hellman ---------- */
  var da=$('dh-a'),db=$('dh-b');
  if(da){
    var dh=function(){
      var p=23,g=5,a=+da.value,b=+db.value,A=pw(g,a,p),B=pw(g,b,p),ka=pw(B,a,p),kb=pw(A,b,p);
      $('dh-a-v').textContent=a;$('dh-b-v').textContent=b;
      $('dh-out').innerHTML='<tr><td>Public</td><td>p = <b>23</b>, g = <b>5</b></td></tr>'+
        '<tr><td>Alice publie</td><td>A = 5<sup>'+a+'</sup> mod 23 = <b>'+A+'</b></td></tr>'+
        '<tr><td>Bob publie</td><td>B = 5<sup>'+b+'</sup> mod 23 = <b>'+B+'</b></td></tr>'+
        '<tr class="k"><td>Alice calcule</td><td>B<sup>a</sup> = '+B+'<sup>'+a+'</sup> mod 23 = <b>'+ka+'</b></td></tr>'+
        '<tr class="k"><td>Bob calcule</td><td>A<sup>b</sup> = '+A+'<sup>'+b+'</sup> mod 23 = <b>'+kb+'</b></td></tr>';
      $('dh-verdict').textContent='Clé commune : '+ka+'. L\'attaquant voit 23, 5, '+A+' et '+B+', mais ni a ni b.';
    };
    da.oninput=db.oninput=dh;dh();
  }
  function pot(x,y,col,t,sub){return '<circle cx="'+x+'" cy="'+y+'" r="20" fill="'+col+'" stroke="var(--line-strong)"/>'+txt(x,y+38,t)+(sub?txt(x,y+54,sub,'s'):'');}
  var Y='#e8c63a',R='#d9453b',Bl='#3a6fd9',O='#e07b2e',Gr='#4f9a6a',Br='#8a5a3a';
  var who='<text x="90" y="24" text-anchor="middle">Alice</text><text x="510" y="24" text-anchor="middle">Bob</text><text class="s" x="300" y="24" text-anchor="middle">public</text><line x1="200" y1="10" x2="200" y2="220" stroke="var(--line)" stroke-dasharray="3 4"/><line x1="400" y1="10" x2="400" y2="220" stroke="var(--line)" stroke-dasharray="3 4"/>';
  stepper('stp-dh',[
    {c:"Alice et Bob s'accordent publiquement sur une couleur de départ, le jaune. L'attaquant la connaît aussi.",o:who+pot(300,90,Y,'jaune','commun')},
    {c:"Chacun choisit en secret une couleur, rouge pour Alice, bleu pour Bob, et la mélange au jaune. Séparer un mélange en ses couleurs d'origine est très difficile : c'est le rôle de la puissance modulaire.",o:who+pot(300,90,Y,'jaune','commun')+pot(60,80,R,'rouge','secret')+pot(120,160,O,'orange','mélange')+pot(540,80,Bl,'bleu','secret')+pot(480,160,Gr,'vert','mélange')},
    {c:"Ils échangent leurs mélanges sur le réseau. L'attaquant voit le jaune, l'orange et le vert, mais ne sait pas en extraire le rouge ou le bleu.",o:who+pot(300,90,Y,'jaune','')+pot(60,80,R,'rouge','secret')+pot(540,80,Bl,'bleu','secret')+pot(250,170,Gr,'vert','')+pot(350,170,O,'orange','')+arr(228,148,170)+arr(372,452,170)},
    {c:"Alice ajoute son rouge au vert reçu, Bob ajoute son bleu à l'orange reçu. Les deux obtiennent le même brun, mélange de jaune, rouge et bleu, que l'attaquant ne peut pas reconstituer.",o:who+pot(60,80,R,'rouge','secret')+pot(540,80,Bl,'bleu','secret')+pot(120,170,Br,'brun','clé commune')+pot(480,170,Br,'brun','clé commune')}
  ]);

  /* ---------- courbe elliptique y² = x³ − x + 1 ---------- */
  var X0=300,Y0=118,SX=90,SY=38;
  function px(x){return X0+x*SX;}function py(y){return Y0-y*SY;}
  var cur=(function(){var up='',dn='';for(var x=-1.3247;x<=2.45;x+=0.01){var v=x*x*x-x+1,y=Math.sqrt(Math.max(v,0));up+=(up?'L':'M')+px(x).toFixed(1)+' '+py(y).toFixed(1);dn+=(dn?'L':'M')+px(x).toFixed(1)+' '+py(-y).toFixed(1);}return '<path d="'+up+'" fill="none" stroke="var(--accent-2)" stroke-width="1.5"/><path d="'+dn+'" fill="none" stroke="var(--accent-2)" stroke-width="1.5"/>';})();
  var axes='<line x1="40" y1="'+Y0+'" x2="560" y2="'+Y0+'" stroke="var(--line)"/><line x1="'+X0+'" y1="10" x2="'+X0+'" y2="222" stroke="var(--line)"/>';
  function pt(x,y,t,c,dx){return '<circle cx="'+px(x)+'" cy="'+py(y)+'" r="5" fill="var('+(c||'--accent')+')"/>'+'<text x="'+(px(x)+(dx||12))+'" y="'+(py(y)-8)+'">'+t+'</text>';}
  stepper('stp-ec',[
    {c:"La courbe d'équation y² = x³ − x + 1 est symétrique par rapport à l'axe horizontal. Deux de ses points sont choisis : P = (−1, 1) et Q = (0, 1).",o:axes+cur+pt(-1,1,'P')+pt(0,1,'Q')},
    {c:"La droite qui passe par P et Q, ici y = 1, recoupe la courbe en un troisième point : x³ − x + 1 = 1 donne x³ − x = 0, donc x = −1, 0 ou 1. Le troisième point est R = (1, 1).",o:axes+cur+'<line x1="40" y1="'+py(1)+'" x2="560" y2="'+py(1)+'" stroke="var(--amber)" stroke-dasharray="5 4"/>'+pt(-1,1,'P')+pt(0,1,'Q')+pt(1,1,'R','--amber')},
    {c:"Le symétrique de R par rapport à l'axe horizontal, (1, −1), est par définition la somme P + Q. Cette « addition » de points obéit aux mêmes règles que l'addition ordinaire : associativité, élément neutre, opposé.",o:axes+cur+'<line x1="'+px(1)+'" y1="'+py(1)+'" x2="'+px(1)+'" y2="'+py(-1)+'" stroke="var(--amber)" stroke-dasharray="5 4"/>'+pt(-1,1,'P')+pt(0,1,'Q')+pt(1,1,'R','--amber')+pt(1,-1,'P + Q','--red')},
    {c:"En additionnant un point G à lui-même k fois, on obtient k·G. Calculer k·G est rapide, même pour k de 77 chiffres. Retrouver k à partir de G et de k·G est le problème difficile : k est la clé privée, k·G la clé publique.",o:axes+cur+pt(0,1,'G')+'<text class="s" x="440" y="40">k·G : rapide</text><text class="s" x="440" y="58">retrouver k : difficile</text>'},
    {c:"En pratique, les calculs se font modulo un grand nombre premier : la courbe devient un nuage de points sans forme visible, mais les mêmes formules s'appliquent. X25519 calcule modulo 2<sup>255</sup> − 19, avec des clés de 32 octets.",o:(function(){var s='';for(var x=0;x<61;x++)for(var y=0;y<61;y++)if((y*y-(x*x*x-x+1))%61===0||((y*y-(x*x*x-x+1))%61+61)%61===0)s+='<circle cx="'+(150+x*5)+'" cy="'+(218-y*3.0)+'" r="2" fill="var(--accent-2)"/>';return s+'<text class="s" x="300" y="16" text-anchor="middle">y² = x³ − x + 1 modulo 61</text>';})()}
  ]);

  /* ---------- certificats ---------- */
  stepper('stp-cert',[
    {c:"Problème : un attaquant placé sur le réseau peut intercepter la clé publique du serveur et la remplacer par la sienne. Le client chiffrerait alors pour l'attaquant sans s'en apercevoir.",o:box(20,95,130,'client','--accent')+box(450,95,130,'serveur','--accent-2')+box(235,95,130,'attaquant','--red')+arr(233,152,110)+arr(448,367,110)+txt(300,70,'remplace la clé publique','s')},
    {c:"Solution : une autorité de certification, dont la clé publique est déjà installée dans le système et le navigateur, signe un document qui associe le nom du site à sa clé publique. Ce document est le certificat.",o:box(210,20,180,'autorité racine','--amber')+txt(500,40,'clé publique','s')+txt(500,56,'préinstallée','s')+varr(300,52,96)+box(210,100,180,'autorité intermédiaire','--amber')+varr(300,132,176)+box(210,180,180,'certificat du site','--accent')},
    {c:"Le serveur envoie son certificat et celui de l'autorité intermédiaire. Le client vérifie chaque signature, de bas en haut, jusqu'à une autorité racine qu'il connaît déjà.",o:box(210,20,180,'autorité racine','--amber')+varr(300,52,96)+box(210,100,180,'autorité intermédiaire','--amber')+varr(300,132,176)+box(210,180,180,'certificat du site','--accent')+txt(500,110,'signatures vérifiées','s')+txt(500,128,'de bas en haut','s')},
    {c:"Si toute la chaîne est valide et que le nom du certificat correspond au site demandé, le client sait que la clé publique appartient bien au serveur. Une clé substituée par l'attaquant ne porterait pas de signature valide.",o:box(20,95,130,'client','--accent')+box(450,95,130,'serveur','--accent-2')+arr(448,152,110)+txt(300,90,'clé publique authentifiée','s')}
  ]);

  /* ---------- connexion TLS 1.3 ---------- */
  var C='<rect x="20" y="10" width="110" height="210" fill="none" stroke="var(--accent)"/>'+txt(75,32,'client')+'<rect x="470" y="10" width="110" height="210" fill="none" stroke="var(--accent-2)"/>'+txt(525,32,'serveur');
  function msg(y,t,dir,c){return box(170,y,260,t,c||'--line-strong')+(dir>0?arr(134,166,y+15)+arr(434,466,y+15):arr(466,434,y+15)+arr(166,134,y+15));}
  stepper('stp-tls',[
    {c:"Le client ouvre la connexion avec un message ClientHello. Il y joint sa part d'échange de clés : une clé publique X25519 éphémère, créée pour cette seule connexion.",o:C+msg(60,'ClientHello + clé X25519',1,'--accent')},
    {c:"Le serveur répond par ServerHello, avec sa propre clé publique X25519. Chacun combine sa clé privée avec la clé publique de l'autre, comme dans Diffie-Hellman : les deux obtiennent le même secret.",o:C+msg(60,'ClientHello + clé X25519',1)+msg(100,'ServerHello + clé X25519',-1,'--accent-2')+txt(75,190,'secret','s')+txt(525,190,'secret','s')},
    {c:"La suite est déjà chiffrée. Le serveur envoie son certificat, puis une signature de tout l'échange, calculée avec sa clé privée. Le client vérifie la chaîne de certificats, puis la signature.",o:C+msg(60,'ClientHello + clé X25519',1)+msg(100,'ServerHello + clé X25519',-1)+msg(140,'certificat + signature',-1,'--amber')},
    {c:"Les deux parties échangent un message Finished, qui prouve que chacune a vu exactement les mêmes messages. Un attaquant qui en aurait modifié un serait détecté ici.",o:C+msg(60,'ClientHello + clé X25519',1)+msg(100,'ServerHello + clé X25519',-1)+msg(140,'certificat + signature',-1)+msg(180,'Finished',1,'--accent')},
    {c:"Les données de l'application, la page web par exemple, circulent ensuite chiffrées par AES-GCM avec des clés dérivées du secret commun. L'ensemble de l'ouverture prend un aller-retour sur le réseau.",o:C+box(170,95,260,'données chiffrées (AES-GCM)','--amber')+arr(134,166,110)+arr(434,466,110)}
  ]);

  /* ---------- figures fixes ---------- */
  function fig(id,svg,h){var el=$(id);if(!el)return;el.querySelector('.obj').innerHTML=svg;if(h)el.querySelector('svg').setAttribute('viewBox','0 0 600 '+h);}
  (function(){var b='01000001',w=[128,64,32,16,8,4,2,1],g='';
    for(var i=0;i<8;i++){var x=100+i*50,on=b[i]==='1';g+=txt(x+23,22,w[i],'s')+'<rect x="'+x+'" y="32" width="46" height="40" fill="'+(on?'var(--accent-soft)':'var(--bg-elev)')+'" stroke="var('+(on?'--accent':'--line-strong')+')"/>'+txt(x+23,58,b[i]);}
    g+='<text x="30" y="58">A</text>'+txt(300,100,'1 octet = 8 bits','s')+txt(300,126,'A = 64 + 1 = 65 = 41 en hexadécimal');
    fig('fig-octet',g);})();
  function cells(x,y,n,cols,col,alt){var g='';for(var i=0;i<n;i++){var c=alt&&alt(i)?alt(i):col;g+='<rect x="'+(x+(i%cols)*15)+'" y="'+(y+Math.floor(i/cols)*15)+'" width="13" height="13" fill="'+c+'" stroke="var(--line-strong)" stroke-width="0.5"/>';}return g;}
  var g32=function(alt){return cells(440,70,32,8,'var(--accent-soft)',alt)+txt(500,58,'32 octets','s');};
  var fn=box(250,90,110,'SHA-256','--accent-2');
  stepper('stp-hash',[
    {c:"Le texte « Bonjour », 7 octets, passe dans SHA-256. Le résultat est une empreinte de 32 octets, représentée par 32 carrés.",o:box(20,90,170,'« Bonjour »','--fg-3')+txt(105,140,'7 octets','s')+arr(192,246,105)+fn+arr(362,436,105)+g32()},
    {c:"Un fichier d'un gigaoctet donne lui aussi une empreinte de 32 octets exactement. La taille de l'empreinte ne dépend jamais de la taille de l'entrée.",o:box(20,90,170,'fichier de 1 Go','--fg-3')+txt(105,140,'1 000 000 000 octets','s')+arr(192,246,105)+fn+arr(362,436,105)+g32()},
    {c:"« bonjour », avec une minuscule, ne diffère que d'un bit de « Bonjour ». Pourtant, environ la moitié des bits de l'empreinte changent, ici en orange : c'est l'effet avalanche. Deux empreintes proches ne révèlent pas deux entrées proches.",o:box(20,90,170,'« bonjour »','--fg-3')+txt(105,140,'1 bit modifié','s')+arr(192,246,105)+fn+arr(362,436,105)+g32(function(i){return [1,2,5,7,8,11,12,14,17,18,20,23,25,26,29,31].indexOf(i)>=0?'var(--amber)':0;})},
    {c:"Le chemin inverse est impossible : aucune méthode connue ne permet de retrouver l'entrée à partir de l'empreinte, ni de fabriquer une seconde entrée de même empreinte.",o:box(20,90,170,'« Bonjour »','--fg-3')+fn+g32()+'<line x1="436" y1="160" x2="110" y2="160" stroke="var(--red)" stroke-dasharray="5 4"/><path d="M110 160 l8 -4 v8 z" fill="var(--red)"/>'+'<text x="273" y="185" text-anchor="middle" style="fill:var(--red)">impossible</text>'}
  ]);
  var S=function(x,y,w,t,sub){return box(x,y,w,t,'--amber')+(sub?txt(x+w/2,y+46,sub,'s'):'');},U=function(x,y,w,t,sub){return box(x,y,w,t,'--accent')+(sub?txt(x+w/2,y+46,sub,'s'):'');};
  var rp=S(30,20,120,'p = 11'),rq=S(170,20,120,'q = 13'),rn=U(30,110,260,'n = 11 × 13 = 143'),rf=S(330,20,240,'φ(n) = 10 × 12 = 120'),re=U(330,110,240,'e = 7'),rd=S(330,180,240,'d = 103');
  var leg='<rect x="30" y="200" width="12" height="12" fill="none" stroke="var(--amber)"/><text class="s" x="48" y="210">secret</text><rect x="110" y="200" width="12" height="12" fill="none" stroke="var(--accent)"/><text class="s" x="128" y="210">public</text>';
  stepper('stp-rsakey',[
    {c:"Choix de deux nombres premiers, p = 11 et q = 13. Ils sont secrets (en orange).",o:rp+rq+leg},
    {c:"Leur produit n = 143 est calculé et rendu public (en vert). Retrouver 11 et 13 à partir de 143 est facile ici, mais impossible en pratique pour un n de 617 chiffres.",o:rp+rq+varr(90,52,106)+varr(230,52,106)+rn+leg},
    {c:"φ(n) = (p − 1)(q − 1) = 120. Ce calcul exige de connaître p et q : c'est ce que l'attaquant ne peut pas faire.",o:rp+rq+rn+arr(292,326,36)+rf+leg},
    {c:"Choix de l'exposant public e = 7, premier avec 120 : 7 et 120 n'ont aucun diviseur commun.",o:rp+rq+rn+rf+re+leg},
    {c:"Calcul de l'exposant privé d = 103, car 7 × 103 = 721 = 6 × 120 + 1. Sans φ(n), donc sans p et q, d est impossible à calculer.",o:rp+rq+rn+rf+re+varr(450,52,106)+rd+leg},
    {c:"Résultat : la clé publique est le couple (143, 7), diffusée à tous ; la clé privée est 103, conservée secrète. p, q et φ(n) ne servent plus et sont effacés.",o:U(30,60,260,'publique : (143, 7)')+S(330,60,240,'privée : 103')+txt(160,130,'diffusée à tous','s')+txt(450,130,'conservée secrète','s')+leg}
  ]);
  (function(){var L=[['Bloc AES',16],['Clé AES-256',32],['Empreinte SHA-256',32],['Clé publique X25519',32],['Signature Ed25519',64],['Clé publique RSA-3072',384],['Chiffré ML-KEM-768',1088],['Clé publique ML-KEM-768',1184]],y=16,g='';
    L.forEach(function(it,k){var n=it[1]/8,pq=k>=6;g+='<text x="20" y="'+(y+12)+'">'+it[0]+'</text><text class="s" x="580" y="'+(y+12)+'" text-anchor="end">'+it[1].toLocaleString('fr-FR')+' octets</text>';y+=20;
      for(var i=0;i<n;i++)g+='<rect x="'+(20+(i%48)*11.7)+'" y="'+(y+Math.floor(i/48)*11.7)+'" width="9.5" height="9.5" fill="'+(pq?'var(--amber)':'var(--accent)')+'"/>';y+=Math.ceil(n/48)*11.7+14;});
    fig('fig-tailles',g,Math.ceil(y));})();
})();
