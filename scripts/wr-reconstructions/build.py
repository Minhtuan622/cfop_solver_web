"""Bước 2: ghép lượt kỷ lục với bản dựng lại trên reco.nz, kiểm chứng rồi sinh client/src/features/wca/lib/wrReconstructions.data.ts.

Dùng:  python3 build.py OUT_DIR      (OUT_DIR là thư mục của derive.py; chạy từ gốc repo)

Quy tắc nhận dữ liệu (không bịa):
- Chỉ nhận lời giải khi người giải, cuộc thi và thời gian trên reco.nz trùng lượt kỷ lục của WCA.
- Scramble của reco.nz chỉ nhận khi (a) trùng một scramble chính thức của cuộc thi trong dữ liệu WCA, hoặc
  (b) với 3x3 / 3x3 một tay: scramble + lời giải đưa khối về trạng thái đã giải (kiểm bằng cubing.js, scripts/wr-reconstructions/verify.mjs).
- Scramble chỉ từ dữ liệu WCA thì chỉ nhận khi vòng đó có đúng một nhóm scramble (lượt thứ n dùng scramble thứ n).
- Không có nguồn đáng tin thì bỏ trống, không suy đoán.
"""
import json, re, subprocess, sys, urllib.parse, os, hashlib, time, html
OUT_DIR = sys.argv[1].rstrip("/") + "/"
CACHE = OUT_DIR + "cache"
W = OUT_DIR
os.makedirs(CACHE,exist_ok=True)
def get(url):
    f=CACHE+"/"+hashlib.md5(url.encode()).hexdigest()
    if os.path.exists(f): return open(f,errors="ignore").read()
    for i in range(3):
        r=subprocess.run(["curl","-sS","-m","40","-L",url],capture_output=True)
        if r.returncode==0 and r.stdout: break
        time.sleep(2)
    s=r.stdout.decode("utf-8","ignore"); open(f,"w").write(s); return s
ROW=re.compile(r"<tr class='solve-row' data-id='(\d+)'><td>\d+</td><td>(\w+)</td><td>([\d:.]+|DNF)</td><td>([^<]*)</td><td>([^<]*)</td><td>([^<]*)</td><td>([^<]*)</td><td>([^<]*)</td><td>(\d*)</td><td>([\d.]*)</td><td>([^<]*)</td>")
def index(search, puzzle=None, page=1):
    q={"search":search,"sort":"id_desc","page":page}
    if puzzle: q[puzzle]="on"
    s=get("https://reco.nz/solve/index?"+urllib.parse.urlencode(q))
    return [dict(id=int(m[0]),puzzle=m[1],result=m[2],solver=html.unescape(m[3]),method=m[4],date=m[5],comp=html.unescape(m[6]),tags=m[7],moves=m[8],tps=m[9],recon=html.unescape(m[10])) for m in ROW.findall(s)], ("page="+str(page+1) in s)
def solve(id):
    s=get(f"https://reco.nz/solve/{id}")
    h3=re.search(r"<h3>(.*?)</h3>",s,flags=re.S); h3=re.sub(r"\s+"," ",re.sub(r"<[^>]+>","",h3.group(1))).strip() if h3 else ""
    rec=re.search(r'<div id="reconstruction">(.*?)</div>',s,flags=re.S)
    txt=html.unescape(re.sub(r"<br\s*/?>","\n",rec.group(1))) if rec else ""
    txt=re.sub(r"<[^>]+>","",txt)
    lines=[re.sub(r"[ \t]+"," ",l).strip() for l in txt.split("\n")]
    lines=[l for l in lines if l]
    vid=re.search(r'youtube\.com/embed/([\w-]+)',s)
    return dict(id=id,h3=h3,lines=lines,video=vid.group(1) if vid else None, title=re.search(r"<title>(.*?)</title>",s).group(1))

def cube_solved(scramble, solution):
    p = OUT_DIR + "verify_one.json"
    json.dump([{"id": 0, "scramble": scramble, "solution": solution}], open(p, "w"))
    r = subprocess.run(["node", "scripts/wr-reconstructions/verify.mjs", p], capture_output=True, text=True)
    try: return json.loads(r.stdout)[0]["solved"] is True
    except Exception: return False

def fmt(cs):
    if cs is None or cs<0: return None
    m=cs//6000; s=(cs%6000)/100
    return (f"{m}:{s:05.2f}" if m else f"{s:.2f}")
def clean(n): return re.sub(r"\s*\(.*?\)\s*","",n).strip()
h=json.load(open(OUT_DIR+"wr_holders.json")); SA=json.load(open(OUT_DIR+"scr_all.json"))
PZ={"333":"3x3","444":"4x4","555":"5x5","666":"6x6","777":"7x7","333oh":"OH","sq1":"SQ1"}
RM=[]
for o in h:
    if o.get("missing") or o["event"] not in PZ: continue
    pz=PZ[o["event"]]; name=clean(o["name"])
    target=[fmt(v) for v in o["attempts"]] if o["kind"]=="average" else [fmt(o["value"])]
    found={}; page=1
    while page<=12:
        rows,more=index(name,pz,page)
        for r in rows:
            if r["comp"].lower()==o["competitionName"].lower() and r["result"] in target: found.setdefault(r["result"],[]).append(r["id"])
        if not more or (rows and rows[-1]["date"]<o["date"][:4]): break
        page+=1
    RM.append({"event":o["event"],"kind":o["kind"],"value":o["value"],"name":name,"found":found})
RMAP={(m["event"],m["kind"],m["value"],m["name"]):m for m in RM}
SKIP={"333mbf","333mbo"}
entries=[]; report=[]
for o in h:
    if o.get("missing") or o["event"] in SKIP: continue
    ev=o["event"]; k=ev and (o["competition"]+"|"+ev)
    rows=SA.get(k,[])
    rnd=[r for r in rows if r[0]==o["round"] and r[2]=="0"]
    groups=sorted({r[1] for r in rnd})
    wca={}
    if len(groups)==1:
        for r in rnd: wca[r[3]]=r[4]
    allset={re.sub(r"\s+"," ",r[4]).strip() for r in rows}
    if o["kind"]=="single": idxs=[o["attemptIdx"][0]]
    else: idxs=[i+1 for i,v in enumerate(o["attempts"]) if v is not None]
    rm=RMAP.get((ev,o["kind"],o["value"],clean(o["name"])))
    atts=[]
    for i in idxs:
        t=o["attempts"][i-1]
        a={"timeCs":t}
        sc=wca.get(i)
        if sc: a["scramble"]=sc; a["scrambleSource"]="wca"
        key=fmt(t)
        rid=None
        if rm and key in rm["found"]:
            for cand in rm["found"][key]:
                s=solve(cand)
                if not s["lines"]: continue
                first=re.sub(r"\s+"," ",s["lines"][0]).strip()
                sol="\n".join(s["lines"][1:])
                if first in allset or (ev in ("333","333oh") and re.fullmatch(r"[URFDLB2' ]+",first) and cube_solved(first,sol)):
                    rid=cand; break
        if rid:
            s=solve(rid); first=re.sub(r"\s+"," ",s["lines"][0]).strip()
            if sc and re.sub(r"\s+"," ",sc).strip()!=first: report.append(("CONFLICT",ev,o["kind"],i,sc,first))
            a["scramble"]=first; a["scrambleSource"]="wca" if first in allset else "reco"
            a["solution"]="\n".join(s["lines"][1:])
            by=re.search(r"reconstruction by (.*)$",s["h3"]); 
            a["source"]={"name":"reco.nz","url":f"https://reco.nz/solve/{rid}","by":by.group(1).strip() if by else None}
            if s["video"]: a["source"]["videoId"]=s["video"]
        elif rm and key in rm["found"]: report.append(("UNVERIFIED-SCRAMBLE",ev,o["kind"],i,key,rm["found"][key]))
        atts.append(a)
    has=sum(1 for a in atts if a.get("scramble"))
    report.append(("ENTRY",ev,o["kind"],fmt(o["value"]) if o["value"]>0 else o["value"],clean(o["name"]),o["competitionName"],f"scr {has}/{len(atts)}",f"sol {sum(1 for a in atts if a.get('solution'))}/{len(atts)}","groups",groups))
    if has==0: continue
    entries.append({"eventId":ev,"kind":o["kind"],"valueCs":o["value"],"holder":{"name":o["name"],"wcaId":o["person"]},"competition":{"id":o["competition"],"name":o["competitionName"],"date":o["date"]},"round":o["round"],"attempts":atts})

for r in report: print(r)
print(len(entries))

# --- ghi file dữ liệu cho client ---
by={(o["event"],o["kind"],o["value"],o["person"]):o for o in h if not o.get("missing")}
out=[]
for e in entries:
    o=by[(e["eventId"],e["kind"],e["valueCs"],e["holder"]["wcaId"])]
    nums=[o["attemptIdx"][0]] if e["kind"]=="single" else [i+1 for i,v in enumerate(o["attempts"]) if v is not None]
    atts=[]
    for n,a in zip(nums,e["attempts"]):
        d={"n":n,"timeCs":a["timeCs"]}
        for k in ("scramble","scrambleSource","solution","source"):
            if k in a: d[k]=a[k]
        atts.append(d)
    out.append({"eventId":e["eventId"],"kind":e["kind"],"valueCs":e["valueCs"],"holder":e["holder"],"competition":e["competition"],"attempts":atts})
ts = ('// Dữ liệu sinh bởi scripts/wr-reconstructions (xem README cùng thư mục). Đừng sửa tay.\n'
      '// Scramble: dữ liệu scramble chính thức của WCA (export kết quả) hoặc reco.nz; lời giải: reco.nz (cộng đồng dựng lại từ video).\n'
      'import type { WrEntry } from "./wrReconstructions";\n\n'
      'export const WR_RECONSTRUCTIONS: readonly WrEntry[] = ' + json.dumps(out, ensure_ascii=False, indent=2) + ' as const satisfies readonly WrEntry[];\n')
open("client/src/features/wca/lib/wrReconstructions.data.ts","w").write(ts)
print(len(out),"bản ghi")
