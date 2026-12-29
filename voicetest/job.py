import json,sys
R=json.load(open('voicetest/raccoon.json'))
job={'voice':'Aiden','lines':[{'text':(('This is a true story. ' if s['part']=='reveal' else '')+(s.get('say') or '')).replace('*',''),'tone':s.get('tone'),'cut':s.get('cut')} for s in R['shots']]+[
 {'text':'Back outside, everyone was told the ground was safe.','tone':'very calm and completely sure of it','cut':True},
 {'text':'The manager told the mother that his animals were completely normal.','tone':'very calm and completely sure of it','cut':True},
 {'text':'He really needed the toilet.','tone':'honest and concerned, on his side'},
 {'text':'The vacuum was out of toilet paper.','tone':'soft and full of respect, like at a funeral'}]}
json.dump(job,open('job.json','w'))
