import os
import sqlite3
from functools import wraps
from flask import (
    Flask,
    jsonify,
    redirect,
    render_template,
    request,
    send_from_directory,
    session,
    url_for,
)

import database as db
from sign_data import (
    ALPHABET_SIGNS,
    BEGINNER_LESSONS,
    COMMON_WORD_SIGNS,
    NUMBER_SIGNS,
    PICTOGRAM_ITEMS,
    get_all_signs_payload,
)

app = Flask(__name__)
app.secret_key = os.environ.get("SILENT_VOICE_SECRET", "silent-voice-dev-secret-key-2026")
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

db.init_db()


def get_logged_in_user():
    user_id = session.get("user_id")
    if not user_id:
        return None
    return db.get_user_by_id(user_id)


def api_login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = get_logged_in_user()
        if not user:
            return jsonify({"error": "Authentication required."}), 401
        return fn(user, *args, **kwargs)

    return wrapper


@app.context_processor
def inject_globals():
    return {
        "current_user": get_logged_in_user(),
        "app_name": "SILENT VOICE",
        "tagline": "Breaking Communication Barriers, Connecting Every Voice.",
    }


# ---------------------------------------------------------------------------
# Web Pages
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    return render_template("index.html", active_page="home", signs_payload=get_all_signs_payload())


@app.route("/about")
def about():
    return render_template("about.html", active_page="about")


@app.route("/features")
def features():
    return render_template(
        "features.html",
        active_page="features",
        pictograms=PICTOGRAM_ITEMS,
    )


@app.route("/translator")
def translator():
    return render_template(
        "translator.html",
        active_page="translator",
        pictograms=PICTOGRAM_ITEMS,
        signs_payload=get_all_signs_payload(),
    )


@app.route("/learning")
def learning():
    return render_template(
        "learning.html",
        active_page="learning",
        alphabets=ALPHABET_SIGNS,
        numbers=NUMBER_SIGNS,
        words=COMMON_WORD_SIGNS,
        lessons=BEGINNER_LESSONS,
        signs_payload=get_all_signs_payload(),
    )


@app.route("/pictograms")
def pictograms():
    return render_template(
        "pictograms.html",
        active_page="pictograms",
        pictograms=PICTOGRAM_ITEMS,
    )


@app.route("/dashboard")
def dashboard():
    return render_template(
        "dashboard.html",
        active_page="dashboard",
        signs_payload=get_all_signs_payload(),
    )


@app.route("/contact")
def contact():
    return render_template("contact.html", active_page="contact")


@app.route("/auth")
def auth_page():
    if get_logged_in_user():
        return redirect(url_for("dashboard"))
    return render_template("auth.html", active_page="auth")


@app.route("/offline")
def offline():
    return render_template(
        "offline.html",
        active_page="offline",
        pictograms=PICTOGRAM_ITEMS,
    )


# ---------------------------------------------------------------------------
# PWA Root Routes
# ---------------------------------------------------------------------------

@app.route("/manifest.json")
def manifest():
    return send_from_directory(
        os.path.join(app.root_path, "static"),
        "manifest.json",
        mimetype="application/manifest+json",
    )


@app.route("/sw.js")
def service_worker():
    response = send_from_directory(
        os.path.join(app.root_path, "static"),
        "sw.js",
        mimetype="application/javascript",
    )
    response.headers["Cache-Control"] = "no-cache"
    return response


# ---------------------------------------------------------------------------
# API Endpoints
# ---------------------------------------------------------------------------

@app.route("/api/health")
def api_health():
    return jsonify({"status": "ok", "app": "SILENT VOICE"})


@app.route("/api/signs")
def api_signs():
    return jsonify(get_all_signs_payload())


@app.route("/api/auth/register", methods=["POST"])
def api_register():
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "learner").strip()

    if len(full_name) < 2:
        return jsonify({"error": "Please enter your full name (at least 2 characters)."}), 400
    if "@" not in email or "." not in email:
        return jsonify({"error": "Please provide a valid email address."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters long."}), 400

    try:
        user = db.create_user(full_name, email, password, role)
    except sqlite3.IntegrityError:
        return jsonify({"error": "An account with this email already exists."}), 409

    session["user_id"] = user["id"]
    return jsonify({"user": user, "message": "Account created successfully."}), 201


@app.route("/api/auth/login", methods=["POST"])
def api_login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = db.authenticate_user(email, password)
    if not user:
        return jsonify({"error": "Invalid email or password."}), 401

    session["user_id"] = user["id"]
    return jsonify({"user": user, "message": "Signed in successfully."})


@app.route("/api/auth/logout", methods=["POST"])
def api_logout():
    session.pop("user_id", None)
    return jsonify({"message": "Logged out successfully."})


@app.route("/api/auth/me")
def api_me():
    user = get_logged_in_user()
    if not user:
        return jsonify({"authenticated": False, "user": None})
    return jsonify({"authenticated": True, "user": user})


@app.route("/api/profile", methods=["PUT"])
@api_login_required
def api_update_profile(user):
    data = request.get_json(silent=True) or {}
    updated = db.update_user_profile(user["id"], data)
    return jsonify({"user": updated, "message": "Profile and settings updated."})


@app.route("/api/history", methods=["GET", "POST", "DELETE"])
@api_login_required
def api_history(user):
    if request.method == "GET":
        return jsonify({"history": db.get_translation_history(user["id"])})

    if request.method == "DELETE":
        db.clear_translation_history(user["id"])
        return jsonify({"message": "Translation history cleared."})

    data = request.get_json(silent=True) or {}
    direction = (data.get("direction") or "sign_to_speech").strip()
    source_text = (data.get("source_text") or "").strip()
    translated_text = (data.get("translated_text") or "").strip()
    confidence = data.get("confidence", 1.0)

    if not source_text or not translated_text:
        return jsonify({"error": "Both source_text and translated_text are required."}), 400

    item = db.add_translation_history(
        user["id"], direction, source_text, translated_text, confidence
    )
    return jsonify({"item": item}), 201


@app.route("/api/history/<int:item_id>", methods=["DELETE"])
@api_login_required
def api_history_delete_item(user, item_id):
    deleted = db.delete_translation_history_item(user["id"], item_id)
    if not deleted:
        return jsonify({"error": "History item not found."}), 404
    return jsonify({"message": "Item deleted."})


@app.route("/api/learning/progress", methods=["GET", "POST"])
@api_login_required
def api_learning_progress(user):
    if request.method == "GET":
        return jsonify({"progress": db.get_learning_progress(user["id"])})

    data = request.get_json(silent=True) or {}
    sign_key = (data.get("sign_key") or "").strip().upper()
    category = (data.get("category") or "alphabet").strip().lower()
    success = bool(data.get("success", False))

    if not sign_key:
        return jsonify({"error": "sign_key is required."}), 400

    record = db.record_learning_attempt(user["id"], sign_key, category, success)
    return jsonify({"record": record})


@app.route("/api/favorites", methods=["GET"])
@api_login_required
def api_favorites_list(user):
    return jsonify({"favorites": db.get_favorite_signs(user["id"])})


@app.route("/api/favorites/toggle", methods=["POST"])
@api_login_required
def api_favorites_toggle(user):
    data = request.get_json(silent=True) or {}
    sign_key = (data.get("sign_key") or "").strip().upper()
    category = (data.get("category") or "word").strip().lower()
    if not sign_key:
        return jsonify({"error": "sign_key is required."}), 400
    result = db.toggle_favorite_sign(user["id"], sign_key, category)
    return jsonify(result)


@app.route("/api/contact", methods=["POST"])
def api_contact():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip()
    subject = (data.get("subject") or "").strip()
    message = (data.get("message") or "").strip()

    if len(name) < 2 or "@" not in email or len(subject) < 2 or len(message) < 5:
        return jsonify({"error": "Please fill in all fields with valid details."}), 400

    saved = db.save_contact_message(name, email, subject, message)
    return jsonify(
        {
            "message": "Thank you for reaching out! Your message has been received by the Silent Voice team.",
            "ticket": saved,
        }
    ), 201


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="127.0.0.1", port=port, debug=False)
