"""Flask REST API for loan risk prediction and applicant authentication."""

from __future__ import annotations
from pathlib import Path
from uuid import uuid4

from werkzeug.utils import secure_filename
from io import BytesIO

from flask import Flask, jsonify, request, send_file, send_from_directory, session
from flask_cors import CORS

from auth import (
    authenticate_user,
    bootstrap_admin_from_environment,
    create_user,
    get_user_by_id,
    is_admin_user,
)
from config import (
    CORS_ORIGINS,
    SECRET_KEY,
    SESSION_COOKIE_HTTPONLY,
    SESSION_COOKIE_SAMESITE,
    SESSION_COOKIE_SECURE,
)
from database import (
    save_document_record,
    create_application as save_application,
    get_admin_applications,
    get_admin_dashboard_stats,
    get_user_application,
    get_user_applications,
    initialize_database,
    review_application,
    save_application_prediction,
)

from utils import (
    EMP_LENGTH_OPTIONS,
    HOME_OWNERSHIP_OPTIONS,
    build_pdf_report,
    get_artifacts,
    get_form_options,
    init_model_artifacts,
    model_available,
    normalize_purpose,
    normalize_term,
    run_prediction_pipeline,
)

app = Flask(__name__)
FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
app.config.update(
    SECRET_KEY=SECRET_KEY,
    SESSION_COOKIE_HTTPONLY=SESSION_COOKIE_HTTPONLY,
    SESSION_COOKIE_SAMESITE=SESSION_COOKIE_SAMESITE,
    SESSION_COOKIE_SECURE=SESSION_COOKIE_SECURE,
)

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
UPLOAD_DIRECTORY = Path(__file__).resolve().parent / "private_uploads"
app.config["MAX_CONTENT_LENGTH"] = 6 * 1024 * 1024

CORS(app, resources={r"/*": {"origins": CORS_ORIGINS}})

initialize_database()
if bootstrap_admin_from_environment():
    app.logger.info("Admin account is ready from configured environment.")

REQUIRED_FIELDS = [
    "loan_amnt",
    "term",
    "int_rate",
    "emp_length",
    "annual_inc",
    "dti",
    "delinq_2yrs",
    "open_acc",
    "pub_rec",
    "revol_bal",
    "revol_util",
    "home_ownership",
    "purpose",
]


def _startup_load_model() -> None:
    if model_available():
        init_model_artifacts()
        app.logger.info(
            "Loaded loan_model_final.pkl (model, scaler, threshold)"
        )


_startup_load_model()


@app.post("/api/auth/register")
def register():
    payload = request.get_json(silent=True) or {}
    full_name = payload.get("full_name")
    email = payload.get("email")
    password = payload.get("password")

    if not all(
        isinstance(value, str)
        for value in (full_name, email, password)
    ):
        return jsonify(
            {"error": "Name, email, and password are required."}
        ), 400

    try:
        user = create_user(full_name, email, password)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    session.clear()
    session["user_id"] = user["id"]
    return jsonify({"user": user}), 201


@app.post("/api/auth/login")
def login():
    payload = request.get_json(silent=True) or {}
    email = payload.get("email")
    password = payload.get("password")

    if not isinstance(email, str) or not isinstance(password, str):
        return jsonify({"error": "Email and password are required."}), 400

    user = authenticate_user(email, password)
    if user is None:
        return jsonify({"error": "Email or password is incorrect."}), 401

    session.clear()
    session["user_id"] = user["id"]
    return jsonify({"user": user})


@app.get("/api/auth/me")
def current_user():
    user_id = session.get("user_id")
    user = get_user_by_id(user_id) if user_id is not None else None

    if user is None:
        session.clear()
        return jsonify({"error": "Login required."}), 401

    return jsonify({"user": user})


@app.post("/api/auth/logout")
def logout():
    session.clear()
    return jsonify({"message": "Logged out."})


def _logged_in_user_id() -> int | None:
    user_id = session.get("user_id")
    user = get_user_by_id(user_id) if user_id is not None else None

    if user is None:
        session.clear()
        return None

    return int(user["id"])


def _admin_access_error():
    user_id = _logged_in_user_id()

    if user_id is None:
        return jsonify({"error": "Login required."}), 401

    if not is_admin_user(user_id):
        return jsonify({"error": "Admin access required."}), 403

    return None


@app.get("/api/admin/dashboard")
def admin_dashboard():
    access_error = _admin_access_error()
    if access_error is not None:
        return access_error

    return jsonify(
        {
            "stats": get_admin_dashboard_stats(),
            "recent_applications": get_admin_applications(
                limit=10,
                offset=0,
            ),
        }
    )


@app.get("/api/admin/applications")
def admin_list_applications():
    access_error = _admin_access_error()
    if access_error is not None:
        return access_error

    try:
        limit = int(request.args.get("limit", "50"))
        offset = int(request.args.get("offset", "0"))
    except ValueError:
        return jsonify(
            {"error": "Limit and offset must be whole numbers."}
        ), 400

    return jsonify(
        {
            "applications": get_admin_applications(
                limit=limit,
                offset=offset,
            )
        }
    )


@app.patch("/api/admin/applications/<reference>")
def admin_review_application(reference: str):
    access_error = _admin_access_error()
    if access_error is not None:
        return access_error

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "A JSON object is required."}), 400

    status = payload.get("status")
    admin_note = payload.get("admin_note")

    if not isinstance(status, str):
        return jsonify(
            {"error": "A valid application status is required."}
        ), 400

    if admin_note is not None and not isinstance(admin_note, str):
        return jsonify({"error": "The admin note must be text."}), 400

    if isinstance(admin_note, str) and len(admin_note) > 2000:
        return jsonify(
            {"error": "The admin note must be 2000 characters or less."}
        ), 400

    try:
        application = review_application(reference, status, admin_note)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    if application is None:
        return jsonify({"error": "Application not found."}), 404

    return jsonify({"application": application})


@app.post("/api/applications")
def submit_application():
    user_id = _logged_in_user_id()
    if user_id is None:
        return jsonify({"error": "Login required."}), 401

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "A JSON object is required."}), 400

    form, error_response = validate_form(payload)
    if error_response:
        return error_response

    try:
        application = save_application(user_id, form)
    except (TypeError, ValueError):
        return jsonify({"error": "Application data is invalid."}), 400

    return jsonify({"application": application}), 201


@app.get("/api/applications")
def list_applications():
    user_id = _logged_in_user_id()
    if user_id is None:
        return jsonify({"error": "Login required."}), 401

    return jsonify({"applications": get_user_applications(user_id)})


@app.get("/api/applications/<reference>")
def application_detail(reference: str):
    user_id = _logged_in_user_id()
    if user_id is None:
        return jsonify({"error": "Login required."}), 401

    application = get_user_application(user_id, reference)
    if application is None:
        return jsonify({"error": "Application not found."}), 404
@app.errorhandler(413)
def upload_too_large(_error):
    return jsonify({"error": "The uploaded file must be 5 MB or smaller."}), 413


@app.post("/api/applications/<reference>/documents")
def upload_application_document(reference: str):
    user_id = _logged_in_user_id()
    if user_id is None:
        return jsonify({"error": "Login required."}), 401

    application = get_user_application(user_id, reference)
    if application is None:
        return jsonify({"error": "Application not found."}), 404

    uploaded_file = request.files.get("file")
    if uploaded_file is None or not uploaded_file.filename:
        return jsonify({"error": "Choose a file to upload."}), 400

    original_name = secure_filename(uploaded_file.filename)
    extension = Path(original_name).suffix.lower()

    if not original_name or extension not in {".pdf", ".jpg", ".jpeg", ".png"}:
        return jsonify({"error": "Only PDF, JPG, and PNG files are allowed."}), 400

    file_bytes = uploaded_file.stream.read(MAX_UPLOAD_BYTES + 1)

    if not file_bytes:
        return jsonify({"error": "The selected file is empty."}), 400

    if len(file_bytes) > MAX_UPLOAD_BYTES:
        return jsonify({"error": "The uploaded file must be 5 MB or smaller."}), 413

    if extension == ".pdf" and file_bytes.startswith(b"%PDF-"):
        mime_type = "application/pdf"
    elif extension in {".jpg", ".jpeg"} and file_bytes.startswith(b"\xff\xd8\xff"):
        mime_type = "image/jpeg"
    elif extension == ".png" and file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        mime_type = "image/png"
    else:
        return jsonify({"error": "The file contents do not match its file type."}), 400

    UPLOAD_DIRECTORY.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid4().hex}{extension}"
    stored_path = UPLOAD_DIRECTORY / stored_name

    try:
        with stored_path.open("xb") as output_file:
            output_file.write(file_bytes)

        document = save_document_record(
            int(application["id"]),
            original_name[:255],
            stored_name,
            mime_type,
        )
    except Exception:
        stored_path.unlink(missing_ok=True)
        app.logger.exception("Document upload failed")
        return jsonify({"error": "Could not save the uploaded document."}), 500

    return jsonify({"document": document}), 201
    return jsonify({"application": application})
@app.post("/api/applications/<reference>/prediction")
def predict_application(reference: str):
    user_id = _logged_in_user_id()
    if user_id is None:
        return jsonify({"error": "Login required."}), 401

    if not model_available():
        return jsonify({"error": "Loan prediction model is unavailable."}), 503

    application = get_user_application(user_id, reference)
    if application is None:
        return jsonify({"error": "Application not found."}), 404

    try:
        result = run_prediction_pipeline(application["applicant_data"])

        saved_application = save_application_prediction(
            user_id,
            reference,
            result,
        )
        if saved_application is None:
            return jsonify({"error": "Application not found."}), 404

        return jsonify(result)
    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 503
    except Exception:
        app.logger.exception("Application prediction failed")
        return jsonify(
            {"error": "Prediction failed. Check the server log."}
        ), 500

def validate_form(payload: dict) -> tuple[dict | None, tuple | None]:
    missing = [field for field in REQUIRED_FIELDS if field not in payload]
    if missing:
        return None, (
            jsonify({"error": "Missing required fields", "fields": missing}),
            400,
        )

    if payload["emp_length"] not in EMP_LENGTH_OPTIONS:
        return None, (jsonify({"error": "Invalid emp_length"}), 400)

    home = str(payload["home_ownership"]).upper()
    if home not in HOME_OWNERSHIP_OPTIONS:
        return None, (jsonify({"error": "Invalid home_ownership"}), 400)

    try:
        normalize_purpose(str(payload["purpose"]))
        normalize_term(payload["term"])
    except ValueError as exc:
        return None, (jsonify({"error": str(exc)}), 400)

    try:
        form = {
            "loan_amnt": float(payload["loan_amnt"]),
            "term": payload["term"],
            "int_rate": float(payload["int_rate"]),
            "emp_length": str(payload["emp_length"]),
            "annual_inc": float(payload["annual_inc"]),
            "dti": float(payload["dti"]),
            "delinq_2yrs": float(payload["delinq_2yrs"]),
            "open_acc": float(payload["open_acc"]),
            "pub_rec": float(payload["pub_rec"]),
            "revol_bal": float(payload["revol_bal"]),
            "revol_util": float(payload["revol_util"]),
            "home_ownership": home,
            "purpose": normalize_purpose(str(payload["purpose"])),
        }
    except (TypeError, ValueError):
        return None, (
            jsonify({"error": "Invalid numeric field values"}),
            400,
        )

    return form, None


@app.get("/health")
def health():
    loaded = False
    try:
        get_artifacts()
        loaded = True
    except RuntimeError:
        pass

    return jsonify({"status": "ok", "model_loaded": loaded})


@app.get("/api/options")
def options():
    """Return form metadata and model status."""
    if model_available() and not _artifacts_ready():
        try:
            init_model_artifacts()
        except Exception:
            app.logger.exception("Model load failed")

    payload = get_form_options()
    if not model_available():
        payload["model"] = {
            "loaded": False,
            "error": "loan_model_final.pkl not found in project root",
        }

    return jsonify(payload)


def _artifacts_ready() -> bool:
    try:
        get_artifacts()
        return True
    except RuntimeError:
        return False


@app.post("/predict")
@app.post("/api/predict")
def predict():
    if not model_available():
        return jsonify(
            {
                "error": (
                    "Model file loan_model_final.pkl not found. "
                    "Place it in the project root."
                )
            }
        ), 503

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "A JSON object is required."}), 400

    form, error_response = validate_form(payload)
    if error_response:
        return error_response

    try:
        result = run_prediction_pipeline(form)
        return jsonify(result)
    except RuntimeError as exc:
        return jsonify({"error": str(exc)}), 503
    except Exception:
        app.logger.exception("Prediction failed")
        return jsonify(
            {"error": "Prediction failed. Check the server log."}
        ), 500


@app.post("/api/report")
def report():
    if not model_available():
        return jsonify({"error": "loan_model_final.pkl not found."}), 503

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "A JSON object is required."}), 400

    application_reference = payload.get("application_reference")

    if application_reference is not None:
        if (
            not isinstance(application_reference, str)
            or not application_reference.strip()
        ):
            return jsonify({"error": "Invalid application reference."}), 400

        user_id = _logged_in_user_id()
        if user_id is None:
            return jsonify({"error": "Login required."}), 401

        application = get_user_application(
            user_id,
            application_reference.strip(),
        )
        if application is None:
            return jsonify({"error": "Application not found."}), 404

        # Use saved application data, not form values sent with the request.
        form = application["applicant_data"]
    else:
        form, error_response = validate_form(payload)
        if error_response:
            return error_response

    try:
        result = run_prediction_pipeline(form)
        details = result["prediction_details"]

        pdf_bytes = build_pdf_report(
            form,
            {
                **details,
                "label": result["prediction"],
                "probability": result["probability"],
                "confidence": result["confidence"],
            },
            result["assessment"],
            result["shap"],
            application_reference=application_reference,
        )

        return send_file(
            BytesIO(pdf_bytes),
            mimetype="application/pdf",
            as_attachment=True,
            download_name="loan_risk_report.pdf",
        )
    except Exception:
        app.logger.exception("Report generation failed")
        return jsonify(
            {"error": "Report generation failed. Check the server log."}
        ), 500


@app.get("/")
def frontend_home():
    index_file = FRONTEND_DIST / "index.html"
    if index_file.is_file():
        return send_from_directory(FRONTEND_DIST, "index.html")
    return jsonify({"status": "ELAS API is running", "frontend_built": False})


@app.get("/<path:frontend_path>")
def frontend_fallback(frontend_path: str):
    # Keep unknown API URLs as JSON 404s instead of returning the SPA shell.
    if frontend_path.startswith(("api/", "predict")) or frontend_path == "health":
        return jsonify({"error": "Not found."}), 404

    requested_file = FRONTEND_DIST / frontend_path
    if requested_file.is_file():
        return send_from_directory(FRONTEND_DIST, frontend_path)

    index_file = FRONTEND_DIST / "index.html"
    if index_file.is_file():
        return send_from_directory(FRONTEND_DIST, "index.html")
    return jsonify({"error": "Not found."}), 404


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
