import os
import tempfile
import unittest

from backend.app import app


class SistemaEspeTestCase(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.client = app.test_client()

    def login(self, correo="seguridad@espe.edu.ec", password="Seguridad123*"):
        response = self.client.post("/api/users/login", json={"correo": correo, "password": password})
        return response.get_json()["token"]

    def auth_headers(self, token):
        return {"Authorization": f"Bearer {token}"}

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


if __name__ == "__main__":
    unittest.main()
