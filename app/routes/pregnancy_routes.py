import re

from flask import Blueprint, jsonify, request, send_from_directory

from app.services.pregnancy_service import PregnancyService, MAX_PHOTO_BYTES

bp = Blueprint('pregnancy', __name__)

_PHOTO_NAME = re.compile(r'^[0-9a-f]{32}\.(jpg|png|webp)$')


def _bad(e, status=400):
    return jsonify({'error': str(e)}), status


def _missing():
    return jsonify({'error': 'Not found'}), 404


# ---- pregnancy lifecycle -------------------------------------------------

@bp.route('/api/pregnancy', methods=['GET'])
def get_overview():
    try:
        return jsonify(PregnancyService.overview())
    except Exception as e:
        return _bad(e, 500)


@bp.route('/api/pregnancy', methods=['POST'])
def start_pregnancy():
    data = request.get_json(silent=True) or {}
    try:
        return jsonify(PregnancyService.start(data.get('basis'), data.get('date'), data.get('test_date'))), 201
    except (ValueError, TypeError) as e:
        return _bad(e)


@bp.route('/api/pregnancy', methods=['PUT'])
def update_pregnancy():
    data = request.get_json(silent=True) or {}
    try:
        return jsonify(PregnancyService.update_dating(data.get('basis'), data.get('date'), data.get('test_date')))
    except (ValueError, TypeError) as e:
        return _bad(e)


@bp.route('/api/pregnancy/end', methods=['POST'])
def end_pregnancy():
    data = request.get_json(silent=True) or {}
    try:
        return jsonify(PregnancyService.end(data.get('outcome'), data.get('date')))
    except (ValueError, TypeError) as e:
        return _bad(e)


# ---- kicks ---------------------------------------------------------------

@bp.route('/api/pregnancy/kicks', methods=['POST'])
def add_kick():
    try:
        return jsonify(PregnancyService.add_kick()), 201
    except ValueError as e:
        return _bad(e)


@bp.route('/api/pregnancy/kicks/<int:kick_id>', methods=['DELETE'])
def delete_kick(kick_id):
    result = PregnancyService.remove_kick(kick_id)
    return jsonify(result) if result is not None else _missing()


# ---- weight --------------------------------------------------------------

@bp.route('/api/pregnancy/weights', methods=['POST'])
def save_weight():
    data = request.get_json(silent=True) or {}
    try:
        return jsonify(PregnancyService.save_weight(data.get('date'), data.get('weight_kg'))), 201
    except (ValueError, TypeError) as e:
        return _bad(e)


@bp.route('/api/pregnancy/weights/<int:weight_id>', methods=['DELETE'])
def delete_weight(weight_id):
    result = PregnancyService.delete_weight(weight_id)
    return jsonify(result) if result is not None else _missing()


# ---- journal and bump photos ----------------------------------------------

@bp.route('/api/pregnancy/journal', methods=['POST'])
def add_journal():
    if request.content_length and request.content_length > MAX_PHOTO_BYTES + 64 * 1024:
        return _bad('Photo is too large (10 MB max)', 413)
    photo = request.files.get('photo')
    photo_bytes = photo.read() if photo else None
    try:
        return jsonify(PregnancyService.add_journal(
            request.form.get('date'), request.form.get('note'), photo_bytes,
        )), 201
    except (ValueError, TypeError) as e:
        return _bad(e)


@bp.route('/api/pregnancy/journal/<int:entry_id>', methods=['PATCH'])
def update_journal(entry_id):
    data = request.get_json(silent=True) or {}
    try:
        result = PregnancyService.update_journal_note(entry_id, data.get('note'))
    except ValueError as e:
        return _bad(e)
    return jsonify(result) if result is not None else _missing()


@bp.route('/api/pregnancy/journal/<int:entry_id>', methods=['DELETE'])
def delete_journal(entry_id):
    result = PregnancyService.delete_journal(entry_id)
    return jsonify(result) if result is not None else _missing()


@bp.route('/api/pregnancy/photos/<name>', methods=['GET'])
def get_photo(name):
    if not _PHOTO_NAME.match(name):
        return _missing()
    resp = send_from_directory(PregnancyService.photo_dir(), name)
    resp.headers['Cache-Control'] = 'private, max-age=31536000, immutable'
    return resp


# ---- checklists ----------------------------------------------------------

@bp.route('/api/pregnancy/checklist', methods=['POST'])
def add_checklist_item():
    data = request.get_json(silent=True) or {}
    try:
        return jsonify(PregnancyService.add_checklist_item(data.get('kind'), data.get('text'))), 201
    except ValueError as e:
        return _bad(e)


@bp.route('/api/pregnancy/checklist/<int:item_id>', methods=['PATCH'])
def update_checklist_item(item_id):
    data = request.get_json(silent=True) or {}
    try:
        result = PregnancyService.update_checklist_item(item_id, data)
    except ValueError as e:
        return _bad(e)
    return jsonify(result) if result is not None else _missing()


@bp.route('/api/pregnancy/checklist/<int:item_id>', methods=['DELETE'])
def delete_checklist_item(item_id):
    result = PregnancyService.delete_checklist_item(item_id)
    return jsonify(result) if result is not None else _missing()
