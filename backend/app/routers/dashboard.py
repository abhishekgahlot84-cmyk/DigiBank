from __future__ import annotations

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import SystemSetting, Transaction, VerificationLog
from ..schemas import DashboardOverviewOut

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def _parse_cutoff(date_range: str) -> datetime | None:
    now = datetime.now(timezone.utc)
    if date_range == "7d":
        return now - timedelta(days=7)
    if date_range == "30d":
        return now - timedelta(days=30)
    if date_range == "90d":
        return now - timedelta(days=90)
    return None


@router.get("/overview", response_model=DashboardOverviewOut)
def get_dashboard_overview(
    date_range: str = Query(default="all", pattern="^(7d|30d|90d|all)$"),
    status: str = Query(default="All"),
    bank: str = Query(default="All"),
    db: Session = Depends(get_db),
):
    cutoff = _parse_cutoff(date_range)

    txn_q = db.query(Transaction)
    log_q = db.query(VerificationLog)

    if cutoff is not None:
        txn_q = txn_q.filter(Transaction.created_at >= cutoff)
        log_q = log_q.filter(VerificationLog.created_at >= cutoff)
    if status != "All":
        txn_q = txn_q.filter(Transaction.final_result == status)
        log_q = log_q.filter(VerificationLog.final_status == status)
    if bank != "All":
        txn_q = txn_q.filter((Transaction.sender_bank == bank) | (Transaction.receiver_bank == bank))
        log_q = log_q.filter((VerificationLog.sender_bank == bank) | (VerificationLog.receiver_bank == bank))

    txns = txn_q.order_by(Transaction.created_at.asc()).all()
    logs = log_q.order_by(VerificationLog.created_at.desc()).all()

    total_value = sum(t.amount_inr for t in txns)
    verified_txns = [t for t in txns if t.final_result == "Verified"]
    rejected_txns = [t for t in txns if t.final_result == "Rejected"]
    pending_txns = [t for t in txns if t.final_result == "Pending"]

    verified_value = sum(t.amount_inr for t in verified_txns)
    rejected_value = sum(t.amount_inr for t in rejected_txns)
    pending_value = sum(t.amount_inr for t in pending_txns)

    # Monthly / period activity series for Card 2
    buckets: dict[str, dict[str, float | int]] = defaultdict(
        lambda: {"verified_count": 0, "rejected_count": 0, "verified_value": 0.0, "rejected_value": 0.0}
    )
    for t in txns:
        label = t.created_at.strftime("%b %Y") if date_range in ("all", "90d") else t.created_at.strftime("%d %b")
        if t.final_result == "Verified":
            buckets[label]["verified_count"] += 1
            buckets[label]["verified_value"] += t.amount_inr
        elif t.final_result == "Rejected":
            buckets[label]["rejected_count"] += 1
            buckets[label]["rejected_value"] += t.amount_inr

    activity_series = [
        {
            "period": period,
            "verified_count": vals["verified_count"],
            "rejected_count": vals["rejected_count"],
            "verified_value": round(vals["verified_value"], 2),
            "rejected_value": round(vals["rejected_value"], 2),
        }
        for period, vals in buckets.items()
    ]

    # Security overview metrics (Card 3)
    total_logs = len(logs)
    sha_valid = sum(1 for l in logs if l.sha256_result == "Valid")
    rsa_valid = sum(1 for l in logs if l.rsa_result == "Valid")
    hmac_valid = sum(1 for l in logs if l.hmac_result == "Valid")
    successful_logs = sum(1 for l in logs if l.final_status == "Verified")
    failed_logs = sum(1 for l in logs if l.final_status == "Rejected")

    avg_time_ms = round(
        sum(l.verification_time_ms for l in logs) / total_logs, 2
    ) if total_logs else 0.0

    health_pct = round((successful_logs / total_logs) * 100, 1) if total_logs else 100.0

    # Monthly transaction limit (Card 4)
    limit_row = db.get(SystemSetting, "monthly_limit_inr")
    configured_limit = float(limit_row.value) if limit_row else 50000000.0
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    month_txns = db.query(Transaction).filter(Transaction.created_at >= month_start).all()
    monthly_total_value = sum(t.amount_inr for t in month_txns) if month_txns else total_value
    utilization_pct = round(min((monthly_total_value / configured_limit) * 100, 100.0), 1) if configured_limit else 0.0

    total_txn_count = len(txns)
    success_rate = round((len(verified_txns) / total_txn_count) * 100, 1) if total_txn_count else 0.0
    rejected_rate = round((len(rejected_txns) / total_txn_count) * 100, 1) if total_txn_count else 0.0

    # Real notifications from latest verification events (especially rejections)
    notifications = [
        {
            "id": l.verification_id,
            "transaction_id": l.transaction_id,
            "title": (
                "Cryptographic Verification Rejected"
                if l.final_status == "Rejected"
                else "Transaction Verified"
                if l.final_status == "Verified"
                else "Pending Clearing Review"
            ),
            "detail": l.failure_reason or f"{l.sender_bank} → {l.receiver_bank} (₹{l.amount_inr:,.2f})",
            "status": l.final_status,
            "timestamp": l.created_at.isoformat(),
        }
        for l in logs[:6]
    ]

    return DashboardOverviewOut(
        date_range=date_range,
        transaction_value_overview={
            "total_value": round(total_value, 2),
            "verified_value": round(verified_value, 2),
            "rejected_value": round(rejected_value, 2),
            "pending_value": round(pending_value, 2),
            "distribution": [
                {"name": "Verified", "value": round(verified_value, 2), "count": len(verified_txns)},
                {"name": "Rejected", "value": round(rejected_value, 2), "count": len(rejected_txns)},
                {"name": "Pending", "value": round(pending_value, 2), "count": len(pending_txns)},
            ],
        },
        transaction_activity=activity_series,
        security_overview={
            "sha256_status": "Operational",
            "sha256_pass_rate": round((sha_valid / total_logs) * 100, 1) if total_logs else 100.0,
            "rsa_status": "RSA-PSS 2048 Active",
            "rsa_pass_rate": round((rsa_valid / total_logs) * 100, 1) if total_logs else 100.0,
            "hmac_status": "HMAC-SHA256 Active",
            "hmac_pass_rate": round((hmac_valid / total_logs) * 100, 1) if total_logs else 100.0,
            "overall_health_pct": health_pct,
        },
        monthly_transaction_limit={
            "simulated_total_value": round(monthly_total_value, 2),
            "configured_limit_inr": round(configured_limit, 2),
            "utilization_pct": utilization_pct,
            "remaining_inr": round(max(configured_limit - monthly_total_value, 0.0), 2),
        },
        security_performance={
            "total_requests": total_logs,
            "successful_verifications": successful_logs,
            "failed_verifications": failed_logs,
            "average_verification_ms": avg_time_ms,
        },
        transaction_activity_score={
            "total_transactions": total_txn_count,
            "verified_count": len(verified_txns),
            "rejected_count": len(rejected_txns),
            "pending_count": len(pending_txns),
            "success_percentage": success_rate,
            "rejected_percentage": rejected_rate,
        },
        notifications=notifications,
    )
