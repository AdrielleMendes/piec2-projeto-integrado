from __future__ import annotations

import base64
import json
import os
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest
from unittest.mock import patch

import cv2
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
TEMP_DIR = tempfile.TemporaryDirectory()
os.environ.update(
    {
        "ADMIN_API_KEY": "chave-administrativa-exclusiva-dos-testes",
        "DEVICE_API_KEY": "chave-dispositivo-exclusiva-dos-testes",
        "LIVENESS_DEVICE_KEY": "chave-liveness-exclusiva-dos-testes",
        "SESSION_SECRET": "segredo-de-sessao-exclusivo-dos-testes",
        "FERNET_KEY": Fernet.generate_key().decode("ascii"),
        "DATABASE_PATH": str(Path(TEMP_DIR.name) / "nexguard-test.db"),
        "MODEL_DIR": str(Path(TEMP_DIR.name) / "models"),
        "PHYSICAL_UNLOCK_ENABLED": "false",
    }
)
sys.path.insert(0, str(ROOT / "Backend"))

from app.face_engine import FaceResult  # noqa: E402
from app.main import app  # noqa: E402


def unit_vector(index: int) -> np.ndarray:
    vector = np.zeros(128, dtype=np.float32)
    vector[index] = 1.0
    return vector


def test_image() -> str:
    encoded, buffer = cv2.imencode(".png", np.full((240, 240, 3), 127, dtype=np.uint8))
    assert encoded
    return "data:image/png;base64," + base64.b64encode(buffer.tobytes()).decode("ascii")


class FakeFaceEngine:
    def __init__(self, embedding: np.ndarray) -> None:
        self.embedding = embedding

    def embedding_from_bytes(self, _: bytes | bytearray) -> FaceResult:
        return FaceResult(embedding=self.embedding.copy(), quality=0.99)


class NexGuardApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)
        cls.client.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.client.__exit__(None, None, None)
        TEMP_DIR.cleanup()

    def admin_token(self) -> str:
        response = self.client.post(
            "/api/v1/auth/admin",
            json={"password": "chave-administrativa-exclusiva-dos-testes"},
        )
        self.assertEqual(response.status_code, 200)
        return response.json()["access_token"]

    def admin_headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.admin_token()}"}

    def enroll_mock_person(self, name: str, pin: str, vector: np.ndarray):
        with patch("app.main.get_face_engine", return_value=FakeFaceEngine(vector)):
            return self.client.post(
                "/api/v1/people/enroll",
                headers=self.admin_headers(),
                json={
                    "name": name,
                    "email": None,
                    "access_pin": pin,
                    "image_base64": test_image(),
                    "consent_confirmed": True,
                },
            )

    def test_01_health_and_unified_catalog(self) -> None:
        health = self.client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["status"], "online")
        self.assertFalse(health.json()["physical_unlock_enabled"])
        self.assertFalse(health.json()["image_storage"])

        response = self.client.get("/api/v1/devices/")
        self.assertEqual(response.status_code, 200)
        devices = response.json()
        ids = [device["id"] for device in devices]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(set(ids), {1, 2, 3, 4, 5, 7, 8, 9})
        names = {device["name"] for device in devices}
        self.assertNotIn("Sirene Externa NX-Siren", names)
        self.assertNotIn("Central de Alarme NX-Hub", names)
        self.assertEqual(next(item for item in devices if item["id"] == 8)["category"], "sensor")

    def test_02_lead_is_persisted_and_admin_is_required(self) -> None:
        payload = {
            "name": "Maria da Silva",
            "email": "maria@example.com",
            "message": "Gostaria de conhecer os planos residenciais.",
        }
        created = self.client.post("/api/v1/leads/", json=payload)
        self.assertEqual(created.status_code, 201, created.text)
        self.assertEqual(created.json()["status"], "Novo")
        self.assertEqual(self.client.get("/api/v1/leads/").status_code, 401)

        token = self.admin_token()
        headers = {"Authorization": f"Bearer {token}"}
        listed = self.client.get("/api/v1/leads/", headers=headers)
        self.assertEqual(listed.status_code, 200)
        lead = next(item for item in listed.json() if item["email"] == payload["email"])
        self.assertEqual(lead["message"], payload["message"])

        updated = self.client.patch(
            f"/api/v1/leads/{lead['id']}/status",
            headers=headers,
            json={"status": "Em contato"},
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["status"], "Em contato")

    def test_03_order_totals_and_sqlite_persistence(self) -> None:
        payload = {
            "customer_name": "João da Silva",
            "customer_email": "joao@example.com",
            "customer_phone": "11999999999",
            "address": {
                "zip_code": "01001-000",
                "street": "Praça da Sé",
                "number": "100",
                "complement": None,
                "neighborhood": "Sé",
                "city": "São Paulo",
                "state": "SP",
            },
            "items": [
                {"device_id": 8, "quantity": 1},
                {"device_id": 9, "quantity": 2},
            ],
        }
        response = self.client.post("/api/v1/orders/", json=payload)
        self.assertEqual(response.status_code, 201, response.text)
        order = response.json()
        self.assertEqual(order["monthly_total"], 26.70)
        self.assertEqual(order["installation_total"], 117.00)

        connection = sqlite3.connect(os.environ["DATABASE_PATH"])
        try:
            stored = connection.execute(
                "SELECT items_json, customer_email FROM adhesion_orders WHERE id = ?",
                (order["id"],),
            ).fetchone()
        finally:
            connection.close()
        self.assertIsNotNone(stored)
        self.assertEqual(stored[1], payload["customer_email"])
        self.assertEqual(len(json.loads(stored[0])), 2)

    def test_04_order_validation_rejects_invalid_items(self) -> None:
        base_payload = {
            "customer_name": "Cliente Teste",
            "customer_email": "cliente@example.com",
            "customer_phone": "11999999999",
            "address": {
                "zip_code": "01001000",
                "street": "Rua Teste",
                "number": "10",
                "neighborhood": "Centro",
                "city": "São Paulo",
                "state": "SP",
            },
        }
        for unavailable_device_id in (6, 999):
            with self.subTest(device_id=unavailable_device_id):
                unavailable_device = self.client.post(
                    "/api/v1/orders/",
                    json={**base_payload, "items": [{"device_id": unavailable_device_id, "quantity": 1}]},
                )
                self.assertEqual(unavailable_device.status_code, 422)
        empty_order = self.client.post("/api/v1/orders/", json={**base_payload, "items": []})
        self.assertEqual(empty_order.status_code, 422)

    def test_05_private_access_routes_require_authentication(self) -> None:
        self.assertEqual(self.client.get("/api/v1/people").status_code, 401)
        self.assertEqual(self.client.get("/api/v1/access/events").status_code, 401)
        self.assertEqual(self.client.post("/api/v1/access/recognize", json={}).status_code, 401)

    def test_06_invalid_admin_password_is_rejected(self) -> None:
        response = self.client.post("/api/v1/auth/admin", json={"password": "incorreta"})
        self.assertEqual(response.status_code, 401)

    def test_06b_admin_setup_is_single_use_and_returns_token(self) -> None:
        status = self.client.get("/api/v1/auth/admin/status")
        self.assertEqual(status.status_code, 200, status.text)
        self.assertTrue(status.json()["setup_required"])
        password = "NovaSenha@Administrador2026"
        created = self.client.post("/api/v1/auth/admin/setup", json={"password": password})
        self.assertEqual(created.status_code, 201, created.text)
        token = created.json()["access_token"]
        self.assertEqual(
            self.client.get("/api/v1/people", headers={"Authorization": f"Bearer {token}"}).status_code,
            200,
        )
        repeated = self.client.post("/api/v1/auth/admin/setup", json={"password": "OutraSenha2026"})
        self.assertEqual(repeated.status_code, 409, repeated.text)
        self.assertFalse(self.client.get("/api/v1/auth/admin/status").json()["setup_required"])

        wrong = self.client.post("/api/v1/auth/admin", json={"password": "incorreta"})
        self.assertEqual(wrong.status_code, 401)
        login = self.client.post("/api/v1/auth/admin", json={"password": password})
        self.assertEqual(login.status_code, 200, login.text)

        connection = sqlite3.connect(os.environ["DATABASE_PATH"])
        try:
            stored = connection.execute(
                "SELECT value FROM settings WHERE key = 'admin_password_hash'"
            ).fetchone()[0]
            self.assertNotIn(password, stored)
            self.assertIn(":", stored)
            connection.execute("DELETE FROM settings WHERE key = 'admin_password_hash'")
            connection.commit()
        finally:
            connection.close()

    def test_07_enrollment_rejects_duplicate_pin(self) -> None:
        created = self.enroll_mock_person("Moradora PIN", "246810", unit_vector(0))
        self.assertEqual(created.status_code, 201, created.text)
        duplicate = self.enroll_mock_person("PIN Duplicado", "246810", unit_vector(1))
        self.assertEqual(duplicate.status_code, 409, duplicate.text)
        self.assertIn("PIN já está em uso", duplicate.json()["detail"])

    def test_08_pin_verification_requires_auth_and_returns_single_use_challenge(self) -> None:
        payload = {"access_pin": "246810"}
        self.assertEqual(self.client.post("/api/v1/access/verify-pin", json=payload).status_code, 401)
        wrong = self.client.post(
            "/api/v1/access/verify-pin", headers=self.admin_headers(), json={"access_pin": "000000"}
        )
        self.assertEqual(wrong.status_code, 200, wrong.text)
        self.assertFalse(wrong.json()["verified"])
        self.assertNotIn("challenge_token", wrong.json())

        correct = self.client.post(
            "/api/v1/access/verify-pin", headers=self.admin_headers(), json=payload
        )
        self.assertEqual(correct.status_code, 200, correct.text)
        self.assertTrue(correct.json()["verified"])
        self.assertGreaterEqual(len(correct.json()["challenge_token"]), 32)
        self.assertEqual(correct.json()["expires_in"], 300)

    def test_09_challenge_restricts_face_and_cannot_be_reused(self) -> None:
        created = self.enroll_mock_person("Outro Morador", "135790", unit_vector(1))
        self.assertEqual(created.status_code, 201, created.text)
        challenge = self.client.post(
            "/api/v1/access/verify-pin", headers=self.admin_headers(), json={"access_pin": "246810"}
        ).json()["challenge_token"]

        with patch("app.main.get_face_engine", return_value=FakeFaceEngine(unit_vector(1))):
            wrong_face = self.client.post(
                "/api/v1/access/recognize",
                headers=self.admin_headers(),
                json={"image_base64": test_image(), "challenge_token": challenge},
            )
        self.assertEqual(wrong_face.status_code, 200, wrong_face.text)
        self.assertFalse(wrong_face.json()["authorized"])
        self.assertFalse(wrong_face.json()["door_opened"])

        challenge = self.client.post(
            "/api/v1/access/verify-pin", headers=self.admin_headers(), json={"access_pin": "246810"}
        ).json()["challenge_token"]
        with patch("app.main.get_face_engine", return_value=FakeFaceEngine(unit_vector(0))):
            granted = self.client.post(
                "/api/v1/access/recognize",
                headers=self.admin_headers(),
                json={"image_base64": test_image(), "challenge_token": challenge},
            )
        self.assertEqual(granted.status_code, 200, granted.text)
        self.assertTrue(granted.json()["authorized"])
        self.assertFalse(granted.json()["door_opened"])
        self.assertEqual(granted.json()["person"]["name"], "Moradora PIN")

        with patch("app.main.get_face_engine", return_value=FakeFaceEngine(unit_vector(0))):
            reused = self.client.post(
                "/api/v1/access/recognize",
                headers=self.admin_headers(),
                json={"image_base64": test_image(), "challenge_token": challenge},
            )
        self.assertEqual(reused.status_code, 401, reused.text)

    def test_10_delete_person_removes_biometry_challenges_and_pin(self) -> None:
        created = self.enroll_mock_person("Morador Remocao", "112233", unit_vector(2))
        self.assertEqual(created.status_code, 201, created.text)
        person_id = created.json()["id"]
        self.assertEqual(self.client.delete(f"/api/v1/people/{person_id}").status_code, 401)

        challenge = self.client.post(
            "/api/v1/access/verify-pin", headers=self.admin_headers(), json={"access_pin": "112233"}
        )
        self.assertTrue(challenge.json()["verified"])

        removed = self.client.delete(f"/api/v1/people/{person_id}", headers=self.admin_headers())
        self.assertEqual(removed.status_code, 204, removed.text)
        people = self.client.get("/api/v1/people", headers=self.admin_headers()).json()
        self.assertNotIn(person_id, [person["id"] for person in people])

        connection = sqlite3.connect(os.environ["DATABASE_PATH"])
        try:
            templates = connection.execute(
                "SELECT COUNT(*) FROM face_templates WHERE person_id = ?", (person_id,)
            ).fetchone()[0]
            challenges = connection.execute(
                "SELECT COUNT(*) FROM access_challenges WHERE person_id = ?", (person_id,)
            ).fetchone()[0]
        finally:
            connection.close()
        self.assertEqual(templates, 0)
        self.assertEqual(challenges, 0)

        reused_pin = self.client.post(
            "/api/v1/access/verify-pin", headers=self.admin_headers(), json={"access_pin": "112233"}
        )
        self.assertFalse(reused_pin.json()["verified"])
        repeated = self.client.delete(f"/api/v1/people/{person_id}", headers=self.admin_headers())
        self.assertEqual(repeated.status_code, 404, repeated.text)


if __name__ == "__main__":
    unittest.main()
