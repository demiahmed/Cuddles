"""Fill the DEV database with realistic, fully synthetic test data.

    docker compose -f docker-compose.dev.yml exec api-dev python -m app.dev_seed
    ... python -m app.dev_seed --no-pregnancy    # periods/intimacy/wellness only (to try "start pregnancy")
    ... python -m app.dev_seed --reset           # wipe the dev database first, then seed
    ... python -m app.dev_seed --clear-pregnancy # remove ONLY pregnancy data (tables recreated, photos deleted)

Safety: refuses to run unless CUDDLES_DEV_SEED=1. Only docker-compose.dev.yml sets that, and it
points the API at ./instance-dev, so the real database in ./instance is never touched.
Nothing here is real data. No push notifications are sent.
"""
import argparse
import os
import random
import struct
import sys
import zlib
from datetime import date, datetime, timedelta

if os.environ.get('CUDDLES_DEV_SEED') != '1':
    sys.exit('Refusing to seed: CUDDLES_DEV_SEED is not set to 1 (this only runs in the dev compose stack).')

from app.app_factory import create_app  # noqa: E402
from app.models import (  # noqa: E402
    ChecklistItem, DailyLog, JournalEntry, KickLog, Period, Pregnancy, Sex, WeightLog, db,
)
from app.services.entries_service import EntriesService  # noqa: E402
from app.services.pregnancy_service import PregnancyService  # noqa: E402
from app.services.wellness_service import WellnessService  # noqa: E402

rng = random.Random(42)  # deterministic: same data every run

PREGNANCY_DAYS_IN = 129  # 18 weeks + 3 days


def png_bytes(week: int, w: int = 240, h: int = 320) -> bytes:
    """A small pastel placeholder 'bump photo' (valid PNG, no image library needed)."""
    t = week / 40
    top = (int(250 - 40 * t), int(226 - 70 * t), int(180 - 90 * t))
    bot = (int(214 - 60 * t), int(150 - 60 * t), int(80 - 40 * t))
    cx, cy, r = w // 2, int(h * 0.62), int(34 + 56 * t)
    rows = []
    for y in range(h):
        k = y / (h - 1)
        base = [int(top[i] + (bot[i] - top[i]) * k) for i in range(3)]
        row = bytearray([0])
        for x in range(w):
            inside = (x - cx) ** 2 + ((y - cy) * 1.15) ** 2 < r * r
            c = [min(255, v + 28) for v in base] if inside else base
            row += bytes(c)
        rows.append(bytes(row))
    raw = b''.join(rows)

    def chunk(tag: bytes, data: bytes) -> bytes:
        body = tag + data
        return struct.pack('>I', len(data)) + body + struct.pack('>I', zlib.crc32(body) & 0xFFFFFFFF)

    return (
        b'\x89PNG\r\n\x1a\n'
        + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
        + chunk(b'IDAT', zlib.compress(raw, 9))
        + chunk(b'IEND', b'')
    )


def reset_all():
    for model in (KickLog, WeightLog, JournalEntry, ChecklistItem, Pregnancy, DailyLog, Sex, Period):
        db.session.query(model).delete()
    db.session.commit()
    photos = PregnancyService.photo_dir()
    for name in os.listdir(photos):
        try:
            os.remove(os.path.join(photos, name))
        except OSError:
            pass
    print('Dev database cleared.')


def clear_pregnancy():
    """Drop and recreate just the pregnancy tables (dev only), keeping periods/intimacy/wellness."""
    for table in ('pregnancy_kick', 'pregnancy_weight', 'pregnancy_journal', 'pregnancy_checklist', 'pregnancy'):
        db.session.execute(db.text(f'DROP TABLE IF EXISTS {table}'))
    try:
        db.session.execute(db.text("DELETE FROM schema_migrations WHERE id = '001_pregnancy'"))
    except Exception:
        db.session.rollback()
    db.session.commit()
    db.create_all()
    photos = PregnancyService.photo_dir()
    for name in os.listdir(photos):
        try:
            os.remove(os.path.join(photos, name))
        except OSError:
            pass
    print('Pregnancy data cleared (other test data kept).')


def seed_cycles(today: date, last_lmp: date):
    """Six past periods ending with the one that starts the pregnancy."""
    lengths = [29, 28, 30, 28, 29]
    starts = [last_lmp]
    for length in lengths:
        starts.append(starts[-1] - timedelta(days=length))
    starts.reverse()  # oldest first
    symptoms_pool = ['cramps', 'headache', 'bloating', 'fatigue', 'back pain']
    for s in starts:
        EntriesService.create_entry({
            'entry_type': 'period_start', 'datetime': f'{s.isoformat()}T00:00:00',
            'flow': rng.choice(['medium', 'heavy', 'medium']),
            'pain': rng.randint(1, 4), 'symptoms': rng.sample(symptoms_pool, 2),
        })
        e = s + timedelta(days=rng.choice([4, 5, 5, 6]))
        EntriesService.create_entry({
            'entry_type': 'period_end', 'datetime': f'{e.isoformat()}T00:00:00', 'flow': 'light',
        })
    return len(starts)


def seed_intimacy(today: date, last_lmp: date):
    # Mostly before the pregnancy began, with a few since.
    count = 0
    d = last_lmp - timedelta(days=95)
    while d <= today - timedelta(days=3):
        if rng.random() < 0.2:
            EntriesService.create_entry({
                'entry_type': 'sex',
                'datetime': f'{d.isoformat()}T{rng.choice(["07:30", "13:00", "21:30", "23:00"])}:00',
                'protected': rng.choice(['protected', 'unprotected', 'unprotected']) if d < last_lmp else 'unprotected',
                'satisfaction': rng.randint(3, 5),
                'time_of_day': rng.choice(['07:30:00', '13:00:00', '21:30:00', '23:00:00']),
            })
            count += 1
        d += timedelta(days=1)
    return count


def seed_wellness(today: date):
    foods = ['poor', 'fair', 'good', 'good', 'excellent']
    for i in range(45, -1, -1):
        d = today - timedelta(days=i)
        if rng.random() < 0.12:
            continue  # a few missed days, like real life
        mood = rng.choices([2, 3, 4, 5], weights=[1, 3, 4, 2])[0]
        pain = rng.random() < 0.15
        WellnessService.save_entry({
            'date': d.isoformat(), 'mood_score': mood, 'energy_level': rng.randint(2, 5),
            'stress_level': rng.randint(1, 4), 'sleep_hours': round(rng.uniform(5.5, 9), 1),
            'sleep_quality': rng.randint(2, 5), 'food_quality': rng.choice(foods),
            'workout': rng.random() < 0.35, 'workout_type': ['walk'] if rng.random() < 0.5 else ['yoga'],
            'has_pain': pain, 'pain_locations': ['lower back'] if pain else [], 'pain_level': rng.randint(2, 6) if pain else None,
            'partner_rating': rng.randint(3, 5), 'notes': None,
        })


def seed_pregnancy(today: date, lmp: date):
    PregnancyService.start('lmp', lmp.isoformat(), test_date=(lmp + timedelta(days=30)).isoformat())
    preg = PregnancyService.get_active()

    # checklist: a few things already packed
    for item in ChecklistItem.query.filter_by(pregnancy_id=preg.id, kind='bag').order_by(ChecklistItem.position).limit(5):
        item.done = True
    for item in ChecklistItem.query.filter_by(pregnancy_id=preg.id, kind='plan').order_by(ChecklistItem.position).limit(2):
        item.done = True

    # kicks: last 7 days, busier lately; direct inserts so no push is attempted
    for back in range(6, -1, -1):
        day = today - timedelta(days=back)
        for _ in range(rng.randint(3, 8) + (6 - back) // 2):
            t = f'{rng.randint(8, 22):02d}:{rng.randint(0, 59):02d}:{rng.randint(0, 59):02d}'
            db.session.add(KickLog(pregnancy_id=preg.id, date=day.isoformat(), time=t))
    # make "today" end before now so the last-kick time is believable
    # weights: roughly weekly since week 8
    kg = 58.0
    for wk in range(8, 19):
        kg += rng.uniform(0.2, 0.6) if wk > 12 else rng.uniform(-0.1, 0.3)
        d = lmp + timedelta(days=wk * 7 + 2)
        if d <= today:
            db.session.add(WeightLog(pregnancy_id=preg.id, date=d.isoformat(), weight_kg=round(kg, 1)))
    db.session.commit()

    # journal with placeholder photos
    notes = {
        8: 'Positive test was a week ago and it still feels unreal. Tired all the time.',
        12: 'First scan today. Heard the heartbeat. Cried a lot.',
        16: 'Nausea finally gone. Appetite is back with a vengeance.',
        18: 'Maybe felt the first flutters this morning? Not sure yet.',
    }
    for wk, note in notes.items():
        d = lmp + timedelta(days=wk * 7 + 1)
        if d <= today:
            PregnancyService.add_journal(d.isoformat(), note, png_bytes(wk))
    # one note-only entry
    PregnancyService.add_journal((today - timedelta(days=1)).isoformat(), 'Craving oranges. Again.', None)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--reset', action='store_true', help='clear the dev database before seeding')
    parser.add_argument('--no-pregnancy', action='store_true', help='skip the pregnancy (to test starting one)')
    parser.add_argument('--clear-pregnancy', action='store_true', help='remove only the pregnancy data')
    args = parser.parse_args()

    app = create_app()
    with app.app_context():
        if args.clear_pregnancy:
            clear_pregnancy()
            return
        if args.reset:
            reset_all()
        elif Period.query.first() or Pregnancy.query.first():
            sys.exit('Dev database already has data. Re-run with --reset to wipe and reseed it.')

        today = date.today()
        # No pregnancy: end the last period ~3 weeks ago so a cycle prediction is visible.
        last_lmp = today - timedelta(days=PREGNANCY_DAYS_IN if not args.no_pregnancy else 21)
        n_periods = seed_cycles(today, last_lmp)
        n_sex = seed_intimacy(today, last_lmp)
        seed_wellness(today)
        print(f'Seeded {n_periods} periods, {n_sex} intimacy entries, ~45 days of wellness logs.')
        if not args.no_pregnancy:
            seed_pregnancy(today, last_lmp)
            state = PregnancyService.state()['active']
            print(f"Seeded pregnancy: week {state['week']} + {state['day']}d, due {state['due_date']}, "
                  f"kicks, weights, journal with photos, checklists.")
        else:
            print('Skipped pregnancy: open the Baby tab and start one yourself.')


if __name__ == '__main__':
    main()
