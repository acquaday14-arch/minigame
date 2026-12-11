const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const path=require('node:path').join(__dirname,'index.html');
assert(fs.existsSync(path),'The speaking duel game must exist');
const html=fs.readFileSync(path,'utf8');
const engine=html.match(/<script id="engine">([\s\S]*?)<\/script>/);
assert(engine,'Game must have a testable real scoring engine');
const ctx={Math};vm.createContext(ctx);vm.runInContext(engine[1],ctx);const Game=vm.runInContext('Duel',ctx);
const questions=JSON.parse(html.match(/<script id="lessons" type="application\/json">([\s\S]*?)<\/script>/)[1]);
assert.equal(questions.length,30);for(let p=0;p<2;p++)for(const tense of ['Present simple','Present continuous','Past simple'])assert.equal(questions.filter((q,i)=>i%2===p&&q.tense===tense).length,5);
const g=new Game(['Alex','Blair']);assert.equal(g.next(),false);assert.equal(g.judge(true),false);assert.equal(g.openGift(0),false);
function rate(game,correct){game.revealGuide();assert(game.judge(correct));}
function gift(game,id){const n=game.turn.deck.indexOf(id);assert(n>=0,id+' in deck');assert(game.openGift(n));}
rate(g,true);assert.equal(g.players[0].points,10);assert.equal(g.players[1].points,0);assert.equal(g.next(),false);gift(g,'bonus15');assert.equal(g.players[0].points,25);assert.equal(g.openGift(0),false);assert.equal(g.judge(true),false);assert.equal(g.players[0].correct,1);g.next();
rate(g,true);gift(g,'minus10');assert.equal(g.players[0].points,25);assert.equal(g.players[1].points,0,'Player 2 only receives their own penalty');g.next();
rate(g,true);gift(g,'shield');g.next();rate(g,false);assert.equal(g.openGift(0),false);g.next();rate(g,true);gift(g,'minus10');assert.equal(g.players[0].points,45,'Shield prevents the penalty');assert.equal(g.players[0].shield,false);g.next();rate(g,true);gift(g,'double');g.next();rate(g,false);g.next();rate(g,true);assert.equal(g.players[1].points,30,'Double rewards the next correct answer');gift(g,'bonus5');assert.equal(g.players[1].double,false);
const before=JSON.stringify(g.players);g.back();assert.equal(g.judge(true),false);assert.equal(g.openGift(0),false);g.next();assert.equal(JSON.stringify(g.players),before,'Back never repeats scoring or gifts');g.next();
while(g.pos<29){rate(g,g.pos%4!==0);if(g.turn.correct)gift(g,'minus5');assert(g.next());}rate(g,true);gift(g,'bonus5');assert(g.complete);assert.equal(g.judge(true),false);assert(g.players.every(p=>p.points>=0));assert.equal(g.turns.filter(t=>t.correct!==null).length,30);assert.equal(g.turns.filter((t,i)=>i%2===0).length,15);
const fresh=new Game(['Alex','Blair']);assert.equal(fresh.players[0].points,0);assert.equal(fresh.players[1].points,0);assert.equal(fresh.players[0].shield,false);assert.equal(fresh.players[1].double,false);assert(!fresh.complete);
assert(!html.includes('setInterval('));console.log('PASS: balanced 30 prompts; both player ledgers; gated teacher judgment; gifts only after correct; single gift; penalties; shields; double; no duplicate scoring on Back; completion; reset.');
