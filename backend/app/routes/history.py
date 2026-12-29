from collections import Counter
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from .. import db
from ..auth import User, required_user
from ..schemas import AccountIn

router = APIRouter(prefix="/api", tags=["user data"])


@router.get("/history")
async def list_history(user: User = Depends(required_user)):
    return await db.request(user, "GET", "scans", params={"select": "id,scan_type,risk_score,risk_level,category,input_preview,created_at", "order": "created_at.desc", "limit": "500"})


@router.get("/history/{scan_id}")
async def get_scan(scan_id: UUID, user: User = Depends(required_user)):
    rows = await db.request(user, "GET", "scan_results", params={"select": "report", "scan_id": f"eq.{scan_id}"})
    if not rows:
        raise HTTPException(404, "Report not found.")
    return {**rows[0]["report"], "id": str(scan_id), "saved": True}


@router.delete("/history/{scan_id}")
async def delete_scan(scan_id: UUID, user: User = Depends(required_user)):
    rows = await db.request(user, "DELETE", "scans", params={"id": f"eq.{scan_id}"}, prefer="return=representation")
    if not rows:
        raise HTTPException(404, "Report not found.")
    return {"deleted": 1}


@router.delete("/history")
async def delete_all(user: User = Depends(required_user)):
    rows = await db.request(user, "DELETE", "scans", params={"user_id": f"eq.{user.id}"}, prefer="return=representation")
    return {"deleted": len(rows or [])}


@router.get("/dashboard")
async def dashboard(user: User = Depends(required_user)):
    return await db.request(user, "POST", "rpc/dashboard_stats", json={})


@router.get("/intel/graph")
async def graph(user: User = Depends(required_user)):
    rows = await db.request(user, "GET", "threat_indicators", params={"select": "scan_id,kind,value", "order": "created_at.desc", "limit": "400"})
    counts = Counter((r["kind"], r["value"]) for r in rows)
    scans = list(dict.fromkeys(r["scan_id"] for r in rows))
    nodes = [{"id": f"scan:{s}", "kind": "scan", "label": f"Scan {s[:6]}"} for s in scans]
    nodes += [{"id": f"{k}:{v}", "kind": k, "label": v, "count": n} for (k, v), n in counts.items()]
    edges = [{"source": f"scan:{r['scan_id']}", "target": f"{r['kind']}:{r['value']}"} for r in rows]
    return {"nodes": nodes, "edges": edges}


@router.get("/account")
async def get_account(user: User = Depends(required_user)):
    profile = await db.request(user, "GET", "profiles", params={"select": "full_name"})
    prefs = await db.request(user, "GET", "user_preferences", params={"select": "language,save_history"})
    return {"full_name": "", "language": "english", "save_history": True, **(profile[0] if profile else {}), **(prefs[0] if prefs else {})}


@router.put("/account")
async def put_account(body: AccountIn, user: User = Depends(required_user)):
    merge = "resolution=merge-duplicates,return=minimal"
    await db.request(user, "POST", "profiles", json={"id": user.id, "full_name": body.full_name}, prefer=merge)
    await db.request(user, "POST", "user_preferences", json={"user_id": user.id, "language": body.language, "save_history": body.save_history}, prefer=merge)
    return body
