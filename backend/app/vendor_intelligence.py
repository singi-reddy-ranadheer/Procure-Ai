from __future__ import annotations

import re
from datetime import date, datetime, timedelta


DATE_PATTERNS = (r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{4})\b", r"\b(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})\b")


def build_vendor_intelligence(matrix: dict, evidence: list[dict]) -> dict:
    requirements = matrix["requirements"]
    evaluations = {item["requirement_id"]: item for item in matrix["evaluations"]}
    dates = _tender_dates(requirements)
    benefits = _benefits(requirements, evidence)
    risks = _risks(requirements, evaluations)
    expiry = _expiry(evidence, dates)
    for item in expiry:
        if item["state"] in {"EXPIRES_BEFORE_BID_DEADLINE", "EXPIRES_DURING_BID_VALIDITY", "EXPIRED"}:
            risks.append({"severity": "CRITICAL", "requirement_id": None, "clause": None, "title": item["filename"], "why": item["explanation"], "vendor_evidence": item["filename"], "status": item["state"], "action": "Replace or renew the evidence document before submission."})
    critical = [item for item in risks if item["severity"] == "CRITICAL"]
    review = [item for item in risks if item["severity"] == "ATTENTION"] + [item for item in benefits if item["applicability"] == "REVIEW_REQUIRED"]
    actions = _actions(critical, review)
    statuses = [item["status"] for item in evaluations.values()]
    if critical:
        readiness_status = "ACTION_REQUIRED"
    elif review or "REVIEW" in statuses:
        readiness_status = "REVIEW_REQUIRED"
    elif statuses and all(status in {"PASS", "NOT_APPLICABLE"} for status in statuses):
        readiness_status = "READY"
    else:
        readiness_status = "REVIEW_REQUIRED"
    return {"tender_dates": dates, "benefits": benefits, "risks": risks, "expiry": expiry, "readiness": {"status": readiness_status, "satisfied": statuses.count("PASS"), "missing": statuses.count("MISSING"), "review": statuses.count("REVIEW"), "expired": statuses.count("EXPIRED"), "conflict": statuses.count("CONFLICT"), "actions": actions, "action_count": len(actions)}}


def _benefits(requirements: list[dict], evidence: list[dict]) -> list[dict]:
    results = []
    for requirement in requirements:
        text = f"{requirement.get('category', '')} {requirement.get('text', '')} {requirement.get('expected_evidence_type', '')}".lower()
        benefit_type = None
        if "emd" in text and any(term in text for term in ("exempt", "exemption", "waiver")):
            benefit_type = "EMD_EXEMPTION"
        elif any(term in text for term in ("turnover relaxation", "turnover exemption", "experience relaxation")):
            benefit_type = "TURNOVER_OR_EXPERIENCE_RELAXATION"
        elif any(term in text for term in ("mse preference", "mse purchase preference", "msme preference", "mse")):
            benefit_type = "MSE_PREFERENCE"
        elif any(term in text for term in ("make in india", "local content", "local-content", "mii")):
            benefit_type = "MAKE_IN_INDIA_LOCAL_CONTENT"
        elif any(term in text for term in ("udyam", "msme registration", "msme certificate")):
            benefit_type = "MSME_EVIDENCE"
        if not benefit_type:
            continue
        evidence_type = "UDYAM" if benefit_type == "MSME_EVIDENCE" or "msme" in text or "udyam" in text else requirement.get("expected_evidence_type", "DECLARATION")
        available = [item["id"] for item in evidence if evidence_type.lower() in item.get("document_type", "").lower() or evidence_type.lower() in item.get("filename", "").lower()]
        applicability = "REVIEW_REQUIRED" if requirement.get("confidence", 0) < 0.8 or requirement.get("extraction_status") == "REVIEW" else "POTENTIALLY_APPLICABLE"
        results.append({"id": f"benefit-{requirement['id']}", "type": benefit_type, "requirement_id": requirement["id"], "clause": requirement.get("clause_ref"), "meaning": requirement.get("text"), "applicability": applicability, "evidence_required": evidence_type, "evidence_status": "AVAILABLE" if available else "MISSING", "evidence_ids": available, "confidence": requirement.get("confidence", 0), "provenance": ["AI_EXTRACTED", "DETERMINISTIC_EVALUATED"], "disclaimer": "Potential provision detected from tender wording; this is not a legal exemption determination."})
    return results


def _risks(requirements: list[dict], evaluations: dict[str, dict]) -> list[dict]:
    results = []
    for requirement in requirements:
        evaluation = evaluations.get(requirement["id"], {})
        status = evaluation.get("status", "REVIEW")
        if status in {"PASS", "NOT_APPLICABLE"}:
            severity = "SATISFIED"
        elif requirement.get("mandatory") and status in {"MISSING", "EXPIRED", "CONFLICT"}:
            severity = "CRITICAL"
        else:
            severity = "ATTENTION"
        if severity == "SATISFIED" and not requirement.get("mandatory"):
            continue
        results.append({"severity": severity, "requirement_id": requirement["id"], "clause": requirement.get("clause_ref"), "title": requirement.get("category", "Requirement"), "why": evaluation.get("explanation", "Current deterministic evaluation requires review"), "vendor_evidence": ", ".join(item.get("filename", "") for item in evaluation.get("evidence", [])) or "No matching evidence", "status": status, "action": _action_for(requirement, status)})
    return results


def _expiry(evidence: list[dict], dates: dict) -> list[dict]:
    result = []
    deadline = _parse_date(dates.get("bid_deadline"))
    validity_end = _parse_date(dates.get("bid_validity_end"))
    for item in evidence:
        expiry = _parse_date(item.get("expiry_date"))
        if not expiry:
            continue
        if expiry < date.today():
            state = "EXPIRED"
            explanation = f"{item['filename']} expired on {expiry.isoformat()} before today."
        elif validity_end and expiry < validity_end:
            state = "EXPIRES_DURING_BID_VALIDITY"
            explanation = f"Expires {expiry.isoformat()}, before bid validity ends {validity_end.isoformat()}."
        elif deadline and expiry < deadline:
            state = "EXPIRES_BEFORE_BID_DEADLINE"
            explanation = f"Expires {expiry.isoformat()}, before bid deadline {deadline.isoformat()}."
        elif expiry <= date.today() + timedelta(days=30):
            state = "EXPIRING_SOON"
            explanation = f"Expires on {expiry.isoformat()}, within 30 days."
        else:
            state = "VALID"
            explanation = f"Valid through {expiry.isoformat()}."
        result.append({"evidence_id": item["id"], "filename": item["filename"], "expiry_date": expiry.isoformat(), "state": state, "explanation": explanation, "provenance": ["DETERMINISTIC_EVALUATED"]})
    return result


def _tender_dates(requirements: list[dict]) -> dict:
    result = {"bid_deadline": None, "bid_validity_end": None}
    for requirement in requirements:
        text = requirement.get("text", "")
        dates = [_parse_date(match) for pattern in DATE_PATTERNS for match in re.findall(pattern, text, flags=re.IGNORECASE)]
        dates = [item for item in dates if item]
        lower = text.lower()
        if dates and any(term in lower for term in ("deadline", "last date", "bid submission", "closing")):
            result["bid_deadline"] = max(dates).isoformat()
        if dates and "validity" in lower:
            result["bid_validity_end"] = max(dates).isoformat()
    return result


def _parse_date(value: str | None) -> date | None:
    if not value:
        return None
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%d %B %Y", "%d %b %Y"):
        try:
            return datetime.strptime(value, fmt).date()
        except ValueError:
            continue
    return None


def _action_for(requirement: dict, status: str) -> str:
    category = requirement.get("category", "").lower()
    if status == "EXPIRED":
        return "Replace or renew the expired evidence."
    if status == "CONFLICT":
        return "Resolve conflicting vendor evidence values."
    if "experience" in category:
        return "Add a qualifying work order or completion certificate."
    if "financial" in category:
        return "Add financial evidence satisfying the tender threshold."
    if "cert" in category or "technical" in category:
        return "Upload the required certificate or technical authorization."
    return "Add evidence satisfying this mandatory tender clause."


def _actions(critical: list[dict], review: list[dict]) -> list[dict]:
    ordered = [*critical, *review]
    return [{"rank": index, "requirement_id": item.get("requirement_id"), "title": item.get("title"), "action": item.get("action"), "status": item.get("status", "REVIEW"), "severity": item.get("severity", "REVIEW")} for index, item in enumerate(ordered[:10], 1)]
