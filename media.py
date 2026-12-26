# builds media.json: every clip, track and sound the videos may use, with its download link
import json
P='https://videos.pexels.com/video-files/'
def c(i,suf,by,what): return dict(url=(suf if suf.startswith('http') else f'{P}{i}/{i}-{suf}.mp4'),by=by,what=what)
clips={
'8836979':c('8836979','hd_1080_2048_25fps','MART PRODUCTION','Woman, pink band at the calves, leg raises 0-4 s (legs only), camera tilts up, deadpan face 7.5-16 s. Living room.'),
'8836739':c('8836739','hd_1080_2048_25fps','MART PRODUCTION','Man pulls a thin pink band in front of his chest. Looks at the ceiling at 1, 5.8, 10.5 and 11.7 s. Living room.'),
'8836849':c('8836849','hd_1080_2048_25fps','MART PRODUCTION','Woman, side view squats, pink band at the calves. Legs 0-12 s, face 14-26 s.'),
'8836855':c('8836855','hd_1080_2048_25fps','MART PRODUCTION','Close-up of legs, pink band at the calves, leg swings 8-14 s and 26-30 s.'),
'8837213':c('8837213','hd_1080_2048_25fps','MART PRODUCTION','Wide sunny living room, woman does lunges the whole time. Calm. Free space on top.'),
'7525614':c('7525614','hd_1066_1920_25fps','Antoni Shkraba','Corgi stands on its back legs and waves its paws, 0-13 s. Head at y 480-650, keep text above y 400.'),
'4057400':c('4057400','hd_1080_2048_25fps','cottonbro studio','Wide shot, woman sits on a mat and plays with a shiba. Free space on top.'),
'4057410':c('4057410','hd_1080_2048_25fps','cottonbro studio','Close shots, shiba jumps at the woman on the mat, she laughs. 47 s.'),
'6326805':c('6326805','hd_1080_1920_25fps','Pavel Danilyuk','Side view squats, red band above the knees, 0-12 s.'),
'6326821':c('6326821','hd_1080_1920_25fps','Pavel Danilyuk','Front view, red band above the knees. Standing 4.5-8.5 s (use this part), deep squats around it.'),
'6326817':c('6326817','hd_1080_1920_25fps','Pavel Danilyuk','Leg raises, red band at the ankles.'),
'6326818':c('6326818','hd_1080_1920_25fps','Pavel Danilyuk','Side leg raises, red band at the ankles, no face.'),
'6326806':c('6326806','hd_1080_1920_25fps','Pavel Danilyuk','Close-up of ankles, red band, small side kicks.'),
'6326780':c('6326780','hd_1080_1920_25fps','Pavel Danilyuk','Man pushes a red band down with both hands (triceps), effort in his face. Brick wall.'),
'6446266':c('6446266','hd_1080_1920_25fps','Pavel Danilyuk','Woman walks to a rug at home and sits down, 29 s.'),
'8893507':c('8893507','hd_1080_2048_24fps','Jill Burrow','Front view squats, purple band above the knees, white loft. Head from y 400.'),
'8893515':c('8893515','hd_1080_2048_24fps','Jill Burrow','Same woman and loft, squats, 8.6 s.'),
'7477907':c('7477907','hd_1080_1920_24fps','Angela Roma','Two women lie down and do clamshells, purple bands, very close. White background, use dark labels.'),
'6525525':c('6525525','hd_1080_1920_30fps','Polina Tankilevitch','Woman lies on a mat, glute bridges, yellow band. White studio with a lot of free space, use dark labels.'),
'7877150':c('7877150','hd_1080_2048_25fps','Pexels','Outdoor stairs. Empty 0-2.3 s, a woman runs up 2.4-4.8 s, empty again to 9 s.'),
'8478077':c('8478077','hd_1080_1920_25fps','Yaroslav Shuraev','Tired sweaty woman, face close-up, wipes her forehead at 11 s.'),
'4944394':c('4944394','hd_1080_2048_24fps','Anastasia Shuraeva','Gym, people on treadmills. A brand name shows on the lower third: crop with zoom 1.6 and zy 0.1.'),
'4944393':c('4944393','hd_1080_2048_24fps','Anastasia Shuraeva','Gym, people throw wall balls.'),
'32166963':c('32166963',P+'32166963/13716658_1080_1920_30fps.mp4','joodz','Sheep crowd up a ramp, best 4-9 s. A sign shows at 1-2.5 s, avoid that part.'),
'13696237':c('13696237','hd_1080_1920_30fps','Hasan INCE','Sheep stand in a line at a pen. Use zoom 1.7, zx 0.7, zy 0.67.'),
'5025790':c('5025790','hd_1080_1920_25fps','olia danilevich','Woman on a mat in a park, kickbacks, no band.'),
}
music={ # id: (name, bpm, best start in seconds)
'1190':('Dude',99,27.84),'872':('Gimme that Groove',112,58.42),'1029':('Funky Martian',117,9.87),'1042':('Simon Says',117,37.55),'101':('Smooth Grooves',99,0.19),'764':('Lo-Fi 02',108,35.2),'82':('Keeping Fit',129,38.8),'757':('Workout 02',112,42.19),'858':('Too Hot',123,27.38),'9':('Kidding Around',172,23.43),'2':('Comical',144,42.03),'10':('Playful',129,50.6),'1089':('Bruh!',117,58.47),
'267':('dark trap, quiet intro and a drop, used by the 3D body videos',82.4,8.72)}
sfx={'704':'record scratch, music stops','711':'record slows down','1927':'one cricket, awkward silence','741':'happy small dog barks','1':'dog barks twice','93':'cat meow','1741':'sheep','2472':'morning birds, calm','2116':'metal gym plate','2102':'dumbbell','364':'big crowd talking','2354':'message arrives','2356':'message sent','2535':'phone keyboard','2232':'soft room tone','20':'wild geese',
# 3D body videos
'498':'deep impact, peak at 0.10 s','3115':'short swoosh, peak at 0.10 s','1464':'quick swoosh','2182':'wood hit','1345':'short fire whoosh, peak at 0.6 s','1705':'big whoosh with impact, peak at 0.23 s','2967':'electric buzz, 1 s','2961':'electric sparks','2589':'riser, peak at 1.78 s','1791':'ding'}
json.dump(dict(clips=clips,music={k:dict(name=a,bpm=b,start=s,url=f'https://assets.mixkit.co/music/{k}/{k}.mp3') for k,(a,b,s) in music.items()},sfx={k:dict(what=v,url=f'https://assets.mixkit.co/active_storage/sfx/{k}/{k}-preview.mp3') for k,v in sfx.items()}),open('media.json','w'),indent=1,ensure_ascii=False)
