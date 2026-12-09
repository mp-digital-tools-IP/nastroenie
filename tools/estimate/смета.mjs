import fs from 'node:fs/promises';
import {Workbook,SpreadsheetFile} from '@oai/artifact-tool';
import assert from 'node:assert/strict';
import path from 'node:path';
const src=process.argv[2],tmp=process.cwd();
const D=JSON.parse(await fs.readFile(path.join(src,'data.json'),'utf8'));
const W=Workbook.create(), sheets={};
const names=['Бюджет','Смета','Сверка','Этапы','Предложения','Исполнители'];
for (const n of names) sheets[n]=W.worksheets.add(n);
const [sum,plan,notes,stages,bids,vendors]=names.map(n=>sheets[n]);
const end=D.rows.length+6,fmtMoney='#,##0.00;[Red](#,##0.00);0.00',fmtNum='General',fmtPct='0%',font='Helvetica Neue';
const col=i=>String.fromCharCode(i+65),rg=(s,r)=>s.getRange(r);
const val=(s,c,v)=>rg(s,c).values=[[v]],formula=(s,c,v)=>rg(s,c).formulas=[[v]],rangeVals=(s,r,v)=>rg(s,r).values=v;
function fontAt(s,r,o){Object.assign(rg(s,r).format.font,o)}
const styleHead=(s,r)=>{rg(s,r).format.fill='#F2F2F2';fontAt(s,r,{bold:true,color:'#14221C'});rg(s,r).format.wrapText=true;rg(s,r).format.rowHeight=30};
const editable=(s,r)=>{rg(s,r).format.fill='#FFF2CC';fontAt(s,r,{color:'#0000FF'})};
const validation=(s,r,values)=>{rg(s,r).dataValidation={rule:{type:'list',values}}};
const fmt=(s,r,n=fmtMoney)=>rg(s,r).setNumberFormat(n);
const merge=(s,r,v)=>{rg(s,r).merge();val(s,r.split(':')[0],v)};
const height=(s,r,h)=>{rg(s,r).format.rowHeight=h};
function sheet(s,title,subtitle,widths,last,head){
 const lastc=col(widths.length),r=rg(s,'A1:'+lastc+last);
 s.showGridLines=false;r.format.font={name:font,size:10,color:'#000000'};r.format.rowHeight=15;r.format.verticalAlignment='center';rg(s,'A1:A'+last).format.columnWidth=2.83203125;
 widths.forEach((v,i)=>{rg(s,col(i+1)+'1:'+col(i+1)+last).format.columnWidth=v});
 merge(s,'B2:'+lastc+'2',title);height(s,'B2',25);fontAt(s,'B2:'+lastc+'2',{bold:true,size:14,color:'#163D32'});
 rg(s,'B2:'+lastc+'2').format.borders={bottom:{style:'thin',color:'#21493E'}};
 merge(s,'B3:'+lastc+'3',s.name);fontAt(s,'B3:'+lastc+'3',{bold:true,size:11});height(s,'B3',19);
 merge(s,'B5:'+lastc+'5',subtitle);fontAt(s,'B5:'+lastc+'5',{italic:true,color:'#43584F'});height(s,'B5',23);
 if(head){rangeVals(s,'B6:'+lastc+'6',[head]);styleHead(s,'B6:'+lastc+'6');s.freezePanes.freezeRows(6)}
}
const layouts=['Открытая','Гостевая','Детская'],win=['Диагностика','Регулировка','Модернизация','Витраж','Все наружные','Все блоки'];
const codes={o:'Открытая',p:'За перегородкой',g:'Гостевая',n:'Детская',x:'По подтверждению',r:'Регулировка',m:'Модернизация',f:'Витраж и выше',a:'Все наружные и выше',i:'Все блоки'};
const cats=['Материалы и оборудование','Мебель и техника','Работы','Договоры','Услуги','Логистика'];
function group(g){return ['Материалы','Оборудование','Сантехника','Свет','Покрытия','Электрика'].includes(g)?cats[0]:['Мебель','Техника'].includes(g)?cats[1]:g}
const stageHeader=['Этап','Результат','Проверка','Статус','Исполнитель','Срок','Документ, замечание','Бюджет этапа, ₽'];
sheet(sum,'ЖК «Настроение»   /   Бюджет ремонта','Москва   ·   10 декабря 2026 г.   ·   Исходные данные из альбома от 30 июля 2024 г.   ·   Жёлтые ячейки можно менять.',[36,27,19,23,26],39);
sheet(plan,'Закупки и работы   /   205 позиций','Количество и цена меняются в G–K. Упаковка 0 означает точный объём. Сценарий выбирается в «Бюджете». Столбец L отключает строку, M показывает её участие.',[9,47,9,23,11,13,10,13,14,16,11,12,17,14,17,16],end,['Код','Позиция','Этап','Раздел','Ед.','Потребность','Запас','Ед. в уп.','Заказ, ед. / уп.','Цена ед. / уп., ₽','Считать','В итоге','Бюджет, ₽','Источник цены','Статус','Оплачено, ₽']);
sheet(notes,'Ведомость   /   Проверка до заказа','Страницы PDF указаны по файлу. Синие ссылки открывают карточку или прайс. Условные количества и стартовые цены сверить до оплаты.',[9,40,17,19,66,21,17,15,23],end,['Код','Изделие или работа','Лист PDF · поз.','Категория','Условия и расхождения','Вариант','Цена исходная, ₽','Основание','Ссылка на источник']);
sheet(stages,'Порядок работ   /   Приёмка по этапам','По одной отметке на проверку. Сумма этапа указана только в первой его строке. Шаг 00 запускается параллельно с обследованием. Отметки не заменяют акты.',[9,31,49,17,21,14,37,18],55,stageHeader);
sheet(bids,'Запрос цен   /   Три предложения на этап','Одинаковый объём для всех кандидатов. Для расчёта нужны все три суммы, включая подтверждённые нули. Итого не переносится в бюджет автоматически.',[9,29,8,24,17,17,18,18,19,35],54,['Этап','Раздел','№','Компания','Материалы, ₽','Работа, ₽','Доплаты, ₽','Итого, ₽','Сроки и оплата','Исключения и гарантия']);
sheet(vendors,'Кого пригласить   /   Первая подборка','Сайты с описанием услуг. Сроки и квалификацию подтвердите самостоятельно. Предложения не запрошены. Для заключения сначала уточните исполнителя у МЖИ.',[10,34,32,63,29],6+D.vendors.length,['Этап','Специализация','Исполнитель','Что запросить','Сайт или прайс']);
const data=D.rows.map(r=>[r.id,r.n,r.s,group(r.g),r.u,r.q,r.w/100,r.p,null,r.v,r.a==='x'?'Нет':'Да',null,null,null,'В списке',null]);
rangeVals(plan,'B7:Q'+end,data);
rangeVals(notes,'B7:J'+end,D.rows.map(r=>[r.id,r.n,r.d,r.g,r.t,codes[r.a]||'Все',r.v,r.b,r.ref?new URL(D.links[r.ref]).hostname.replace(/^www\./,''):'']));
function allowed(r,i){const l="'Бюджет'!$C$6",w="'Бюджет'!$C$7";return ({o:l+'="Открытая"',p:'OR('+l+'="Гостевая",'+l+'="Детская")',g:l+'="Гостевая"',n:l+'="Детская"',r:w+'="Регулировка"',m:w+'="Модернизация"',f:'OR('+w+'="Витраж",'+w+'="Все наружные",'+w+'="Все блоки")',a:'OR('+w+'="Все наружные",'+w+'="Все блоки")',i:w+'="Все блоки"'})[r.a]||''}
const formCol=(s,c,arr,first=7)=>{rg(s,c+first+':'+c+(arr.length+first-1)).formulas=arr.map(x=>[x])};
const derived=(column,fn)=>formCol(plan,column,D.rows.map((r,j)=>fn(r,j+7)));
derived('J',(_,i)=>'=IF(I'+i+'>0,ROUNDUP(ROUND(G'+i+'*(1+H'+i+')/I'+i+',9),0),G'+i+'*(1+H'+i+'))');
derived('M',(r,i)=>{const a=allowed(r,i);return '=IF('+(a?'AND(L'+i+'="Да",'+a+')':'L'+i+'="Да"')+',"Да","Нет")'});
derived('N',(_,i)=>'=IF(AND(M'+i+'="Да",K'+i+'<>""),ROUND(J'+i+'*K'+i+',2),"")');
derived('O',(_,i)=>{const find=n=>"VLOOKUP(B"+i+",'Сверка'!$B$7:$I$"+end+","+n+",FALSE)";return '=IF(K'+i+'="","Без цены",IF(OR('+find(8)+'="Без цены",K'+i+'<>'+find(7)+'),"Моя цена",'+find(8)+'))'});
for (const c of ['C','E'])rg(plan,c+'7:'+c+end).format.wrapText=true;
for (const c of ['C','D','E','F','G','J'])rg(notes,c+'7:'+c+end).format.wrapText=true;
height(plan,'B7:Q'+end,41);height(notes,'B7:J'+end,56);
for (const c of ['G','I','J'])fmt(plan,c+'7:'+c+end,fmtNum);fmt(plan,'H7:H'+end,fmtPct);
for (const c of ['K','N','Q'])fmt(plan,c+'7:'+c+end);fmt(notes,'H7:H'+end);
for(const c of ['G7:I','K7:L','P7:Q'])editable(plan,c+end);
validation(plan,'L7:L'+end,['Да','Нет']);validation(plan,'P7:P'+end,['В списке','Запрошена цена','Согласовано','Заказано','Получено','Принято']);
fontAt(notes,'J7:J'+end,{color:'#185784',underline:'single'});
const checkRows=[];D.steps.forEach(([id,n],i)=>{D.todos[i].forEach((t,j)=>checkRows.push([id,n,t,'К проверке',null,null,null,null]))});
const ce=checkRows.length+6;rangeVals(stages,'B7:I'+ce,checkRows);height(stages,'B7:I'+ce,46);rg(stages,'C7:D'+ce).format.wrapText=true;rg(stages,'H7:H'+ce).format.wrapText=true;
editable(stages,'E7:H'+ce);validation(stages,'E7:E'+ce,['К проверке','В работе','Принято','Замечания']);fmt(stages,'G7:G'+ce,'dd.mm.yyyy');fmt(stages,'I7:I'+ce);
for(let j=0;j<checkRows.length;j++){const i=j+7;if(!j||checkRows[j][0]!==checkRows[j-1][0])formula(stages,'I'+i,"=SUMIF('Смета'!$D$7:$D$"+end+",B"+i+",'Смета'!$N$7:$N$"+end+")")}
rangeVals(bids,'B7:K54',D.steps.flatMap(([id,n])=>[1,2,3].map(i=>[id,n,i,null,null,null,null,null,null,null])));
height(bids,'B7:K54',44);rg(bids,'C7:C54').format.wrapText=true;rg(bids,'J7:K54').format.wrapText=true;editable(bids,'E7:H54');editable(bids,'J7:K54');fmt(bids,'F7:I54');
formCol(bids,'I',Array.from({length:48},(_,j)=>'=IF(COUNT(F'+(j+7)+':H'+(j+7)+')=3,SUM(F'+(j+7)+':H'+(j+7)+'),"")'));
rangeVals(vendors,'B7:F'+(6+D.vendors.length),D.vendors.map(([id,n,k,t])=>[id,D.steps[+id][1],n,t,new URL(D.links[k]).hostname.replace(/^www\./,'')]));
rg(vendors,'C7:F25').format.wrapText=true;height(vendors,'B7:F25',47);fontAt(vendors,'F7:F25',{color:'#185784',underline:'single'});
const A=(c,v)=>val(sum,c,v),F=(c,v)=>formula(sum,c,v);
for (const [j,l,v,comment] of [[6,'Гостиная',layouts[0],'Перегородка заменяет основной диван укороченным.'],[7,'Остекление',win[0],'Диагностика есть в каждом варианте. Замена добавляется.'],[8,'Резерв на учтённые расходы',0.15,'Не покрывает автоматически работы без цены.']]){
 A('B'+j,l);A('C'+j,v);merge(sum,'D'+j+':F'+j,comment);height(sum,'B'+j,23)}
editable(sum,'C6:C8');validation(sum,'C6',layouts);validation(sum,'C7',win);fmt(sum,'C8',fmtPct);
for(const [i,n] of [[10,'01   /   Стоимость по выбранному варианту'],[23,'02   /   Как получены цены'],[32,'03   /   Что проверить перед оплатой']]){merge(sum,'B'+i+':F'+i,n);styleHead(sum,'B'+i+':F'+i);height(sum,'B'+i,21)}
rangeVals(sum,'B11:F11',[['Статья','Бюджет, ₽','Доля','Оплачено, ₽','Осталось, ₽']]);styleHead(sum,'B11:F11');height(sum,'B11',19);
const sr=c=>"'Смета'!$"+c+'$7:$'+c+'$'+end;
cats.forEach((g,j)=>{const i=12+j;A('B'+i,g);F('C'+i,'=SUMIF('+sr('E')+',B'+i+','+sr('N')+')');F('D'+i,'=IFERROR(C'+i+'/$C$18,"n.a.")');F('E'+i,'=SUMIF('+sr('E')+',B'+i+','+sr('Q')+')');F('F'+i,'=C'+i+'-E'+i)});
A('B18','Итого без резерва');for (const k of 'CDEF')F(k+'18','=SUM('+k+'12:'+k+'17)');
A('B19','Резерв');F('C19','=ROUND(C18*C8,2)');A('B20','Бюджет с резервом');F('C20','=SUM(C18:C19)');A('E20','Остаток с резервом');F('F20','=C20-E18');
A('B21','Строк без цены в варианте');F('C21','=COUNTIFS('+sr('M')+',"Да",'+sr('O')+',"Без цены")');merge(sum,'D21:F21','Найдите «Без цены» при «В итоге» = «Да» в смете.');
for (const i of [18,20]){rg(sum,'B'+i+':F'+i).format.fill=i===20?'#DEEBE5':'#F2F2F2';fontAt(sum,'B'+i+':F'+i,{bold:true});height(sum,'B'+i,22)}
height(sum,'B12:F17',18);height(sum,'B21',22);fontAt(sum,'B21:C21',{bold:true,color:'#8B4319'});
fmt(sum,'C12:C20');fmt(sum,'D12:D18',fmtPct);fmt(sum,'E12:F18');fmt(sum,'F20');
const sources=['Каталог','Аналог','От','Лимит','Моя цена'];
const info=['Карточка изделия. Остаток и условия нужно проверить.','Похожее изделие или иная комплектация.','Начальная ставка по прайсу. Просите состав цены.','Заложено для планирования. Замените предложением.','Изменённая цена из столбца K сметы.'];
sources.forEach((n,j)=>{const i=24+j;A('B'+i,n);F('C'+i,'=SUMIF('+sr('O')+',B'+i+','+sr('N')+')');merge(sum,'D'+i+':F'+i,info[j]);height(sum,'B'+i,18)});
A('B29','Контроль расхождения, ₽');F('C29','=ROUND(SUM(C24:C28)-C18,2)');merge(sum,'D29:F29','После сверки должно быть 0 ₽.');fmt(sum,'C24:C29');
A('B30','Принято проверок');F('C30',"=COUNTIF('Этапы'!$E$7:$E$"+ce+',"Принято")');A('D30','Всего');F('E30',"=COUNTA('Этапы'!$D$7:$D$"+ce+")");
const warnings=[
'До обследования закройте доступ к проёму. Несущая способность и усиление определяются после обследования, расчёта и оформления.',
'Без цены оставлены специальные исследования, усиление и работы на кромках, а также возможное восстановление тепловой границы кухни.',
'Окна сначала обследовать. Холодный профиль лоджии предусмотрен проектом дома. Цены вариантов включают отдельную диагностику.',
'Покрытия дают 128,83 м² при площади 124,90 м². У Thassos 6,60 или 9,53 м², в бюджете взято 9,53 м². Уточнить раскладку и метраж профиля.',
'Договоры объединяют изделия и возможный монтаж. Получите раздельную цену. Оплаты учитываются даже при отключении строки.',
'Справочник «Сверка» поясняет все 205 позиций. При правке количества отдельные нормы связанных работ проверяйте вручную.',
'При расчёте по коробкам закажите целое число упаковок. Отключите ненужные строки через столбец L. Серия, цвет и наличие требуют подтверждения.'
];
warnings.forEach((v,j)=>{const i=33+j;merge(sum,'B'+i+':F'+i,v);height(sum,'B'+i,30);rg(sum,'B'+i+':F'+i).format.wrapText=true});
console.log('Calculating',end,ce);
W.recalculate();
const get=(s,c)=>rg(s,c).values[0][0];
const check=(x,y,n)=>{console.log(n,x,y);assert.ok(typeof x==='number'&&Math.abs(x-y)<0.021,n+' failed')};
check(get(sum,'C18'),15596029.92,'База');check(get(sum,'C20'),17935434.41,'С резервом');check(get(sum,'C21'),4,'Без цены');check(get(sum,'C29'),0,'Контроль');
const vi=D.rows.findIndex(r=>r.id==='М48')+7;
A('C6','Гостевая');A('C7','Все наружные');W.recalculate();check(get(sum,'C18'),16519625.93,'Гостевая / фасад');
A('C6','Открытая');A('C7','Диагностика');val(plan,'K'+vi,8000);val(plan,'G'+vi,10);W.recalculate();check(get(plan,'N'+vi),40000,'Объём / цена');check(get(sum,'C18'),15244029.92,'Скорректированная стоимость');
val(plan,'K'+vi,7840);val(plan,'G'+vi,114.19);W.recalculate();check(get(sum,'C18'),15596029.92,'Итог');
const file=await SpreadsheetFile.exportXlsx(W);await file.save(path.join(tmp,'estimate.xlsx'));
for(const [s,n,r] of [[sum,'summary','B2:F30'],[plan,'budget','B2:Q13'],[notes,'notes','B2:J11'],[stages,'steps','B2:I11'],[bids,'bids','B2:K11'],[vendors,'vendors','B2:F11']]){
 const pic=await W.render({sheetName:s.name,range:r,scale:1,format:'png'});await fs.writeFile(path.join(tmp,'excel-'+n+'.png'),new Uint8Array(await pic.arrayBuffer()))}
console.log('Excel workbook saved, six previews rendered.');
