// Prints the engine's demonstration for a battery of cases: node scripts/engine-check.mjs
import { compute } from '../src/engine/index.js';
import { solve } from '../src/engine/antiderivative.js';
import * as S from '../src/engine/sym.js';
const cases = [
 ['arithmetic',{expr:'(3 + 4) × 12 ÷ 7'}],['arithmetic',{expr:'2^10 - 5!'}],['arithmetic',{expr:'1/3 + 1/4'}],['arithmetic',{expr:'√(16) + sin(π/2)'}],['arithmetic',{expr:'-3+5*2'}],['arithmetic',{expr:'5/0'}],['arithmetic',{expr:'ln(e) + log(100)'}],['arithmetic',{expr:'0.1+0.2'}],['arithmetic',{expr:'x+1'}],['arithmetic',{expr:'2*(3+'}],['arithmetic',{expr:'√(-4)'}],['arithmetic',{expr:'(3+2i)×(1−i)'}],['arithmetic',{expr:'e^(i×π)'}],['arithmetic',{expr:'(-8)^(1/3)'}],
 ['algebra',{expr:'x^2 - 5x + 6 = 0',var:'x'},'Solve'],['algebra',{expr:'2x+3=7'},'Solve'],['algebra',{expr:'x^2=2'},'Solve'],['algebra',{expr:'x^2+1=0'},'Solve'],['algebra',{expr:'x^2+2x+5=0'},'Solve'],['algebra',{expr:'x^3=1'},'Solve'],['algebra',{expr:'x^4+1=0'},'Solve'],['algebra',{expr:'(x+1)^3'},'Expand'],['algebra',{expr:'x^4-1'},'Factor'],['algebra',{expr:'(x^2-1)/(x-1)'},'Simplify'],['algebra',{expr:'sin(x)^2+cos(x)^2'},'Simplify'],
 ['derivative',{expr:'x^2 · sin(x)',var:'x',order:'1'}],['derivative',{expr:'x^3+2x',order:'3'}],['derivative',{expr:'sin(x^2)'}],['derivative',{expr:'(x+1)/(x-1)'}],['derivative',{expr:'x^x'}],['derivative',{expr:'e^(3x)'}],['derivative',{expr:'ln(x)'}],['derivative',{expr:'3*cos(x)'}],['derivative',{expr:'sqrt(1+x^2)'}],
 ['integral',{expr:'x · e^x'},'Indefinite'],['integral',{expr:'x*ln(x)'},'Indefinite'],['integral',{expr:'e^(-x^2)'},'Indefinite'],['integral',{expr:'x^2+3x'},'Indefinite'],['integral',{expr:'1/x'},'Indefinite'],['integral',{expr:'x^2',lower:'0',upper:'1'},'Definite'],['integral',{expr:'sin(x)',lower:'0',upper:'π'},'Definite'],['integral',{expr:'e^(-x^2)',lower:'0',upper:'1'},'Definite'],['integral',{expr:'1/x^2',lower:'1',upper:'∞'},'Definite'],['integral',{expr:'1/sqrt(x)',lower:'0',upper:'1'},'Definite'],['integral',{expr:'1/x^2',lower:'-1',upper:'1'},'Definite'],
 ['limit',{expr:'sin(x) / x',to:'0'},'Both sides'],['limit',{expr:'abs(x)/x',to:'0'},'Both sides'],['limit',{expr:'abs(x)/x',to:'0'},'From left'],['limit',{expr:'1/x',to:'0'},'Both sides'],['limit',{expr:'1/x',to:'0'},'From right'],['limit',{expr:'(x^2-4)/(x-2)',to:'2'},'Both sides'],['limit',{expr:'(1+1/x)^x',to:'∞'},'Both sides'],['limit',{expr:'sin(1/x)',to:'0'},'Both sides'],['limit',{expr:'x*sin(1/x)',to:'0'},'Both sides'],['limit',{expr:'x^2',to:'3'},'Both sides'],['limit',{expr:'1/x^2',to:'0'},'Both sides'],
 // Degrees and radians (fourth item: the angle measure)
 ['arithmetic',{expr:'sin(30) + cos(60)'},undefined,'deg'],['arithmetic',{expr:'tan(90)'},undefined,'deg'],['arithmetic',{expr:'asin(0.5)'},undefined,'deg'],['arithmetic',{expr:'sin(30°)'},undefined,'rad'],
 ['arithmetic',{expr:'sin(π)'},undefined,'rad'],['arithmetic',{expr:'cos(π/2)'},undefined,'rad'],['arithmetic',{expr:'tan(π/2)'},undefined,'rad'],['arithmetic',{expr:'sin(3π/2)'},undefined,'rad'],
 ['algebra',{expr:'sin(x)=1/2',var:'x'},'Solve','deg'],['algebra',{expr:'tan(x)=1',var:'x'},'Solve','deg'],['algebra',{expr:'sin(x)=2',var:'x'},'Solve','deg'],['algebra',{expr:'sin(x)=1/2',var:'x'},'Solve','rad'],
];
for (const [c,v,m,a] of cases){ const r=compute(c,v,m,a); console.log(`\n## ${c} ${m||''} ${a||''} ${JSON.stringify(v)}`); if(r.error){console.log('ERROR:',r.error);continue} console.log('given:',r.given); for(const s of r.steps) console.log(' -',s.title,'|',s.why||'','|',s.tex.join(' ; ')); console.log('RESULT:',r.result);}

// Harder integrals: each needs step-by-step working, and must differentiate back.
const integrals = `x^2*e^x | x*cos(x^2) | sin(x)^3*cos(x)^2 | sin(x)^4 | tan(x)^3 | sec(x)^4 | sec(x)^3 | (3x+5)/(x^2+x-2)
 | (x^3+1)/(x^2-1) | (2x+3)/(x^2+2x+5) | 1/(x*(x^2+1)) | 1/(x-1)^2/(x+2) | 1/(x^3+1) | 1/(x^2+1)^2 | x/(x^4+1)
 | e^(2x)*cos(3x) | x^2*e^x*sin(x) | atan(x) | x*atan(x) | x*asin(x) | log(x)^2 | x^3*log(x)^2 | cos(log(x))
 | e^sqrt(x) | x*sqrt(x+1) | sqrt(4-x^2) | x^3*sqrt(1-x^2) | 1/(sqrt(x)*(1+x)) | x^3*sin(2x) | x^8*sin(x)
 | sin(3x)*cos(5x) | sin(x)*sin(2x)*sin(3x) | 1/(1+e^x) | e^(3x)/(e^(2x)+1) | x^7*e^(x^2) | x*sec(x)^2`.split('|').map((s) => s.trim())
// Harder limits, with their known values.
const limits = [
 ['(x-sin(x))/x^3','0',1/6],['(e^x-1-x)/x^2','0',1/2],['1/ln(x)-1/(x-1)','1',1/2],['(1+2x)^(1/x)','0',Math.E**2],['x^(1/x)','∞',1],
 ['sqrt(x^2+x)-x','∞',1/2],['(3x^2+2x-1)/(5x^2-4)','∞',3/5],['(sqrt(x+4)-2)/x','0',1/4],['sin(3x)/tan(5x)','0',3/5],['x^20*e^(-x)','∞',0],
]
let wrong = 0
for (const s of integrals) {
  const f = S.fromText(s)
  const r = solve(f, 'x')
  if (!r || !S.agree(S.diff(r.F, 'x'), f, 'x')) { wrong++; console.log('WRONG integral', s) }
}
for (const [expr, to, value] of limits) {
  const r = compute('limit', { expr, var: 'x', to }, 'Both sides')
  const y = r.graph?.points?.[0]?.y ?? r.graph?.level
  if (!(Math.abs(y - value) < 1e-6)) { wrong++; console.log('WRONG limit', expr, y) }
}
console.log(`\n${integrals.length} integrals and ${limits.length} limits checked, ${wrong} wrong`)
process.exitCode = wrong ? 1 : 0
