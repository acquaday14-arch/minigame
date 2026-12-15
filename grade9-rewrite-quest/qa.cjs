const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const html=fs.readFileSync(__dirname+'/index.html','utf8'),data=JSON.parse(html.match(/<script id="lessons" type="application\/json">([\s\S]*?)<\/script>/)[1]);
assert.equal(data.length,10);assert(data.every(q=>q.type==='rewrite'&&q.hint&&q.accepted.length));
const ctx={};vm.createContext(ctx);vm.runInContext(html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1],ctx);ctx.data=data;
vm.runInContext('let game=new RewriteAttempt(data);data.forEach((q,i)=>{if(!game.submit(i,q.target))throw Error("submission");if(!game.states[i].correct)throw Error("answer");if(game.submit(i,q.target))throw Error("duplicate");});if(game.score!==10||!game.complete)throw Error("score");',ctx);
assert(!html.includes('5 Multiple Choice'));assert(!html.includes('Xem lại 20'));assert(!html.includes('pos===19'));
console.log('PASS: 10 hinted rewrites, correct answers, completion and no duplicate scoring.');
