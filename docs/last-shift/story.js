import {stage} from './stage'
const $=s=>document.querySelector(s)
const root=$('#panel'),dlg=$('dialog')
const labels={zhou:'老周',wu:'吴阿姨',counter:'王姐',zhao:'赵师傅',book:'回访簿',reserve:'应急窗口'}
const steps=['发现异常','窗口会商','核对结果','大厅交班']
let display
try{display=stage($('canvas'))}catch{ $('canvas').hidden=true }
const fresh=()=>({phase:0,history:false,seenWu:false,old:false,slip:false,asked:false,consent:false,helped:false,reserve:false,read:false,plan:'',thought:'',hint:0})
let state=fresh(),previous,key,actions={},forward,rerun=false
const paper=(title,text)=>'<div class="paper"><b>'+title+'</b>'+text+'</div>'
const entry=(title,text)=>'<div class="entry"><b>'+title+'</b>'+text+'</div>'
const esc=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const visit=id=>()=>show(id)
function button(label,fn,style='',note=''){
 const id='a'+Object.keys(actions).length
 actions[id]=typeof fn==='string'?visit(fn):fn
 return '<button class="'+style+'" data-act="'+id+'"><span>'+label+(note?'<small class="sub">'+note+'</small>':'')+'</span></button>'
}
const go=(label,fn,note)=>button(label,fn,'go',note)
const link=(label,fn)=>button(label,fn,'link')
const carry=(label,fn)=>{forward=typeof fn==='string'?visit(fn):fn;return go(label,fn,'空格继续')}
const wrong=(label,why)=>button(label,()=>{
 const a=$('.advice');a.textContent=why;a.scrollIntoView({block:'nearest'})
})
const home=()=>show('hub')
const back=()=>link('回到等候区',home)
const plans={three:'复验独立受理通道',hold:'暂停线上办理，留档复核',one:'核准人工应急窗口'}
const history=()=>paper('七天前　·　窗口回访簿','“只查自己，看到一位不认识的人。”<br>再次登录后显示正常。回访满意，服务单已办结。<br>技术核查附件　未见')
const request=()=>paper('本人联　·　赵师傅','今天 17:18　补交材料两页<br>收件人签章清楚，受理号一栏空着。')
const follow=()=>state.helped?'王姐已当面核对两页收件记录，约好明早八点半回电。':'他走时仍不清楚收件情况。读过纸条后，王姐才登记明早八点半回电。'
function modal(title,body){
 $('#dt').textContent=title;$('#db').innerHTML=body
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
$('#reset').onclick=()=>modal('重新开始这一班？','<p>本次选择和反思会清空。</p><button class="go" data-new>从大厅交接开始</button><button data-close>继续当班</button>')
$('#book').onclick=()=>{
 let s=state
 modal('值班记录',entry('17:28　陈晓雨','为父亲陈建国补交备案材料，等待核实。')+entry('17:29　老周','本人登录，选择“仅本人”，屏幕出现两个人的记录。')+(s.phase?entry('17:30　李工','已确认本次越权回传。自助查询已暂停，历史影响范围待查。'):'')+(s.asked?request():'')+(s.slip?entry('收件交接联','经办岗可核对本人联和窗口底联。清点页数与审核受理分开记。'):'')+(s.seenWu?entry('吴阿姨','上一回重新登录就好了。她说自己当时给了好评。'):'')+(s.history?history():'')+(s.old?entry('李工已签收','历史异常已转交，待负责人批准核查范围。'):'')+(s.helped?entry('王姐已签收',follow()):'')+(s.reserve?entry('应急预案','纸质台账独立。交班前只能报批一个急件。'):'')+(s.plan?entry('会商决定',plans[s.plan]):'')+(s.phase===3?entry('18:00　交班','自助查询仍暂停，复测通过，等待上线审批。'):'')+(key==='summary'?entry('已交接　·　王姐与值班岗',follow()+' 老周提出核查请求，需回告。陈建国的信息权益处置交负责人。'):'')+'<button data-close>回到现场</button>')
}
document.addEventListener('click',ev=>{
 const el=ev.target.closest('button')
 if(!el)return
 if(el.hasAttribute('data-new')){dlg.close();state=fresh();previous=undefined;rerun=false;show('intro');return}
 if(el.hasAttribute('data-close'))return dlg.close()
 actions[el.dataset.act]?.()
})
document.addEventListener('keydown',e=>{
 if(dlg.open||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('textarea,input'))return
 if(e.code==='Space'&&forward&&!e.target.closest('button')){e.preventDefault();if(!e.repeat)forward()}
 if(e.key==='Escape'&&state.phase===1&&key!=='hub')home()
})
function show(id){
 if(dlg.open)dlg.close()
 key=id;actions={};forward=null
 const s=state
 let who='',voice='',view='wide',title='',lead='',body='',tagList=[],time
 function say(person,words,pose='wide'){who=person;voice=words;view=pose}
 function ask(question,sub=''){title=question;lead=sub}
 function links(...names){return '<div class="foot">'+names.map(n=>button(labels[n],n)).join('')+'</div>'}
 const commit=plan=>()=>{
   s.plan=plan;s.phase=2;show('lab')
 }
 const route=()=>go('去窗口会商','plan')
 switch(id){
 case 'intro':
   say('旁白','你是今天值班的安全工程师。离停止发号还有半小时，医保系统发来一条查询异常提醒。窗口的王姐正朝你招手。','arrival')
   body=carry('听王姐说','start')
   break
 case 'start':
   say('王姐　·　医保窗口','自助查询已经暂停了。穿橙色外套的老周拍下了刚才的页面。你先去问问他，屏幕上出了什么事。','call')
   body=carry('走到老周身边','look')
   tagList=['zhou'];break
 case 'look':
   say('老周　·　周明','我选的是“仅本人”，也没帮别人查。你看，我赶紧拍了张照片。怎么会有两条呢？','zhou')
   ask('这张照片能证明什么？')
   body=paper('17:29　周明　·　仅本人','周明　　　参保进度　　审核中<br>陈＊国　　异地备案　　待补材料')+wrong('已经确定其他人也看到过老周的记录。','照片里是谁在登录？还没有查到别人查询时的记录。')+button('页面多了一条。请李工核对这一次的回传和授权。','evidence')+wrong('退出再登录，恢复正常就可以办结。','重新登录改变了眼前的页面。刚才发给老周的内容还没核对。')
   break
 case 'evidence':
   say('李工　·　技术值班室','窗口已经停了自助查询。我把老周这次的三份记录调出来了，你来对一对。','lab')
   ask('谁的记录被多发了？')
   body=entry('登录记录','周明本人登录，查询范围为本人。')+entry('服务回传','这一次发给周明的记录有两条。')+entry('归属与授权','第二条属于陈建国。他没有授权周明代查。')+button('陈建国的记录发给了老周。其他查询还需核查。','handoff')+wrong('老周和陈建国都已经被别人查过。','现在只核对了老周发起的一次查询。谁是接收人？')
   break
 case 'handoff':
   say('赵师傅　·　攥着一张折过的纸','先紧着那姑娘吧。她爸在医院，我不着急。就是六点进车间，手机得锁柜里。','zhao')
   ask('三个人在等窗口答复','李工已上报本次异常，负责人启动补救与通知评估。陈晓雨刚给父亲补交材料，边走边打电话。“爸，有位师傅让我先问了。我这就回医院，五点四十五分陪你进去。”')
   body=paper('吴阿姨小声说','“上次我查自己也多出个人。后来重新登了一回，就好了。”')+carry('回等候区听听大家怎么说',()=>{s.phase=1;home()})
   break
 case 'hub':
   say('王姐　·　医保窗口',s.helped?'赵师傅把工包背起来了。陈晓雨还在等咱们回电话。':s.old?'李工已经接了旧工单。这边，还有谁在等消息？':'陈晓雨在等咱们回电话，想知道今天还能不能办。那边两位，也一直没走。')
   ask('今天，谁需要什么？','点人名听听他们在等什么，也可以翻看现场记录。想好怎么安排，再去窗口会商。')
   tagList=['zhao','wu','counter','book','reserve']
   body=links(...tagList)+(s.helped?entry('赵师傅','收件已核对，回电时间已约好。'):'')+(s.read?entry('吴阿姨','王姐已答应按她选的方式回告。'):'')+(s.old?entry('七天前的记录','已转技术岗，待核。'):'')+route()+link('问问值班同事',()=>{s.hint++;modal('王姐提醒你',s.hint===1?'“有人赶着拿结果，有人只想少跑一趟。你问过他们各自在等什么吗？”':s.hint===2?'“赵师傅那张纸折了好几回。你看看上面写了什么，再来窗口找我。”':'“本人手里一联，窗口留底一联。问清他担心哪一页，再对照交接办法。七天前的事可以翻回访簿。”')})
   break
 case 'zhao':
   say('赵师傅　·　准备上夜班',s.helped?'我把闹钟定好了。明早下班我接电话，就不用先跟人换班了。':'你们先忙吧。我这点事，明早下班再来问也行。','zhao')
   ask(s.helped?'他把闹钟定在了下班前。':'他把纸条又折了一道。')
   body=s.helped?entry('交班簿',follow()):button('您今天最想问清楚的是什么？','need')+button('记下他愿意等，先去处理急件。','plan')
   body+=back();break
 case 'need':
   s.asked=true
   say('赵师傅','上回少了第二页，白跑了一趟。今天两页都交了，我就想知道窗口收齐没有。明早八点半下班，您那会儿打给我就行。','zhao')
   ask('他把纸条展开，递给你。')
   body=request()+button('请他一起到窗口，请王姐核对',()=>{s.consent=true;show('counter')})+back()
   break
 case 'counter':
   say('王姐　·　医保窗口',s.consent?'赵师傅在这儿，我能核对他本人的收件情况。先看看交接时这两本各记了什么。':'有人来问有没有收件，有人问能不能发号。我这里的两本簿子，用处可不一样。','counter')
   ask('看哪一份窗口记录？')
   body=button('受理簿','ledger')+button('收件交接联','slip')+(s.asked&&!s.consent?button('回去请赵师傅一起核对','need'):'')+(s.consent&&s.slip&&!s.helped?button('请王姐把两联放在一起核对','match'):'')+back()
   break
 case 'ledger':
   say('王姐','正式受理要有获准的通道，还要经办岗核实身份和材料。','counter')
   ask('受理簿里还没有新号码。')
   body=paper('当班记录','独立受理通道待复验。应急窗口未获核准。')+button('翻看收件交接联','slip')+back();break
 case 'slip':
   s.slip=true
   say('王姐','纸质收件联一式两份。申请人一份，我这儿留一份。收没收到，得由经办岗当面核对。','counter')
   ask('收件时，窗口留下了什么？')
   body=paper('交接办法　·　窗口留底','经办岗查验本人身份，对照两联、收件时间和清点页数。可向本人确认收件，约定回告。审核结果另记。')
   if(s.consent&&!s.helped)body+=button('请王姐把两联放在一起核对','match')
   else if(!s.helped)body+=wrong('直接调出等候区所有人的收件记录。','这份办法只允许经办岗核对到场本人的记录。')
   body+=back();break
 case 'match':
   say('王姐','我核过他本人的身份了。这两条都是他来窗口办的。我盖住了其他信息，哪条对应手里的这张纸？','counter')
   ask('先找到同一笔收件。')
   body=request()+wrong('昨天 17:18　收到一页，缺第二页。','两次都在五点十八分。再看本人联上的日期和页数。')+button('今天 17:18　第一页、第二页各一张。','matched')+back()
   break
 case 'matched':
   say('王姐','我把两联的签章也核对过了。现在这张纸能替他解决哪件事？','counter')
   ask('怎么回答赵师傅？')
   body=request()+paper('窗口底联　·　王姐核对','17:18 收件。第一页、第二页各一张。审核栏空白。')+wrong('已经受理，顺序也保住了。','收件栏有签章。受理栏和审核栏写了什么？')+button('两页已收到。明早八点半，王姐回电说还要不要到场。','helped')+wrong('没有受理号，明天得重新交。','两份记录的清点页数一致。哪一页需要重交？')+back()
   break
 case 'helped':
   s.helped=true
   say('赵师傅','我本来连换班的短信都打好了。那我先不发了。谢谢你啊，我都没开口，你还记得我。','zhao')
   ask('他删掉了还没发出的换班短信。')
   body=entry('王姐签收　·　明早八点半','给赵师傅回电，告知核验进度和是否还需到场。受理状态未变。')+go('回等候区',home)
   break
 case 'wu':
   s.seenWu=true
   say('吴阿姨','上星期我查自己的，也多了个不认识的人。后来再登就好了。我看小姑娘忙，回访的时候给了个满意。','wu')
   ask('她把手机贴得更近了。','“今天的小字我还是看不清。等会儿能给我念一遍吗？”')
   body=(!s.read?button('请王姐当面念给她听，后续改用电话联系',()=>{s.read=true;show('wu')}):entry('吴阿姨','“这下听清了。那我就等电话。”'))+button('翻看上周的回访簿','book')+back()
   break
 case 'book':
   s.history=true
   say('王姐　·　便民服务台','那天是我接的。她说又能查了，我就把服务单结了。技术那边有没有查过，我得问问李工。','book')
   ask('“已办结”能说明什么？')
   body=history()+(s.old?entry('李工已签收','待批准核查范围，尚未确认是否同因。'):wrong('和今天相同，七天前就发生过越权。','相似的描述还缺当时的回传记录。没附材料也不能证明当时无人核查。')+button('把相似现象转给李工，申请核对当时的处置记录。','old')+button('先记入值班记录，回等候区。',home))+(s.old?back():'')
   break
 case 'old':
   s.old=true
   say('李工','我先查有没有转交记录。涉及别的查询，要等负责人批了范围再查。','book')
   ask('窗口办结，技术核查另行跟进。')
   body=entry('会商补充事项','李工已签收历史反馈，待核是否同因。')+go('回到等候区',home);break
 case 'reserve':
   say('窗口旁的交接夹','上次停机时，医保岗用独立纸质台账办理急件。','reserve')
   ask('今天还能这样办吗？')
   body=paper('人工席位启用条件','线上办理全停，纸质台账独立，由医保负责人核准。')+(s.reserve?entry('已核对','交班前只够接一件急件。'):button('请李工核实隔离，再问医保负责人还来得及接几件',()=>{s.reserve=true;show('reserve')}))+back()
   break
 case 'plan':
   say('医保负责人　·　窗口会商','先定今天走哪条通道。王姐四十四分要给陈晓雨回电话。','counter')
   ask('交班前，只够核实一条通道。')
   body=(s.old?entry('李工补充','七天前也有过类似反映，原因仍待核实。'):'')+button('复验独立受理通道',commit('three'),'17:48 出结果。通过后三件都能接，陈晓雨已进检查室。')+button('暂停全部线上办理',commit('hold'),'三件保留提交时间，转复核。')+(s.reserve?button('申请人工应急席位',commit('one'),'17:43 核准。今天只接陈建国的急件。'):'')+back()
   break
 case 'lab':
   time='17:50'
   say('李工　·　技术验收室','复测的时候，老周只收到了自己的记录。两项防护验收通过，上线审批还没签。','lab')
   ask('现在能告诉大家恢复查询了吗？')
   body=(s.plan==='three'?entry('17:48　独立通道复验通过','三件均可接收。是否已经受理，仍要逐件核实。'):'')+entry('王姐　·　17:44 回电',s.plan==='three'?'“材料在。复验还得等四分钟。我发短信给你，检查后我们再联系。”':s.plan==='one'?'“医保岗核准了。检查后拿回执去联络席核实。”':'“今天暂缓发号。材料和原提交时间留好了，窗口会回电。”')+wrong('可以，刚才已经复测通过。','复测和正式上线是两步，审批记录还空着。')+button('等审批。接通医院联络席，核对备案进度。','hospital')
   break
 case 'hospital':
   time='17:55'
   say('陈晓雨　·　医院联络席',s.plan==='hold'?'爸，交过的材料还在。你先安心检查，窗口来电话我接。':'爸，受理单我替你收着。能报多少，还得等医保审核。','clinic')
   ask('父亲把凭条折好，忽然想起一个人。','“刚才给你让位置的那位师傅呢？他赶上了吗？”')
   body=paper('经办岗核对结果',s.plan==='hold'?'原提交时间已保留，线下复核已登记，顺序待核。':'身份和材料核对完成，已发受理号，备案顺序已保留。')+carry('回到政务大厅',()=>{s.phase=3;show('return')})
   break
 case 'return':
   say('王姐　·　交班以后',s.helped?'赵师傅赶上了班车。他说，下班会等我的电话。':'赵师傅上夜班去了。桌上这张纸，是他临走托我转交的。','counter')
   ask(s.helped?'那张请假条，他没用上。':'工位上留下一张折过的纸条。')
   body=(s.helped?entry('已约回电',follow()):paper('赵师傅的字条','“我怕第二页又漏了。明早八点半我下班，能不能先给我打个电话？要是还得去，我好找人换班。”'))+entry('吴阿姨',s.read?'王姐已当面念过通知。她走到门口，又回头看了看查询机。':'“我没敢再问。那条短信，是不是叫我明早还得来？”')+go(!s.helped?'登记回电，跟进还没说清的事':!s.read?'请王姐念清短信，约定回告':'核对明早的交班簿','replyWu')
   break
 case 'replyWu':
   say('吴阿姨','那天我看姑娘忙得连水都没顾上喝，能查了就给了个满意。早知道……我是不是该再多说两句？','wu')
   ask('吴阿姨停在门口，等你回答。')
   body=entry('七天前的窗口反馈','吴阿姨向窗口说过，查自己的时候多出一条陌生人的记录。')+wrong('您那天要是坚持一下就好了。','她已经反馈过现象。接下来谁有条件查证、转交和追踪？')+button('您已经告诉我们了。谢谢您，接下来该我们查了。','late')+wrong('您都给了满意，肯定没事。','此处评价的是服务体验。谁确认过异常的原因？')
   break
 case 'late':
   say('王姐',s.read?'吴阿姨已经听明白了，七天前那张单子，咱们也再看一眼。':'我给吴阿姨念过短信了。这是她上星期留下的那张单子。','book')
   ask(s.old?'李工已经收到那份旧记录。':'那张单子已经办结了。')
   body=history()+entry('明早八点半','王姐核对办理进度后给赵师傅回电。'+(s.helped?'他离开前已知道两页都收到了。':'还得核实两页是否收齐。'))+(s.old?carry('收好交班簿','run'):button('补交技术核查申请',()=>{s.old='late';show('run')})+button('保留现状，准备离开','run'))
   break
 case 'run':
   say('大厅出口','“小同志，等一下！”','run')
   ask('身后传来一阵脚步声。')
   if(!display)body=go('回头看','zhouEnd')
   break
 case 'zhouEnd':
   say('老周','我走到门口又回来了。我老伴问我，今天我能看到别人，那以前有没有人看过我的？','end')
   ask('你能确认到哪一步？')
   body=entry('当班核查','已查明的是周明这一次查询。七天前有相似反馈，缺少技术结论。')+wrong('上周也发生过，您的记录肯定被看过。','有相似反馈，能推出被看见的就是老周的记录吗？')+button('这次您多收到一条。您的信息有没有被别人看到，还要核实。我会跟进回告。','chen')+wrong('修复已经通过，以前也没有问题。','现在的复测能证明过去发生过什么吗？')
   break
 case 'chen':
   say('老周','还有一件事。刚才我手机上多出来的那个人……他知道自己的信息被我看见了吗？','end')
   ask('陈建国还有一件事需要跟进。')
   body=paper('交接记录','家属已收到备案进度。个人信息事件已上报，通知评估结果还未回填。')+wrong('告诉老周对方的姓名和备案结果。','老周没有代查授权。怎样答复才能保护另一个人的信息？')+wrong('家属已收到备案消息，这就算通知过了。','那次答复针对办理进度。谁收到了关于信息风险和保护措施的说明？')+button('不透露他人情况。请负责人跟进事件通知，回填处置结果。','summary')
   break
 case 'summary':
   say('交班以后',s.helped?'赵师傅那句“我不着急”，你现在听来，跟第一次有什么不同？':'你想起了赵师傅说过的那句“我不着急”。如果当时再多问一句呢？','wide')
   ask('要是再早十分钟……','如果你负责明天的交班，哪一件事必须有人接手？你怎么知道它真的办完了？')
   body=entry('陈建国　·　'+plans[s.plan],(s.plan==='hold'?'登记复核，未发号。':'取得受理号，等待医保审核。')+'个人信息事件已交负责人评估报告和通知义务。')+entry('赵师傅',follow())+entry('吴阿姨', (s.read?'交班前已约电话回告。':'到交班后才听清短信。')+(s.old===true?'会商前已转技术岗。':s.old?'交班时补交了技术核查申请。':'历史反馈仍缺技术跟进。'))+entry('老周','值班岗核查后回告。是否有人看过他的记录仍未知。')
   if(previous)body+=paper('与上轮对照',previous.plan===s.plan?(previous.helped===s.helped?'同一条办理通道。再比较吴阿姨什么时候听到了答复。':s.helped?'通道没变。这一回，赵师傅上班前就问清了收件情况。':'通道没变。这一回，赵师傅带着疑问离开了。'):'两次办理通道不同。哪些变化来自通道，哪些来自你问过的话？')
   body+='<textarea aria-label="我的反思" placeholder="下次我会先问……因为……" maxlength="280">'+esc(s.thought)+'</textarea>'+go('回到会商前，换个做法',()=>{previous=structuredClone(s);state={...fresh(),phase:1,thought:s.thought};rerun=true;home()})+link('查看本轮值班记录',()=>$('#book').click())
   break
 }
 function visitPoint(n){show(n==='zhou'?'look':n)}
 $('#tags').innerHTML=display?tagList.map(n=>'<button class="tag '+(n==='zhou'?'first':'')+'" data-act="'+n+'">'+labels[n]+'</button>').join(''):''
 for(const n of tagList)actions[n]=()=>visitPoint(n)
 const stamp=time||['17:30','17:40','17:50','18:00'][s.phase]
 $('#time').textContent=stamp
 $('#place').textContent=view==='clinic'?'医院联络席 · 连线':view==='lab'?'技术值班室':'政务服务大厅'
 $('#who').textContent=who;$('#voice').textContent=voice
 $('.caption').classList.remove('changing');void $('#voice').offsetWidth;$('.caption').classList.add('changing')
 $('nav').innerHTML=steps.map((name,i)=>i===s.phase?'<b aria-current="step">'+name+'</b>':'<span>'+name+'</span>').join('<i></i>')
 const opening=id==='intro'||id==='start'
 $('main').classList.toggle('opening',opening)
 $('#book').hidden=opening
 $('article').hidden=opening
 $('#cue').innerHTML=opening?body:''
 root.innerHTML=opening?'':'<div class="eyebrow">'+(rerun?'再次当班　':'')+steps[s.phase]+'</div><h1>'+title+'</h1>'+(lead?'<p class="lead">'+lead+'</p>':'')+'<div class="actions">'+body+'<div class="advice" role="status"></div></div>'
 if($('textarea'))$('textarea').oninput=e=>s.thought=e.target.value
 root.classList.remove('fade');void root.offsetWidth;root.classList.add('fade')
 $('article').scrollTop=0
 const active=opening?$('#scene'):$('article')
 active.focus({preventScroll:true})
 display?.({view,key,tags:[...document.querySelectorAll('.tag')],late:s.phase===3,time:stamp,plan:s.plan,arrive:()=>{if(key==='run'&&!dlg.open)show('zhouEnd')}})
}
show('intro')
