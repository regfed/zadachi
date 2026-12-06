const { JSDOM } = require('jsdom'); const fs=require('fs');
const html=fs.readFileSync('dist/index.html','utf8');
const T=(id,title,parent,extra)=>Object.assign({id,title,status_id:'active',parent_id:parent||'',project_id:'',sort_order:1000,prev_task_ids:'',description:'',priority:'',due_date:'',tags:'',is_archived:false,is_favorite:false,gtd_mode:'',repeat:''},extra||{});
const data={tasks:[T('p','Проєкт А'),T('c1','Крок 1','p'),T('c2','Крок 2','p'),T('x','Інше')],statuses:[{id:'active',name:'А',is_done:false,is_active:true,sort_order:1},{id:'done',name:'В',is_done:true,is_active:false,sort_order:2}],projects:[],settings:{fields:[],buttons:[],general:{action_buttons:'config,done,sub,gtd,delete'}}};
const dom=new JSDOM(html,{url:'https://u.github.io/z/?k=K',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){w.fetch=async(u,o)=>{const r=JSON.parse(o.body);return{ok:true,json:async()=>({ok:true,result:r.fn==='getInitialData'?data:{}})}};w.scrollTo=()=>{};w.Element.prototype.scrollIntoView=function(){w.__scrolled=this.dataset.id};w.CSS=w.CSS||{escape:s=>s};}});
const w=dom.window; const errs=[]; w.addEventListener('error',e=>errs.push(e.message));
setTimeout(()=>{
  w.goPage('gtd'); w.eval('renderAll()');
  const row=[...w.document.querySelectorAll('#gtd-list .task')].find(r=>r.textContent.includes('Крок 1'));
  row.click();
  const btn=[...w.document.querySelectorAll('#gtd-list .icon-act')].find(b=>b.textContent==='⤴');
  console.log('gtd buttons:',[...w.document.querySelectorAll('#gtd-list .icon-act')].map(b=>b.textContent).join(' '), '| title:',btn&&btn.title);
  btn.click();
  const tasksPage=w.document.querySelector('.page[data-page="tasks"]');
  console.log('tasks page visible:',!tasksPage.hidden,'hash:',w.location.hash,'scrolled:',w.__scrolled,'target:',[...w.document.querySelectorAll('#task-list .is-target')].map(r=>r.dataset.id),'open actions under:',w.eval('ui.openId'),'expanded p:',w.eval("expanded['p']"));
  console.log('tasks list buttons:',[...w.document.querySelectorAll('#task-list .icon-act')].map(b=>b.textContent).join(' '));
  console.log('errors',errs); process.exit(0);
},800);
