import json
R=json.load(open('voicetest/raccoon.json'))
json.dump({'voice':'Aiden','lines':[{'text':(('This is a true story. ' if s['part']=='reveal' else '')+(s.get('say') or '')).replace('*',''),'tone':s.get('tone'),'cut':bool(s.get('cut'))} for s in R['shots']]},open('job.json','w'))
