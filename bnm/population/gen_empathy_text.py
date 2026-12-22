import json,re
d='/home/claude/bnm-society/simulator/population/';L=json.load(open(d+'learn.json'));v=L['v'];ln=L['line']
f=lambda x:('−' if round(x,2)<0 else '')+'%.2f'%abs(x)
e=lambda k,g:f((v[k]['gen'][g]['grown'] or v[k]['gen'][g]['now'])[0])
m=v['distill']['met'];ns=len(L['seeds']);W={4:'four',6:'six',8:'eight'}.get(ns,str(ns))
r=v['distill']['gen'][1]['grown'][0]/v['distill']['gen'][0]['now'][0];frac='two thirds' if .62<r<.72 else '%d percent'%round(r*100)
al=v['alone']['gen'][1]['now'][0]
T=f'''<!--EMP-->
  <h2>How empathy passes on</h2>
  <p class="find">Lessons by touch bring a newborn to about {frac} of the empathy of the founders, with a model five times smaller. Then the loss is slow. Copied weights keep more. With own touch only, a newborn guesses worse than somebody who always says one half.</p>
  <div class="two">
    <div><h4>Empathy when full grown, by generation</h4><p class="cap">Mean of {W} runs of the whole field, 40 days. Generation 0 are the founders. Gray bands run from the lowest to the highest run.</p><div class="ch" id="e1"></div>
      <div class="lg"><span><svg viewBox="0 0 26 6"><path class="ln c2" d="M1 3H25"/></svg>weights copied</span><span><svg viewBox="0 0 26 6"><path class="ln c1" d="M1 3H25"/></svg>lessons by contact</span><span><svg viewBox="0 0 26 6"><path class="ln c3" d="M2 3H25"/></svg>own touch only</span></div></div>
    <div><h4>A longer line, 20 generations</h4><p class="cap">A separate small test: 40 robots in each generation, and only the generation before teaches. Mean of {W} runs.</p><div class="ch" id="e2"></div>
      <div class="lg"><span><svg viewBox="0 0 26 6"><path class="ln c1" d="M1 3H25"/></svg>many adults teach</span><span><svg viewBox="0 0 26 6"><path class="ln c2" d="M1 3H25"/></svg>parent body only</span><span><svg viewBox="0 0 26 6"><path class="ln c3" d="M2 3H25"/></svg>many adults, but only the top answer</span></div></div>
  </div>
  <h4>What empathy means here</h4>
  <p>Empathy, measured as how well a robot guesses the need of another body from one touch. The test uses 256 bodies that no robot has ever met. 1 is a perfect guess. 0 is no better than always saying one half. Below 0 is worse than that: a robot that knows few bodies is often sure and wrong. The number says nothing about feeling.</p>
  <h4>What happens in a contact</h4>
  <p>Each side feels five numbers: pressure, rhythm, stiffness, warmth and how long the other holds on. The same pressure can mean a high need in one body and a low need in another, so a robot must learn to read different bodies. Each side guesses the need of the other, a lack of air in a newborn or of energy in an adult. Then each side tells the own need, and both models learn one step. There is no center and no broadcast.</p>
  <h4>From a large model to a small one</h4>
  <p>The model of an adult has {L['big']} numbers, the model of a newborn {L['small']}. In each of the first five contacts the adult also gives a lesson: 12 remembered touches, each with the full answer of the adult, how likely every level of need is, not only the best one. This is distillation. The first two lessons come from the parent body, in the lap after the “birth”. The next three come from adults nearby. When full grown, the model grows to {L['big']} numbers and goes on learning by touch.</p>
  <h4>What the numbers say</h4>
  <p>Founders reach {e('distill',0)}. After lessons, generation 1 reaches {e('distill',1)} and generation 4 reaches {e('distill',4)}. With copied weights it is {e('copy',1)} and {e('copy',4)}. With own touch only it is {e('alone',1)} and {e('alone',4)}. Those that learn alone get better with age: at the end of the run generation 1 is at {f(al)}. So empathy does not add up over the generations here. The large loss is in the first step, then the loss is slow.</p>
  <p>The result depends on the founders. In {W} runs, generation 4 with lessons lies between {f(v['distill']['gen'][4]['grown'][1])} and {f(v['distill']['gen'][4]['grown'][2])}. Three more runs with other seeds gave 0.45 in generation 1 and 0.33 in generation 4. The order of the three ways was the same.</p>
  <p>Many teachers are better than one. When only the parent body teaches, generation 4 reaches {e('own',4)}. The full answer matters too: with only the top answer in each lesson, generation 4 reaches {e('hard',4)}. If the founders start with no past, they reach {e('naive',0)}, and generation 4 reaches {e('naive',4)}.</p>
  <p>A copy does better in this test, but a copy needs a full size model at “birth”, and every newborn starts with the view of one body. Lessons are not smaller than a copy: five lessons carry {5*L['lesson_numbers']} numbers, a copy {L['big']}. In the longer line, many teachers fall from {f(ln['distill5'][1])} in generation 1 to {f(ln['distill5'][10])} in generation 10 and {f(ln['distill5'][20])} in generation 20. One teacher falls to {f(ln['distill1'][10])} and {f(ln['distill1'][20])}. A copy falls to {f(ln['copy1'][10])} and {f(ln['copy1'][20])}. The copy keeps most, and lessons from one body alone lose most.</p>
  <h4>Bonds</h4>
  <p>Every pair that touches has a bond. The bond grows more when both guess well, and fades in about three days without touch. Known partners are visited more often. At a first meeting the typical error of a guess (root mean square) is {m[0][0]:.2f} on a scale from 0 to 1. After nine or more meetings the error is {m[9][0]:.2f}. Always saying one half gives {m[0][1]:.2f}. Part of this gain is general practice, not only the known partner.</p>
  <h4>Assumed</h4>
  <p>How need shows in a touch is invented here; no robot was measured. Founders start with 300 earlier touches. The times of the contacts, the two model sizes, 12 examples in a lesson, a memory of 128 items and the rules of the bond are also assumed. The settings were changed while the model was made, on two test runs, and then fixed. All runs shown here came after that.</p>
  <h4>Sources</h4>
  <p>Hinton, Vinyals and Dean 2015, <a href="https://arxiv.org/abs/1503.02531">Distilling the Knowledge in a Neural Network</a>: a small model learns from the soft answers of a large one. Furlanello and others 2018, <a href="https://arxiv.org/abs/1805.04770">Born Again Neural Networks</a>: students trained from a teacher, one after the other. Chen, Goodfellow and Shlens 2015, <a href="https://arxiv.org/abs/1511.05641">Net2Net</a>: a model grows and keeps what it knows. Kirby, Cornish and Smith 2008, <a href="https://doi.org/10.1073/pnas.0707835105">Cumulative cultural evolution in the laboratory</a>: what is learned changes when each learner sees only a part. Foerster and others 2016, <a href="https://arxiv.org/abs/1605.06676">Learning to Communicate</a>: agents that learn what to tell each other.</p>
<!--/EMP-->
'''
p=d+'index.html';s=open(p).read()
s=re.sub(r'<!--EMP-->\n.*?<!--/EMP-->\n',lambda _:T,s,flags=re.S) if '<!--/EMP-->' in s else s.replace('<!--EMP-->\n',T)
s=s.replace('a model grows and keeps what it knows','a grown model keeps what the small one knows')
open(p,'w').write(s)
