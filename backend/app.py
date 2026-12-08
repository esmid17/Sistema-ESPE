import os
import sqlite3
import uuid
from datetime import datetime
from functools import wraps

from flask import Flask, g, jsonify, request, send_from_directory
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_DIR = os.path.join(BASE_DIR, "sistema_espe")
DATA_DIR = os.path.join(BASE_DIR, "backend", "data")
UPLOAD_DIR = os.path.join(DATA_DIR, "evidencias")
DATABASE = os.path.join(DATA_DIR, "espe.db")

os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(UPLOAD_DIR, exist_ok=True)

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")
app.config.update(SECRET_KEY=os.environ.get("SECRET_KEY", "desarrollo-cambiar-en-produccion"), MAX_CONTENT_LENGTH=10 * 1024 * 1024)
CORS(app, supports_credentials=True)


def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DATABASE)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


@app.teardown_appcontext
def close_db(_error=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    db = get_db()
    db.executescript("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        identificacion TEXT UNIQUE NOT NULL,
        correo TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        rol TEXT NOT NULL CHECK(rol IN ('comunidad','seguridad','administrador')),
        verified INTEGER NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY,
        tipo TEXT NOT NULL CHECK(tipo IN ('perdido','encontrado')),
        categoria TEXT NOT NULL,
        titulo TEXT NOT NULL,
        fecha TEXT NOT NULL,
        zona TEXT NOT NULL,
        descripcion TEXT NOT NULL,
        detalles_privados TEXT,
        estado TEXT NOT NULL DEFAULT 'nuevo',
        user_id INTEGER,
        created_at TEXT NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS claims (
        id TEXT PRIMARY KEY,
        report_id TEXT NOT NULL,
        user_id INTEGER NOT NULL,
        motivo TEXT NOT NULL,
        descripcion TEXT NOT NULL,
        identificador TEXT,
        evidencia TEXT,
        estado TEXT NOT NULL DEFAULT 'en_revision',
        created_at TEXT NOT NULL,
        reviewed_by INTEGER,
        reviewed_at TEXT,
        FOREIGN KEY(report_id) REFERENCES reports(id),
        FOREIGN KEY(user_id) REFERENCES users(id),
        FOREIGN KEY(reviewed_by) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS custody (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        report_id TEXT NOT NULL,
        ubicacion TEXT NOT NULL,
        custodio TEXT NOT NULL,
        fecha_recepcion TEXT NOT NULL,
        observaciones TEXT,
        active INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY(report_id) REFERENCES reports(id)
    );
    CREATE TABLE IF NOT EXISTS deliveries (
        id TEXT PRIMARY KEY,
        report_id TEXT NOT NULL,
        claim_id TEXT NOT NULL,
        entregado_por INTEGER NOT NULL,
        receptor_nombre TEXT NOT NULL,
        receptor_identificacion TEXT NOT NULL,
        observaciones TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY(report_id) REFERENCES reports(id),
        FOREIGN KEY(claim_id) REFERENCES claims(id),
        FOREIGN KEY(entregado_por) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS audit (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        usuario TEXT,
        evento TEXT NOT NULL,
        resultado TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT UNIQUE NOT NULL,
        active INTEGER NOT NULL DEFAULT 1
    );
    """)
    db.commit()

    if db.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        now = datetime.now().isoformat(timespec="seconds")
        db.execute("INSERT INTO users(nombre,identificacion,correo,password_hash,rol,verified,created_at) VALUES(?,?,?,?,?,1,?)",
                   ("Administrador ESPE", "ADMIN001", "admin@espe.edu.ec", generate_password_hash("Admin123*"), "administrador", now))
        db.execute("INSERT INTO users(nombre,identificacion,correo,password_hash,rol,verified,created_at) VALUES(?,?,?,?,?,1,?)",
                   ("Personal Seguridad", "SEG001", "seguridad@espe.edu.ec", generate_password_hash("Seguridad123*"), "seguridad", now))
        db.commit()

    if db.execute("SELECT COUNT(*) FROM categories").fetchone()[0] == 0:
        db.executemany("INSERT INTO categories(nombre) VALUES(?)", [("Dispositivos electrónicos",),("Material académico",),("Prendas de vestir",),("Documentos",),("Otros",)])
        db.commit()


with app.app_context():
    init_db()


def row_dict(row):
    return dict(row) if row else None


def audit(usuario, evento, resultado, user_id=None):
    db = get_db()
    db.execute("INSERT INTO audit(user_id,usuario,evento,resultado,created_at) VALUES(?,?,?,?,?)",
               (user_id, usuario, evento, resultado, datetime.now().isoformat(timespec="seconds")))
    db.commit()


def require_auth(roles=None):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            value = request.headers.get("Authorization", "")
            if not value.startswith("Bearer "):
                return jsonify(error="Autenticación requerida"), 401
            user_id = value.replace("Bearer ", "", 1)
            user = get_db().execute("SELECT * FROM users WHERE identificacion=? AND active=1", (user_id,)).fetchone()
            if not user:
                return jsonify(error="Credenciales inválidas"), 401
            if roles and user["rol"] not in roles:
                return jsonify(error="No autorizado para esta acción"), 403
            g.current_user = user
            return fn(*args, **kwargs)
        return wrapper
    return decorator


@app.route("/")
def index():
    return send_from_directory(FRONTEND_DIR, "registro.html")


@app.route("/<path:filename>")
def frontend(filename):
    return send_from_directory(FRONTEND_DIR, filename)


@app.post("/api/users/register")
def register_user():
    data = request.get_json(silent=True) or {}
    required = ("nombre", "identificacion", "correo", "password")
    if any(not str(data.get(key, "")).strip() for key in required):
        return jsonify(error="Complete todos los campos obligatorios"), 400
    if len(data["password"]) < 8:
        return jsonify(error="La contraseña debe tener al menos 8 caracteres"), 400
    if not data["correo"].lower().endswith("@espe.edu.ec"):
        return jsonify(error="Debe utilizar un correo institucional @espe.edu.ec"), 400
    db = get_db()
    if db.execute("SELECT id FROM users WHERE identificacion=? OR correo=?", (data["identificacion"], data["correo"])).fetchone():
        return jsonify(error="La identificación o el correo ya están registrados"), 409
    now = datetime.now().isoformat(timespec="seconds")
    cursor = db.execute("INSERT INTO users(nombre,identificacion,correo,password_hash,rol,verified,created_at) VALUES(?,?,?,?,?,?,?)",
                        (data["nombre"].strip(), data["identificacion"].strip(), data["correo"].strip().lower(),
                         generate_password_hash(data["password"]), data.get("rol", "comunidad"), 0, now))
    db.commit()
    audit(data["correo"], "Registro de cuenta", "Pendiente de verificación", cursor.lastrowid)
    return jsonify(message="Cuenta creada", user_id=cursor.lastrowid), 201


@app.post("/api/users/login")
def login():
    data = request.get_json(silent=True) or {}
    correo = str(data.get("correo", "")).strip().lower()
    password = str(data.get("password", ""))
    user = get_db().execute("SELECT * FROM users WHERE correo=? AND active=1", (correo,)).fetchone()
    if not user or not check_password_hash(user["password_hash"], password):
        audit(correo or "desconocido", "Inicio de sesión", "Rechazado")
        return jsonify(error="Correo o contraseña incorrectos"), 401
    audit(user["correo"], "Inicio de sesión", "Exitoso", user["id"])
    return jsonify(token=user["identificacion"], user={k:user[k] for k in ("id","nombre","identificacion","correo","rol","verified")})


@app.get("/api/categories")
def categories():
    rows = get_db().execute("SELECT id,nombre FROM categories WHERE active=1 ORDER BY nombre").fetchall()
    return jsonify([row_dict(row) for row in rows])


@app.post("/api/reports")
@require_auth(["comunidad", "seguridad", "administrador"])
def create_report():
    data = request.get_json(silent=True) or {}
    required = ("tipo", "categoria", "titulo", "fecha", "zona", "descripcion")
    if any(not str(data.get(key, "")).strip() for key in required):
        return jsonify(error="Complete todos los campos obligatorios"), 400
    if data["tipo"] not in ("perdido", "encontrado"):
        return jsonify(error="Tipo de reporte inválido"), 400
    report_id = f"OBJ-{uuid.uuid4().hex[:8].upper()}"
    db = get_db()
    db.execute("INSERT INTO reports(id,tipo,categoria,titulo,fecha,zona,descripcion,detalles_privados,user_id,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
               (report_id, data["tipo"], data["categoria"], data["titulo"].strip(), data["fecha"], data["zona"],
                data["descripcion"].strip(), data.get("detalles_privados", ""), g.current_user["id"], datetime.now().isoformat(timespec="seconds")))
    db.commit()
    audit(g.current_user["correo"], f"Registro de objeto {report_id}", "Exitoso", g.current_user["id"])
    return jsonify(id=report_id, message="Reporte registrado"), 201


@app.get("/api/reports")
def search_reports():
    tipo = request.args.get("tipo")
    categoria = request.args.get("categoria")
    zona = request.args.get("zona")
    fecha = request.args.get("fecha")
    palabra = request.args.get("q", "").strip().lower()
    sql = "SELECT id,tipo,categoria,titulo,fecha,zona,descripcion,estado,created_at FROM reports WHERE 1=1"
    params = []
    if tipo:
        sql += " AND tipo=?"; params.append(tipo)
    if categoria:
        sql += " AND categoria=?"; params.append(categoria)
    if zona:
        sql += " AND zona=?"; params.append(zona)
    if fecha:
        sql += " AND fecha=?"; params.append(fecha)
    if palabra:
        sql += " AND (lower(titulo) LIKE ? OR lower(descripcion) LIKE ? OR lower(id) LIKE ?)"
        params.extend([f"%{palabra}%"] * 3)
    sql += " ORDER BY created_at DESC"
    rows = get_db().execute(sql, params).fetchall()
    return jsonify([row_dict(row) for row in rows])


@app.get("/api/reports/<report_id>")
def get_report(report_id):
    row = get_db().execute("SELECT id,tipo,categoria,titulo,fecha,zona,descripcion,estado,created_at FROM reports WHERE id=?", (report_id.upper(),)).fetchone()
    if not row:
        return jsonify(error="Reporte no encontrado"), 404
    return jsonify(row_dict(row))


@app.post("/api/claims")
@require_auth(["comunidad", "seguridad", "administrador"])
def create_claim():
    data = request.get_json(silent=True) or {}
    report_id = str(data.get("report_id", "")).strip().upper()
    motivo = str(data.get("motivo", "")).strip()
    descripcion = str(data.get("descripcion", "")).strip()
    if not report_id or not motivo or not descripcion:
        return jsonify(error="Complete el objeto, motivo y descripción"), 400
    db = get_db()
    if not db.execute("SELECT id FROM reports WHERE id=?", (report_id,)).fetchone():
        return jsonify(error="Reporte no encontrado"), 404
    evidence = None
    claim_id = f"REC-{uuid.uuid4().hex[:8].upper()}"
    db.execute("INSERT INTO claims(id,report_id,user_id,motivo,descripcion,identificador,estado,created_at) VALUES(?,?,?,?,?,?,?,?)",
               (claim_id, report_id, g.current_user["id"], motivo, descripcion, data.get("identificador", ""), "en_revision", datetime.now().isoformat(timespec="seconds")))
    db.execute("UPDATE reports SET estado='en_revision' WHERE id=?", (report_id,))
    db.commit()
    audit(g.current_user["correo"], f"Presentación de reclamación {claim_id}", "En evaluación", g.current_user["id"])
    return jsonify(id=claim_id, estado="en_revision", message="Reclamación enviada"), 201


@app.post("/api/claims/<claim_id>/review")
@require_auth(["seguridad", "administrador"])
def review_claim(claim_id):
    data = request.get_json(silent=True) or {}
    estado = data.get("estado")
    if estado not in ("aprobada", "rechazada", "en_revision"):
        return jsonify(error="Estado inválido"), 400
    db = get_db()
    claim = db.execute("SELECT * FROM claims WHERE id=?", (claim_id.upper(),)).fetchone()
    if not claim:
        return jsonify(error="Reclamación no encontrada"), 404
    now = datetime.now().isoformat(timespec="seconds")
    db.execute("UPDATE claims SET estado=?,reviewed_by=?,reviewed_at=? WHERE id=?",
               (estado, g.current_user["id"], now, claim_id.upper()))
    db.execute("UPDATE reports SET estado=? WHERE id=?", (estado, claim["report_id"]))
    db.commit()
    audit(g.current_user["correo"], f"Revisión de reclamación {claim_id}", estado, g.current_user["id"])
    return jsonify(id=claim_id.upper(), estado=estado)


@app.post("/api/reports/<report_id>/custody")
@require_auth(["seguridad", "administrador"])
def register_custody(report_id):
    data = request.get_json(silent=True) or {}
    if not data.get("ubicacion") or not data.get("custodio"):
        return jsonify(error="Ubicación y custodio son obligatorios"), 400
    db = get_db()
    if not db.execute("SELECT id FROM reports WHERE id=?", (report_id.upper(),)).fetchone():
        return jsonify(error="Reporte no encontrado"), 404
    db.execute("UPDATE custody SET active=0 WHERE report_id=?", (report_id.upper(),))
    db.execute("INSERT INTO custody(report_id,ubicacion,custodio,fecha_recepcion,observaciones,active) VALUES(?,?,?,?,?,1)",
               (report_id.upper(), data["ubicacion"], data["custodio"], data.get("fecha_recepcion", datetime.now().isoformat(timespec="seconds")), data.get("observaciones", "")))
    db.execute("UPDATE reports SET estado='bajo_custodia' WHERE id=?", (report_id.upper(),))
    db.commit()
    audit(g.current_user["correo"], f"Recepción y custodia de {report_id}", "Registrado", g.current_user["id"])
    return jsonify(message="Custodia registrada", report_id=report_id.upper()), 201


@app.post("/api/deliveries")
@require_auth(["seguridad", "administrador"])
def deliver():
    data = request.get_json(silent=True) or {}
    required = ("report_id", "claim_id", "receptor_nombre", "receptor_identificacion")
    if any(not str(data.get(key, "")).strip() for key in required):
        return jsonify(error="Complete los datos del objeto y receptor"), 400
    db = get_db()
    claim = db.execute("SELECT * FROM claims WHERE id=? AND report_id=?", (data["claim_id"].upper(), data["report_id"].upper())).fetchone()
    custody = db.execute("SELECT * FROM custody WHERE report_id=? AND active=1", (data["report_id"].upper(),)).fetchone()
    if not claim or claim["estado"] != "aprobada":
        return jsonify(error="La reclamación debe estar aprobada"), 409
    if not custody:
        return jsonify(error="El objeto no está disponible bajo custodia"), 409
    delivery_id = f"ENT-{uuid.uuid4().hex[:8].upper()}"
    now = datetime.now().isoformat(timespec="seconds")
    db.execute("INSERT INTO deliveries(id,report_id,claim_id,entregado_por,receptor_nombre,receptor_identificacion,observaciones,created_at) VALUES(?,?,?,?,?,?,?,?)",
               (delivery_id, data["report_id"].upper(), claim["id"], g.current_user["id"], data["receptor_nombre"], data["receptor_identificacion"], data.get("observaciones", ""), now))
    db.execute("UPDATE custody SET active=0 WHERE report_id=?", (data["report_id"].upper(),))
    db.execute("UPDATE reports SET estado='devuelto' WHERE id=?", (data["report_id"].upper(),))
    db.commit()
    audit(g.current_user["correo"], f"Entrega física {delivery_id}", "Devuelto", g.current_user["id"])
    return jsonify(id=delivery_id, message="Entrega registrada y constancia generada"), 201


@app.get("/api/reports/<report_id>/tracking")
def tracking(report_id):
    db = get_db()
    report = db.execute("SELECT id,titulo,estado,created_at FROM reports WHERE id=?", (report_id.upper(),)).fetchone()
    if not report:
        return jsonify(error="Reporte no encontrado"), 404
    claims = db.execute("SELECT id,estado,created_at,reviewed_at FROM claims WHERE report_id=? ORDER BY created_at", (report_id.upper(),)).fetchall()
    custody = db.execute("SELECT ubicacion,custodio,fecha_recepcion,observaciones FROM custody WHERE report_id=? ORDER BY id DESC", (report_id.upper(),)).fetchall()
    deliveries = db.execute("SELECT id,receptor_nombre,receptor_identificacion,created_at,observaciones FROM deliveries WHERE report_id=? ORDER BY created_at", (report_id.upper(),)).fetchall()
    return jsonify(report=row_dict(report), claims=[row_dict(r) for r in claims], custody=[row_dict(r) for r in custody], deliveries=[row_dict(r) for r in deliveries])


@app.get("/api/audit")
@require_auth(["administrador"])
def audit_list():
    rows = get_db().execute("SELECT id,usuario,evento,resultado,created_at FROM audit ORDER BY id DESC LIMIT 500").fetchall()
    return jsonify([row_dict(row) for row in rows])


@app.get("/api/admin/summary")
@require_auth(["administrador"])
def admin_summary():
    db = get_db()
    return jsonify({
        "usuarios_activos": db.execute("SELECT COUNT(*) FROM users WHERE active=1").fetchone()[0],
        "casos_abiertos": db.execute("SELECT COUNT(*) FROM reports WHERE estado!='devuelto'").fetchone()[0],
        "entregas": db.execute("SELECT COUNT(*) FROM deliveries").fetchone()[0],
        "reclamaciones_pendientes": db.execute("SELECT COUNT(*) FROM claims WHERE estado='en_revision'").fetchone()[0]
    })


@app.get("/api/admin/reports")
@require_auth(["administrador"])
def admin_reports():
    db = get_db()
    reports = db.execute("SELECT tipo,estado,COUNT(*) AS cantidad FROM reports GROUP BY tipo,estado ORDER BY tipo,estado").fetchall()
    claims = db.execute("SELECT estado,COUNT(*) AS cantidad FROM claims GROUP BY estado").fetchall()
    return jsonify(reports=[row_dict(r) for r in reports], claims=[row_dict(r) for r in claims])


@app.post("/api/users/<int:user_id>/role")
@require_auth(["administrador"])
def change_role(user_id):
    data = request.get_json(silent=True) or {}
    if data.get("rol") not in ("comunidad", "seguridad", "administrador"):
        return jsonify(error="Rol inválido"), 400
    db = get_db()
    db.execute("UPDATE users SET rol=? WHERE id=?", (data["rol"], user_id))
    db.commit()
    audit(g.current_user["correo"], f"Cambio de rol al usuario {user_id}", data["rol"], g.current_user["id"])
    return jsonify(message="Rol actualizado")


@app.post("/api/categories")
@require_auth(["administrador"])
def create_category():
    data = request.get_json(silent=True) or {}
    nombre = str(data.get("nombre", "")).strip()
    if not nombre:
        return jsonify(error="Nombre requerido"), 400
    db = get_db()
    if db.execute("SELECT id FROM categories WHERE nombre=?", (nombre,)).fetchone():
        return jsonify(error="La categoría ya existe"), 409
    db.execute("INSERT INTO categories(nombre) VALUES(?)", (nombre,))
    db.commit()
    audit(g.current_user["correo"], f"Creación de categoría {nombre}", "Guardado", g.current_user["id"])
    return jsonify(message="Categoría creada"), 201


@app.post("/api/claims/<claim_id>/evidence")
@require_auth(["comunidad", "seguridad", "administrador"])
def upload_evidence(claim_id):
    if "file" not in request.files:
        return jsonify(error="Debe adjuntar una evidencia"), 400
    file = request.files["file"]
    if not file.filename:
        return jsonify(error="Archivo vacío"), 400
    allowed = {".jpg", ".jpeg", ".png", ".pdf"}
    extension = os.path.splitext(file.filename)[1].lower()
    if extension not in allowed:
        return jsonify(error="Solo se permiten JPG, PNG o PDF"), 400
    filename = f"{claim_id.upper()}-{uuid.uuid4().hex}{secure_filename(extension)}"
    path = os.path.join(UPLOAD_DIR, filename)
    file.save(path)
    db = get_db()
    claim = db.execute("SELECT id FROM claims WHERE id=?", (claim_id.upper(),)).fetchone()
    if not claim:
        os.remove(path)
        return jsonify(error="Reclamación no encontrada"), 404
    db.execute("UPDATE claims SET evidencia=? WHERE id=?", (filename, claim_id.upper()))
    db.commit()
    audit(g.current_user["correo"], f"Carga de evidencia privada {claim_id}", "Guardada", g.current_user["id"])
    return jsonify(filename=filename, message="Evidencia almacenada de forma privada"), 201


@app.get("/api/health")
def health():
    return jsonify(status="ok", database="sqlite")


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
