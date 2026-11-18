'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sum = (a,f) => a.reduce((t,r)=>t+f(r),0);
const group = (a,f) => Object.groupBy(a,f);
const index = (a,k) => new Map(a.map(r=>[r[k],r]));
const money = n => '₦'+Math.round(n).toLocaleString('en-NG');
const pct = n => Number.isFinite(n)?(n*100).toFixed(1)+'%':'—';
const num = n => n==null || String(n).trim()==='' ? NaN : Number(String(n).replace(/[₦,%]/g,'').trim());
const avg = a => a.length?sum(a,x=>x)/a.length:NaN;
const pages = ['Executive overview','Customers & products','Operations & inventory','Data preparation','Model & measures','Report blueprint','Project tracker','Portfolio case study'];
const descriptions = ['Track realized revenue, margin, store targets and the monthly outlook.','Explore purchase behavior, category mix and approved returns.','Review the latest stock position, shipping delays and supplier lead times.','Turn messy workbook records into traceable reporting tables.','Define fact grains, filter paths and reusable DAX measures.','Build the three connected pages and test their interactions in Power BI.','Track your build and save decisions as you work.','Present the business problem, analysis and recommendations to recruiters.'];
const keys = ['year','region','store','channel','category'];
const filter = Object.fromEntries(keys.map(k=>[k,'']));
let page=0,raw,sales,quality,stores,products,customers,filtered=[],monthly=[],details=[];
let state={checks:{},notes:'',status:'In progress',draft:''};
try{state={...state,...JSON.parse(localStorage.getItem('retailpulse-v1')||'{}')}}catch{}
function save(){try{localStorage.setItem('retailpulse-v1',JSON.stringify(state));return true}catch{return false}}
function date(value){
  const str=String(value??'').trim();
  let y,m,d,parts;
  if((parts=str.match(/^(\d{4})-(\d{2})-(\d{2})(?: 00:00:00)?$/))) [,y,m,d]=parts;
  else if((parts=str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/))) [,d,m,y]=parts;
  else if((parts=str.match(/^(\d{2})-(\d{2})-(\d{4})$/))) [,m,d,y]=parts;
  else if((parts=str.match(/^(\d{1,2}) ([a-z]{3}) (\d{4})$/i))){
    [,d,m,y]=parts;m='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m.toLowerCase())+1;
  }else return '';
  const result=new Date(Date.UTC(+y,+m-1,+d));
  return result.getUTCDate()===+d&&result.getUTCMonth()+1===+m?result.toISOString().slice(0,10):'';
}
const channel=x=>({'instore':'In-Store','mobileapp':'Mobile App','marketplace':'Marketplace','online':'Online'}[String(x).toLowerCase().replace(/[\s-]/g,'')]||'Unknown');
function prepare(){
  stores=index(raw.Raw_Stores,'StoreID');products=index(raw.Raw_Products,'ProductID');customers=index(raw.Raw_Customers,'CustomerID');
  const seen=new Set();
  quality={Duplicates:0,'Invalid dates':0,'Invalid quantities':0,'Missing or invalid prices':0,'Invalid discounts':0,'Unknown products':0,'Unknown customers':0,'Unknown stores':0,'Non-completed valid orders':0};
  sales=[];
  for(const r of raw.Raw_Sales){
    if(seen.has(r.OrderID)){quality.Duplicates++;continue}
    seen.add(r.OrderID);
    const day=date(r.OrderDate),qty=num(r.Quantity),price=num(r.UnitPrice_NGN),discount=num(r.DiscountPct);
    const product=products.get(r.ProductID),store=stores.get(r.StoreID),customer=customers.get(r.CustomerID);
    if(!product)quality['Unknown products']++;
    if(!customer)quality['Unknown customers']++;
    if(!store)quality['Unknown stores']++;
    if(!day)quality['Invalid dates']++;
    if(!Number.isInteger(qty)||qty<=0)quality['Invalid quantities']++;
    if(!(price>0))quality['Missing or invalid prices']++;
    if(!(discount>=0&&discount<=100))quality['Invalid discounts']++;
    if(!day||!Number.isInteger(qty)||qty<=0||!(price>0)||!(discount>=0&&discount<=100))continue;
    if(String(r.OrderStatus).trim().toLowerCase()!=='completed'){quality['Non-completed valid orders']++;continue}
    const revenue=qty*price*(1-discount/100),cost=num(product?.UnitCost_NGN);
    sales.push({...r,day,month:day.slice(0,7),qty,price,discount,channel:channel(r.Channel),category:product?.Category||'Unknown',region:store?.Region||'Unknown',city:store?.City||'Unknown',customer:customer?.CustomerID||'',revenue,profit:Number.isFinite(cost)?revenue-qty*cost:null});
  }
}
const card=(name,body,cls='')=>'<article class="card '+cls+'"><h2>'+esc(name)+'</h2>'+body+'</article>';
const muted=s=>'<p class="muted">'+esc(s)+'</p>';
const kpi=(label,value,sub='')=>'<article class="card"><span class="muted">'+esc(label)+'</span><strong class="metric">'+esc(value)+'</strong>'+muted(sub)+'</article>';
const grid=(body,cls='')=>'<div class="grid '+cls+'">'+body+'</div>';
function table(head,rows){
 return rows.length?'<div class="scroll"><table><thead><tr>'+head.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':muted('No records match this view.');
}
function detail(title,body){const i=details.push({title,body})-1;return 'data-detail="'+i+'"'}
function ranked(list){
 const max=Math.max(1,...list.map(x=>x[1]));
 return list.length?'<div class="rank">'+list.map(([label,val,body])=>'<button '+detail(label,body)+'><span>'+esc(label)+'</span><strong>'+esc(money(val))+'</strong><i style="width:'+Math.max(0,val/max*100)+'%"></i></button>').join('')+'</div>':muted('No matching revenue.');
}
const rank = (rows,fn) => Object.entries(group(rows,fn)).map(([k,v])=>[k,sum(v,r=>r.revenue),v]).sort((a,b)=>b[1]-a[1]);
const aggregate=(label,rows)=>rank(rows,r=>r[label]).map(([k,v,a])=>[k,v,table(['Order','Date','SKU','Revenue'],a.slice(0,18).map(r=>[r.OrderID,r.day,r.ProductID,money(r.revenue)]))+muted(a.length+' completed orders. Showing up to 18.')]);
function matches(storeId){return (!filter.store||filter.store===storeId)&&(!filter.region||filter.region===(stores.get(storeId)?.Region||'Unknown'))}
function periods(){
 const months=[...new Set(raw.Raw_Targets.map(r=>r.YearMonth))].sort().filter(m=>!filter.year||m.startsWith(filter.year));
 const selected=group(filtered,r=>r.month);
 return months.map(m=>{
   const chosen=selected[m]||[];
   const target=filter.channel||filter.category?null:sum(raw.Raw_Targets.filter(r=>r.YearMonth===m&&matches(r.StoreID)),r=>num(r.RevenueTarget_NGN));
   return {m,actual:sum(chosen,r=>r.revenue),target,orders:chosen.length};
 });
}
function executive(){
 const revenue=sum(filtered,r=>r.revenue),profit=sum(filtered,r=>r.profit??0),covered=sum(filtered.filter(r=>r.profit!==null),r=>r.revenue);
 monthly=periods();
 const totalTarget=sum(monthly,r=>r.target??0);
 const series=monthly.map(r=>r.actual);
 const max=Math.max(1,...series);
 const rows=monthly.map((r,i)=>{
   const base=series.slice(Math.max(0,i-6),i);
   const mean=avg(base),sd=Math.sqrt(avg(base.map(v=>(v-mean)**2)));
   return {...r,flag:base.length>=6&&sd>0&&Math.abs(r.actual-mean)>2*sd};
 });
 const last=series.slice(-3),forecast=last.length===3?avg(last):NaN;
 const holdout=series.slice(-3),train=series.slice(-6,-3),testEstimate=avg(train);
 const wape=sum(holdout,x=>x)>0&&train.length===3?sum(holdout,x=>Math.abs(x-testEstimate))/sum(holdout,x=>x):NaN;
 const nextMonth=new Date((monthly.at(-1)?.m||'2025-12')+'-01T00:00:00Z');nextMonth.setUTCMonth(nextMonth.getUTCMonth()+1);
 const previousYear=filter.year?String(Number(filter.year)-1):'2024';
 const yoyYear=filter.year||'2025';
 const scope=sales.filter(r=>matches(r.StoreID)&&(!filter.channel||r.channel===filter.channel)&&(!filter.category||r.category===filter.category));
 const previous=sum(scope.filter(r=>r.day.startsWith(previousYear)),r=>r.revenue);
 const current=sum(scope.filter(r=>r.day.startsWith(yoyYear)),r=>r.revenue);
 return grid(kpi('Realized revenue',money(revenue),'Completed orders, after discounts')+kpi('Gross profit',money(profit),pct(profit/covered)+' margin on costed orders')+kpi('Completed orders',filtered.length.toLocaleString(),'Average order '+(filtered.length?money(revenue/filtered.length):'—'))+kpi('Target attainment',pct(revenue/totalTarget),totalTarget?money(revenue-totalTarget)+' vs target':'Requires store/month scope'),'kpis')+
 grid(card('Monthly revenue',muted('Select a bar for its actual, target and variance. Amber flags mark deviations above 2 standard deviations from the prior six months.')+
 '<div class="bars">'+rows.map(r=>'<button class="'+(r.flag?'flag':'')+'" style="height:'+Math.max(2,r.actual/max*95)+'%" '+detail(r.m,table(['Actual','Target','Variance','Orders'],[[money(r.actual),r.target===null?'—':money(r.target),r.target===null?'—':money(r.actual-r.target),r.orders]]))+' title="'+esc(r.m+' '+money(r.actual))+'" aria-label="'+esc(r.m+' '+money(r.actual))+'"></button>').join('')+'</div><div class="axis muted"><span>'+esc(monthly[0]?.m)+'</span><span>'+esc(monthly.at(-1)?.m)+'</span></div>')+
 card('Outlook & exception review',table(['Indicator','Value'],[['3-month baseline · '+nextMonth.toISOString().slice(0,7),Number.isFinite(forecast)?money(forecast):'—'],['Holdout WAPE',pct(wape)],['Revenue YoY · '+yoyYear,pct(previous>0?current/previous-1:NaN)],['Flagged months',rows.filter(r=>r.flag).map(r=>r.m).join(', ')||'None']])+muted('Forecast is a moving-average estimate. WAPE tests the final three months against a baseline trained on the preceding three.')))+
 grid(card('Revenue by region',ranked(rank(filtered,r=>r.region).map(([k,v,a])=>[k,v,ranked(aggregate('StoreID',a))])))+
 card('Revenue by city',ranked(aggregate('city',filtered).slice(0,8))+muted('City labels are workbook values. Verify city/region assignments before geocoding.')))+
 card('Actual versus target by month',table(['Month','Actual','Target','Variance','Attainment'],monthly.map(r=>[r.m,money(r.actual),r.target===null?'—':money(r.target),r.target===null?'—':money(r.actual-r.target),pct(r.actual/r.target)]))+muted('Targets exist at store × month grain. Category and channel selections suppress the comparison.'));
}
function customerPage(){
 const known=filtered.filter(r=>r.customer);
 const buyers=Object.entries(group(known,r=>r.customer));
 const repeat=buyers.filter(([,v])=>v.length>1).length;
 const lookup=index(filtered,'OrderID');
 const approved=raw.Raw_Returns.filter(r=>lookup.has(r.OrderID)&&String(r.ReturnStatus).trim().toLowerCase()==='approved'&&num(r.ReturnQty)>0);
 const productRows=rank(filtered,r=>r.ProductID).slice(0,10);
 const cutoff=(filter.year||'2025')+'-12-31';
 const best=buyers.map(([id,v])=>[id,Math.round((Date.parse(cutoff)-Date.parse(v.map(r=>r.day).sort().at(-1)))/86400000),v.length,sum(v,r=>r.revenue)]).sort((a,b)=>b[3]-a[3]);
 return grid(kpi('Known customers',buyers.length,'Active completed-order buyers')+kpi('Repeat purchase',pct(repeat/buyers.length),repeat+' buyers with 2+ orders')+kpi('Approved return order rate',pct(new Set(approved.map(r=>r.OrderID)).size/filtered.length),'Return events tied to selected orders')+kpi('Unknown-customer orders',filtered.length-known.length,'Included in sales, excluded from RFM'),'kpis')+
 grid(card('Revenue by category',ranked(rank(filtered,r=>r.category).map(([k,v,a])=>[k,v,ranked(aggregate('ProductID',a))])))+
 card('Top products',ranked(productRows.map(([k,v,a])=>[(products.get(k)?.ProductName||k),v,table(['Order','Date','Revenue'],a.slice(0,12).map(r=>[r.OrderID,r.day,money(r.revenue)]))])))+
 card('Customer RFM',table(['Customer','Recency (days)','Frequency','Monetary'],best.slice(0,12).map(r=>[...r.slice(0,3),money(r[3])]))+muted('Recency uses '+cutoff+'. Frequency and spend respect the current filters.'))+
 card('Customer segments',ranked(rank(known,r=>customers.get(r.customer)?.Segment||'Unknown').map(([k,v,a])=>[k,v,table(['Segment orders','Known buyers'],[[a.length,new Set(a.map(r=>r.customer)).size]])]))));
}
function operations(){
 const inventory=raw.Raw_Inventory.filter(r=>matches(r.StoreID)&&(!filter.category||products.get(r.ProductID)?.Category===filter.category));
 const valid=inventory.filter(r=>num(r.StockOnHand)>=0);
 const reorder=valid.filter(r=>num(r.StockOnHand)<=num(products.get(r.ProductID)?.ReorderPoint)).sort((a,b)=>num(a.StockOnHand)-num(b.StockOnHand));
 const orders=index(filtered,'OrderID'), ship=raw.Raw_Fulfillment.filter(r=>orders.has(r.OrderID));
 const closed=ship.filter(r=>['Delivered','Delayed'].includes(r.DeliveryStatus));
 const dated=ship.filter(r=>date(r.ShipDate)&&date(r.ShipDate)>=orders.get(r.OrderID).day);
 return grid(kpi('Inventory value',money(sum(valid.filter(r=>num(r.UnitCost_NGN)>=0),r=>num(r.StockOnHand)*num(r.UnitCost_NGN))),'31 Dec 2025 snapshot')+
 kpi('At or below reorder point',reorder.length,'Store × SKU combinations')+
 kpi('Reported delay rate',pct(closed.filter(r=>r.DeliveryStatus==='Delayed').length/closed.length),'Delayed / (delivered + delayed)')+
 kpi('Invalid stock counts',inventory.length-valid.length,'Excluded from stock metrics'),'kpis')+
 grid(card('Reorder queue',table(['Store','Product','On hand','Reorder point','Suggested qty'],reorder.slice(0,25).map(r=>[r.StoreID,r.ProductID,r.StockOnHand,products.get(r.ProductID)?.ReorderPoint,r.ReorderQty]))+muted('Showing up to 25 SKUs. Stock ignores the year and channel slicers because it is a single snapshot.'))+
 card('Shipping performance',table(['Metric','Value'],[['Selected shipment records',ship.length],['Valid ship dates',dated.length],['Mean order-to-ship days',dated.length?avg(dated.map(r=>(Date.parse(date(r.ShipDate))-Date.parse(orders.get(r.OrderID).day))/86400000)).toFixed(1):'—']])+muted('Order-to-ship elapsed time is measurable. Delivery SLA needs an actual delivery timestamp.'))+
 card('Supplier lead times',table(['Supplier','Country','Lead time (days)','Tier'],raw.Raw_Suppliers.filter(r=>!filter.category||raw.Raw_Products.some(p=>p.Category===filter.category&&p.SupplierID===r.SupplierID)).sort((a,b)=>b.LeadTimeDays-a.LeadTimeDays).map(r=>[r.SupplierName,r.Country,r.LeadTimeDays,r.SupplierTier]))+muted('Supplier master data, scoped by category.')));
}
const workbookName='RetailPulse_Messy_BI_Portfolio_Dataset.xlsx';
const tasks=['Import workbook and record raw row counts','Profile dates, prices, duplicates and orphan keys','Reconcile completed orders and realized sales in Excel','Create dimensions and validate one-to-many filters','Validate core DAX against Excel or SQL totals','Build Executive overview with target variance and forecast','Build Customers & products with RFM and return metrics','Build Operations & inventory with reorder flags','Test synced slicers, drill-through and tooltips','Capture report screenshots and document recommendations'];
const relationships=[
 ['DimDate[Date]','FactSales[OrderDate], FactInventory[SnapshotDate], FactReturns[ReturnDate], FactFulfillment[ShipDate]','Date roles are independent; expose order date separately where needed.'],
 ['DimMonth[YearMonth]','DimDate[YearMonth], FactTargets[YearMonth]','Use DimMonth for month and year comparisons.'],
 ['DimStore[StoreID]','FactSales, FactTargets, FactInventory, FactReturns, FactFulfillment','Use store attributes for region and city.'],
 ['DimProduct[ProductID]','FactSales, FactReturns, FactFulfillment, FactInventory','Use a dedicated Unknown dimension member.'],
 ['DimCustomer[CustomerID]','FactSales, FactReturns, FactFulfillment','Map blanks to Unknown; exclude Unknown from buyer metrics.'],
 ['DimChannel[Channel]','FactSales, FactReturns, FactFulfillment','Suppress target comparisons when a channel is selected.']
];
const dax=`// Create individually in your Power BI model after naming fields as shown.
Revenue = SUM(FactSales[Revenue_NGN])
Orders = DISTINCTCOUNT(FactSales[OrderID])
Average Order Value = DIVIDE([Revenue], [Orders])
Gross Profit = SUM(FactSales[GrossProfit_NGN])
Costed Revenue = CALCULATE([Revenue], FILTER(FactSales, NOT ISBLANK(FactSales[GrossProfit_NGN])))
Gross Margin = DIVIDE([Gross Profit], [Costed Revenue])
Revenue Target =
    IF(
        ISCROSSFILTERED(DimProduct) || ISCROSSFILTERED(DimChannel) ||
        ISCROSSFILTERED(DimCustomer) || ISFILTERED(DimDate),
        BLANK(),
        SUM(FactTargets[RevenueTarget_NGN])
    )
Target Variance = IF(NOT ISBLANK([Revenue Target]), [Revenue] - [Revenue Target])
Target Attainment = DIVIDE([Revenue], [Revenue Target])
Revenue Prior Year =
    VAR PriorDates = SAMEPERIODLASTYEAR(DimDate[Date])
    RETURN CALCULATE([Revenue], REMOVEFILTERS(DimMonth), PriorDates)
Revenue YoY = DIVIDE([Revenue] - [Revenue Prior Year], [Revenue Prior Year])
Known Buyers =
    CALCULATE(DISTINCTCOUNT(FactSales[CustomerID]), KEEPFILTERS(FactSales[CustomerID] <> "UNKNOWN"))
Repeat Buyers =
    COUNTROWS(FILTER(VALUES(FactSales[CustomerID]), FactSales[CustomerID] <> "UNKNOWN" && CALCULATE([Orders]) > 1))
Repeat Purchase % = DIVIDE([Repeat Buyers], [Known Buyers])
Inventory Value =
    SUMX(FILTER(FactInventory, NOT ISBLANK(FactInventory[StockOnHand]) && FactInventory[StockOnHand] >= 0), FactInventory[StockOnHand] * FactInventory[UnitCost_NGN])
Reorder Lines =
    COUNTROWS(FILTER(FactInventory, NOT ISBLANK(FactInventory[StockOnHand]) && FactInventory[StockOnHand] >= 0 && NOT ISBLANK(RELATED(DimProduct[ReorderPoint])) && FactInventory[StockOnHand] <= RELATED(DimProduct[ReorderPoint])))
`;
const powerQuery=`// Create a blank query named ParseRetailDate, then paste this function.
(value as any) as nullable date =>
let
    t = if value = null then "" else Text.Trim(Text.From(value, "en-GB")),
    first = try Date.FromText(t, [Format="yyyy-MM-dd", Culture="en-GB"]) otherwise null,
    fmt = if Text.Contains(t, "/") then "dd/MM/yyyy"
          else if Text.Contains(t, "-") then "MM-dd-yyyy" else "dd MMM yyyy",
    result = if Value.Is(value, type date) or Value.Is(value, type datetime)
             then Date.From(value)
             else if first <> null then first
             else try Date.FromText(t, [Format=fmt, Culture="en-GB"]) otherwise null
in
    result
`;
function setupPage(){
 return grid(card('Import the workbook',muted('In Power BI Desktop, use Get Data → Excel workbook. Select the Raw_ sheets and choose Transform Data. Keep raw staging queries with load disabled.')+'<div class="actions"><a class="download" download href="'+workbookName+'">↓ Messy workbook</a><button id="clean">↓ Clean sales CSV</button><button id="quality">↓ Quality audit CSV</button></div>')+
 card('Observed sales quality',table(['Check','Rows'],[['Raw sales rows',raw.Raw_Sales.length],...Object.entries(quality),['Accepted completed rows',sales.length]])+muted('Checks can overlap. Duplicate OrderID rows retain the first source occurrence.'))+
 card('Power Query steps','<ol><li>Add a source-row index and profile the full dataset. Keep an audit query for Orders with duplicate keys and compare conflicting rows before choosing survivors.</li><li>Apply the date parser. Use slash dates as day/month/year and hyphen dates with a trailing year as month-day-year.</li><li>Trim and map channel variants. Remove currency symbols from price, type numeric fields and divide percentage points by 100.</li><li>Quarantine invalid dates, nonpositive quantities, missing prices and discounts outside 0–100. Keep Pending and Cancelled records in staging.</li><li>Left-join product, store and customer lookups. Assign unknown keys to explicit members. Keep revenue for valid completed orders and leave profit blank when cost is missing.</li><li>Reconcile sales, returns, fulfillment, targets and inventory separately. Never expand monthly targets across order rows.</li></ol>')+
 card('Reusable date parser','<pre>'+esc(powerQuery)+'</pre><button id="mcode">↓ Power Query function</button>'));
}
function modeling(){
 return card('Star schema and relationships',table(['Dimension · one','Fact or dimension · many','Filter behavior'],relationships)+muted('Use active, single-direction relationships. Carry clean sales dimension keys into returns and fulfillment through an OrderID lookup in Power Query. Keep ReturnID as the return grain and validate fulfillment multiplicity before reporting distinct orders. The inventory key is StoreID + ProductID + SnapshotDate.'))+
 grid(card('Fact grains',table(['Fact','One row per'],[['Sales','Accepted completed OrderID'],['Returns','ReturnID'],['Fulfillment','Source shipment row'],['Targets','StoreID × YearMonth'],['Inventory','StoreID × ProductID × SnapshotDate']])+muted('Build a contiguous DimDate covering sales, return, ship and forecast dates. Mark it as the date table.'))+
 card('Reconciliation workflow',muted('Reuse your Power Pivot approach: check unique dimension keys, compare PivotTable sales totals to Power BI, and reconcile by month and store. In SQL, aggregate FactSales by YearMonth and StoreID before joining FactTargets. Compare row counts before and after joins.')))+
 card('DAX measure library','<button id="dax">↓ Download DAX</button><pre>'+esc(dax)+'</pre>');
}
function blueprint(){
 return grid(
 card('Executive overview','<ol><li>Place revenue, gross profit, order count and attainment cards above a monthly chart.</li><li>Use DimMonth on the axis and show actual versus target. Add city and region bars with store detail.</li><li>Build a separate continuous-date revenue line for the forecast. Compare the final three actual months with a simple holdout baseline and report WAPE.</li><li>Flag months outside ±2 standard deviations of the prior six. Check promotions, returns and data gaps before assigning a cause.</li></ol>')+
 card('Customers & products','<ol><li>Show known and repeat buyers, approved return order rate, categories and top products.</li><li>Compute RFM with an explicit reporting cutoff. For signup cohorts, group by signup month and report active buyers by months since signup.</li><li>For a sales-order cohort return rate, calculate approved returned orders intersected with the selected sales order IDs. Use a separate return-event date view for operations.</li></ol>')+
 card('Operations & inventory','<ol><li>Use the 31 Dec 2025 snapshot for inventory value, reorder alerts and stockout counts.</li><li>Report monthly fulfillment by evaluated order cohort alongside supplier lead times.</li><li>Review invalid stock and missing shipment dates. Obtain an actual delivery timestamp before publishing a delivery SLA metric.</li></ol>')+
 card('Slicers, drill-through and tooltips','<ol><li>Sync year/month, region, store, channel and category slicers across all three report pages. Disable month/channel interactions with the snapshot visuals.</li><li>Create hidden drill-through pages keyed by StoreID and ProductID. Keep all filters and add a Back button. Verify that a regional or category selection narrows its store or SKU visual before opening details.</li><li>Set a hidden page to Tooltip size, enable Tooltip, add revenue, orders, margin coverage and variance, and attach it to the relevant charts.</li><li>Validate blank states, Power BI mobile layout, filter reset, drill-through return and target suppression.</li></ol>'));
}
function tracker(){
 return grid(card('Build checklist','<label>Project status <select id="status">'+['Planned','In progress','In review','Portfolio ready'].map(x=>'<option '+(x===state.status?'selected':'')+'>'+x+'</option>').join('')+'</select></label><p id="completion"></p><progress id="progress" max="'+tasks.length+'"></progress>'+tasks.map((t,i)=>'<label class="check"><input type="checkbox" data-task="'+i+'" '+(state.checks[i]?'checked':'')+'> '+esc(t)+'</label>').join(''))+
 card('Project notes','<label for="notes">Cleaning decisions, tests and next steps</label><textarea id="notes">'+esc(state.notes)+'</textarea><p id="saveState" class="muted">Saved in this browser.</p><div class="actions"><button id="backup">↓ Export project backup</button><label class="download">Restore backup <input type="file" id="restore" accept=".json" hidden></label></div>'));
}
function findings(){
 const top=rank(filtered,r=>r.category)[0],region=rank(filtered,r=>r.region)[0];
 const months=periods(),targets=sum(months,r=>r.target??0),revenue=sum(filtered,r=>r.revenue);
 const misses=months.filter(r=>r.target!=null&&r.actual<r.target).length;
 return [
   top?top[0]+' leads category sales with '+money(top[1])+'.':'No category sales match the selected filters.',
   region?region[0]+' leads regional sales with '+money(region[1])+'.':'No regional sales match the selected filters.',
   targets?'Revenue achieved '+pct(revenue/targets)+' of target, with '+misses+' months below target.':'Target comparisons require a store and month compatible scope.'
 ];
}
function caseStudy(){
 return grid(card('RetailPulse | Retail intelligence case study',muted('Ogunkunle Goodness Feranmi · Data Analyst & Business Intelligence Analyst')+
 '<p>I built this workspace to turn a messy synthetic retail workbook into a three-page reporting experience for sales, customers and operations. It extends my Retail Business Performance Dashboard work with data quality checks, monthly targets, forecast evaluation and inventory analysis.</p>'+
 '<h3>Business questions</h3><ul><li>Which stores and categories drive sales, and where are targets missed?</li><li>Which customers return to buy again and which products generate approved returns?</li><li>Which store–SKU combinations need reorder review, and where are delays reported?</li></ul><h3>Findings from the current filters</h3><ul>'+findings().map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul><h3>Recommendations</h3><ul><li>Review missed targets by store and month, then distinguish volume, price and mix.</li><li>Compare high-selling products with approved returns and margin before increasing stock.</li><li>Reconcile invalid inventory counts and confirm supplier lead times before issuing orders.</li></ul>')+
 card('Portfolio publishing draft',muted('Add your validated Power BI screenshots, GitHub project link and decisions backed by the report. Export as Markdown for a README or portfolio case study.')+
 '<label for="draft">Your case study additions</label><textarea id="draft">'+esc(state.draft)+'</textarea><p id="saveState" class="muted">Saved in this browser.</p><div class="actions"><button id="case">↓ Case study Markdown</button><button id="template">↓ Reusable project template</button></div>'));
}
const sections=[executive,customerPage,operations,setupPage,modeling,blueprint,tracker,caseStudy];
function render(){
 details=[];
 $('eyebrow').textContent=page<3?'RETAIL INTELLIGENCE REPORT':'POWER BI BUILD WORKSPACE';
 $('title').textContent=pages[page];$('subtitle').textContent=descriptions[page];
 document.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-current',+b.dataset.page===page?'page':'false'));
 if(!raw)return;
 const options=[['2024','2025'],[...new Set(sales.map(r=>r.region))],[...stores.keys()],[...new Set(sales.map(r=>r.channel))],[...new Set(sales.map(r=>r.category))]];
 $('filters').innerHTML=(page<3||page===7)?'<div class="filters">'+keys.map((key,i)=>'<label>'+key[0].toUpperCase()+key.slice(1)+'<select data-filter="'+key+'"><option value="">All</option>'+options[i].sort().map(v=>'<option value="'+esc(v)+'" '+(v===filter[key]?'selected':'')+'>'+esc(key==='store'?(stores.get(v)?.StoreName||v):v)+'</option>').join('')+'</select></label>').join('')+'<button id="reset">Reset</button></div>':'';
 filtered=sales.filter(r=>(!filter.year||r.day.startsWith(filter.year))&&matches(r.StoreID)&&(!filter.channel||r.channel===filter.channel)&&(!filter.category||r.category===filter.category));
 $('content').innerHTML=sections[page]();
 updateProgress();
}
function updateProgress(){
 if(!$('progress'))return;
 const count=tasks.filter((_,i)=>state.checks[i]).length;
 $('progress').value=count;$('completion').textContent=count+' of '+tasks.length+' steps complete';
}
function download(name,content,type='text/plain'){
 const url=URL.createObjectURL(new Blob([content],{type}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function csv(name,rows){
 const safe=r=>{const s=String(r??'');return '"'+(/^[=+@-]/.test(s)&&!Number.isFinite(Number(s))?"'":"")+s.replaceAll('"','""')+'"'};
 download(name,'\ufeff'+rows.map(r=>r.map(safe).join(',')).join('\r\n'),'text/csv;charset=utf-8');
}
function salesCsv(rows,name){
 csv(name,[['OrderID','OrderDate','CustomerID','ProductID','StoreID','Channel','Quantity','UnitPrice_NGN','DiscountPct','Revenue_NGN','GrossProfit_NGN'],...rows.map(r=>[r.OrderID,r.day,r.customer||'UNKNOWN',products.has(r.ProductID)?r.ProductID:'UNKNOWN',stores.has(r.StoreID)?r.StoreID:'UNKNOWN',r.channel,r.qty,r.price,r.discount,Math.round(r.revenue*100)/100,r.profit===null?'':Math.round(r.profit*100)/100])]);
}
const viewButtons=(a,offset)=>a.map((label,i)=>'<button data-page="'+(i+offset)+'">'+esc(label)+'</button>').join('');
$('report').innerHTML=viewButtons(pages.slice(0,3),0);
$('build').innerHTML=viewButtons(pages.slice(3),3);
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b)return;
 if(b.dataset.page!==undefined){page=+b.dataset.page;render();return}
 if(b.dataset.detail!==undefined){
   const d=details[+b.dataset.detail];
   $('detailContent').innerHTML='<h2>'+esc(d.title)+'</h2>'+d.body;
   if(!$('detail').open)$('detail').showModal();
   return;
 }
 if(!raw)return;
 switch(b.id){
 case 'reset':keys.forEach(k=>filter[k]='');render();break;
 case 'clean':salesCsv(sales,'RetailPulse_Clean_Sales.csv');break;
 case 'quality':csv('RetailPulse_Quality_Audit.csv',[['Check','Rows'],['Raw sales rows',raw.Raw_Sales.length],...Object.entries(quality),['Accepted completed rows',sales.length]]);break;
 case 'dax':download('RetailPulse_Measures.dax',dax);break;
 case 'mcode':download('ParseRetailDate.pq',powerQuery);break;
 case 'backup':download('RetailPulse_Project_Backup.json',JSON.stringify(state,null,2),'application/json');break;
 case 'case':download('RetailPulse_Case_Study.md','# RetailPulse | Retail Intelligence\n\nOgunkunle Goodness Feranmi · Data Analyst & BI Analyst\n\n## Business problem\nBuild a connected retail report for sales, customers and operations using a synthetic Nigerian workbook.\n\n## Approach\nProfile raw data, quarantine invalid rows, model separate fact grains and reconcile against Excel or SQL.\n\n## Scope\n'+keys.map(k=>k+': '+(filter[k]||'All')).join(' | ')+'\n\n## Findings\n- '+findings().join('\n- ')+'\n\n## Recommendations\n- Review monthly shortfalls by store.\n- Compare high-volume SKUs with returns and margin.\n- Verify stock counts before issuing reorders.\n\n## Report screenshots and project link\n'+state.draft);break;
 case 'template':download('Retail_BI_Project_Template.md','# Retail BI project template\n\n## Business problem and decisions\n\n## Data sources and grain\n\n## Model relationships and validation totals\n\n## Report pages\n\n## Findings and recommendations\n\n## Screenshots and project link\n\n## Checklist\n'+tasks.map(t=>'- [ ] '+t).join('\n'));break;
 case 'export':
   if(page===0)csv('RetailPulse_Actual_vs_Target.csv',[['Month','Actual_NGN','Target_NGN','Variance_NGN','Orders'],...periods().map(r=>[r.m,r.actual,r.target,r.target===null?null:r.actual-r.target,r.orders])]);
   else if(page===2)csv('RetailPulse_Inventory_Snapshot.csv',[['StoreID','ProductID','StockOnHand','SafetyStock','ReorderQty','UnitCost_NGN','SnapshotDate'],...raw.Raw_Inventory.filter(r=>matches(r.StoreID)&&(!filter.category||products.get(r.ProductID)?.Category===filter.category)).map(r=>[r.StoreID,r.ProductID,r.StockOnHand,r.SafetyStock,r.ReorderQty,r.UnitCost_NGN,date(r.SnapshotDate)])]);
   else if(page===6)$('backup').click();
   else if(page===7)$('case').click();
   else if(page===3)$('quality').click();
   else if(page===4)$('dax').click();
   else if(page===5)download('RetailPulse_Report_Blueprint.txt',$('content').innerText);
   else salesCsv(filtered,'RetailPulse_Filtered_Sales.csv');
 }
});
function feedback(){const ok=save();if($('saveState'))$('saveState').textContent=ok?'Saved in this browser.':'Browser storage unavailable. Export a backup from Project tracker.'}
document.addEventListener('input',e=>{
 if(['notes','draft'].includes(e.target.id)){state[e.target.id]=e.target.value;feedback()}
});
document.addEventListener('change',async e=>{
 const el=e.target;if(el.dataset.filter){filter[el.dataset.filter]=el.value;const key=el.dataset.filter;render();document.querySelector('[data-filter="'+key+'"]').focus()}
 if(el.dataset.task!==undefined){state.checks[el.dataset.task]=el.checked;feedback();updateProgress()}
 if(el.id==='status'){state.status=el.value;feedback()}
 if(el.id==='restore'&&el.files[0]){
    try{
      const data=JSON.parse(await el.files[0].text());
      if(!data.checks||Array.isArray(data.checks)||typeof data.checks!=='object'||typeof data.notes!=='string'||typeof data.draft!=='string'||!['Planned','In progress','In review','Portfolio ready'].includes(data.status))throw Error();
      state={checks:Object.fromEntries(tasks.map((_,i)=>[i,data.checks[i]===true])),notes:data.notes,draft:data.draft,status:data.status};render();feedback();
    }catch{$('saveState').textContent='This file is not a valid RetailPulse backup.'}
 }
});
render();
fetch('workbook.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(data=>{raw=data;prepare();render()}).catch(error=>{console.error(error);$('content').textContent='The workbook preview could not load. Reload the page to retry.'});
