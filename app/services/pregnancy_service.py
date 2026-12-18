import os
import threading
import uuid
from datetime import date, datetime, timedelta

from flask import current_app

from app.models.base import db
from app.models.period import Period
from app.models.pregnancy import (
    Pregnancy, KickLog, WeightLog, JournalEntry, ChecklistItem,
)

PREGNANCY_DAYS = 280
MAX_PHOTO_BYTES = 10 * 1024 * 1024

DEFAULT_BAG = [
    'ID and insurance / hospital papers', 'Birth plan copies', 'Phone and long charger',
    'Comfortable loose clothes', 'Nightwear and robe', 'Slippers or warm socks',
    'Toiletries', 'Nursing bra and breast pads', 'Snacks and water bottle',
    'Going-home outfit for you', 'Baby clothes (a few sizes)', 'Baby blanket',
    'Nappies and wipes', 'Car seat',
]
DEFAULT_PLAN = [
    'Who I want with me', 'Pain relief I would like to consider', 'Positions and environment (lights, music)',
    'Skin-to-skin straight after birth', 'Feeding plan', 'If things change: what matters most to us',
]

# Rough, commonly used size comparisons for the weekly nudge.
FRUIT = {
    4: 'poppy seed', 5: 'sesame seed', 6: 'lentil', 7: 'blueberry', 8: 'raspberry',
    9: 'grape', 10: 'kumquat', 11: 'fig', 12: 'lime', 13: 'lemon', 14: 'peach',
    15: 'apple', 16: 'avocado', 17: 'pomegranate', 18: 'bell pepper', 19: 'mango',
    20: 'banana', 21: 'carrot', 22: 'papaya', 23: 'grapefruit', 24: 'ear of corn',
    25: 'rutabaga', 26: 'scallion bunch', 27: 'cauliflower', 28: 'aubergine',
    29: 'butternut squash', 30: 'cabbage', 31: 'coconut', 32: 'jicama', 33: 'pineapple',
    34: 'cantaloupe', 35: 'honeydew melon', 36: 'romaine lettuce', 37: 'chard bunch',
    38: 'leek', 39: 'mini watermelon', 40: 'small pumpkin',
}


def _parse(d):
    return datetime.strptime(d, '%Y-%m-%d').date()


def _photo_dir():
    db_path = current_app.config['SQLALCHEMY_DATABASE_URI'].replace('sqlite:///', '')
    path = os.path.join(os.path.dirname(db_path), 'photos')
    os.makedirs(path, exist_ok=True)
    return path


def sniff_image_ext(data: bytes):
    """Return a file extension for allowed image types, judged by content not name."""
    if data[:3] == b'\xff\xd8\xff':
        return 'jpg'
    if data[:8] == b'\x89PNG\r\n\x1a\n':
        return 'png'
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return 'webp'
    return None


class PregnancyService:

    # ------------------------------------------------------------------ #
    # Pregnancy lifecycle                                                  #
    # ------------------------------------------------------------------ #

    @classmethod
    def get_active(cls):
        return Pregnancy.query.filter_by(status='active').order_by(Pregnancy.id.desc()).first()

    @classmethod
    def is_active(cls):
        try:
            return cls.get_active() is not None
        except Exception:
            return False

    @staticmethod
    def _dating(basis, ref_str):
        ref = _parse(ref_str)
        if basis == 'lmp':
            lmp = ref
        elif basis == 'test':
            # A home test usually turns positive around the missed period, about 4 weeks in.
            # It is only an estimate; a scan date (basis 'due_date') should replace it.
            lmp = ref - timedelta(days=28)
        elif basis == 'conception':
            lmp = ref - timedelta(days=14)
        elif basis == 'due_date':
            lmp = ref - timedelta(days=PREGNANCY_DAYS)
        else:
            raise ValueError("basis must be 'test', 'lmp', 'conception' or 'due_date'")
        days = (date.today() - lmp).days
        if days < 0 or days > PREGNANCY_DAYS + 21:
            raise ValueError("That date doesn't look right for a current pregnancy")
        due = lmp + timedelta(days=PREGNANCY_DAYS)
        return lmp.isoformat(), due.isoformat()

    @staticmethod
    def _test_date(basis, ref_str, test_str, lmp_str):
        """The positive-test milestone: the reference date itself, or an optional extra date."""
        if basis == 'test':
            return ref_str
        if not test_str:
            return None
        t = _parse(test_str)
        if t > date.today():
            raise ValueError("The test date can't be in the future")
        if t < _parse(lmp_str):
            raise ValueError("The test date can't be before the pregnancy began")
        return test_str

    @classmethod
    def progress(cls, preg, today=None):
        today = today or date.today()
        lmp = _parse(preg.lmp_date)
        days = max(0, (today - lmp).days)
        week = days // 7
        return {
            'days': days,
            'week': week,
            'day': days % 7,
            'trimester': 1 if week < 13 else (2 if week < 28 else 3),
            'days_to_due': (_parse(preg.due_date) - today).days,
            'size': FRUIT.get(min(week, 40)),
        }

    @classmethod
    def predictions_paused(cls):
        """Period predictions stay off during pregnancy, and until the next period is logged after it."""
        if cls.get_active():
            return True
        last = Pregnancy.query.filter_by(status='ended').order_by(Pregnancy.id.desc()).first()
        if not last or not last.ended_on:
            return False
        later = (
            Period.query
            .filter(Period.entry_type == 'period_start', Period.datetime_iso > last.ended_on)
            .first()
        )
        return later is None

    @classmethod
    def state(cls):
        preg = cls.get_active()
        out = {'active': None, 'predictions_paused': cls.predictions_paused()}
        if preg:
            out['active'] = {**preg.to_dict(), **cls.progress(preg)}
        return out

    @classmethod
    def start(cls, basis, ref_date, test_date=None):
        if cls.get_active():
            raise ValueError('A pregnancy is already being tracked')
        lmp, due = cls._dating(basis, ref_date)
        test = cls._test_date(basis, ref_date, test_date, lmp)
        preg = Pregnancy(status='active', basis=basis, reference_date=ref_date, lmp_date=lmp, due_date=due,
                         test_date=test)
        db.session.add(preg)
        db.session.flush()
        for pos, text in enumerate(DEFAULT_BAG):
            db.session.add(ChecklistItem(pregnancy_id=preg.id, kind='bag', text=text, position=pos))
        for pos, text in enumerate(DEFAULT_PLAN):
            db.session.add(ChecklistItem(pregnancy_id=preg.id, kind='plan', text=text, position=pos))
        db.session.commit()
        return cls.state()

    @classmethod
    def update_dating(cls, basis, ref_date, test_date=None):
        preg = cls.get_active()
        if not preg:
            raise ValueError('No active pregnancy')
        lmp, due = cls._dating(basis, ref_date)
        preg.test_date = cls._test_date(basis, ref_date, test_date, lmp)
        preg.basis, preg.reference_date, preg.lmp_date, preg.due_date = basis, ref_date, lmp, due
        db.session.commit()
        return cls.state()

    @classmethod
    def end(cls, outcome=None, ended_on=None):
        preg = cls.get_active()
        if not preg:
            raise ValueError('No active pregnancy')
        if outcome not in (None, 'birth', 'loss', 'other'):
            raise ValueError('Unknown outcome')
        preg.status = 'ended'
        preg.outcome = outcome
        preg.ended_on = ended_on or date.today().isoformat()
        db.session.commit()
        return cls.state()

    # ------------------------------------------------------------------ #
    # Kicks                                                                #
    # ------------------------------------------------------------------ #

    @classmethod
    def kicks_for_day(cls, preg, day):
        rows = (
            KickLog.query.filter_by(pregnancy_id=preg.id, date=day)
            .order_by(KickLog.time.asc()).all()
        )
        return [r.to_dict() for r in rows]

    @classmethod
    def kick_summary(cls, preg):
        today = date.today()
        recent = []
        for i in range(6, -1, -1):
            d = (today - timedelta(days=i)).isoformat()
            recent.append({'date': d, 'count': KickLog.query.filter_by(pregnancy_id=preg.id, date=d).count()})
        return {'today': cls.kicks_for_day(preg, today.isoformat()), 'recent': recent}

    @classmethod
    def add_kick(cls):
        preg = cls.get_active()
        if not preg:
            raise ValueError('No active pregnancy')
        now = datetime.now()
        kick = KickLog(pregnancy_id=preg.id, date=now.date().isoformat(), time=now.strftime('%H:%M:%S'))
        db.session.add(kick)
        db.session.commit()
        count = KickLog.query.filter_by(pregnancy_id=preg.id, date=kick.date).count()
        cls._notify_async(
            'Kick! 👣',
            f"Baby kicked at {now.strftime('%H:%M')} · {count} today",
        )
        return {**cls.kick_summary(preg), 'added': kick.to_dict()}

    @classmethod
    def remove_kick(cls, kick_id):
        preg = cls.get_active()
        kick = KickLog.query.get(kick_id)
        if not preg or not kick or kick.pregnancy_id != preg.id:
            return None
        db.session.delete(kick)
        db.session.commit()
        return cls.kick_summary(preg)

    @staticmethod
    def _notify_async(title, body):
        """Push to every subscribed device without making the tap wait on the push services."""
        app = current_app._get_current_object()

        def run():
            with app.app_context():
                try:
                    from app.services.notification_service import NotificationService
                    NotificationService.send_push_notification(title, body)
                except Exception as e:  # never let a failed push break logging
                    print(f"Kick notification failed: {e}")

        threading.Thread(target=run, daemon=True).start()

    # ------------------------------------------------------------------ #
    # Weight                                                               #
    # ------------------------------------------------------------------ #

    @classmethod
    def list_weights(cls, preg):
        rows = WeightLog.query.filter_by(pregnancy_id=preg.id).order_by(WeightLog.date.asc()).all()
        return [r.to_dict() for r in rows]

    @classmethod
    def save_weight(cls, day, kg):
        preg = cls.get_active()
        if not preg:
            raise ValueError('No active pregnancy')
        _parse(day)
        try:
            kg = float(kg)
        except (TypeError, ValueError):
            raise ValueError('Weight must be a number')
        if not 20 <= kg <= 300:
            raise ValueError('Weight looks out of range')
        row = WeightLog.query.filter_by(pregnancy_id=preg.id, date=day).first()
        if not row:
            row = WeightLog(pregnancy_id=preg.id, date=day, weight_kg=kg)
            db.session.add(row)
        row.weight_kg = round(kg, 1)
        db.session.commit()
        return cls.list_weights(preg)

    @classmethod
    def delete_weight(cls, weight_id):
        preg = cls.get_active()
        row = WeightLog.query.get(weight_id)
        if not preg or not row or row.pregnancy_id != preg.id:
            return None
        db.session.delete(row)
        db.session.commit()
        return cls.list_weights(preg)

    # ------------------------------------------------------------------ #
    # Journal and bump photos                                              #
    # ------------------------------------------------------------------ #

    @classmethod
    def list_journal(cls, preg):
        rows = JournalEntry.query.filter_by(pregnancy_id=preg.id).order_by(JournalEntry.date.asc(), JournalEntry.id.asc()).all()
        return [r.to_dict() for r in rows]

    @classmethod
    def add_journal(cls, day, note, photo_bytes=None):
        preg = cls.get_active()
        if not preg:
            raise ValueError('No active pregnancy')
        d = _parse(day)
        note = (note or '').strip() or None
        filename = None
        if photo_bytes:
            if len(photo_bytes) > MAX_PHOTO_BYTES:
                raise ValueError('Photo is too large (10 MB max)')
            ext = sniff_image_ext(photo_bytes)
            if not ext:
                raise ValueError('Photo must be a JPEG, PNG or WebP image')
            filename = f'{uuid.uuid4().hex}.{ext}'
            with open(os.path.join(_photo_dir(), filename), 'wb') as f:
                f.write(photo_bytes)
        if not note and not filename:
            raise ValueError('Add a note or a photo')
        week = max(0, (d - _parse(preg.lmp_date)).days) // 7
        entry = JournalEntry(pregnancy_id=preg.id, date=day, week=week, note=note, photo=filename)
        db.session.add(entry)
        db.session.commit()
        return cls.list_journal(preg)

    @classmethod
    def update_journal_note(cls, entry_id, note):
        preg = cls.get_active()
        entry = JournalEntry.query.get(entry_id)
        if not preg or not entry or entry.pregnancy_id != preg.id:
            return None
        entry.note = (note or '').strip() or None
        if not entry.note and not entry.photo:
            raise ValueError('An entry needs a note or a photo')
        db.session.commit()
        return cls.list_journal(preg)

    @classmethod
    def delete_journal(cls, entry_id):
        preg = cls.get_active()
        entry = JournalEntry.query.get(entry_id)
        if not preg or not entry or entry.pregnancy_id != preg.id:
            return None
        if entry.photo:
            try:
                os.remove(os.path.join(_photo_dir(), entry.photo))
            except OSError:
                pass
        db.session.delete(entry)
        db.session.commit()
        return cls.list_journal(preg)

    @staticmethod
    def photo_dir():
        return _photo_dir()

    # ------------------------------------------------------------------ #
    # Checklists                                                           #
    # ------------------------------------------------------------------ #

    @classmethod
    def list_checklist(cls, preg):
        rows = (
            ChecklistItem.query.filter_by(pregnancy_id=preg.id)
            .order_by(ChecklistItem.kind.asc(), ChecklistItem.position.asc(), ChecklistItem.id.asc()).all()
        )
        return [r.to_dict() for r in rows]

    @classmethod
    def add_checklist_item(cls, kind, text):
        preg = cls.get_active()
        if not preg:
            raise ValueError('No active pregnancy')
        if kind not in ('bag', 'plan'):
            raise ValueError("kind must be 'bag' or 'plan'")
        text = (text or '').strip()[:200]
        if not text:
            raise ValueError('Text is required')
        pos = ChecklistItem.query.filter_by(pregnancy_id=preg.id, kind=kind).count()
        db.session.add(ChecklistItem(pregnancy_id=preg.id, kind=kind, text=text, position=pos))
        db.session.commit()
        return cls.list_checklist(preg)

    @classmethod
    def update_checklist_item(cls, item_id, data):
        preg = cls.get_active()
        item = ChecklistItem.query.get(item_id)
        if not preg or not item or item.pregnancy_id != preg.id:
            return None
        if 'done' in data:
            item.done = bool(data['done'])
        if 'text' in data:
            text = (data['text'] or '').strip()[:200]
            if not text:
                raise ValueError('Text is required')
            item.text = text
        db.session.commit()
        return cls.list_checklist(preg)

    @classmethod
    def delete_checklist_item(cls, item_id):
        preg = cls.get_active()
        item = ChecklistItem.query.get(item_id)
        if not preg or not item or item.pregnancy_id != preg.id:
            return None
        db.session.delete(item)
        db.session.commit()
        return cls.list_checklist(preg)

    # ------------------------------------------------------------------ #
    # Everything the Baby tab needs in one request                         #
    # ------------------------------------------------------------------ #

    @classmethod
    def overview(cls):
        state = cls.state()
        preg = cls.get_active()
        if not preg:
            return state
        return {
            **state,
            'kicks': cls.kick_summary(preg),
            'weights': cls.list_weights(preg),
            'journal': cls.list_journal(preg),
            'checklist': cls.list_checklist(preg),
        }
