#!/usr/bin/env python3
"""ينشر خادم «يوريا» على مشروع Supabase: الجداول (supabase/yuria.sql)، والأسرار، والدالة yuria.
يحتاج متغيّري بيئة فقط ولا يطبعهما أبدًا: SUPABASE_ACCESS_TOKEN (رمز بصلاحيات كتابة) وGEMINI_API_KEY.
التشغيل: python3 tools/deploy_yuria.py [sql|secrets|function|all]"""
import json, os, subprocess, sys, urllib.request, urllib.error
REF = "zrihmsyevrlzhfeoospb"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = f"https://api.supabase.com/v1/projects/{REF}"

def call(method, path, body=None):
    r = urllib.request.Request(API + path, method=method, data=None if body is None else json.dumps(body).encode(),
        headers={"Authorization": "Bearer " + os.environ["SUPABASE_ACCESS_TOKEN"], "Content-Type": "application/json", "User-Agent": "artovia-yuria"})
    try:
        with urllib.request.urlopen(r) as res: return res.status, res.read().decode()
    except urllib.error.HTTPError as e: return e.code, e.read().decode()

def sql():
    st, out = call("POST", "/database/query", {"query": open(os.path.join(ROOT, "supabase", "yuria.sql"), encoding="utf-8").read(), "read_only": False})
    print("sql:", st, out[:300]); return st < 300

def secrets():
    vals = [{"name": "AI_PROVIDER", "value": "gemini"}, {"name": "AI_MODEL", "value": "gemini-3.5-flash-lite"},
            {"name": "AI_DAILY_CAP", "value": "1000"}, {"name": "GEMINI_API_KEY", "value": os.environ["GEMINI_API_KEY"]}]
    st, out = call("POST", "/secrets", vals)
    print("secrets:", st, "(values not shown)" if st < 300 else out[:300]); return st < 300

def function():
    env = {**os.environ, "SUPABASE_ACCESS_TOKEN": os.environ["SUPABASE_ACCESS_TOKEN"]}
    r = subprocess.run(["npx", "-y", "supabase@latest", "functions", "deploy", "yuria", "--project-ref", REF, "--use-api", "--no-verify-jwt", "--yes"],
                       cwd=ROOT, env=env, capture_output=True, text=True)
    tail = (r.stdout + r.stderr)[-800:]
    print("function:", r.returncode, tail.replace(os.environ["SUPABASE_ACCESS_TOKEN"], "***")); return r.returncode == 0

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    ok = True
    if what in ("sql", "all"): ok &= sql()
    if what in ("secrets", "all"): ok &= secrets()
    if what in ("function", "all"): ok &= function()
    sys.exit(0 if ok else 1)
