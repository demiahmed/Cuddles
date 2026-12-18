from app.models.base import BaseModel, db


class Pregnancy(BaseModel):
    """One pregnancy. Dates are 'YYYY-MM-DD' strings, like the rest of the app."""
    __tablename__ = 'pregnancy'

    id = db.Column(db.Integer, primary_key=True)
    status = db.Column(db.String(10), nullable=False, default='active')  # active | ended
    basis = db.Column(db.String(12), nullable=False)       # test | lmp | conception | due_date
    reference_date = db.Column(db.String(10), nullable=False)  # the date the user entered
    lmp_date = db.Column(db.String(10), nullable=False)    # derived: first day of last period
    due_date = db.Column(db.String(10), nullable=False)    # derived: lmp + 280 days
    test_date = db.Column(db.String(10), nullable=True)    # day of the first positive test
    ended_on = db.Column(db.String(10), nullable=True)
    outcome = db.Column(db.String(20), nullable=True)      # birth | loss | other

    def to_dict(self):
        return {
            'id': self.id,
            'status': self.status,
            'basis': self.basis,
            'reference_date': self.reference_date,
            'lmp_date': self.lmp_date,
            'due_date': self.due_date,
            'test_date': self.test_date,
            'ended_on': self.ended_on,
            'outcome': self.outcome,
            'created_at': self.created_at,
        }


class KickLog(BaseModel):
    __tablename__ = 'pregnancy_kick'

    id = db.Column(db.Integer, primary_key=True)
    pregnancy_id = db.Column(db.Integer, db.ForeignKey('pregnancy.id'), nullable=False)
    date = db.Column(db.String(10), nullable=False, index=True)
    time = db.Column(db.String(8), nullable=False)  # HH:MM:SS

    def to_dict(self):
        return {'id': self.id, 'date': self.date, 'time': self.time}


class WeightLog(BaseModel):
    __tablename__ = 'pregnancy_weight'

    id = db.Column(db.Integer, primary_key=True)
    pregnancy_id = db.Column(db.Integer, db.ForeignKey('pregnancy.id'), nullable=False)
    date = db.Column(db.String(10), nullable=False, index=True)
    weight_kg = db.Column(db.Float, nullable=False)

    def to_dict(self):
        return {'id': self.id, 'date': self.date, 'weight_kg': self.weight_kg}


class JournalEntry(BaseModel):
    """A note and/or a bump photo for a day."""
    __tablename__ = 'pregnancy_journal'

    id = db.Column(db.Integer, primary_key=True)
    pregnancy_id = db.Column(db.Integer, db.ForeignKey('pregnancy.id'), nullable=False)
    date = db.Column(db.String(10), nullable=False, index=True)
    week = db.Column(db.Integer, nullable=True)
    note = db.Column(db.Text, nullable=True)
    photo = db.Column(db.String(64), nullable=True)  # filename inside instance/photos

    def to_dict(self):
        return {
            'id': self.id,
            'date': self.date,
            'week': self.week,
            'note': self.note,
            'photo_url': f'/api/pregnancy/photos/{self.photo}' if self.photo else None,
            'created_at': self.created_at,
        }


class ChecklistItem(BaseModel):
    __tablename__ = 'pregnancy_checklist'

    id = db.Column(db.Integer, primary_key=True)
    pregnancy_id = db.Column(db.Integer, db.ForeignKey('pregnancy.id'), nullable=False)
    kind = db.Column(db.String(10), nullable=False)  # bag | plan
    text = db.Column(db.String(200), nullable=False)
    done = db.Column(db.Boolean, nullable=False, default=False)
    position = db.Column(db.Integer, nullable=False, default=0)

    def to_dict(self):
        return {
            'id': self.id,
            'kind': self.kind,
            'text': self.text,
            'done': bool(self.done),
            'position': self.position,
        }
