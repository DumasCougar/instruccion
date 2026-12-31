import subprocess,re,sys,time
def d():
    subprocess.run('adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb pull /sdcard/u.xml u.xml >/dev/null 2>&1',shell=True); return open('u.xml',encoding='utf-8').read()
def toca(p):
    for _ in range(6):
        for n in re.findall(r'<node [^>]*>',d()):
            t=re.search(r'\btext="([^"]*)"',n)[1]+'|'+re.search(r'content-desc="([^"]*)"',n)[1]+'|'+re.search(r'resource-id="([^"]*)"',n)[1]
            if re.search(p,t):
                a=list(map(int,re.findall(r'\d+',re.search(r'bounds="([^"]*)"',n)[1]))); 
                if a[3]>a[1]: subprocess.run(['adb','shell','input','tap',str((a[0]+a[2])//2),str((a[1]+a[3])//2)]); print('toco',t); return
        time.sleep(3)
    print('NO ENCUENTRO',p)
toca(sys.argv[1])
