import csv
import os
import shutil
import tempfile
import unittest
import uuid
from datetime import datetime, timedelta, timezone

TEST_ADMIN_PASSWORD = "test-admin-password"
TEST_SECURITY_PASSWORD = "test-security-password"
os.environ["SECRET_KEY"] = "test-secret-key-with-at-least-32-bytes-len"
os.environ["OTP_PEPPER"] = "test-otp-pepper-with-at-least-32-bytes-len"
os.environ["INITIAL_ADMIN_PASSWORD"] = TEST_ADMIN_PASSWORD
os.environ["INITIAL_SECURITY_PASSWORD"] = TEST_SECURITY_PASSWORD

from backend import app as app_module

app = app_module.app


class SistemaEspeTestCase(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_database = app_module.DATABASE
        self.original_database_url = app_module.DATABASE_URL
        self.original_use_postgres = app_module.USE_POSTGRES
        self.original_metrics_dir = app_module.METRICS_DIR
        app_module.DATABASE = os.path.join(self.temp_dir.name, "espe.db")
        app_module.DATABASE_URL = ""
        app_module.USE_POSTGRES = False
        app_module.METRICS_DIR = os.path.join(self.temp_dir.name, "metricas")
        os.makedirs(os.path.join(app_module.METRICS_DIR, "sesiones"))
        shutil.copyfile(
            os.path.join(self.original_metrics_dir, "config.json"),
            os.path.join(app_module.METRICS_DIR, "config.json")
        )
        shutil.copyfile(
            os.path.join(self.original_metrics_dir, "factores-cocomo.csv"),
            os.path.join(app_module.METRICS_DIR, "factores-cocomo.csv")
        )
        with app.app_context():
            app_module.init_db()
        app.config["TESTING"] = True
        self.client = app.test_client()

    def tearDown(self):
        app_module.DATABASE = self.original_database
        app_module.DATABASE_URL = self.original_database_url
        app_module.USE_POSTGRES = self.original_use_postgres
        app_module.METRICS_DIR = self.original_metrics_dir
        self.temp_dir.cleanup()

    def login(self, correo="seguridad@espe.edu.ec", password=TEST_SECURITY_PASSWORD):
        response = self.client.post("/api/users/login", json={"correo": correo, "password": password})
        return response.get_json()["token"]

    def auth_headers(self, token):
        return {"Authorization": f"Bearer {token}"}

    def admin_headers(self):
        token = self.login("admin@espe.edu.ec", TEST_ADMIN_PASSWORD)
        return self.auth_headers(token)

    def register_and_verify(self, client, nombre, identificacion, correo, password, extra=None):
        payload = {
            "nombre": nombre,
            "identificacion": identificacion,
            "correo": correo,
            "password": password,
            **(extra or {}),
        }
        reg = client.post("/api/users/register", json=payload)
        self.assertEqual(reg.status_code, 201)

        # Antes de verificar, el login debe rechazarse con 403
        blocked = client.post("/api/users/login", json={"correo": correo, "password": password})
        self.assertEqual(blocked.status_code, 403)

        # Emitir un código conocido en contexto de app para verificar el flujo HTTP
        with app.app_context():
            db = app_module.get_db()
            user = db.execute("SELECT id, nombre FROM users WHERE correo=?", (correo,)).fetchone()
            code = app_module.issue_otp_for_user(db, user["id"], correo, user["nombre"])
            db.commit()

        # Código incorrecto devuelve 400
        wrong = client.post("/api/users/verify", json={"correo": correo, "codigo": "000000" if code != "000000" else "999999"})
        self.assertEqual(wrong.status_code, 400)

        # Código correcto devuelve 200 y reutilizarlo devuelve 200 (ya verificada)
        ok = client.post("/api/users/verify", json={"correo": correo, "codigo": code})
        self.assertEqual(ok.status_code, 200)
        return reg

    def test_otp_generation_and_hmac_verification(self):
        code = app_module.generate_otp_code()
        self.assertRegex(code, r"^\d{6}$")
        digest = app_module.hash_otp_code(code)
        self.assertRegex(digest, r"^[a-f0-9]{64}$")
        self.assertTrue(app_module.verify_otp_hash(code, digest))
        self.assertFalse(app_module.verify_otp_hash("12345", digest))
        self.assertFalse(app_module.verify_otp_hash("000000" if code != "000000" else "999999", digest))

    def test_otp_expiration_and_max_attempts(self):
        correo = "otp-limits@espe.edu.ec"
        self.client.post("/api/users/register", json={
            "nombre": "Usuario OTP",
            "identificacion": "OTP-001",
            "correo": correo,
            "password": "Prueba123*"
        })

        # Simular 5 intentos fallidos
        for _ in range(5):
            resp = self.client.post("/api/users/verify", json={"correo": correo, "codigo": "111111"})
            self.assertEqual(resp.status_code, 400)

        # Reenviar código y simular expiración
        resend = self.client.post("/api/users/resend-code", json={"correo": correo})
        self.assertEqual(resend.status_code, 200)
        with app.app_context():
            db = app_module.get_db()
            expired = (datetime.now(timezone.utc) - timedelta(minutes=11)).isoformat()
            db.execute("UPDATE user_verifications SET expira_en=? WHERE usado=FALSE", (expired,))
            db.commit()
        expired_resp = self.client.post("/api/users/verify", json={"correo": correo, "codigo": "123456"})
        self.assertEqual(expired_resp.status_code, 400)
        self.assertIn("expirado", expired_resp.get_json()["error"].lower())

    def test_database_requires_postgresql_or_an_explicit_test_database(self):
        original_database = app_module.DATABASE
        app_module.DATABASE = ""
        try:
            with app.app_context():
                with self.assertRaisesRegex(RuntimeError, "PostgreSQL must be configured"):
                    app_module.get_db()
        finally:
            app_module.DATABASE = original_database

    def test_health_and_categories(self):
        self.assertEqual(self.client.get("/api/health").status_code, 200)
        response = self.client.get("/api/categories")
        self.assertEqual(response.status_code, 200)
        self.assertGreaterEqual(len(response.get_json()), 1)

    def test_complete_delivery_flow(self):
        token = self.login()
        self.assertEqual(len(token.split(".")), 3)  # Token JWT firmado (header.payload.signature)
        headers = self.auth_headers(token)
        report = self.client.post("/api/reports", headers=headers, json={
            "tipo": "encontrado", "categoria": "Otros", "titulo": "Prueba laptop",
            "fecha": "2026-12-07", "zona": "Laboratorios", "descripcion": "Equipo de prueba"
        })
        self.assertEqual(report.status_code, 201)
        report_id = report.get_json()["id"]

        claim = self.client.post("/api/claims", headers=headers, json={
            "report_id": report_id, "motivo": "Propiedad demostrable",
            "descripcion": "Prueba", "identificador": "SERIE-1"
        })
        self.assertEqual(claim.status_code, 201)
        claim_id = claim.get_json()["id"]

        review = self.client.post(f"/api/claims/{claim_id}/review", headers=headers, json={"estado": "aprobada"})
        self.assertEqual(review.status_code, 200)

        custody = self.client.post(f"/api/reports/{report_id}/custody", headers=headers, json={
            "ubicacion": "Bodega B3", "custodio": "SEG001"
        })
        self.assertEqual(custody.status_code, 201)

        delivery = self.client.post("/api/deliveries", headers=headers, json={
            "report_id": report_id, "claim_id": claim_id,
            "receptor_nombre": "Usuario Prueba", "receptor_identificacion": "1720000000"
        })
        self.assertEqual(delivery.status_code, 201)

        tracking = self.client.get(f"/api/reports/{report_id}/tracking")
        self.assertEqual(tracking.status_code, 200)
        self.assertEqual(tracking.get_json()["report"]["estado"], "devuelto")

    def test_metrics_session_is_saved_in_speckit_csv_format(self):
        response = self.client.post("/api/metrics/sessions", headers=self.admin_headers(), json={
            "desarrollador": "dev-1", "fecha": "2026-12-10", "inicio": "08:00", "fin": "10:30",
            "minutos_pausa": 15, "funcionalidad": "000-proyecto", "fase": "implementar",
            "actividad": "Implementación de métricas", "herramienta": "copilot",
            "modelo_ia": "modelo-prueba", "nivel_razonamiento": "medium",
            "loc_agregadas": 80, "loc_elim_requisito": 4
        })
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()["sesion"]["horas_humano"], "2.25")

        summary = self.client.get("/api/metrics/summary", headers=self.admin_headers())
        self.assertEqual(summary.status_code, 200)
        self.assertEqual(summary.get_json()["sesiones"], 1)
        self.assertEqual(summary.get_json()["horas_humanas"], 312.25)
        self.assertEqual(summary.get_json()["horas_historicas_sin_desglose"], 310)
        self.assertEqual(summary.get_json()["horas_por_fase"]["implementar"], 2.25)
        self.assertEqual(summary.get_json()["desperdicio_declarado"]["por_requisito"], 4)
        history = self.client.get("/api/metrics/sessions?fase=implementar", headers=self.admin_headers())
        self.assertEqual(history.status_code, 200)
        self.assertEqual(history.get_json()["total"], 1)

        session_path = os.path.join(app_module.METRICS_DIR, "sesiones", response.get_json()["archivo"])
        with open(session_path, newline="", encoding="utf-8") as source:
            row = next(csv.DictReader(source))
        self.assertEqual(set(row), set(app_module.METRIC_SESSION_COLUMNS))
        self.assertEqual(row["modelo_ia"], "modelo-prueba")

    def test_metrics_cocomo_estimate_and_factor_ratings(self):
        headers = self.admin_headers()
        self.assertEqual(self.client.get("/api/metrics/config").status_code, 401)

        baseline = self.client.post("/api/metrics/estimate", headers=headers, json={
            "tamano": 1, "medida": "ksloc"
        })
        self.assertEqual(baseline.status_code, 200)
        self.assertEqual(baseline.get_json()["esfuerzo_persona_mes"], 2.94)
        self.assertTrue(baseline.get_json()["advertencias"])

        factors = self.client.put("/api/metrics/factors", headers=headers, json={
            "funcionalidad": "000-proyecto",
            "factores": {"PREC": "N", "FLEX": "N", "RESL": "N", "TEAM": "N", "PMAT": "N"}
        })
        self.assertEqual(factors.status_code, 200)
        factors = self.client.put("/api/metrics/factors", headers=headers, json={
            "funcionalidad": "001-metricas", "factores": {"CPLX": "H"}
        })
        self.assertEqual(factors.status_code, 200)
        estimate = self.client.post("/api/metrics/estimate", headers=headers, json={
            "tamano": 1, "medida": "ksloc", "funcionalidad": "001-metricas"
        })
        self.assertEqual(estimate.status_code, 200)
        self.assertEqual(estimate.get_json()["multiplicadores_esfuerzo"], 1.17)
        self.assertEqual(estimate.get_json()["esfuerzo_persona_mes"], 3.4398)

    def test_metrics_rejects_invalid_session_and_uncalibrated_measure(self):
        headers = self.admin_headers()
        session = self.client.post("/api/metrics/sessions", headers=headers, json={
            "desarrollador": "dev-1", "fecha": "2026-12-10", "inicio": "08:00", "fin": "14:00",
            "funcionalidad": "000-proyecto", "fase": "implementar", "actividad": "Prueba",
            "herramienta": "copilot", "modelo_ia": "modelo-prueba"
        })
        self.assertEqual(session.status_code, 400)
        self.assertIn("horas_humano", session.get_json()["error"])
        estimate = self.client.post("/api/metrics/estimate", headers=headers, json={
            "tamano": 12, "medida": "requisitos"
        })
        self.assertEqual(estimate.status_code, 409)

    def test_microservice_one_registers_and_authenticates_accounts(self):
        service = app_module.create_microservice_app("accounts")
        service.config["TESTING"] = True
        client = service.test_client()

        self.register_and_verify(
            client,
            nombre="Cuenta de prueba",
            identificacion="TEST-MS1",
            correo="test-ms1@espe.edu.ec",
            password="Prueba123*",
            extra={"rol": "administrador"},
        )

        login = client.post("/api/users/login", json={
            "correo": "test-ms1@espe.edu.ec",
            "password": "Prueba123*"
        })
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.get_json()["user"]["rol"], "comunidad")
        self.assertEqual(
            client.get("/api/admin/summary", headers=self.auth_headers(login.get_json()["token"])).status_code,
            403
        )
        self.assertEqual(client.post("/api/reports").status_code, 404)

    def test_account_registration_rejects_invalid_and_duplicate_accounts(self):
        valid_account = {
            "nombre": "Cuenta de prueba",
            "identificacion": "TEST-USER",
            "correo": "test-user@espe.edu.ec",
            "password": "Prueba123*"
        }
        short_password = dict(valid_account, password="123")
        self.assertEqual(self.client.post("/api/users/register", json=short_password).status_code, 400)
        invalid_email = dict(valid_account, correo="test@gmail.com")
        self.assertEqual(self.client.post("/api/users/register", json=invalid_email).status_code, 400)
        self.assertEqual(self.client.post("/api/users/register", json=valid_account).status_code, 201)
        self.assertEqual(self.client.post("/api/users/register", json=valid_account).status_code, 409)
        self.assertEqual(self.client.post("/api/users/register", json={
            "nombre": 123,
            "identificacion": "INVALID",
            "correo": "invalid@espe.edu.ec",
            "password": "Prueba123*"
        }).status_code, 400)

    def test_microservices_two_and_three_complete_report_claim_and_delivery(self):
        accounts = app_module.create_microservice_app("accounts").test_client()
        reports = app_module.create_microservice_app("reports").test_client()
        cases = app_module.create_microservice_app("cases").test_client()

        self.register_and_verify(
            accounts,
            nombre="Persona de prueba",
            identificacion="TEST-FLOW",
            correo="test-flow@espe.edu.ec",
            password="Prueba123*",
        )
        community_token = accounts.post("/api/users/login", json={
            "correo": "test-flow@espe.edu.ec",
            "password": "Prueba123*"
        }).get_json()["token"]
        security_token = accounts.post("/api/users/login", json={
            "correo": "seguridad@espe.edu.ec",
            "password": TEST_SECURITY_PASSWORD
        }).get_json()["token"]

        report = reports.post("/api/reports", headers=self.auth_headers(community_token), json={
            "tipo": "encontrado", "categoria": "Otros", "titulo": "Reporte de microservicio",
            "fecha": "2026-12-10", "zona": "Biblioteca", "descripcion": "Prueba de integración"
        })
        self.assertEqual(report.status_code, 201)
        report_id = report.get_json()["id"]
        self.assertEqual(len(reports.get("/api/reports?q=microservicio").get_json()), 1)

        claim = cases.post("/api/claims", headers=self.auth_headers(community_token), json={
            "report_id": report_id, "motivo": "Propiedad demostrable",
            "descripcion": "Descripción de la prueba"
        })
        self.assertEqual(claim.status_code, 201)
        claim_id = claim.get_json()["id"]
        security_headers = self.auth_headers(security_token)
        self.assertEqual(cases.post(
            f"/api/claims/{claim_id}/review",
            headers=security_headers,
            json={"estado": "aprobada"}
        ).status_code, 200)
        self.assertEqual(cases.post(f"/api/reports/{report_id}/custody", headers=security_headers, json={
            "ubicacion": "Bodega de prueba", "custodio": "SEG001"
        }).status_code, 201)
        delivery = cases.post("/api/deliveries", headers=security_headers, json={
            "report_id": report_id, "claim_id": claim_id,
            "receptor_nombre": "Persona de prueba", "receptor_identificacion": "TEST-FLOW"
        })
        self.assertEqual(delivery.status_code, 201)
        tracking = cases.get(f"/api/reports/{report_id}/tracking").get_json()
        self.assertEqual(tracking["report"]["estado"], "devuelto")
        self.assertEqual(tracking["deliveries"][0]["id"], delivery.get_json()["id"])
        self.assertNotIn("receptor_identificacion", tracking["deliveries"][0])


@unittest.skipUnless(os.environ.get("TEST_DATABASE_URL"), "TEST_DATABASE_URL is not configured")
class PostgreSQLIntegrationTest(unittest.TestCase):
    def auth_headers(self, token):
        return {"Authorization": f"Bearer {token}"}

    @classmethod
    def setUpClass(cls):
        cls.original_database_url = app_module.DATABASE_URL
        cls.original_use_postgres = app_module.USE_POSTGRES
        app_module.DATABASE_URL = os.environ["TEST_DATABASE_URL"]
        app_module.USE_POSTGRES = True
        with app.app_context():
            app_module.init_db()
        cls.client = app.test_client()

    @classmethod
    def tearDownClass(cls):
        app_module.DATABASE_URL = cls.original_database_url
        app_module.USE_POSTGRES = cls.original_use_postgres

    def test_postgresql_persists_account_and_report_flow(self):
        unique_id = uuid.uuid4().hex[:12]
        email = f"pg-{unique_id}@espe.edu.ec"
        registration = self.client.post("/api/users/register", json={
            "nombre": "Prueba PostgreSQL",
            "identificacion": f"PG-{unique_id}",
            "correo": email,
            "password": "Prueba123*"
        })
        self.assertEqual(registration.status_code, 201)
        self.assertGreater(registration.get_json()["user_id"], 0)

        with app.app_context():
            db = app_module.get_db()
            user = db.execute("SELECT id, nombre FROM users WHERE correo=?", (email,)).fetchone()
            code = app_module.issue_otp_for_user(db, user["id"], email, user["nombre"])
            db.commit()

        verify = self.client.post("/api/users/verify", json={"correo": email, "codigo": code})
        self.assertEqual(verify.status_code, 200)

        login = self.client.post("/api/users/login", json={
            "correo": email,
            "password": "Prueba123*"
        })
        self.assertEqual(login.status_code, 200)
        headers = self.auth_headers(login.get_json()["token"])
        report = self.client.post("/api/reports", headers=headers, json={
            "tipo": "encontrado", "categoria": "Otros", "titulo": "Prueba PostgreSQL",
            "fecha": "2026-12-16", "zona": "Biblioteca", "descripcion": "Registro en PostgreSQL"
        })
        self.assertEqual(report.status_code, 201)
        self.assertEqual(self.client.get("/api/health").get_json()["database"], "postgresql")
        self.assertGreaterEqual(len(self.client.get("/api/categories").get_json()), 1)
        self.assertEqual(self.client.get(f"/api/reports/{report.get_json()['id']}").status_code, 200)
        admin_token = self.client.post("/api/users/login", json={
            "correo": "admin@espe.edu.ec",
            "password": TEST_ADMIN_PASSWORD
        }).get_json()["token"]
        summary = self.client.get("/api/admin/summary", headers=self.auth_headers(admin_token))
        self.assertEqual(summary.status_code, 200)


if __name__ == "__main__":
    unittest.main()
