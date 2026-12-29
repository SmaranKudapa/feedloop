import json
T=[("This is a true story. A raccoon really did this in Virginia in 2025.","a news anchor who can't quite believe it, clear"),
("This is a true story. It happened at a Toronto IKEA in 2012.","a news anchor who can't quite believe it, clear"),
("This cow went to IKEA too, for one candle. She'll be out in March.","light and casual, then dry, flat, no hope left"),
("One of them has been there since March.","soft and slow, like at a memorial"),
("His owner left him in the car, because it was only a quick stop.","brisk and reasonable, fully on her side"),
("A judge ruled the monkey a wild animal, so a sanctuary kept him.","warm and plain, glad it turned out well"),
("The monkey had unlocked it himself.","flat and quick, adding a small detail"),
("He almost made it.","soft and full of respect, like at a funeral"),
("She let it ring.","dry, flat, final")]
json.dump({'voice':'Aiden','keep_raw':True,'lines':[{'text':a,'tone':b} for a,b in T]},open('job.json','w'))
