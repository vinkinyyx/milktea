"""Extra static design checks. These do not execute the game, SDK, SQL or server."""
import csv, json, re
from collections import Counter
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
PROJECT_ROOT=ROOT.parent
PHASES = ["P0", "P1-A", "P1-B", "P1-C", "P1-D", "P2", "P3-A", "P3-B", "P3-C", "P4-A", "P4-B", "P4-C", "P4-D"]

def check_value(value,schema,schemas):
    if "$ref" in schema:return check_value(value,schemas[schema["$ref"].split("/")[-1]],schemas)
    if "oneOf" in schema:return sum(check_value(value,s,schemas) for s in schema["oneOf"])==1
    if "const" in schema and value!=schema["const"]:return False
    if "enum" in schema and value not in schema["enum"]:return False
    t=schema.get("type")
    if isinstance(t,list):
        if value is None:return "null" in t
        return any(check_value(value,dict(schema,type=x),schemas) for x in t if x!="null")
    if t=="object":
        if not isinstance(value,dict):return False
        if any(k not in value for k in schema.get("required",[])):return False
        props=schema.get("properties",{})
        if schema.get("additionalProperties") is False and any(k not in props for k in value):return False
        return all(check_value(v,props[k],schemas) for k,v in value.items() if k in props)
    if t=="array":
        if not isinstance(value,list):return False
        if not schema.get("minItems",0)<=len(value)<=schema.get("maxItems",10**9):return False
        if schema.get("uniqueItems") and len({json.dumps(x,sort_keys=True) for x in value})!=len(value):return False
        return all(check_value(x,schema.get("items",{}),schemas) for x in value)
    if t in ["integer","number"]:
        if isinstance(value,bool) or not isinstance(value,(int,float)):return False
        if t=="integer" and not isinstance(value,int):return False
        return schema.get("minimum",float("-inf"))<=value<=schema.get("maximum",float("inf"))
    if t=="string":
        if not isinstance(value,str):return False
        if not schema.get("minLength",0)<=len(value)<=schema.get("maxLength",10**9):return False
        if "pattern" in schema and not re.search(schema["pattern"],value):return False
        if schema.get("format")=="uuid" and not re.fullmatch(r"[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}",value):return False
    if t=="boolean" and not isinstance(value,bool):return False
    return True

def extended_checks():
    roadmap = (PROJECT_ROOT / "docs/project/roadmap.md").read_text(encoding="utf-8")
    stage_rows = re.findall(r"^\| (P[0-4](?:-[A-D])?) \| ([^|]+)\| ([^|]+)\| ([^|]+)\|$", roadmap, re.M)
    assert [phase for phase, *_ in stage_rows] == PHASES
    assert all(len(field.strip()) > 4 for _, *fields in stage_rows for field in fields)
    douyin = (PROJECT_ROOT / "platforms/douyin/docs/p2-douyin.md").read_text(encoding="utf-8")
    assert len(douyin) > 800 and "验收" in douyin
    payload=json.loads((ROOT/"assets/image-elements.json").read_text(encoding="utf-8"))
    rows=payload["assets"]; ids={r["asset_id"] for r in rows}
    assert len(ids)==len(rows)==213
    for r in rows:
        assert re.fullmatch("[a-z0-9_]+",r["asset_id"])
        assert all(str(v).strip() for k,v in r.items() if k not in ["source_asset_id"])
        if r["source_asset_id"]:
            assert r["source_asset_id"] in ids or r["source_asset_id"].startswith("runtime:")
        assert r["production_method"] in ["new_draw","derived","engine","platform"]
        if r["nine_slice"]!="none":
            l,t,rr,b=map(int,r["nine_slice"].split(","))
            m=re.search(r"(\d+)x(\d+)",r["export_spec"]);assert m
            assert l+rr<=int(m[1]) and t+b<=int(m[2]),r["asset_id"]
    with (ROOT/"assets/image-elements.csv").open(encoding="utf-8",newline="") as f:
        assert list(csv.DictReader(f))==rows
    for stage in ["classic","coconut_green","taro_boba","brown_sugar","mochi_special"]:
        assert all("spr_cup_"+stage+"_"+layer in ids for layer in ["back","tea","front","rim_back","rim_front","base","label"])
    api=json.loads((ROOT/"contracts/api.openapi.json").read_text(encoding="utf-8"))
    schemas=api["components"]["schemas"];refs=[]
    def walk(x):
        if isinstance(x,dict):
            if "$ref" in x:
                value=api
                for key in x["$ref"].split("/")[1:]:value=value[key]
                refs.append(x["$ref"])
            for v in x.values():walk(v)
        elif isinstance(x,list):
            for v in x:walk(v)
    walk(api)
    ops=[(path,method,op) for path,methods in api["paths"].items() for method,op in methods.items() if method in ["get","put","post","delete","patch"]]
    op_ids=[op["operationId"] for _,_,op in ops];assert len(set(op_ids))==len(op_ids)
    fixture=json.loads((ROOT/"contracts/examples.json").read_text(encoding="utf-8"))
    for key,typ in [("sample_run_start","RunStart"),("sample_run_started","RunStarted"),("sample_coupon_balance","CouponBalance")]:
        assert check_value(fixture[key],schemas[typ],schemas),(key,typ)
    uid="11111111-1111-4111-8111-111111111111"
    base=dict(runId=uid,commandId=uid,sequence=0,tick=0)
    valid=[dict(base,kind="DROP",xDu=375),dict(base,kind="SHAKE",source="base"),dict(base,kind="SHAKE",source="coupon",consumeEventId=uid)]
    invalid=[dict(base,kind="DROP"),dict(base,kind="SHAKE",source="coupon"),dict(base,kind="PAUSE",xDu=375)]
    assert all(check_value(v,schemas["Command"],schemas) for v in valid)
    assert not any(check_value(v,schemas["Command"],schemas) for v in invalid)
    evt=dict(eventId=uid,runId=uid,tick=10,kind="MergeCommitted",parents=[1,2],childId=3,childLevel=2,scoreDelta=10,units=2,positionDu={"x":375,"y":300})
    assert check_value(evt,schemas["Event"],schemas)
    assert not check_value({k:v for k,v in evt.items() if k!="parents"},schemas["Event"],schemas)
    assert not check_value(dict(evt,parents=[1,1]),schemas["Event"],schemas)
    x=fixture["rng"]["seed"];vals=[]
    for _ in range(5):
        x^=(x<<13)&0xffffffff;x^=x>>17;x^=(x<<5)&0xffffffff;x&=0xffffffff;vals.append(x)
    assert vals==fixture["rng"]["first_u32"]
    assert [1 if x/2**32<.55 else 2 if x/2**32<.85 else 3 for x in vals]==fixture["rng"]["first_levels"]
    scores=fixture["rank"]["scores"]
    assert [1+sum(y>x for y in scores) for x in scores]==fixture["rank"]["expected_ranks"]
    policy=json.loads((PROJECT_ROOT/"platforms/taptap/config/rewarded-ad-policy.json").read_text(encoding="utf-8"))
    assert not policy["enabled"] and policy["maxExtraShakesPerRun"] == policy["maxDailyRewardedShakes"] == 5
    assert len(re.findall(r"AC-\d{3}",(PROJECT_ROOT/"docs/qa/acceptance.md").read_text(encoding="utf-8")))==45
    return {"phase_designs":len(PHASES),"image_items":len(rows),"image_methods":dict(Counter(r["production_method"] for r in rows)),
        "api_operations":len(ops),"api_local_refs_checked":len(refs),"wire_fixture_checks":12,
        "phase_acceptance_cases":45,"schema_validation_scope":"Authored JSON-schema subset, internal refs and fixtures only; not a full OpenAPI certification"}
