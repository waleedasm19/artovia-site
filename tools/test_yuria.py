#!/usr/bin/env python3
"""اختبار شامل لخادم «يوريا» بعد النشر: ينشئ عضوًا مؤقتًا، ويتحقق من 401 للزائر، ورد عربي متدفق، وحفظ السجل، ونقص الرصيد،
ثم يحذف العضو المؤقت (ومعه محادثاته). يستهلك سؤالين فقط من الرصيد اليومي. لا يطبع أي مفتاح.
يحتاج SUPABASE_ACCESS_TOKEN بصلاحية قراءة مفاتيح المشروع وكتابة قاعدة البيانات."""
import json, os, secrets as rnd, sys, time, urllib.request, urllib.error
REF = "zrihmsyevrlzhfeoospb"; URL = f"https://{REF}.supabase.co"; FN = URL + "/functions/v1/yuria"
PUB = "sb_publishable_9yu8HWGSOSm9Q6XKEuZvQA_PukBuEcU"

def req(method, url, body=None, headers=None, stream=False):
    r = urllib.request.Request(url, method=method, data=None if body is None else json.dumps(body).encode(), headers={"Content-Type": "application/json", "User-Agent": "artovia-yuria-test", **(headers or {})})
    try:
        res = urllib.request.urlopen(r, timeout=90)
        return res.status, (res if stream else res.read().decode())
    except urllib.error.HTTPError as e: return e.code, e.read().decode()

def mgmt(path, body=None, method="GET"):
    return req(method, f"https://api.supabase.com/v1/projects/{REF}{path}", body, {"Authorization": "Bearer " + os.environ["SUPABASE_ACCESS_TOKEN"]})

def q(sql):
    st, out = mgmt("/database/query", {"query": sql, "read_only": False}, "POST"); return json.loads(out) if st < 300 else (st, out)

def main():
    st, keys = mgmt("/api-keys?reveal=true")
    secret = next(k["api_key"] for k in json.loads(keys) if k.get("type") == "secret" or k.get("name") == "service_role")
    adm = {"apikey": secret, "Authorization": "Bearer " + secret}
    email, pw = f"yuria-test-{rnd.token_hex(4)}@example.com", rnd.token_urlsafe(18)
    st, u = req("POST", URL + "/auth/v1/admin/users", {"email": email, "password": pw, "email_confirm": True}, adm)
    uid = json.loads(u)["id"]; print("temp user created")
    try:
        st, body = req("POST", FN, {"message": "مرحبا"}, {"apikey": PUB}); print("guest:", st, body[:120])
        assert st == 401
        st, t = req("POST", URL + "/auth/v1/token?grant_type=password", {"email": email, "password": pw}, {"apikey": PUB})
        jwt = json.loads(t)["access_token"]
        before = q("select count from ai_usage_daily where day = (now() at time zone 'Asia/Riyadh')::date")
        st, res = req("POST", FN, {"message": "ليش زحل يطفو على الماء؟"}, {"apikey": PUB, "Authorization": "Bearer " + jwt}, stream=True)
        print("ask:", st, res.headers.get("Content-Type") if hasattr(res, "headers") else res)
        events, t0, first = [], time.time(), None
        buf = ""
        for line in res:
            line = line.decode()
            if line.startswith("event:"): ev = line[6:].strip()
            elif line.startswith("data:"):
                if first is None: first = time.time() - t0
                events.append((ev, json.loads(line[5:])))
        deltas = [d["t"] for e, d in events if e == "delta"]
        conv = next(d["conversation_id"] for e, d in events if e == "meta")
        done = [d for e, d in events if e == "done"]
        print(f"stream: {len(deltas)} chunks, first event {first:.2f}s, done={bool(done)}, sources={done[0]['sources'] if done else None}")
        print("answer:", "".join(deltas)[:400])
        # متابعة في المحادثة نفسها
        st, res2 = req("POST", FN, {"conversation_id": conv, "message": "وكم كثافة الأرض مقارنة به؟"}, {"apikey": PUB, "Authorization": "Bearer " + jwt}, stream=True)
        txt = "".join(json.loads(l.decode()[5:])["t"] for l in res2 if l.decode().startswith("data:") and '"t"' in l.decode())
        print("follow-up:", st, txt[:200])
        st, rows = req("GET", URL + f"/rest/v1/ai_messages?select=role,content&conversation_id=eq.{conv}&order=id", None, {"apikey": PUB, "Authorization": "Bearer " + jwt})
        print("history via RLS:", st, [r["role"] for r in json.loads(rows)])
        st, rows = req("GET", URL + "/rest/v1/ai_messages?select=id", None, {"apikey": PUB})
        print("anon read messages:", st, rows[:80])
        after = q("select count from ai_usage_daily where day = (now() at time zone 'Asia/Riyadh')::date")
        print("quota before/after:", before, after)
        st, _ = req("DELETE", URL + f"/rest/v1/ai_conversations?id=eq.{conv}", None, {"apikey": PUB, "Authorization": "Bearer " + jwt})
        print("user delete conversation:", st, q(f"select count(*) from ai_messages where conversation_id = '{conv}'"))
    finally:
        st, _ = req("DELETE", URL + f"/auth/v1/admin/users/{uid}", None, adm); print("temp user deleted:", st)

if __name__ == "__main__":
    main()
