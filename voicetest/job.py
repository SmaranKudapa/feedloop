import json
T=[("This is a true story. A raccoon really did this in Virginia in 2025.","a news anchor who can't quite believe it, clear"),
("This is a true story. It happened at a Toronto IKEA in 2012.","a news anchor who can't quite believe it, clear")]
json.dump({'voice':'Aiden','keep_raw':True,'lines':[{'text':a,'tone':b} for a,b in T]},open('job.json','w'))
