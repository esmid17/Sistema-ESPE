import csv
import io
import os
import shutil
import tempfile
import unittest
import uuid

TEST_ADMIN_PASSWORD = "test-admin-password"
TEST_SECURITY_PASSWORD = "test-security-password"
os.environ["SECRET_KEY"] = "test-secret-key"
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
        self.original_upload_dir = app_module.UPLOAD_DIR
        app_module.UPLOAD_DIR = os.path.join(self.temp_dir.name, "evidencias")
        os.makedirs(app_module.UPLOAD_DIR)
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
        app_module.UPLOAD_DIR = self.original_upload_dir
        self.temp_dir.cleanup()

    def login(self, correo="seguridad@espe.edu.ec", password=TEST_SECURITY_PASSWORD):
        response = self.client.post("/api/users/login", json={"correo": correo, "password": password})
        return response.get_json()["token"]

    def auth_headers(self, token):
        return {"Authorization": f"Bearer {token}"}

    def admin_headers(self):
        token = self.login("admin@espe.edu.ec", TEST_ADMIN_PASSWORD)
        return self.auth_headers(token)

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

    def test_report_state_follows_custody_and_claims(self):
        headers = self.auth_headers(self.login())
        report_id = self.client.post("/api/reports", headers=headers, json={
            "tipo": "encontrado", "categoria": "Otros", "titulo": "Prueba estados",
            "fecha": "2026-12-07", "zona": "Biblioteca", "descripcion": "Objeto de prueba"
        }).get_json()["id"]

        def estado():
            return self.client.get(f"/api/reports/{report_id}").get_json()["estado"]

        self.assertEqual(estado(), "nuevo")
        self.client.post(f"/api/reports/{report_id}/custody", headers=headers, json={"ubicacion": "Garita", "custodio": "SEG001"})
        self.assertEqual(estado(), "bajo_custodia")

        rechazo = self.client.post("/api/claims", headers=headers, json={
            "report_id": report_id, "motivo": "Propio", "descripcion": "Prueba"}).get_json()["id"]
        self.assertEqual(estado(), "en_revision")
        review = self.client.post(f"/api/claims/{rechazo}/review", headers=headers, json={"estado": "rechazada"})
        self.assertEqual(review.get_json()["report_estado"], "bajo_custodia")

        aprobado = self.client.post("/api/claims", headers=headers, json={
            "report_id": report_id, "motivo": "Propio", "descripcion": "Prueba"}).get_json()["id"]
        self.client.post(f"/api/claims/{aprobado}/review", headers=headers, json={"estado": "aprobada"})
        # Un traslado posterior no debe borrar la reclamación aprobada.
        self.client.post(f"/api/reports/{report_id}/custody", headers=headers, json={"ubicacion": "Bodega", "custodio": "SEG001"})
        self.assertEqual(estado(), "aprobada")

    def register_and_login(self, sufijo):
        datos = {"nombre": f"Usuario {sufijo}", "identificacion": f"ID-{sufijo}",
                 "correo": f"{sufijo.lower()}@espe.edu.ec", "password": "Prueba123*"}
        self.assertEqual(self.client.post("/api/users/register", json=datos).status_code, 201)
        return self.auth_headers(self.login(datos["correo"], "Prueba123*"))

    def found_report(self, headers):
        return self.client.post("/api/reports", headers=headers, json={
            "tipo": "encontrado", "categoria": "Otros", "titulo": "Objeto de reglas",
            "fecha": "2026-12-07", "zona": "Biblioteca", "descripcion": "Prueba de reglas"
        }).get_json()["id"]

    def test_session_token_is_signed_and_expires(self):
        token = self.login()
        self.assertNotEqual(token, "SEG001")
        # La cédula ya no sirve como credencial, ni un token alterado.
        self.assertEqual(self.client.get("/api/claims", headers=self.auth_headers("SEG001")).status_code, 401)
        self.assertEqual(self.client.get("/api/claims", headers=self.auth_headers(token[:-2] + "xx")).status_code, 401)
        self.assertEqual(self.client.get("/api/claims", headers=self.auth_headers(token)).status_code, 200)
        original = app_module.TOKEN_MAX_AGE_SECONDS
        app_module.TOKEN_MAX_AGE_SECONDS = -1
        try:
            expired = self.client.get("/api/claims", headers=self.auth_headers(token))
            self.assertEqual(expired.status_code, 401)
            self.assertIn("expiró", expired.get_json()["error"])
        finally:
            app_module.TOKEN_MAX_AGE_SECONDS = original

    def test_admin_cannot_grant_or_change_admin_role(self):
        admin = self.admin_headers()
        self.register_and_login("ROLES1")
        users = self.client.get("/api/admin/users", headers=admin).get_json()
        alumno = next(u for u in users if u["correo"] == "roles1@espe.edu.ec")
        admin_user = next(u for u in users if u["rol"] == "administrador")
        rol = lambda uid, nuevo: self.client.post(f"/api/users/{uid}/role", headers=admin, json={"rol": nuevo})
        self.assertEqual(rol(alumno["id"], "administrador").status_code, 403)
        self.assertEqual(rol(admin_user["id"], "comunidad").status_code, 403)
        self.assertEqual(rol(alumno["id"], "seguridad").status_code, 200)
        self.assertEqual(rol(alumno["id"], "comunidad").status_code, 200)

    def test_only_security_reviews_holds_and_delivers(self):
        security = self.auth_headers(self.login())
        report_id = self.found_report(security)
        claim_id = self.client.post("/api/claims", headers=security, json={
            "report_id": report_id, "motivo": "Propio", "descripcion": "Prueba"}).get_json()["id"]
        admin = self.admin_headers()
        self.assertEqual(self.client.post(f"/api/claims/{claim_id}/review", headers=admin, json={"estado": "aprobada"}).status_code, 403)
        self.assertEqual(self.client.post(f"/api/reports/{report_id}/custody", headers=admin, json={"ubicacion": "X", "custodio": "Y"}).status_code, 403)
        self.assertEqual(self.client.post("/api/deliveries", headers=admin, json={
            "report_id": report_id, "claim_id": claim_id, "receptor_nombre": "A", "receptor_identificacion": "B"}).status_code, 403)

    def test_claim_and_custody_rules(self):
        security = self.auth_headers(self.login())
        alumno = self.register_and_login("ALUMNO1")
        otro = self.register_and_login("ALUMNO2")
        lost_id = self.client.post("/api/reports", headers=alumno, json={
            "tipo": "perdido", "categoria": "Otros", "titulo": "Perdido", "fecha": "2026-12-07",
            "zona": "Biblioteca", "descripcion": "Prueba"}).get_json()["id"]
        self.assertEqual(self.client.post("/api/claims", headers=otro, json={
            "report_id": lost_id, "motivo": "Propio", "descripcion": "Prueba"}).status_code, 409)
        self.assertEqual(self.client.post(f"/api/reports/{lost_id}/custody", headers=security, json={
            "ubicacion": "Garita", "custodio": "SEG001"}).status_code, 409)

        report_id = self.found_report(security)
        reclamo = {"report_id": report_id, "motivo": "Propio", "descripcion": "Prueba"}
        primero = self.client.post("/api/claims", headers=alumno, json=reclamo).get_json()["id"]
        self.assertEqual(self.client.post("/api/claims", headers=alumno, json=reclamo).status_code, 409)
        segundo = self.client.post("/api/claims", headers=otro, json=reclamo).get_json()["id"]
        self.assertEqual(self.client.post(f"/api/claims/{primero}/review", headers=security, json={"estado": "aprobada"}).status_code, 200)
        self.assertEqual(self.client.post(f"/api/claims/{segundo}/review", headers=security, json={"estado": "aprobada"}).status_code, 409)
        self.assertEqual(self.client.post("/api/claims", headers=self.register_and_login("ALUMNO3"), json=reclamo).status_code, 409)

        self.client.post(f"/api/reports/{report_id}/custody", headers=security, json={"ubicacion": "Garita", "custodio": "SEG001"})
        entrega = {"report_id": report_id, "claim_id": primero, "receptor_nombre": "A", "receptor_identificacion": "B"}
        self.assertEqual(self.client.post("/api/deliveries", headers=security, json=entrega).status_code, 201)
        self.assertEqual(self.client.post(f"/api/claims/{primero}/review", headers=security, json={"estado": "en_revision"}).status_code, 409)
        self.assertEqual(self.client.post(f"/api/reports/{report_id}/custody", headers=security, json={"ubicacion": "X", "custodio": "Y"}).status_code, 409)

    def test_private_evidence_is_validated_and_visible_only_to_owner_and_security(self):
        security = self.auth_headers(self.login())
        alumno = self.register_and_login("DUENO")
        otro = self.register_and_login("AJENO")
        report_id = self.found_report(security)
        claim_id = self.client.post("/api/claims", headers=alumno, json={
            "report_id": report_id, "motivo": "Propio", "descripcion": "Prueba"}).get_json()["id"]
        png = b"\x89PNG\r\n\x1a\n" + b"0" * 32

        def subir(headers, contenido, nombre):
            return self.client.post(f"/api/claims/{claim_id}/evidence", headers=headers,
                                    data={"file": (io.BytesIO(contenido), nombre)}, content_type="multipart/form-data")

        self.assertEqual(subir(alumno, b"no es imagen", "foto.png").status_code, 400)
        self.assertEqual(subir(alumno, png + b"0" * (2 * 1024 * 1024), "foto.png").status_code, 400)
        self.assertEqual(subir(otro, png, "foto.png").status_code, 403)
        self.assertEqual(subir(alumno, png, "foto.png").status_code, 201)

        listado = self.client.get("/api/claims", headers=security).get_json()
        self.assertTrue(next(c for c in listado if c["id"] == claim_id)["tiene_evidencia"])
        self.assertNotIn("evidencia", listado[0])
        url = f"/api/claims/{claim_id}/evidence"
        descarga = self.client.get(url, headers=security)
        self.assertEqual(descarga.status_code, 200)
        self.assertEqual(descarga.data, png)
        self.assertEqual(descarga.mimetype, "image/png")
        descarga.close()
        propia = self.client.get(url, headers=alumno)
        self.assertEqual(propia.status_code, 200)
        propia.close()
        self.assertEqual(self.client.get(url, headers=otro).status_code, 403)
        # Evidencia antigua guardada sin extensión: se sirve con el tipo deducido del contenido.
        with app.app_context():
            db = app_module.get_db()
            db.execute("UPDATE claims SET evidencia=? WHERE id=?", ("antigua-sin-extensionpng", claim_id))
            db.commit()
        with open(os.path.join(app_module.UPLOAD_DIR, "antigua-sin-extensionpng"), "wb") as handle:
            handle.write(png)
        antigua = self.client.get(url, headers=security)
        self.assertEqual(antigua.mimetype, "image/png")
        antigua.close()
        self.assertEqual(self.client.get(url, headers=self.admin_headers()).status_code, 403)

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

        registered = client.post("/api/users/register", json={
            "nombre": "Cuenta de prueba",
            "identificacion": "TEST-MS1",
            "correo": "test-ms1@espe.edu.ec",
            "password": "Prueba123*",
            "rol": "administrador"
        })
        self.assertEqual(registered.status_code, 201)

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

        registered = accounts.post("/api/users/register", json={
            "nombre": "Persona de prueba",
            "identificacion": "TEST-FLOW",
            "correo": "test-flow@espe.edu.ec",
            "password": "Prueba123*"
        })
        self.assertEqual(registered.status_code, 201)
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
