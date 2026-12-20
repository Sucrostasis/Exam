/* SECTION: data-seed */
var STORE_KEY = 'banji-chengji-tongji-v1';
var SEED_ROWS = [
  [1,100,42],[2,92,32],[3,88,22],[4,95,21],[5,87,12],
  [6,86,11],[7,93,22],[8,96,17],[9,95,16],[10,96,20],
  [11,96,35],[12,92,30],[13,85,15],[14,88,22],[15,84,11],
  [16,98,36],[17,93,24],[18,89,14],[19,91,21],[20,100,42],
  [21,81,18],[22,88,19],[23,90,12],[24,96,37],[25,89,19],
  [26,69,8],[27,92,18],[28,86,34],[29,86,15],[30,79,12],
  [31,89,20],[32,78,18],[33,92,27],[34,53,3],[35,74,14],
  [36,88,12],[37,86,7],[38,92,22],[39,76,15],[40,50,0],
  [41,88,25],[42,72,0],[43,52,0],[44,63,11],[45,43,0],
  [46,56,3],[47,65,4],[48,54,0],[49,22,0],[50,null,null]
];
function seedState(){
  return {
    currentId: 'e1',
    exams: [{
      id: 'e1',
      name: '九年级上册数学期末模拟考试',
      subject: '数学',
      parts: [{label:'A卷',max:100},{label:'B卷',max:50}],
      rows: SEED_ROWS.map(function(r){ return {sid:r[0],name:'',scores:[r[1],r[2]]}; })
    }]
  };
}
var state = loadState();
var ui = { bin:10, filter:null, selectedSid:null, sortKey:'total', sortDir:-1 };
function loadState(){
  try{
    var raw = localStorage.getItem(STORE_KEY);
    if(raw){
      var s = JSON.parse(raw);
      if(s && Array.isArray(s.exams) && s.exams.length) return s;
    }
  }catch(e){}
  return seedState();
}
function save(){
  try{ localStorage.setItem(STORE_KEY, JSON.stringify(state)); }catch(e){}
}
function uid(){ return 'e' + Date.now().toString(36) + Math.floor(Math.random()*1e4).toString(36); }
function $(id){ return document.getElementById(id); }
function curExam(){
  var e = state.exams.filter(function(x){return x.id===state.currentId;})[0];
  if(!e){ e = state.exams[0]; state.currentId = e ? e.id : null; }
  return e;
}
/* SECTION: stats-math */
function totalOf(row){
  var has = false, sum = 0;
  for(var i=0;i<row.scores.length;i++){
    var v = row.scores[i];
    if(v!==null && v!==undefined && v!=='' && isFinite(v)){ has = true; sum += Number(v); }
  }
  return has ? sum : null;
}
function maxTotal(exam){ return exam.parts.reduce(function(s,p){return s+Number(p.max);},0); }
function fmt(x){ return String(Math.round(x*100)/100); }
function computeStats(exam){
  var vals = [];
  exam.rows.forEach(function(r){ var t = totalOf(r); if(t!==null) vals.push(t); });
  var n = vals.length;
  if(!n) return {n:0, missing:exam.rows.length, vals:vals};
  var sum = vals.reduce(function(a,b){return a+b;},0);
  var mean = sum/n;
  var sorted = vals.slice().sort(function(a,b){return a-b;});
  var median = n%2 ? sorted[(n-1)/2] : (sorted[n/2-1]+sorted[n/2])/2;
  var variance = vals.reduce(function(a,v){return a+(v-mean)*(v-mean);},0)/n;
  var mt = maxTotal(exam);
  return {
    n:n, missing:exam.rows.length-n, vals:vals, sum:sum, mean:mean,
    max:sorted[n-1], min:sorted[0], median:median,
    variance:variance, std:Math.sqrt(variance),
    pass:vals.filter(function(v){return v>=mt*0.6;}).length,
    excellent:vals.filter(function(v){return v>=mt*0.8;}).length
  };
}
function rankMap(exam){
  var list = exam.rows.filter(function(r){return totalOf(r)!==null;})
    .sort(function(a,b){return totalOf(b)-totalOf(a);});
  var m = {};
  list.forEach(function(r,i){ m[r.sid] = i+1; });
  return m;
}
function catOf(t, mt){
  if(t===null) return 'missing';
  if(t>=mt*0.8) return 'excellent';
  if(t>=mt*0.6) return 'pass';
  return 'fail';
}
var CATS = [
  {key:'excellent', name:'优秀', color:'#4cd964'},
  {key:'pass', name:'及格', color:'#007aff'},
  {key:'fail', name:'未及格', color:'#ff3b30'},
  {key:'missing', name:'缺考', color:'#c7c7cc'}
];
function catRange(key, mt){
  if(key==='excellent') return [mt*0.8, mt];
  if(key==='pass') return [mt*0.6, mt*0.8-0.001];
  if(key==='fail') return [0, mt*0.6-0.001];
  return null;
}
function histBins(exam, size){
  var mt = maxTotal(exam), out = [];
  for(var lo=0; lo<mt; lo+=size){
    var hi = Math.min(lo+size-1, mt);
    out.push({lo:lo, hi:hi, count:0});
  }
  exam.rows.forEach(function(r){
    var t = totalOf(r); if(t===null) return;
    for(var i=0;i<out.length;i++){ if(t>=out[i].lo && t<=out[i].hi){ out[i].count++; break; } }
  });
  return out;
}
function matchFilter(row, exam){
  if(!ui.filter) return true;
  var t = totalOf(row), mt = maxTotal(exam);
  if(ui.filter.kind==='bin') return t!==null && t>=ui.filter.lo && t<=ui.filter.hi;
  return catOf(t, mt)===ui.filter.cat;
}
/* SECTION: render-core */
function renderAll(){
  renderExamSelect(); renderMeta(); renderChips(); renderStats();
  renderHist(); renderDonut(); renderStack(); renderTable();
}
function renderExamSelect(){
  var sel = $('examSelect');
  sel.innerHTML = '';
  state.exams.forEach(function(e){
    var o = document.createElement('option');
    o.value = e.id; o.textContent = e.name;
    sel.appendChild(o);
  });
  sel.value = state.currentId;
}
function renderMeta(){
  var e = curExam();
  if(!e){ $('examTitle').textContent='暂无考试'; $('examMeta').textContent='点击导航栏「新建」开始录入'; return; }
  $('examTitle').textContent = e.name;
  var s = computeStats(e);
  var partsTxt = e.parts.map(function(p){return p.label+'满分'+p.max;}).join('＋');
  $('examMeta').textContent = e.subject+' · 总分满分 '+maxTotal(e)+'（'+partsTxt+'） · 名单 '+e.rows.length+' 人 · 统计 '+s.n+' 人 · 缺考 '+s.missing+' 人';
}
function renderChips(){
  var box = $('chipsBox'); box.innerHTML='';
  var e = curExam();
  if(ui.filter){
    var c = document.createElement('span'); c.className='chip';
    var t = document.createElement('span'); t.textContent = '筛选：'+ui.filter.label;
    var x = document.createElement('button'); x.textContent='×'; x.setAttribute('aria-label','清除筛选');
    x.addEventListener('click', function(){ ui.filter=null; renderAll(); });
    c.appendChild(t); c.appendChild(x); box.appendChild(c);
  }
  if(ui.selectedSid!==null && e){
    var r = e.rows.filter(function(x){return x.sid===ui.selectedSid;})[0];
    if(r){
      var c2 = document.createElement('span'); c2.className='chip';
      var t2 = document.createElement('span'); t2.textContent = '定位：'+r.sid+' 号'+(r.name?' '+r.name:'');
      var x2 = document.createElement('button'); x2.textContent='×'; x2.setAttribute('aria-label','清除定位');
      x2.addEventListener('click', function(){ ui.selectedSid=null; renderAll(); });
      c2.appendChild(t2); c2.appendChild(x2); box.appendChild(c2);
    }
  }
}
function renderStats(){
  var e = curExam(), box = $('statsGrid');
  box.innerHTML = '';
  var s = e ? computeStats(e) : {n:0};
  var tiles = [
    ['平均分', s.n ? fmt(s.mean) : '—'],
    ['中位数', s.n ? fmt(s.median) : '—'],
    ['最高分', s.n ? String(s.max) : '—'],
    ['最低分', s.n ? String(s.min) : '—'],
    ['方差', s.n ? fmt(s.variance) : '—'],
    ['标准差', s.n ? fmt(s.std) : '—']
  ];
  tiles.forEach(function(t){
    var d = document.createElement('div'); d.className='stat';
    var v = document.createElement('div'); v.className='v'; v.textContent=t[1];
    var l = document.createElement('div'); l.className='l'; l.textContent=t[0];
    d.appendChild(v); d.appendChild(l); box.appendChild(d);
  });
  $('statsNote').textContent = e
    ? '口径：总分 = '+e.parts.map(function(p){return p.label;}).join(' + ')+'；方差为总体方差（÷n）；缺考不计入。及格 '+s.pass+' 人、优秀 '+s.excellent+' 人见「达标结构」。'
    : '';
}
/* SECTION: render-hist */
function renderHist(){
  var e = curExam(), box = $('histBox'), lab = $('histLabels');
  box.innerHTML=''; lab.innerHTML='';
  if(!e) return;
  var bins = histBins(e, ui.bin);
  var maxC = Math.max.apply(null, bins.map(function(b){return b.count;}).concat([1]));
  var mt = maxTotal(e);
  var selT = null;
  if(ui.selectedSid!==null){
    var sr = e.rows.filter(function(x){return x.sid===ui.selectedSid;})[0];
    if(sr) selT = totalOf(sr);
  }
  bins.forEach(function(b){
    var col = document.createElement('div'); col.className='hcol';
    var cnt = document.createElement('span'); cnt.className='hcount'; cnt.textContent = b.count?String(b.count):'';
    var bar = document.createElement('div');
    bar.className = 'hbar';
    bar.style.height = Math.max(2, Math.round(b.count/maxC*160))+'px';
    bar.dataset.lo = String(b.lo); bar.dataset.hi = String(b.hi);
    var dim = false;
    if(ui.filter){
      if(ui.filter.kind==='bin') dim = !(ui.filter.lo===b.lo && ui.filter.hi===b.hi);
      else {
        var rg = catRange(ui.filter.cat, mt);
        dim = !rg || b.hi<rg[0] || b.lo>rg[1];
      }
    }
    if(dim) bar.classList.add('dim');
    if(selT!==null && selT>=b.lo && selT<=b.hi) bar.classList.add('sel');
    bar.title = b.lo+'–'+b.hi+' 分：'+b.count+' 人';
    col.appendChild(cnt); col.appendChild(bar); box.appendChild(col);
    var l = document.createElement('span'); l.textContent = b.lo+'–'+b.hi; lab.appendChild(l);
  });
}
/* SECTION: render-donut */
function svgEl(tag, attrs){
  var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for(var k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}
function arcPath(cx,cy,R,r,a0,a1){
  var large = (a1-a0)>Math.PI?1:0;
  function pt(rad,ang){ return (cx+rad*Math.cos(ang)).toFixed(2)+' '+(cy+rad*Math.sin(ang)).toFixed(2); }
  return 'M'+pt(R,a0)+' A'+R+' '+R+' 0 '+large+' 1 '+pt(R,a1)+
         ' L'+pt(r,a1)+' A'+r+' '+r+' 0 '+large+' 0 '+pt(r,a0)+' Z';
}
function renderDonut(){
  var e = curExam(), box = $('donutBox'), leg = $('legendBox');
  box.innerHTML=''; leg.innerHTML='';
  if(!e) return;
  var mt = maxTotal(e);
  var counts = {excellent:0, pass:0, fail:0, missing:0};
  e.rows.forEach(function(r){ counts[catOf(totalOf(r), mt)]++; });
  var total = e.rows.length;
  var svg = svgEl('svg',{viewBox:'0 0 220 220', width:220, height:220, role:'img'});
  var a = -Math.PI/2;
  var selCat = null;
  if(ui.selectedSid!==null){
    var sr = e.rows.filter(function(x){return x.sid===ui.selectedSid;})[0];
    if(sr) selCat = catOf(totalOf(sr), mt);
  }
  CATS.forEach(function(c){
    var n = counts[c.key];
    if(!n) return;
    var frac = n/total, a1 = a + frac*Math.PI*2;
    var dim = false;
    if(ui.filter){
      if(ui.filter.kind==='cat') dim = ui.filter.cat!==c.key;
      else {
        var rg = catRange(c.key, mt);
        dim = !rg || ui.filter.hi<rg[0] || ui.filter.lo>rg[1];
      }
    }
    var el;
    if(frac>=0.999){
      el = svgEl('circle',{cx:110,cy:110,r:76,fill:'none',stroke:c.color,'stroke-width':28});
    } else {
      el = svgEl('path',{d:arcPath(110,110,90,62,a,a1),fill:c.color,stroke:'#ffffff','stroke-width':1});
    }
    el.setAttribute('class','dseg'+(dim?' dim':''));
    el.dataset.cat = c.key;
    var title = svgEl('title',{}); title.textContent = c.name+'：'+n+' 人（'+Math.round(frac*100)+'%）';
    el.appendChild(title);
    svg.appendChild(el);
    if(selCat===c.key && frac<0.999){
      svg.appendChild(svgEl('path',{d:arcPath(110,110,92,60,a,a1),fill:'none',stroke:'#ff9500','stroke-width':2,'pointer-events':'none'}));
    }
    a = a1;
  });
  var cv = svgEl('text',{x:110,y:106,'text-anchor':'middle','font-size':34,'font-weight':200,fill:'#1c1c1e'});
  cv.textContent = String(total);
  var cl = svgEl('text',{x:110,y:128,'text-anchor':'middle','font-size':11,fill:'#8e8e93'});
  cl.textContent = '名单人数';
  svg.appendChild(cv); svg.appendChild(cl);
  box.appendChild(svg);
  CATS.forEach(function(c){
    var n = counts[c.key];
    var row = document.createElement('div'); row.className='lrow'; row.dataset.cat=c.key;
    if(ui.filter && ((ui.filter.kind==='cat' && ui.filter.cat!==c.key) ||
       (ui.filter.kind==='bin' && (function(){ var rg=catRange(c.key,mt); return !rg || ui.filter.hi<rg[0] || ui.filter.lo>rg[1]; })())))
      row.classList.add('dim');
    var dot = document.createElement('span'); dot.className='dot'; dot.style.background=c.color;
    var nm = document.createElement('span'); nm.className='lname'; nm.textContent=c.name;
    var vl = document.createElement('span'); vl.className='lval';
    vl.textContent = n+' 人 · '+(total?Math.round(n/total*100):0)+'%';
    row.appendChild(dot); row.appendChild(nm); row.appendChild(vl);
    leg.appendChild(row);
  });
}
/* SECTION: render-stack */
function renderStack(){
  var e = curExam(), box = $('stackBox');
  box.innerHTML='';
  if(!e) return;
  var s = computeStats(e);
  if(!s.n){
    var p = document.createElement('p'); p.className='empty'; p.textContent='暂无成绩数据';
    box.appendChild(p); return;
  }
  var ranks = rankMap(e);
  var list = e.rows.filter(function(r){return totalOf(r)!==null;})
    .sort(function(a,b){return totalOf(b)-totalOf(a);});
  var W=960, H=280, padT=24, padB=30, padL=38, padR=14;
  var mt = maxTotal(e);
  var svg = svgEl('svg',{viewBox:'0 0 '+W+' '+H, role:'img'});
  function y(v){ return padT + (1 - v/mt)*(H-padT-padB); }
  [0,0.5,1].forEach(function(f){
    var v = Math.round(mt*f);
    svg.appendChild(svgEl('line',{x1:padL,x2:W-padR,y1:y(v),y2:y(v),stroke:f?'#e5e5ea':'#d1d1d6','stroke-width':1}));
    var t = svgEl('text',{x:padL-7,y:y(v)+3,'text-anchor':'end','font-size':10,fill:'#8e8e93'});
    t.textContent = String(v); svg.appendChild(t);
  });
  var n = list.length, innerW = W-padL-padR, gap = n>40?1:2;
  var bw = Math.max(2,(innerW-gap*(n-1))/n);
  list.forEach(function(r,i){
    var t = totalOf(r), x = padL + i*(bw+gap);
    var a = Number(r.scores[0]||0), b = t-a;
    var g = svgEl('g',{class:'sbar'+(matchFilter(r,e)?'':' dim')});
    g.dataset.sid = String(r.sid);
    var rA = svgEl('rect',{x:x, y:y(a), width:bw, height:y(0)-y(a), fill:'#007aff'});
    var rB = svgEl('rect',{x:x, y:y(t), width:bw, height:y(a)-y(t), fill:'#5ac8fa'});
    g.appendChild(rA); g.appendChild(rB);
    if(ui.selectedSid===r.sid){
      g.appendChild(svgEl('rect',{x:x-1.5,y:y(t)-1.5,width:bw+3,height:y(0)-y(t)+3,fill:'none',stroke:'#1c1c1e','stroke-width':1.2}));
    }
    var title = svgEl('title',{});
    title.textContent = (r.name?r.name+'（学号'+r.sid+'）':'学号'+r.sid)+' A卷 '+a+' + B卷 '+b+' = '+t+' · 第'+ranks[r.sid]+'名';
    g.appendChild(title);
    svg.appendChild(g);
    if(bw>=14){
      var vt = svgEl('text',{x:x+bw/2, y:y(t)-5, 'text-anchor':'middle','font-size':9, fill:'#1c1c1e','pointer-events':'none'});
      vt.textContent = String(t); svg.appendChild(vt);
    }
    if(bw>=14 || i%5===0){
      var xt = svgEl('text',{x:x+bw/2, y:H-9, 'text-anchor':'middle','font-size':9, fill:'#8e8e93','pointer-events':'none'});
      xt.textContent = String(r.sid); svg.appendChild(xt);
    }
  });
  var my = y(s.mean);
  svg.appendChild(svgEl('line',{x1:padL,x2:W-padR,y1:my,y2:my,stroke:'#8e8e93','stroke-width':1,'stroke-dasharray':'5 4'}));
  var ml = svgEl('text',{x:W-padR,y:my-6,'text-anchor':'end','font-size':10,fill:'#8e8e93'});
  ml.textContent = '平均 '+fmt(s.mean); svg.appendChild(ml);
  var py = y(mt*0.6);
  svg.appendChild(svgEl('line',{x1:padL,x2:W-padR,y1:py,y2:py,stroke:'#ff3b30','stroke-width':1,'stroke-dasharray':'5 4'}));
  var pl = svgEl('text',{x:W-padR,y:py-6,'text-anchor':'end','font-size':10,fill:'#ff3b30'});
  pl.textContent = '及格 '+fmt(mt*0.6); svg.appendChild(pl);
  box.appendChild(svg);
}
/* SECTION: render-table */
function sortVal(r, key, exam, ranks){
  if(key==='rank') return ranks[r.sid]||1e9;
  if(key==='sid') return r.sid;
  if(key==='name') return r.name;
  if(key==='total'){ var t=totalOf(r); return t===null?-1:t; }
  if(key.indexOf('p')===0){ var v=r.scores[parseInt(key.slice(1),10)]; return (v===null||v===undefined)?-1:v; }
  return 0;
}
function renderTable(){
  var e = curExam(), head = $('tableHead'), body = $('tableBody');
  head.innerHTML=''; body.innerHTML='';
  if(!e){ $('tableNote').textContent=''; return; }
  var cols = [{k:'rank',t:'排名'},{k:'sid',t:'学号'},{k:'name',t:'姓名'}]
    .concat(e.parts.map(function(p,i){return {k:'p'+i,t:p.label};}))
    .concat([{k:'total',t:'总分'},{k:'op',t:'操作'}]);
  var hr = document.createElement('tr');
  cols.forEach(function(c){
    var th = document.createElement('th');
    th.textContent = c.t;
    if(c.k!=='op'){
      th.dataset.key = c.k;
      if(ui.sortKey===c.k){
        var ar = document.createElement('span'); ar.className='arrow';
        ar.textContent = ui.sortDir>0?' ↑':' ↓';
        th.appendChild(ar);
      }
    } else { th.style.cursor='default'; }
    hr.appendChild(th);
  });
  head.appendChild(hr);
  var q = $('searchInput').value.trim().toLowerCase();
  var ranks = rankMap(e);
  var rows = e.rows.filter(function(r){
    if(!matchFilter(r,e)) return false;
    return !q || String(r.sid).indexOf(q)>=0 || r.name.toLowerCase().indexOf(q)>=0;
  });
  rows.sort(function(a,b){
    var va = sortVal(a,ui.sortKey,e,ranks), vb = sortVal(b,ui.sortKey,e,ranks);
    var c = (typeof va==='string') ? va.localeCompare(vb,'zh') : va-vb;
    return c*ui.sortDir || a.sid-b.sid;
  });
  if(!rows.length){
    var tr = document.createElement('tr');
    var td = document.createElement('td');
    td.colSpan = cols.length; td.className='empty';
    td.textContent = e.rows.length ? '没有匹配的学生，可清除筛选或搜索条件' : '暂无成绩，点击「添加学生」或「上传表格」录入';
    tr.appendChild(td); body.appendChild(tr);
  }
  rows.forEach(function(r){
    var tr = document.createElement('tr');
    tr.dataset.sid = String(r.sid);
    if(ui.selectedSid===r.sid) tr.classList.add('sel');
    var t = totalOf(r);
    [ranks[r.sid]?String(ranks[r.sid]):'—', String(r.sid)].forEach(function(c){
      var td=document.createElement('td'); td.textContent=c; tr.appendChild(td);
    });
    var tdName = document.createElement('td'); tdName.textContent=r.name||'—';
    tr.appendChild(tdName);
    r.scores.forEach(function(v){
      var td=document.createElement('td'); td.textContent=(v===null||v===undefined||v==='')?'—':String(v); tr.appendChild(td);
    });
    var tdT=document.createElement('td'); tdT.textContent = t===null?'缺考':String(t);
    if(t===null) tdT.style.color='#8e8e93';
    tr.appendChild(tdT);
    var tdOp=document.createElement('td');
    var be=document.createElement('button'); be.className='rowbtn'; be.textContent='编辑'; be.dataset.sid=r.sid;
    var bd=document.createElement('button'); bd.className='rowbtn del'; bd.textContent='删除'; bd.dataset.sid=r.sid;
    tdOp.appendChild(be); tdOp.appendChild(bd); tr.appendChild(tdOp);
    body.appendChild(tr);
  });
  $('tableNote').textContent = '共 '+e.rows.length+' 人 · 当前显示 '+rows.length+' 人 · 排名按总分从高到低（缺考不参与排名）';
}
/* SECTION: locate-link */
function flashRow(tr){
  tr.classList.add('flash');
  setTimeout(function(){ tr.classList.remove('flash'); }, 900);
}
function selectStudent(sid, fromChart){
  ui.selectedSid = (ui.selectedSid===sid ? null : sid);
  renderAll();
  if(ui.selectedSid===null) return;
  if(fromChart){
    var tr = $('tableBody').querySelector('tr[data-sid="'+sid+'"]');
    if(tr){ tr.scrollIntoView({block:'nearest'}); flashRow(tr); }
  } else {
    $('stackSection').scrollIntoView({block:'nearest'});
  }
}
function toggleBinFilter(lo,hi){
  if(ui.filter && ui.filter.kind==='bin' && ui.filter.lo===lo && ui.filter.hi===hi) ui.filter=null;
  else ui.filter = {kind:'bin', lo:lo, hi:hi, label:lo+'–'+hi+' 分'};
  renderAll();
}
function toggleCatFilter(cat){
  var name = (CATS.filter(function(c){return c.key===cat;})[0]||{}).name||cat;
  if(ui.filter && ui.filter.kind==='cat' && ui.filter.cat===cat) ui.filter=null;
  else ui.filter = {kind:'cat', cat:cat, label:name};
  renderAll();
}
/* SECTION: exam-crud */
var editingExamId = null;
function openExamModal(exam){
  editingExamId = exam ? exam.id : null;
  $('examModalTitle').textContent = exam ? '编辑考试' : '新建考试';
  $('emName').value = exam ? exam.name : '';
  $('emSubject').value = exam ? exam.subject : '';
  $('emMode').value = exam ? String(exam.parts.length) : '2';
  $('emMaxA').value = exam ? exam.parts[0].max : 100;
  $('emMaxB').value = exam && exam.parts[1] ? exam.parts[1].max : 50;
  syncExamMode();
  $('examModal').hidden = false;
}
function syncExamMode(){
  var two = $('emMode').value==='2';
  $('emMaxBField').style.display = two?'':'none';
  $('emMaxALabel').textContent = two?'A卷满分':'满分';
}
function saveExam(){
  var name = $('emName').value.trim();
  var subject = $('emSubject').value.trim() || '未命名科目';
  var two = $('emMode').value==='2';
  var maxA = parseFloat($('emMaxA').value), maxB = parseFloat($('emMaxB').value);
  if(!name){ alert('请填写考试名称'); return; }
  if(!isFinite(maxA)||maxA<=0||(two&&(!isFinite(maxB)||maxB<=0))){ alert('满分需为正数'); return; }
  var parts = two?[{label:'A卷',max:maxA},{label:'B卷',max:maxB}]:[{label:'成绩',max:maxA}];
  if(editingExamId){
    var e = state.exams.filter(function(x){return x.id===editingExamId;})[0];
    var changed = e.parts.length!==parts.length;
    if(changed && e.rows.some(function(r){return totalOf(r)!==null;})){
      if(!confirm('计分方式改变将清空该考试已录入的成绩，是否继续？')) return;
    }
    if(changed) e.rows.forEach(function(r){ r.scores = parts.map(function(){return null;}); });
    e.name=name; e.subject=subject; e.parts=parts;
  } else {
    var ne = {id:uid(), name:name, subject:subject, parts:parts, rows:[]};
    state.exams.push(ne); state.currentId = ne.id;
  }
  ui.filter=null; ui.selectedSid=null;
  save(); $('examModal').hidden = true; renderAll();
}
function deleteExam(){
  var e = curExam(); if(!e) return;
  if(!confirm('删除考试「'+e.name+'」及其全部成绩？此操作不可恢复。')) return;
  state.exams = state.exams.filter(function(x){return x.id!==e.id;});
  if(!state.exams.length){
    state.exams.push({id:uid(),name:'新考试',subject:'数学',parts:[{label:'成绩',max:100}],rows:[]});
  }
  state.currentId = state.exams[0].id;
  ui.filter=null; ui.selectedSid=null;
  save(); renderAll();
}
/* SECTION: student-crud */
var editingSid = null;
function openStudentModal(row){
  var e = curExam(); if(!e){ alert('请先新建考试'); return; }
  editingSid = row ? row.sid : null;
  $('smTitle').textContent = row ? '编辑学生成绩' : '添加学生';
  $('smSid').value = row ? row.sid : '';
  $('smSid').disabled = !!row;
  $('smName').value = row ? row.name : '';
  var box = $('smScores'); box.innerHTML='';
  e.parts.forEach(function(p,i){
    var f = document.createElement('div'); f.className='field';
    var l = document.createElement('label'); l.textContent = p.label+'（满分 '+p.max+'，留空为未录入）';
    var inp = document.createElement('input');
    inp.type='number'; inp.min='0'; inp.max=String(p.max); inp.step='1'; inp.inputMode='decimal';
    inp.dataset.part = String(i);
    inp.value = row && row.scores[i]!==null && row.scores[i]!==undefined ? row.scores[i] : '';
    l.htmlFor = 'smScore'+i; inp.id = 'smScore'+i;
    f.appendChild(l); f.appendChild(inp); box.appendChild(f);
  });
  $('studentModal').hidden = false;
}
function saveStudent(){
  var e = curExam(); if(!e) return;
  var sid = parseInt($('smSid').value,10);
  var name = $('smName').value.trim();
  if(!isFinite(sid)||sid<1){ alert('学号需为正整数'); return; }
  var dup = e.rows.filter(function(r){return r.sid===sid && r.sid!==editingSid;})[0];
  if(dup){ alert('学号 '+sid+' 已存在'+(dup.name?'（'+dup.name+'）':'')); return; }
  var scores = [];
  var inputs = $('smScores').querySelectorAll('input');
  for(var i=0;i<inputs.length;i++){
    var raw = inputs[i].value.trim();
    if(raw===''){ scores.push(null); continue; }
    var v = parseFloat(raw);
    var max = e.parts[i].max;
    if(!isFinite(v)||v<0||v>max){ alert(e.parts[i].label+'成绩需在 0–'+max+' 之间'); return; }
    scores.push(v);
  }
  if(editingSid!==null){
    var r = e.rows.filter(function(x){return x.sid===editingSid;})[0];
    r.name=name; r.scores=scores;
  } else {
    e.rows.push({sid:sid,name:name,scores:scores});
  }
  save(); $('studentModal').hidden=true; renderAll();
}
function deleteStudent(sid){
  var e = curExam(); if(!e) return;
  var r = e.rows.filter(function(x){return x.sid===sid;})[0];
  if(!r) return;
  if(!confirm('删除学号 '+sid+(r.name?'（'+r.name+'）':'')+' 的成绩？')) return;
  e.rows = e.rows.filter(function(x){return x.sid!==sid;});
  if(ui.selectedSid===sid) ui.selectedSid=null;
  save(); renderAll();
}
/* SECTION: csv-xlsx */
function parseCSV(text){
  text = text.replace(/^﻿/,'');
  var rows=[], row=[], cur='', inQ=false;
  for(var i=0;i<text.length;i++){
    var c = text[i];
    if(inQ){
      if(c==='"'){ if(text[i+1]==='"'){cur+='"';i++;} else inQ=false; }
      else cur+=c;
    } else {
      if(c==='"') inQ=true;
      else if(c===','){ row.push(cur); cur=''; }
      else if(c==='\n'){ row.push(cur); rows.push(row); row=[]; cur=''; }
      else if(c!=='\r') cur+=c;
    }
  }
  if(cur!==''||row.length){ row.push(cur); rows.push(row); }
  return rows.filter(function(r){return r.some(function(c){return String(c).trim()!=='';});});
}
function loadXLSX(){
  if(window.XLSX) return Promise.resolve();
  return new Promise(function(res,rej){
    var urls = [
      'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
      'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
    ];
    var i = 0;
    function next(){
      if(i>=urls.length){ rej(new Error('Excel 解析组件加载失败')); return; }
      var s = document.createElement('script');
      s.src = urls[i++];
      s.onload = function(){ window.XLSX ? res() : next(); };
      s.onerror = next;
      document.head.appendChild(s);
    }
    next();
  });
}
function importMatrix(matrix){
  var e = curExam(); if(!e){ alert('请先新建考试'); return; }
  var hIdx = -1;
  for(var i=0;i<matrix.length;i++){
    if(matrix[i].some(function(c){return /学号/.test(String(c));})){ hIdx=i; break; }
  }
  var headers, start;
  if(hIdx>=0){ headers = matrix[hIdx].map(function(c){return String(c).trim();}); start=hIdx+1; }
  else { headers = ['学号','姓名'].concat(e.parts.map(function(p){return p.label;})); start=0; }
  var iSid = headers.findIndex(function(h){return /学号/.test(h);});
  if(iSid<0){ alert('表格中未找到「学号」列，请使用下载的模板格式。'); return; }
  var iName = headers.findIndex(function(h){return /姓名/.test(h);});
  var skip = /班级|总分|合计|排名|备注/;
  var matched = e.parts.map(function(p){
    return headers.findIndex(function(h){return h===p.label || h.indexOf(p.label)>=0;});
  });
  var scoreCols;
  if(matched.every(function(x){return x>=0;})) scoreCols = matched;
  else scoreCols = headers.map(function(h,idx){return {h:h,i:idx};})
    .filter(function(o){return o.i!==iSid && o.i!==iName && !skip.test(o.h);})
    .map(function(o){return o.i;}).slice(0, e.parts.length);
  var added=0, updated=0, bad=0;
  for(var r=start;r<matrix.length;r++){
    var row = matrix[r];
    var sid = parseInt(String(row[iSid]||'').trim(),10);
    if(!isFinite(sid)) continue;
    var name = iName>=0 ? String(row[iName]||'').trim() : '';
    var exist = e.rows.filter(function(x){return x.sid===sid;})[0];
    var scores = e.parts.map(function(p,k){
      var ci = scoreCols[k];
      if(ci===undefined||ci<0) return undefined;
      var raw = String(row[ci]===undefined?'':row[ci]).trim();
      if(raw===''||/缺考|缺|无/.test(raw)) return undefined;
      var v = parseFloat(raw);
      if(!isFinite(v)||v<0||v>p.max){ bad++; return undefined; }
      return v;
    });
    if(exist){
      if(name) exist.name = name;
      scores.forEach(function(v,k){ if(v!==undefined) exist.scores[k]=v; });
      updated++;
    } else {
      e.rows.push({sid:sid, name:name||('学号'+sid), scores:scores.map(function(v){return v===undefined?null:v;})});
      added++;
    }
  }
  e.rows.sort(function(a,b){return a.sid-b.sid;});
  save(); renderAll();
  alert('导入完成：更新 '+updated+' 人，新增 '+added+' 人'+(bad?'；'+bad+' 个成绩超出满分范围已忽略':'')+'。');
}
function handleFile(file){
  var ext = (file.name.split('.').pop()||'').toLowerCase();
  if(ext==='csv'||ext==='txt'){
    file.text().then(function(t){ importMatrix(parseCSV(t)); })
      .catch(function(err){ alert('读取文件失败：'+err.message); });
  } else if(ext==='xlsx'){
    loadXLSX().then(function(){ return file.arrayBuffer(); })
      .then(function(buf){
        var wb = XLSX.read(buf,{type:'array'});
        var ws = wb.Sheets[wb.SheetNames[0]];
        importMatrix(XLSX.utils.sheet_to_json(ws,{header:1,defval:''}));
      })
      .catch(function(){ alert('Excel 解析组件加载失败（需联网）。可将表格另存为 CSV 后再上传。'); });
  } else {
    alert('仅支持 CSV / TXT / XLSX 文件。');
  }
}
function csvCell(v){
  var s = String(v===null||v===undefined?'':v);
  return /[",\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s;
}
function downloadCSV(filename, matrix){
  var text = '﻿' + matrix.map(function(r){return r.map(csvCell).join(',');}).join('\r\n');
  var blob = new Blob([text],{type:'text/csv;charset=utf-8'});
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },0);
}
function downloadTemplate(){
  var e = curExam(); if(!e) return;
  downloadCSV(e.name+'-成绩模板.csv', [['学号','姓名'].concat(e.parts.map(function(p){return p.label;}))]);
}
function exportCSV(){
  var e = curExam(); if(!e) return;
  var matrix = [['学号','姓名'].concat(e.parts.map(function(p){return p.label;})).concat(['总分'])];
  e.rows.slice().sort(function(a,b){return a.sid-b.sid;}).forEach(function(r){
    var t = totalOf(r);
    matrix.push([r.sid,r.name].concat(r.scores.map(function(v){return v===null?'':v;})).concat([t===null?'':t]));
  });
  downloadCSV(e.name+'-成绩.csv', matrix);
}
/* SECTION: events-init */
$('examSelect').addEventListener('change', function(){
  state.currentId=this.value; ui.filter=null; ui.selectedSid=null; save(); renderAll();
});
$('btnNewExam').addEventListener('click', function(){ openExamModal(null); });
$('btnEditExam').addEventListener('click', function(){ var e=curExam(); if(e) openExamModal(e); });
$('btnDelExam').addEventListener('click', deleteExam);
$('btnExport').addEventListener('click', exportCSV);
$('emMode').addEventListener('change', syncExamMode);
$('emCancel').addEventListener('click', function(){ $('examModal').hidden=true; });
$('emSave').addEventListener('click', saveExam);
$('btnAddStudent').addEventListener('click', function(){ openStudentModal(null); });
$('smCancel').addEventListener('click', function(){ $('studentModal').hidden=true; });
$('smSave').addEventListener('click', saveStudent);
$('searchInput').addEventListener('input', renderTable);
$('btnUpload').addEventListener('click', function(){ $('fileInput').click(); });
$('fileInput').addEventListener('change', function(){
  if(this.files && this.files[0]) handleFile(this.files[0]);
  this.value='';
});
$('btnTemplate').addEventListener('click', downloadTemplate);
$('binSeg').addEventListener('click', function(ev){
  var b = ev.target.closest('button[data-bin]');
  if(!b) return;
  ui.bin = parseInt(b.dataset.bin,10);
  this.querySelectorAll('button').forEach(function(x){ x.classList.toggle('on', x===b); });
  renderHist();
});
$('histBox').addEventListener('click', function(ev){
  var bar = ev.target.closest('.hbar');
  if(!bar) return;
  toggleBinFilter(parseInt(bar.dataset.lo,10), parseInt(bar.dataset.hi,10));
});
$('donutBox').addEventListener('click', function(ev){
  var seg = ev.target.closest('.dseg');
  if(seg) toggleCatFilter(seg.dataset.cat);
});
$('legendBox').addEventListener('click', function(ev){
  var row = ev.target.closest('.lrow');
  if(row) toggleCatFilter(row.dataset.cat);
});
$('stackBox').addEventListener('click', function(ev){
  var g = ev.target.closest('.sbar');
  if(g) selectStudent(parseInt(g.dataset.sid,10), true);
});
$('tableHead').addEventListener('click', function(ev){
  var th = ev.target.closest('th[data-key]');
  if(!th) return;
  var k = th.dataset.key;
  if(ui.sortKey===k) ui.sortDir = -ui.sortDir;
  else { ui.sortKey=k; ui.sortDir = (k==='name'||k==='sid'||k==='rank')?1:-1; }
  renderTable();
});
$('tableBody').addEventListener('click', function(ev){
  var btn = ev.target.closest('button.rowbtn');
  var tr = ev.target.closest('tr[data-sid]');
  if(!tr) return;
  var sid = parseInt(tr.dataset.sid,10);
  var e = curExam();
  var row = e.rows.filter(function(x){return x.sid===sid;})[0];
  if(btn){
    if(btn.classList.contains('del')) deleteStudent(sid);
    else if(row) openStudentModal(row);
    return;
  }
  selectStudent(sid, false);
});
[['examModal'],['studentModal']].forEach(function(pair){
  $(pair[0]).addEventListener('click', function(ev){ if(ev.target===this) this.hidden=true; });
});
renderAll();
