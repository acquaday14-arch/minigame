const SHEET_NAME = "Records";
const MAX_TEXT = 200;

function setupTeacherRecords() {
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  if(!ss)throw new Error("Open this script from the target Google Sheet, then run setupTeacherRecords again.");
  PropertiesService.getScriptProperties().setProperty("SPREADSHEET_ID",ss.getId());
  setupSheet_(ss);
  return "Teacher Records is ready.";
}
function doGet(){return json_({ok:true,service:"teacher-records",message:"Teacher Records endpoint is online.",checklistSchema:1});}
function doPost(e){
  const lock=LockService.getScriptLock();
  try{
    lock.waitLock(10000);
    const payload=parsePayload_(e);validatePayload_(payload);
    const details=payload.checklist===undefined?null:normalizeChecklist_(payload.checklist);
    const detailsJson=details?JSON.stringify(details):"";
    const spreadsheetId=PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
    if(!spreadsheetId)throw new Error("SPREADSHEET_ID is not configured. Run setupTeacherRecords() once.");
    const ss=SpreadsheetApp.openById(spreadsheetId);
    let sheet=ss.getSheetByName(SHEET_NAME);
    if(!sheet){setupSheet_(ss);sheet=ss.getSheetByName(SHEET_NAME);}
    const score=toNumber_(payload.score),total=toNumber_(payload.total),percent=total>0?Math.round(score/total*100):0;
    if(details&&(details.activities.length!==total||details.activities.filter(r=>r.done).length!==score))throw new Error("Checklist counts do not match score and total.");
    const attemptId=clean_(payload.attemptId||"");
    if(details&&!attemptId)throw new Error("A checklist requires an Attempt ID.");
    const lastRow=sheet.getLastRow();
    if(attemptId&&lastRow>1){
      const hit=sheet.getRange(2,10,lastRow-1,1).createTextFinder(attemptId).useRegularExpression(false).matchCase(true).matchEntireCell(true).findNext();
      if(hit){
        const row=sheet.getRange(hit.getRow(),2,1,5).getValues()[0];
        if(String(row[0])!==clean_(payload.studentName)||String(row[2])!==clean_(payload.gameTitle)||Number(row[3])!==score||Number(row[4])!==total)return json_({ok:false,error:"Attempt ID conflict"});
        if(details){
          const col=checklistColumn_(sheet),cell=sheet.getRange(hit.getRow(),col),existing=String(cell.getValue()||"");
          if(existing&&existing!==detailsJson)return json_({ok:false,error:"Checklist data conflict"});
          if(!existing)cell.setValue(detailsJson);
          SpreadsheetApp.flush();
        }
        return json_({ok:true,attemptId,duplicate:true,checklistSaved:!!details});
      }
    }
    const col=details?checklistColumn_(sheet):0;
    sheet.appendRow([new Date(),clean_(payload.studentName),clean_(payload.classCode||""),clean_(payload.gameTitle),score,total,percent,toNumber_(payload.durationSeconds||0),clean_(payload.completedAt||""),attemptId,clean_(payload.gameUrl||"")]);
    if(details)sheet.getRange(sheet.getLastRow(),col).setValue(detailsJson);
    SpreadsheetApp.flush();
    return json_({ok:true,attemptId,duplicate:false,checklistSaved:!!details});
  }catch(err){console.error(err);return json_({ok:false,error:String(err&&err.message?err.message:err)});}
  finally{try{lock.releaseLock();}catch(_){}}
}
function checklistColumn_(sheet){
  const headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0].map(String);
  const i=headers.indexOf("Checklist JSON");if(i>=0)return i+1;
  const col=Math.max(12,sheet.getLastColumn()+1);sheet.getRange(1,col).setValue("Checklist JSON");return col;
}
function normalizeChecklist_(input){
  if(!input||input.version!==1||!/^\d{4}-\d{2}-\d{2}$/.test(input.date||"")||!Array.isArray(input.activities)||input.activities.length<1||input.activities.length>40)throw new Error("Invalid checklist.");
  const periods=["Morning","Noon","Afternoon","Evening"],time=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  const activities=input.activities.map(r=>{
    if(!r||!periods.includes(r.period)||typeof r.activity!=="string"||!r.activity.trim()||r.activity.length>100||typeof r.done!=="boolean")throw new Error("Invalid checklist activity.");
    const from=String(r.from||""),to=String(r.to||"");
    if((from&&!time.test(from))||(to&&!time.test(to))||(r.done&&(!from||!to)))throw new Error("Invalid checklist times.");
    return {period:r.period,activity:r.activity.trim(),from,to,done:r.done};
  });
  const result={version:1,date:input.date,activities};
  if(JSON.stringify(result).length>20000)throw new Error("Checklist is too large.");
  return result;
}
function setupSheet_(ss){
  let sheet=ss.getSheetByName(SHEET_NAME);if(!sheet)sheet=ss.insertSheet(SHEET_NAME);
  const headers=["Submitted At","Student Name","Class / Code","Game","Score","Total","Percent","Duration (sec)","Completed At (client)","Attempt ID","Game URL"];
  sheet.getRange(1,1,1,headers.length).setValues([headers]);sheet.setFrozenRows(1);sheet.getRange("A:A").setNumberFormat("yyyy-mm-dd hh:mm:ss");
}
function parsePayload_(e){if(!e||!e.postData||!e.postData.contents)throw new Error("Missing POST body.");try{return JSON.parse(e.postData.contents);}catch(_){return e.parameter||{};}}
function validatePayload_(p){
  if(!p)throw new Error("Missing payload.");
  if(!String(p.studentName||"").trim())throw new Error("studentName is required.");
  if(!String(p.gameTitle||"").trim())throw new Error("gameTitle is required.");
  const score=toNumber_(p.score),total=toNumber_(p.total);
  if(total<=0)throw new Error("total must be greater than 0.");
  if(score<0||score>total)throw new Error("score must be between 0 and total.");
}
function clean_(value){return String(value==null?"":value).replace(/[\r\n\t]+/g," ").trim().slice(0,MAX_TEXT).replace(/^=/,"'=");}
function toNumber_(value){const n=Number(value);return Number.isFinite(n)?n:0;}
function json_(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);}
