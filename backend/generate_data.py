import csv
import random
from datetime import datetime, timedelta


FIRST_NAMES = [
    "Aarav", "Aditi", "Aisha", "Ananya", "Arjun", "Diya", "Ishaan", "Kabir",
    "Kavya", "Kiara", "Mira", "Neha", "Rohan", "Saanvi", "Vihaan", "Zoya",
    "Advait", "Anika", "Dev", "Ira", "Meera", "Nikhil", "Prisha", "Reyansh",
    "Sara", "Shreya", "Tara", "Ved", "Yash", "Ishita",
]
LAST_NAMES = [
    "Agarwal", "Bansal", "Chopra", "Desai", "Gupta", "Iyer", "Jain", "Kapoor",
    "Khanna", "Kumar", "Malhotra", "Mehta", "Nair", "Patel", "Rao", "Reddy",
    "Shah", "Sharma", "Singh", "Verma", "Das", "Joshi", "Menon", "Mishra",
    "Pillai", "Saxena", "Sethi", "Thakur", "Trivedi", "Kulkarni",
]
EVENT_NAMES = [
    "product_viewed",
    "added_to_cart",
    "checkout_started",
    "order_completed",
]
FIELDS = [
    "user_id",
    "name",
    "email",
    "phone",
    "event_name",
    "timestamp",
    "cart_value",
    "past_orders",
    "whatsapp_opt_in",
]


def generate_mock_csv(filepath: str = "mock_events.csv") -> str:
    random.seed(41)
    now = datetime.now()
    users = []
    for index in range(300):
        name = random.choice(FIRST_NAMES) + " " + random.choice(LAST_NAMES)
        users.append(
            {
                "user_id": "USR_" + str(1001 + index),
                "name": name,
                "email": name.lower().replace(" ", ".") + str(index + 1) + "@example.in",
                "phone": "+91-98" + str(random.randint(10000000, 99999999)),
                "past_orders": random.randint(0, 7),
                "whatsapp_opt_in": random.choice(["true", "false"]),
            }
        )

    shuffled_ids = list(range(300))
    random.shuffle(shuffled_ids)
    high_value_ids = set(shuffled_ids[:45])
    lapsed_ids = set(shuffled_ids[45:105])
    rows = []

    for index, user in enumerate(users):
        if index in high_value_ids:
            user["past_orders"] = random.randint(0, 4)
            cart_value = random.randint(2000, 6500)
            latest = now - timedelta(minutes=random.randint(5, 360))
            event_sequence = [
                "product_viewed",
                "product_viewed",
                "added_to_cart",
                "added_to_cart",
                "checkout_started",
            ]
            start = latest - timedelta(minutes=random.randint(20, 180))
            for event_index, event_name in enumerate(event_sequence):
                timestamp = start + (latest - start) * event_index / (len(event_sequence) - 1)
                rows.append({**user, "event_name": event_name, "timestamp": timestamp.isoformat(), "cart_value": cart_value})
        elif index in lapsed_ids:
            user["past_orders"] = random.randint(2, 8)
            latest = now - timedelta(days=random.randint(21, 44), hours=random.randint(0, 23))
            event_sequence = [
                "product_viewed",
                "added_to_cart",
                "order_completed",
                "product_viewed",
                "product_viewed",
            ]
            start = latest - timedelta(days=random.randint(2, 20))
            for event_index, event_name in enumerate(event_sequence):
                timestamp = start + (latest - start) * event_index / (len(event_sequence) - 1)
                rows.append({**user, "event_name": event_name, "timestamp": timestamp.isoformat(), "cart_value": random.randint(500, 7000)})
        else:
            latest_age_days = random.randint(0, 20) if random.random() < 0.75 else random.randint(46, 60)
            latest = now - timedelta(days=latest_age_days, hours=random.randint(0, 23))
            event_sequence = ["product_viewed"]
            progression = random.random()
            if progression >= 0.2:
                event_sequence.append("added_to_cart")
            if progression >= 0.6:
                event_sequence.append("checkout_started")
            if progression >= 0.85:
                event_sequence.append("order_completed")
            if "order_completed" in event_sequence:
                user["past_orders"] = random.randint(1, 6)
            else:
                user["past_orders"] = random.randint(0, 6)
            while len(event_sequence) < 5:
                event_sequence.append(random.choice(event_sequence))
            user_cart_value = random.randint(500, 9000)
            if (now - latest).total_seconds() <= 6 * 60 * 60 and "order_completed" not in event_sequence:
                user_cart_value = random.choice([1500, 7000])
            start = latest - timedelta(hours=random.randint(1, 120))
            for event_index, event_name in enumerate(event_sequence):
                timestamp = start + (latest - start) * event_index / (len(event_sequence) - 1)
                rows.append({**user, "event_name": event_name, "timestamp": timestamp.isoformat(), "cart_value": user_cart_value})

    rows.sort(key=lambda row: row["timestamp"])
    with open(filepath, "w", newline="", encoding="utf-8") as csv_file:
        writer = csv.DictWriter(csv_file, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    return filepath


if __name__ == "__main__":
    print("Generated demo dataset:", generate_mock_csv())
