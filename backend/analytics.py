import csv
import io
from collections import defaultdict
from datetime import datetime


FUNNEL_STAGES = (
    "product_viewed",
    "added_to_cart",
    "checkout_started",
    "order_completed",
)


def _parse_timestamp(value: str) -> datetime:
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (TypeError, ValueError) as error:
        raise ValueError("CSV timestamps must be valid ISO-8601 values.") from error


def _parse_bool(value: str) -> bool:
    return str(value).strip().lower() in ("true", "1", "yes")


def analyze_events_from_csv_text(csv_text: str) -> dict:
    reader = csv.DictReader(io.StringIO(csv_text))
    required_fields = {
        "user_id", "name", "event_name", "timestamp", "cart_value",
        "past_orders", "whatsapp_opt_in",
    }
    if not reader.fieldnames or not required_fields.issubset(set(reader.fieldnames)):
        raise ValueError("CSV must include user_id, name, event_name, timestamp, cart_value, past_orders, and whatsapp_opt_in.")

    rows = []
    user_events = defaultdict(list)
    funnel_users = {stage: set() for stage in FUNNEL_STAGES}
    for line_number, row in enumerate(reader, start=2):
        if not row.get("user_id") or not row.get("event_name"):
            raise ValueError("CSV contains a row without user_id or event_name at line " + str(line_number) + ".")
        try:
            timestamp = _parse_timestamp(row.get("timestamp", ""))
            cart_value = float(row.get("cart_value", "0") or 0)
            past_orders = int(row.get("past_orders", "0") or 0)
        except (ValueError, TypeError) as error:
            raise ValueError("CSV contains an invalid timestamp, cart_value, or past_orders at line " + str(line_number) + ".") from error

        normalized = {
            "user_id": row["user_id"].strip(),
            "name": (row.get("name") or "").strip(),
            "event_name": row["event_name"].strip(),
            "timestamp": row["timestamp"].strip(),
            "_datetime": timestamp,
            "cart_value": cart_value,
            "past_orders": past_orders,
            "whatsapp_opt_in": _parse_bool(row.get("whatsapp_opt_in", "")),
        }
        rows.append(normalized)
        user_events[normalized["user_id"]].append(normalized)
        if normalized["event_name"] in funnel_users:
            funnel_users[normalized["event_name"]].add(normalized["user_id"])

    if not rows:
        raise ValueError("CSV contains no event rows.")

    user_profiles = {}
    for user_id, events in user_events.items():
        events.sort(key=lambda event: event["_datetime"])
        latest_event = events[-1]
        user_profiles[user_id] = {
            "user_id": user_id,
            "name": latest_event["name"] or events[0]["name"],
            "cart_value": latest_event["cart_value"],
            "past_orders": max(event["past_orders"] for event in events),
            "whatsapp_opt_in": any(event["whatsapp_opt_in"] for event in events),
            "latest_event": latest_event,
            "events": events,
        }

    now = datetime.now()
    recent_abandoners = []
    lapsed_buyers = []
    for profile in user_profiles.values():
        events = profile["events"]
        has_completed_order = any(event["event_name"] == "order_completed" for event in events)
        eligible_cart_events = [
            event for event in events
            if event["event_name"] in ("added_to_cart", "checkout_started")
            and 0 <= (now - event["_datetime"].replace(tzinfo=None)).total_seconds() <= 6 * 60 * 60
            and 2000 <= event["cart_value"] <= 6500
        ]
        if eligible_cart_events and not has_completed_order:
            latest_eligible = eligible_cart_events[-1]
            recent_abandoners.append({**profile, "cart_value": latest_eligible["cart_value"]})

        age_days = (now - profile["latest_event"]["_datetime"].replace(tzinfo=None)).total_seconds() / 86400
        if profile["past_orders"] >= 2 and 21 <= age_days <= 45:
            lapsed_buyers.append(profile)

    def make_leak(leak_id: str, title: str, leak_type: str, summary: str, cohort: list, revenue_values: list) -> dict:
        sample_users = [
            {
                "user_id": profile["user_id"],
                "name": profile["name"],
                "cart_value": round(profile["cart_value"], 2),
                "whatsapp_opt_in": profile["whatsapp_opt_in"],
            }
            for profile in cohort[:5]
        ]
        return {
            "leak_id": leak_id,
            "title": title,
            "leak_type": leak_type,
            "summary": summary,
            "target_user_count": len(cohort),
            "estimated_revenue_at_risk": round(sum(revenue_values), 2),
            "whatsapp_eligible_count": sum(1 for profile in cohort if profile["whatsapp_opt_in"]),
            "sample_users": sample_users,
        }

    cart_revenue = [profile["cart_value"] for profile in recent_abandoners]
    lapsed_revenue = [profile["past_orders"] * 1499 for profile in lapsed_buyers]
    funnel = {stage: len(funnel_users[stage]) for stage in FUNNEL_STAGES}
    viewed_users = funnel["product_viewed"]
    purchased_users = funnel["order_completed"]
    dropoff = ((viewed_users - len(funnel_users["order_completed"] & funnel_users["product_viewed"])) / viewed_users * 100) if viewed_users else 0

    preview_rows = []
    for row in rows[:10]:
        preview_rows.append({
            "user_id": row["user_id"],
            "name": row["name"],
            "event_name": row["event_name"],
            "timestamp": row["timestamp"],
            "cart_value": round(row["cart_value"], 2),
            "past_orders": row["past_orders"],
            "whatsapp_opt_in": row["whatsapp_opt_in"],
        })

    return {
        "total_events": len(rows),
        "total_users": len(user_profiles),
        "funnel": funnel,
        "overall_dropoff_pct": round(dropoff, 1),
        "leaks": [
            make_leak(
                "high_value_cart_abandoners",
                "High-Value Cart Abandoners",
                "cart_abandonment",
                "Shoppers left a high-value cart or checkout unfinished within the last six hours.",
                recent_abandoners,
                cart_revenue,
            ),
            make_leak(
                "lapsed_repeat_buyers",
                "Lapsed Repeat Buyers",
                "lapsed_repeat_buyers",
                "Repeat customers with no activity for 21–45 days and a strong history of past orders.",
                lapsed_buyers,
                lapsed_revenue,
            ),
        ],
        "preview_rows": preview_rows,
    }
