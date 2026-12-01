"""Bước 1: từ bản export kết quả của WCA, tìm người giữ và lượt giữ từng kỷ lục thế giới, kèm scramble chính thức.

Dùng:  python3 derive.py EXPORT_DIR OUT_DIR
  EXPORT_DIR  thư mục đã giải nén WCA_export_v2_*.tsv.zip (https://www.worldcubeassociation.org/export/results)
  OUT_DIR     nơi ghi wr_holders.json và scr_all.json
"""
import sys
EXPORT_DIR, OUT_DIR = sys.argv[1].rstrip("/") + "/", sys.argv[2].rstrip("/") + "/"
import csv, json, collections
D=EXPORT_DIR
csv.field_size_limit(10**9)
def rows(name):
    with open(D+name, newline="", encoding="utf-8") as f:
        r=csv.reader(f, delimiter="\t"); h=next(r)
        for row in r: yield dict(zip(h,row))
# world records from ranks
single={}; avg={}
for r in rows("WCA_export_ranks_single.tsv"):
    if r["world_rank"]=="1": single.setdefault(r["event_id"],[]).append((r["person_id"],int(r["best"])))
for r in rows("WCA_export_ranks_average.tsv"):
    if r["world_rank"]=="1": avg.setdefault(r["event_id"],[]).append((r["person_id"],int(r["best"])))
persons={}
for r in rows("WCA_export_persons.tsv"):
    if r["sub_id"]=="1": persons[r["wca_id"]]=(r["name"],r["country_id"])
comps={}
for r in rows("WCA_export_competitions.tsv"):
    comps[r["id"]]=(r["name"],int(r["year"]),int(r["month"]),int(r["day"]),r["city_name"])
want=collections.defaultdict(set)
for ev,l in list(single.items())+list(avg.items()):
    for p,v in l: want[(ev,p)].add(v)
# results of holders
cand=[]  # (kind, ev, person, value, result row)
resrows={}
for r in rows("WCA_export_results.tsv"):
    key=(r["event_id"],r["person_id"])
    if key in want:
        resrows[r["id"]]=r
need=set(resrows)
attempts=collections.defaultdict(dict)
for a in rows("WCA_export_result_attempts.tsv"):
    if a["result_id"] in need: attempts[a["result_id"]][int(a["attempt_number"])]=int(a["value"])
out=[]
def competition_key(c): 
    n,y,m,d,_=comps[c]; return (y,m,d)
for kind,table in (("single",single),("average",avg)):
    for ev,l in table.items():
        for p,v in l:
            hits=[]
            for rid,r in resrows.items():
                if r["event_id"]!=ev or r["person_id"]!=p: continue
                if kind=="single":
                    if v in attempts[rid].values(): hits.append(rid)
                else:
                    if r["average"]==str(v): hits.append(rid)
            hits.sort(key=lambda rid:competition_key(resrows[rid]["competition_id"]))
            if not hits: out.append({"event":ev,"kind":kind,"value":v,"person":p,"missing":True}); continue
            rid=hits[0]; r=resrows[rid]
            c=r["competition_id"]
            att=attempts[rid]
            idx=[n for n,val in sorted(att.items()) if val==v] if kind=="single" else None
            out.append({"event":ev,"kind":kind,"value":v,"person":p,"name":persons[p][0],"country":persons[p][1],"competition":c,"competitionName":comps[c][0],"date":"%04d-%02d-%02d"%comps[c][1:4],"round":r["round_type_id"],"pos":r["pos"],"attempts":[att.get(i) for i in range(1,6)],"attemptIdx":idx,"resultId":rid,"hitsCount":len(hits)})
json.dump(out,open(OUT_DIR+"wr_holders.json","w"),ensure_ascii=False,indent=1)
print(len(out))

h=json.load(open(OUT_DIR+"wr_holders.json"))
need={(o["competition"],o["event"]) for o in h if not o.get("missing")}
out=collections.defaultdict(list)
with open(D+"WCA_export_scrambles.tsv",newline="",encoding="utf-8") as f:
    r=csv.reader(f,delimiter="\t"); hd=next(r)
    for row in r:
        d=dict(zip(hd,row))
        if (d["competition_id"],d["event_id"]) in need:
            out[d["competition_id"]+"|"+d["event_id"]].append([d["round_type_id"],d["group_id"],d["is_extra"],int(d["scramble_num"]),d["scramble"]])
json.dump(out,open(OUT_DIR+"scr_all.json","w"),ensure_ascii=False)
print(len(out))
