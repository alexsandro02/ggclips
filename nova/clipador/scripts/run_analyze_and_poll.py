import requests, time, sys

ANALYZE_URL = 'http://127.0.0.1:8000/api/video/analyze'
STATUS_URL = 'http://127.0.0.1:8000/api/video/status/{}'

payload = {
    'url': 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'max_moments': 3
}

try:
    r = requests.post(ANALYZE_URL, json=payload, timeout=20)
except Exception as e:
    print('POST error:', e)
    sys.exit(2)

print('POST', r.status_code)
print(r.text)
if r.status_code != 200:
    sys.exit(1)

job = r.json().get('job_id')
print('JOB_ID', job)
if not job:
    sys.exit(3)

for i in range(240):
    try:
        s = requests.get(STATUS_URL.format(job), timeout=20)
    except Exception as e:
        print(i, 'GET error:', e)
        time.sleep(1)
        continue
    print(i, s.status_code, s.text[:1000])
    if s.status_code == 200:
        data = s.json()
        status = data.get('status')
        if status in ('done', 'error'):
            print('FINAL STATUS:', data)
            break
    time.sleep(1)
else:
    print('TIMEOUT waiting for job')

print('Finished')
