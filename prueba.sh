mkdir -p res; P=es.trinchera.instruccion
s(){ sleep ${2:-4}; adb exec-out screencap -p > res/$1.png; }
adb install app.apk; adb logcat -c
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null; s 1-inicio 20
adb shell am start -a android.intent.action.VIEW -d "https://dumascougar.github.io/instruccion/?demo" -n $P/.Principal; s 2-demo 12
python3 toca.py 'mail|orreo'; adb shell input text a@a.es; python3 toca.py 'ontrase|pass'; adb shell input text prueba123; adb shell input keyevent 66; s 3-dentro 8
for i in 1 2 3 4 5 6; do adb shell input swipe 540 1700 540 500 150; done; sleep 2; python3 toca.py 'Preparar mi|Guardar y'; s 4-plan 6
python3 toca.py '^Abrir Rancho'; sleep 6; adb shell dumpsys activity activities | grep -m1 topResumed; adb shell am start -n $P/.Principal; sleep 2; python3 toca.py 'Empezar'; s 45-sesion 5; adb shell input keyevent 4; sleep 2; python3 toca.py '^OK|Aceptar'; python3 toca.py '^Unidad'; s 5-unidad; adb shell input keyevent 4; s 6-atras 3
adb shell dumpsys activity activities | grep -m2 -i "ResumedActivity" 
for i in 1 2 3; do adb shell input keyevent 4; sleep 1; done; s 7-salir 2
adb shell dumpsys activity activities | grep -m2 -i "ResumedActivity"
adb logcat -d > res/log.txt; grep -E "AndroidRuntime|FATAL|chromium.*(CONSOLE|ERROR)" res/log.txt | tail -20
