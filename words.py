# python3 words.py <audio>  -> prints every spoken word with its start and end (needs faster-whisper)
import sys,subprocess,json,numpy as np
from faster_whisper import WhisperModel
a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',sys.argv[1],'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,dtype=np.float32)
m=WhisperModel('small.en',device='cpu',compute_type='int8',download_root='/tmp/fw'); s,_=m.transcribe(a,word_timestamps=True,condition_on_previous_text=False,vad_filter=False)
w=[dict(t=x.word.strip(),a=round(float(x.start),3),b=round(float(x.end),3)) for q in s for x in q.words]; print(json.dumps(w))
