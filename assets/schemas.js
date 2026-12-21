/* Schémas des pages Comprendre la PQC et ML-KEM */
(function(){
  'use strict';
  var $=function(id){return document.getElementById(id);};
  var SOFT='color-mix(in srgb, var(--accent) 40%, transparent)';
  var fmt=function(n){return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'\u202f');};

  /* ---------- primitives SVG ---------- */
  function T(x,y,t,cl,anc,st){return '<text'+(cl?' class="'+cl+'"':'')+' x="'+x+'" y="'+y+'" text-anchor="'+(anc||'middle')+'"'+(st?' style="'+st+'"':'')+'>'+t+'</text>';}
  function R(x,y,w,h,c,fill,dash){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+(fill||'var(--bg-elev)')+'" stroke="var('+c+')"'+(dash?' stroke-dasharray="5 4"':'')+'/>';}
  function B(x,y,w,t,c,sub,dash){return R(x,y,w,30,c,0,dash)+T(x+w/2,y+19,t)+(sub?T(x+w/2,y+46,sub,'s'):'');}
  function A(x1,y1,x2,y2,col,dash){col=col||'var(--fg-3)';var g=Math.atan2(y2-y1,x2-x1),p=function(d){return (x2+8*Math.cos(g+d)).toFixed(1)+' '+(y2+8*Math.sin(g+d)).toFixed(1);};
    return '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+col+'"'+(dash?' stroke-dasharray="5 4"':'')+'/><path d="M'+x2+' '+y2+' L'+p(2.7)+' L'+p(-2.7)+' z" fill="'+col+'"/>';}
  function sq(x,y,n,cols,col,s,alt){s=s||9;var g='',p=s+1;for(var i=0;i<n;i++){var c=alt?alt(i)||col:col;g+='<rect x="'+(x+(i%cols)*p)+'" y="'+(y+Math.floor(i/cols)*p)+'" width="'+s+'" height="'+s+'" fill="'+c+'" stroke="var(--line-strong)" stroke-width="0.5"/>';}return g;}

  /* ---------- montage ---------- */
  function build(el,steps){
    var h=el.getAttribute('data-h')||230;
    el.innerHTML='<div class="tool-h"><h3>'+el.getAttribute('data-t')+'</h3><span class="tag">'+(steps?'Pas à pas':'Schéma')+'</span></div>'+
      '<div class="sv"><svg viewBox="0 0 600 '+h+'" role="img" aria-label="'+el.getAttribute('data-a')+'"><g class="obj"></g></svg></div><p class="cap"></p>'+
      (steps?'<div class="nav"><span class="dots"></span><span class="rowgap"><button type="button" class="btn sec prev">Précédent</button> <button type="button" class="btn sec next">Suivant</button></span></div>':'');
  }
  function fig(id,svg,cap){var el=$(id);if(!el)return;build(el,false);el.classList.add('fig');el.querySelector('.obj').innerHTML=svg;el.querySelector('.cap').innerHTML=cap;}
  function stepper(id,S){
    var el=$(id);if(!el)return;build(el,true);
    var i=0,o=el.querySelector('.obj'),c=el.querySelector('.cap'),d=el.querySelector('.dots');
    S.forEach(function(){d.appendChild(document.createElement('i'));});
    function r(){o.innerHTML=typeof S[i].o==='function'?S[i].o():S[i].o;c.innerHTML='<strong>Étape '+(i+1)+' sur '+S.length+'.</strong> '+S[i].c;[].forEach.call(d.children,function(x,k){x.className=k<=i?'on':'';});}
    el.querySelector('.next').onclick=function(){i=(i+1)%S.length;r();};
    el.querySelector('.prev').onclick=function(){i=(i+S.length-1)%S.length;r();};r();
  }

  /* =================== COMPRENDRE =================== */

  /* bits de sécurité avant / après */
  (function(){
    var k=360/256,x0=170,rows=[['RSA-2048',112,0,'--red','cassé'],['Courbes P-256',128,0,'--red','cassé'],['AES-128',128,64,'--amber','affaibli'],['AES-256',256,128,'--accent','sûr']],g='';
    g+=R(170,16,12,10,'--line-strong','var(--line-strong)')+T(188,25,'aujourd\'hui','s','start')+R(300,16,12,10,'--accent','var(--accent)')+T(318,25,'avec un ordinateur quantique','s','start');
    rows.forEach(function(r,i){var y=52+i*52;
      g+=T(158,y+19,r[0],0,'end');
      g+='<rect x="'+x0+'" y="'+y+'" width="'+(r[1]*k)+'" height="12" fill="var(--line-strong)"/>'+T(x0+r[1]*k+6,y+10,r[1]+' bits','s','start');
      g+=(r[2]?'<rect x="'+x0+'" y="'+(y+16)+'" width="'+(r[2]*k)+'" height="12" fill="var('+r[3]+')"/>':'<rect x="'+x0+'" y="'+(y+16)+'" width="3" height="12" fill="var(--red)"/>')+
        T(x0+(r[2]*k||3)+6,y+26,(r[2]?r[2]+' bits, ':'≈ 0, ')+r[4],'s','start','fill:var('+r[3]+')');
    });
    g+='<line x1="170" y1="44" x2="170" y2="258" stroke="var(--fg-3)"/>'+T(170,272,'0','s')+T(170+128*k,272,'128','s')+T(170+256*k,272,'256 bits','s');
    fig('fig-quantique',g,'Une sécurité de n bits signifie qu\'il faut environ 2<sup>n</sup> opérations pour casser la clé. L\'algorithme de Shor ramène RSA et les courbes elliptiques à un coût négligeable, quelle que soit la taille de clé. L\'algorithme de Grover divise par deux les bits de sécurité d\'AES : AES-256 conserve 128 bits, un niveau jugé suffisant.');
  })();

  /* LWE avec une inconnue, modulo 97 */
  (function(){
    var q=97,a=41,s=23,e=2,inv=71,b=(a*s+e)%q;
    function eq(av,sv,ev,bv,sub){
      var c=function(v){return v===null?'--line-strong':0;},g='';
      var cell=function(x,v,col,lab){return R(x,50,80,40,v===null?'--line-strong':col,0,v===null)+T(x+40,76,v===null?'?':v)+T(x+40,112,lab,'s');};
      g+=cell(30,av,'--accent','a : public')+T(130,76,'×')+cell(150,sv,'--amber','s : secret')+T(250,76,'+')+cell(270,ev,'--amber','e : erreur')+T(370,76,'=')+cell(390,bv,'--accent','b : public')+T(520,76,'(mod 97)','s');
      return g+(sub||'');
    }
    stepper('stp-lwe',[
      {c:"Alice choisit un secret s = 23 et le garde. Le schéma correspond à l'équation b = a × s + e, calculée modulo 97 : seul le reste de la division par 97 est conservé.",o:eq(null,s,null,null)},
      {c:"Elle tire au hasard une valeur publique a = 41 et calcule a × s = 943. Modulo 97, il reste 70, car 943 = 9 × 97 + 70.",o:eq(a,s,null,null,T(300,160,'41 × 23 = 943 = 9 × 97 + 70','s'))},
      {c:"Elle ajoute une petite erreur e = +2, qu'elle garde aussi secrète, et publie le couple (a, b) = (41, 72). Le secret s et l'erreur e ne sont jamais publiés.",o:eq(a,s,e,b,T(300,160,'70 + 2 = 72 : Alice publie (41, 72)','s'))},
      {c:"Sans l'erreur, retrouver s serait immédiat : une division modulo 97 suffit. Diviser par 41 revient à multiplier par 71, son inverse modulo 97 (41 × 71 = 2 911 = 30 × 97 + 1). Le calcul 70 × 71 donne bien 23.",o:eq(a,'?',0,70,T(300,160,'sans erreur : s = 70 × 71 mod 97 = 23','s','middle','fill:var(--accent)'))},
      {c:"Avec l'erreur, l'attaquant ne connaît que 72. Chaque erreur possible entre −3 et +3 donne un secret différent : sept candidats, tous compatibles avec la donnée publique. Rien ne désigne le bon.",o:function(){
        var g=T(300,30,'pour chaque erreur e possible : s = (72 − e) × 71 mod 97','s');
        for(var k=-3;k<=3;k++){var x=40+(k+3)*76,v=(((b-k)*inv)%q+q)%q;g+=R(x,60,64,40,'--line-strong')+T(x+32,86,v)+T(x+32,124,'e = '+(k>0?'+':k<0?'−':'')+Math.abs(k),'s');}
        return g+T(300,175,'7 secrets possibles pour une seule équation','s','middle','fill:var(--amber)');}},
      {c:"Avec plusieurs équations, les candidats incompatibles s'éliminent : c'est ce que montre l'outil ci-dessous. Mais ML-KEM-768 compte 768 inconnues au lieu d'une ; le nombre de candidats devient alors trop grand pour être parcouru.",o:
        R(40,60,9,9,'--line-strong','var(--amber)')+T(44,95,'1 inconnue','s')+T(44,110,'(cet exemple)','s')+sq(110,40,768,48,'var(--amber)',8)+T(350,215,'768 inconnues (ML-KEM-768)','s')}
    ]);
  })();

  /* hybridation */
  (function(){
    var base=function(brk){
      return B(20,40,150,'X25519','--accent-2','classique')+B(20,130,150,'ML-KEM-768','--accent','post-quantique')+
        A(172,55,230,55)+A(172,145,230,145)+
        sq(236,49,4,4,'var(--amber)',11)+T(258,84,'secret 1 · 32 o','s')+sq(236,139,4,4,'var(--amber)',11)+T(258,174,'secret 2 · 32 o','s')+
        (brk===1?'<path d="M20 40 L170 70 M170 40 L20 70" stroke="var(--red)" stroke-width="2"/>'+sq(236,49,4,4,'var(--red)',11):'');
    };
    var comb=function(brk){return base(brk)+A(290,55,360,92)+A(290,145,360,108)+B(366,85,110,'hachage','--fg-3')+A(478,100,512,100)+sq(518,94,4,4,brk?'var(--amber)':'var(--amber)',11)+T(540,130,'clé de session','s');};
    stepper('stp-hybride',[
      {c:"Deux établissements de clé ont lieu en parallèle : X25519, algorithme classique éprouvé, et ML-KEM-768, algorithme post-quantique. Chacun produit son propre secret de 32 octets.",o:base(0)},
      {c:"Les deux secrets passent ensemble dans une fonction de hachage, qui produit la clé de session. Pour retrouver cette clé, il faut connaître les deux secrets.",o:comb(0)},
      {c:"Si un ordinateur quantique casse X25519, le secret 1 est connu de l'attaquant, en rouge. Le secret 2 reste inconnu : la clé de session est toujours protégée. Le raisonnement est le même si une faille touche ML-KEM.",o:comb(1)+T(540,150,'toujours protégée','s','middle','fill:var(--accent)')},
      {c:"Le prix est la taille. Un carré représente 8 octets : la part envoyée par le client passe de 32 octets (X25519 seul) à 1 216 octets, et celle du serveur à 1 120 octets.",o:
        T(20,28,'client : 1 216 octets = 32 (X25519) + 1 184 (clé publique ML-KEM)','s','start')+sq(20,36,152,48,SOFT,10,function(i){return i<4?'var(--accent-2)':0;})+
        T(20,112,'serveur : 1 120 octets = 32 (X25519) + 1 088 (chiffré ML-KEM)','s','start')+sq(20,120,140,48,SOFT,10,function(i){return i<4?'var(--accent-2)':0;})+
        T(20,186,'X25519 seul : 32 octets','s','start')+sq(20,194,4,48,'var(--accent-2)',10)}
    ]);
  })();

  /* fuite par le temps */
  (function(){
    var code=[4,7,1,9];
    function v(tent,n,cst){
      var g=T(30,62,'code secret','s','start')+T(30,142,'code saisi','s','start'),k;
      for(k=0;k<4;k++){var x=170+k*56;g+=R(x,40,44,36,'--amber')+T(x+22,63,code[k])+R(x,120,44,36,'--accent')+T(x+22,143,tent[k]);
        var ok=tent[k]===code[k],done=k<n;g+=T(x+22,104,done?(ok?'✓':'✗'):'·',0,'middle','fill:var('+(done?(ok?'--accent':'--red'):'--fg-3')+')');}
      g+=T(30,200,'durée mesurée','s','start')+'<rect x="170" y="188" width="'+(n*56-12)+'" height="16" fill="var('+(cst?'--accent':'--amber')+')"/>'+T(170+n*56,200,n+' comparaison'+(n>1?'s':''),'s','start');
      return g;
    }
    stepper('stp-temps',[
      {c:"Le système compare le code saisi au code secret, chiffre par chiffre, et s'arrête au premier chiffre faux. Ici, le premier chiffre est faux : une seule comparaison, durée courte.",o:v([1,2,3,4],1)},
      {c:"Avec 4 en premier chiffre, la comparaison continue jusqu'au deuxième chiffre et dure un peu plus longtemps. L'attaquant mesure cette durée et en déduit que le premier chiffre est 4.",o:v([4,2,3,4],2)},
      {c:"Il recommence pour le chiffre suivant. Au plus 10 essais par chiffre suffisent, soit 40 essais pour 4 chiffres, contre 10 000 pour essayer tous les codes.",o:v([4,7,3,4],3)},
      {c:"Correctif : la comparaison en temps constant examine toujours les 4 chiffres, même après une erreur. La durée est la même pour tous les codes saisis et ne révèle plus rien.",o:v([1,2,3,4],4,1)}
    ]);
  })();

  /* =================== ML-KEM =================== */

  /* rôle : ML-KEM établit la clé, AES chiffre */
  fig('fig-role',
    B(225,20,150,'ML-KEM','--accent','établit la clé, une fois')+A(300,74,300,118)+sq(314,84,4,4,'var(--amber)',11)+T(366,94,'clé · 32 octets','s','start')+
    B(20,124,170,'données en clair','--fg-3','Mo, Go…')+A(192,139,219,139)+B(225,124,150,'AES-256','--accent-2','chiffre toutes les données')+A(377,139,404,139)+B(410,124,170,'données chiffrées','--accent-2'),
    'ML-KEM ne sert qu\'au début de l\'échange : il produit une clé de 32 octets. Toutes les données, quelle que soit leur taille, sont ensuite chiffrées par AES avec cette clé.');

  /* harvest now, decrypt later */
  (function(){
    var top=B(20,30,110,'Alice','--accent')+B(470,30,110,'Bob','--accent')+A(132,45,466,45)+T(300,36,'trafic chiffré (RSA, courbes)','s');
    var rec=A(300,50,300,112,'var(--red)',1)+B(220,118,160,'stockage','--red')+T(300,166,'trafic copié, illisible','s');
    stepper('stp-hndl',[
      {c:"Aujourd'hui, Alice et Bob établissent leur clé avec RSA ou les courbes elliptiques. Face aux ordinateurs actuels, l'échange est sûr.",o:top},
      {c:"Un attaquant copie le trafic chiffré et le conserve. Pour l'instant, il ne peut pas le lire.",o:top+rec},
      {c:"Plus tard, un ordinateur quantique suffisamment puissant retrouve la clé par l'algorithme de Shor. Le trafic enregistré des années plus tôt devient lisible.",o:top+rec+B(430,118,150,'ordinateur','--red','quantique')+A(428,133,384,133,'var(--red)')+A(300,170,300,198,'var(--red)')+T(300,214,'données en clair','','middle','fill:var(--red)')},
      {c:"Les données qui doivent rester confidentielles plusieurs années sont donc déjà exposées. C'est pourquoi la migration vers ML-KEM commence avant l'arrivée de l'ordinateur quantique.",o:
        '<line x1="40" y1="110" x2="560" y2="110" stroke="var(--fg-3)"/>'+'<circle cx="90" cy="110" r="6" fill="var(--red)"/>'+T(90,90,'enregistrement','s')+T(90,136,'aujourd\'hui')+
        '<circle cx="470" cy="110" r="6" fill="var(--red)"/>'+T(470,90,'déchiffrement','s')+T(470,136,'année inconnue')+
        '<rect x="90" y="160" width="420" height="10" fill="var(--amber)"/>'+T(300,192,'durée pendant laquelle les données doivent rester secrètes','s')}
    ]);
  })();

  /* KEM avec les tailles réelles, 1 carré = 16 octets */
  (function(){
    var S='var(--amber)',P=SOFT;
    var hd=T(150,22,'Alice')+T(450,22,'Bob')+T(300,22,'1 carré = 16 octets','s')+'<line x1="300" y1="34" x2="300" y2="250" stroke="var(--line)" stroke-dasharray="4 4"/>';
    var sk=function(x){return T(x,50,'clé privée · 2 400 octets','s','start')+sq(x,56,150,25,S);};
    var pk=function(x){return T(x,134,'clé publique · 1 184 octets','s','start')+sq(x,140,74,25,P);};
    var ct=function(x){return T(x,196,'chiffré · 1 088 octets','s','start')+sq(x,202,68,25,P);};
    var K=function(x,y,l){return T(x,y-6,l||'secret partagé · 32 octets','s','start')+sq(x,y,2,25,S);};
    stepper('stp-kem',[
      {c:"Génération des clés (ML-KEM-768). Alice obtient une clé privée de 2 400 octets, en orange, qu'elle garde, et une clé publique de 1 184 octets. Un carré représente 16 octets.",o:hd+sk(25)+pk(25)+T(450,120,'aucun secret','s')},
      {c:"Alice envoie sa clé publique. Elle traverse le réseau en clair : n'importe qui peut la lire.",o:hd+sk(25)+pk(25)+pk(325)+A(278,160,318,160)},
      {c:"Encapsulation. À partir de la clé publique, Bob tire un secret partagé de 32 octets, soit 2 carrés, et calcule le chiffré de 1 088 octets, qu'il renvoie à Alice.",o:hd+sk(25)+pk(25)+K(325,56)+pk(325)+ct(325)+ct(25)+A(322,222,282,222)},
      {c:"Décapsulation. Avec sa clé privée, Alice retrouve à partir du chiffré le même secret de 32 octets que Bob. Ce secret sert ensuite de clé AES.",o:hd+sk(25)+K(25,146,'secret partagé · 32 octets, le même')+ct(25)+K(325,56)+pk(325)+ct(325)},
      {c:"Bilan : 1 184 + 1 088 = 2 272 octets circulent sur le réseau pour établir 32 octets de secret. Avec X25519, l'échange équivalent fait 64 octets.",o:
        T(40,40,'ML-KEM-768 : 2 272 octets échangés','s','start')+sq(40,48,142,48,P,9,function(i){return i>=74?'var(--accent)':0;})+
        T(40,130,'X25519 : 64 octets échangés','s','start')+sq(40,138,4,48,'var(--accent-2)',9)+
        R(40,190,9,9,'--line-strong',P)+T(56,199,'clé publique','s','start')+R(170,190,9,9,'--line-strong','var(--accent)')+T(186,199,'chiffré','s','start')}
    ]);
  })();

  /* Module-LWE : t = A·s + e */
  (function(){
    var g='',c=function(x,y,t,col,dash){return R(x,y,44,30,col,0,dash)+T(x+22,y+20,t);},i,j,sub=function(n){return '<tspan class="s" dy="4">'+n+'</tspan>';};
    for(i=0;i<3;i++)for(j=0;j<3;j++)g+=c(30+j*48,40+i*36,'a'+sub(''+(i+1)+(j+1)),'--accent');
    g+=T(195,99,'×');for(i=0;i<3;i++)g+=c(210,40+i*36,'s'+sub(i+1),'--amber');
    g+=T(273,99,'+');for(i=0;i<3;i++)g+=c(288,40+i*36,'e'+sub(i+1),'--amber',1);
    g+=T(351,99,'=');for(i=0;i<3;i++)g+=c(366,40+i*36,'t'+sub(i+1),'--accent');
    g+=T(100,166,'A : publique','s')+T(232,166,'s : secret','s')+T(310,182,'e : petite erreur','s')+T(388,166,'t : public','s');
    g+=R(440,40,44,30,'--line-strong')+T(494,52,'= 1 polynôme','s','start')+T(494,68,'256 coefficients','s','start')+T(440,100,'chaque coefficient :','s','start')+T(440,116,'entier modulo 3 329','s','start');
    fig('fig-mlwe',g,'Cas d\'ML-KEM-768, où k = 3. Chaque case contient un polynôme de 256 coefficients. La clé publique est (A, t), la clé privée est s. A n\'est pas transmise : elle est régénérée à partir d\'une graine de 32 octets, d\'où une clé publique de 3 × 384 + 32 = 1 184 octets.');
  })();

  /* déchiffrement par arrondi */
  (function(){
    var q=3329,x0=40,W=520,X=function(v){return x0+v*W/q;};
    var axis='<line x1="'+X(0)+'" y1="110" x2="'+X(q)+'" y2="110" stroke="var(--fg-3)"/>'+T(X(0),134,'0','s')+T(X(q),134,'3 329','s')+T(X(1665),134,'1 665','s');
    var marks='<circle cx="'+X(0)+'" cy="110" r="6" fill="var(--accent)"/><circle cx="'+X(q)+'" cy="110" r="6" fill="var(--accent)"/><circle cx="'+X(1665)+'" cy="110" r="6" fill="var(--amber)"/>'+T(X(0)+4,88,'bit 0','s','start')+T(X(1665),88,'bit 1','s');
    var zones='<rect x="'+X(0)+'" y="98" width="'+(X(832)-X(0))+'" height="24" fill="var(--accent)" opacity=".18"/><rect x="'+X(2497)+'" y="98" width="'+(X(q)-X(2497))+'" height="24" fill="var(--accent)" opacity=".18"/><rect x="'+X(832)+'" y="98" width="'+(X(2497)-X(832))+'" height="24" fill="var(--amber)" opacity=".18"/>'+
      T(X(416),170,'→ 0','s')+T(X(1665),170,'→ 1','s')+T(X(2913),170,'→ 0','s')+T(X(832),190,'832','s')+T(X(2497),190,'2 497','s');
    var pt='<circle cx="'+X(1877)+'" cy="110" r="5" fill="var(--fg)"/>'+A(X(1877),60,X(1877),100,'var(--fg)')+T(X(1877),52,'1 877 = 1 665 + 212','s');
    stepper('stp-arrondi',[
      {c:"Avec q = 3 329, le bit 0 est codé par 0 et le bit 1 par 1 665, environ q/2 : les deux valeurs les plus éloignées possible modulo q. Modulo q, 3 329 équivaut à 0.",o:axis+marks},
      {c:"Au déchiffrement, la clé privée élimine le terme en A. Il reste la valeur codée plus un petit bruit, par exemple 1 665 + 212 = 1 877.",o:axis+marks+pt},
      {c:"Alice arrondit à la valeur la plus proche : 1 877 tombe dans la zone centrale, donc le bit vaut 1. Le résultat est exact tant que le bruit reste inférieur à q/4, soit environ 832 en valeur absolue ; les paramètres sont choisis pour que ce soit le cas.",o:axis+zones+marks+pt}
    ]);
  })();

  /* d'un entier à 768 coefficients */
  (function(){
    var poly=function(x){return sq(x,60,256,16,'var(--amber)',5);};
    fig('fig-dimension',
      sq(40,101,1,1,'var(--amber)',14)+T(47,90,'1 entier','s')+A(60,108,84,108)+
      poly(90)+T(138,180,'1 polynôme','s')+T(138,196,'256 coefficients','s')+A(190,107,232,107)+
      poly(244)+poly(346)+poly(448)+T(400,180,'vecteur de k = 3 polynômes','s')+T(400,196,'768 coefficients','s'),
      'La clé privée d\'ML-KEM-768 est ce vecteur de 768 coefficients. Chaque coefficient, entier modulo 3 329, est codé sur 12 bits : 768 × 12 bits = 1 152 octets.');
  })();

  /* Fujisaki-Okamoto et rejet implicite */
  (function(){
    var row=B(20,40,70,'c','--accent','chiffré reçu')+A(92,55,118,55)+B(124,40,110,'déchiffre','--amber','clé privée')+A(236,55,258,55)+B(264,40,60,'m′','--fg-3')+A(326,55,348,55)+B(354,40,110,'rechiffre','--accent','clé publique')+A(466,55,488,55)+B(494,40,70,'c′','--accent');
    var cmp=A(55,96,236,138)+A(529,72,366,138)+B(236,140,130,'c′ = c ?','--fg-3');
    var yes=function(on){return A(270,172,150,206,on?'var(--accent)':0)+B(40,210,220,'oui : clé partagée K','--'+(on?'accent':'line-strong'));};
    var no=function(on){return A(332,172,450,206,on?'var(--red)':0)+B(330,210,250,'non : valeur pseudo-aléatoire','--'+(on?'red':'line-strong'));};
    stepper('stp-fo',[
      {c:"Alice reçoit un chiffré c. Elle le déchiffre avec sa clé privée et obtient une valeur m′.",o:B(20,40,70,'c','--accent','chiffré reçu')+A(92,55,118,55)+B(124,40,110,'déchiffre','--amber','clé privée')+A(236,55,258,55)+B(264,40,60,'m′','--fg-3')},
      {c:"Elle rechiffre m′ avec sa propre clé publique. L'aléa du chiffrement est dérivé de m′ : le calcul est donc reproductible et doit redonner exactement le chiffré reçu.",o:row},
      {c:"Elle compare c′ et c, en temps constant. S'ils sont égaux, le chiffré est authentique et elle renvoie la clé partagée K.",o:row+cmp+yes(1)+no(0)},
      {c:"S'ils diffèrent, le chiffré a été modifié. Alice ne renvoie pas d'erreur mais une valeur pseudo-aléatoire, calculée à partir d'un secret de sa clé privée et de c (rejet implicite). Un attaquant qui envoie des chiffrés modifiés n'apprend rien.",o:row+cmp+yes(0)+no(1)}
    ]);
  })();

  /* tailles des jeux de paramètres */
  (function(){
    var k=380/3168,x0=150,g='',D=[['ML-KEM-512',800,1632,768],['ML-KEM-768',1184,2400,1088],['ML-KEM-1024',1568,3168,1568]],C=['--accent','--amber','--accent-2'],L=['clé publique','clé privée','chiffré'];
    L.forEach(function(l,i){g+=R(150+i*130,14,12,10,C[i],'var('+C[i]+')')+T(168+i*130,23,l,'s','start');});
    D.forEach(function(r,i){var y=44+i*56;g+=T(138,y+22,r[0],0,'end');
      for(var j=0;j<3;j++)g+='<rect x="'+x0+'" y="'+(y+j*14)+'" width="'+(r[j+1]*k)+'" height="11" fill="var('+C[j]+')"/>'+T(x0+r[j+1]*k+6,y+j*14+10,fmt(r[j+1]),'s','start');});
    var y=44+3*56;g+=T(138,y+14,'X25519',0,'end')+'<rect x="'+x0+'" y="'+(y+4)+'" width="'+(32*k)+'" height="11" fill="var(--accent)"/>'+T(x0+32*k+6,y+14,'32','s','start');
    fig('fig-params',g,'Tailles en octets, à la même échelle. La clé publique X25519, 32 octets, sert de point de comparaison.');
  })();
})();
