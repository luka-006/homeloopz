# python3 upload.py <saved vidiq_video_upload result>   (the call was made with localFile and _save_result_to_file: true)
# Sends the file to vidIQ. Then call vidiq_video_upload with the printed uploadId until its status is "ready".
import json, subprocess, sys
d = json.load(open(sys.argv[1])); r = subprocess.run(['bash', '-c', d['command']], capture_output=True, text=True)
print(d['uploadId'], 'sent' if r.returncode == 0 else 'FAILED: ' + (r.stderr or r.stdout).strip()[:200])
