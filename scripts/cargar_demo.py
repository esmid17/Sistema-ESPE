"""Carga datos de demostración en el sistema a través de su API.

Crea cuentas de estudiantes, objetos perdidos y encontrados, y avanza algunos casos por todo el
flujo (custodia, traslados, reclamaciones con evidencia, aprobación, rechazo y entrega) para poder
mostrar cada estado en clase. Usa la API pública, así que respeta las mismas reglas que la
interfaz y deja todo registrado en la auditoría.

Uso (con el sistema en marcha, p. ej. `docker compose up -d`):

    python scripts/cargar_demo.py                         # contra http://127.0.0.1:5000
    python scripts/cargar_demo.py --url http://host:5000

La contraseña de Seguridad se toma de INITIAL_SECURITY_PASSWORD (variable de entorno o `.env`).
Las cuentas de demostración se guardan en `scripts/demo-cuentas.local.json` (ignorado por git)
para poder volver a ejecutar el script: los objetos que ya existen (mismo título) no se duplican.
"""

import argparse
import json
import os
import secrets
import string
import struct
import sys
import urllib.error
import urllib.request
import uuid
import zlib
from datetime import date, datetime, timedelta

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CUENTAS_LOCALES = os.path.join(RAIZ, "scripts", "demo-cuentas.local.json")

ESTUDIANTES = [
    {"clave": "ana", "nombre": "Ana Lucía Torres", "identificacion": "1750000101", "correo": "ana.torres@espe.edu.ec"},
    {"clave": "luis", "nombre": "Luis Fernando Paredes", "identificacion": "1750000102", "correo": "luis.paredes@espe.edu.ec"},
    {"clave": "sofia", "nombre": "Sofía Guevara Mena", "identificacion": "1750000103", "correo": "sofia.guevara@espe.edu.ec"},
    {"clave": "diego", "nombre": "Diego Armando Salazar", "identificacion": "1750000104", "correo": "diego.salazar@espe.edu.ec"},
]

# dias: hace cuántos días se perdió o encontró. autor: "seguridad" o la clave de un estudiante.
# escenario (solo encontrados): nuevo | custodia | traslado | revision | aprobada | rechazada | devuelto
OBJETOS = [
    # ---------- Encontrados ----------
    {"tipo": "encontrado", "titulo": "Calculadora científica Casio fx-991", "categoria": "Material académico",
     "zona": "Bloque B", "dias": 1, "autor": "diego", "escenario": "nuevo",
     "descripcion": "Calculadora gris olvidada en una banca del aula B-105 al final de la tarde."},
    {"tipo": "encontrado", "titulo": "Audífonos inalámbricos blancos", "categoria": "Dispositivos electrónicos",
     "zona": "Bloque C", "dias": 0, "autor": "seguridad", "escenario": "nuevo",
     "descripcion": "Estuche blanco de audífonos encontrado en el pasillo del segundo piso."},
    {"tipo": "encontrado", "titulo": "Chaqueta azul marino talla M", "categoria": "Prendas de vestir",
     "zona": "Coliseo y canchas", "dias": 3, "autor": "seguridad", "escenario": "custodia",
     "descripcion": "Chaqueta deportiva con cierre, dejada en los graderíos del coliseo."},
    {"tipo": "encontrado", "titulo": "Libro Cálculo de una variable (Stewart)", "categoria": "Material académico",
     "zona": "Biblioteca", "dias": 4, "autor": "sofia", "escenario": "custodia",
     "descripcion": "Libro de tapa dura encontrado en una mesa de la sala de lectura."},
    {"tipo": "encontrado", "titulo": "Paraguas negro plegable", "categoria": "Otros",
     "zona": "Garita principal", "dias": 6, "autor": "seguridad", "escenario": "traslado",
     "descripcion": "Paraguas pequeño entregado en la garita por un guardia de turno."},
    {"tipo": "encontrado", "titulo": "Llaves con llavero de la ESPE", "categoria": "Otros",
     "zona": "Parqueaderos", "dias": 2, "autor": "seguridad", "escenario": "revision", "reclamante": "ana",
     "descripcion": "Juego de tres llaves con un llavero metálico institucional.",
     "reclamo": "Son tres llaves: una dorada de mi casa y dos plateadas. El llavero tiene una raya en el reverso.",
     "identificador": ""},
    {"tipo": "encontrado", "titulo": "Cargador de laptop USB-C 65 W", "categoria": "Dispositivos electrónicos",
     "zona": "Laboratorios", "dias": 5, "autor": "seguridad", "escenario": "aprobada", "reclamante": "luis",
     "descripcion": "Cargador negro con cable enrollado, encontrado en el laboratorio de redes.",
     "reclamo": "Es marca Lenovo, el cable tiene cinta aislante azul cerca del conector.",
     "identificador": "SN-8SSA10M"},
    {"tipo": "encontrado", "titulo": "Termo metálico verde", "categoria": "Otros",
     "zona": "Bar / cafetería", "dias": 7, "autor": "seguridad", "escenario": "rechazada", "reclamante": "diego",
     "descripcion": "Termo de acero inoxidable de color verde con tapa negra.",
     "reclamo": "Creo que es mío, lo dejé en la cafetería la semana pasada.", "identificador": ""},
    {"tipo": "encontrado", "titulo": "Billetera café de cuero", "categoria": "Documentos",
     "zona": "Bloque A", "dias": 9, "autor": "seguridad", "escenario": "devuelto", "reclamante": "sofia",
     "descripcion": "Billetera de cuero café con documentos personales en su interior.",
     "reclamo": "Contiene mi carnet estudiantil y una foto familiar; tiene mis iniciales SGM grabadas.",
     "identificador": ""},

    # ---------- Perdidos ----------
    {"tipo": "perdido", "titulo": "Laptop HP gris con stickers", "categoria": "Dispositivos electrónicos",
     "zona": "Laboratorios", "dias": 2, "autor": "luis",
     "descripcion": "Laptop HP de 14 pulgadas, gris, con stickers de programación en la tapa."},
    {"tipo": "perdido", "titulo": "Chaqueta azul marino", "categoria": "Prendas de vestir",
     "zona": "Coliseo y canchas", "dias": 3, "autor": "ana",
     "descripcion": "La dejé después del entrenamiento de básquet, es talla M."},
    {"tipo": "perdido", "titulo": "Calculadora Casio gris", "categoria": "Material académico",
     "zona": "Bloque B", "dias": 1, "autor": "sofia",
     "descripcion": "Calculadora científica que usaba en el examen de Física."},
    {"tipo": "perdido", "titulo": "Gorra roja deportiva", "categoria": "Prendas de vestir",
     "zona": "Coliseo y canchas", "dias": 5, "autor": "diego",
     "descripcion": "Gorra roja con visera curva, sin logotipos."},
    {"tipo": "perdido", "titulo": "Memoria USB Kingston 32 GB", "categoria": "Dispositivos electrónicos",
     "zona": "Biblioteca", "dias": 4, "autor": "ana",
     "descripcion": "Memoria USB negra con tapa, contiene trabajos de la carrera."},
    {"tipo": "perdido", "titulo": "Carnet estudiantil", "categoria": "Documentos",
     "zona": "Bar / cafetería", "dias": 1, "autor": "luis",
     "descripcion": "Carnet de la universidad con funda transparente."},
    {"tipo": "perdido", "titulo": "Cuaderno universitario de Química", "categoria": "Material académico",
     "zona": "Bloque D", "dias": 6, "autor": "sofia",
     "descripcion": "Cuaderno espiral de cuadros con portada morada."},
]


class Api:
    def __init__(self, base):
        self.base = base.rstrip("/")

    def llamar(self, metodo, ruta, token=None, datos=None, archivo=None):
        headers = {"Accept": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        cuerpo = None
        if archivo:
            limite = uuid.uuid4().hex
            nombre, contenido, tipo = archivo
            cuerpo = (f"--{limite}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{nombre}\"\r\n"
                      f"Content-Type: {tipo}\r\n\r\n").encode() + contenido + f"\r\n--{limite}--\r\n".encode()
            headers["Content-Type"] = f"multipart/form-data; boundary={limite}"
        elif datos is not None:
            cuerpo = json.dumps(datos).encode()
            headers["Content-Type"] = "application/json"
        peticion = urllib.request.Request(self.base + ruta, data=cuerpo, headers=headers, method=metodo)
        try:
            with urllib.request.urlopen(peticion) as respuesta:
                return respuesta.status, json.loads(respuesta.read() or b"{}")
        except urllib.error.HTTPError as error:
            return error.code, json.loads(error.read() or b"{}")

    def exigir(self, metodo, ruta, token=None, datos=None, archivo=None, esperado=(200, 201)):
        estado, respuesta = self.llamar(metodo, ruta, token, datos, archivo)
        if estado not in esperado:
            raise RuntimeError(f"{metodo} {ruta} → {estado}: {respuesta.get('error', respuesta)}")
        return respuesta

    def login(self, correo, password):
        return self.exigir("POST", "/api/users/login", datos={"correo": correo, "password": password})["token"]


def leer_env(nombre):
    if os.environ.get(nombre):
        return os.environ[nombre]
    ruta = os.path.join(RAIZ, ".env")
    if os.path.exists(ruta):
        with open(ruta, encoding="utf-8") as archivo:
            for linea in archivo:
                if linea.strip().startswith(f"{nombre}="):
                    return linea.split("=", 1)[1].strip().strip('"').strip("'")
    sys.exit(f"Falta {nombre}: defínela como variable de entorno o en .env")


def png_evidencia(color):
    """PNG mínimo válido (64x40 de un color) para usar como evidencia privada."""
    ancho, alto = 64, 40
    fila = b"\x00" + bytes(color) * ancho
    def bloque(tipo, datos):
        return struct.pack(">I", len(datos)) + tipo + datos + struct.pack(">I", zlib.crc32(tipo + datos))
    return (b"\x89PNG\r\n\x1a\n" + bloque(b"IHDR", struct.pack(">IIBBBBB", ancho, alto, 8, 2, 0, 0, 0))
            + bloque(b"IDAT", zlib.compress(fila * alto)) + bloque(b"IEND", b""))


def preparar_cuentas(api):
    guardadas = {}
    if os.path.exists(CUENTAS_LOCALES):
        with open(CUENTAS_LOCALES, encoding="utf-8") as archivo:
            guardadas = json.load(archivo)
    tokens = {}
    for est in ESTUDIANTES:
        password = guardadas.get(est["correo"])
        if not password:
            password = "Demo-" + "".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(10))
            estado, respuesta = api.llamar("POST", "/api/users/register", datos={**{k: est[k] for k in ("nombre", "identificacion", "correo")}, "password": password})
            if estado == 409:
                print(f"  ! {est['correo']} ya existe pero no tengo su contraseña; se omite.")
                continue
            if estado != 201:
                raise RuntimeError(f"No se pudo crear {est['correo']}: {respuesta}")
            guardadas[est["correo"]] = password
            print(f"  + Cuenta creada: {est['nombre']} ({est['correo']})")
        tokens[est["clave"]] = api.login(est["correo"], password)
    with open(CUENTAS_LOCALES, "w", encoding="utf-8") as archivo:
        json.dump(guardadas, archivo, indent=2, ensure_ascii=False)
    return tokens


def fecha_hora(dias, hora):
    return (datetime.now() - timedelta(days=dias)).replace(hour=hora, minute=15, second=0, microsecond=0).isoformat(timespec="seconds")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--url", default="http://127.0.0.1:5000", help="URL del backend (gateway)")
    args = parser.parse_args()
    api = Api(args.url)

    print("Cuentas de demostración")
    seguridad = api.login("seguridad@espe.edu.ec", leer_env("INITIAL_SECURITY_PASSWORD"))
    tokens = preparar_cuentas(api)
    tokens["seguridad"] = seguridad
    personas = {e["clave"]: e for e in ESTUDIANTES}

    existentes = {r["titulo"] for r in api.exigir("GET", "/api/reports")}
    print("\nObjetos")
    for obj in OBJETOS:
        if obj["titulo"] in existentes:
            print(f"  = Ya existe: {obj['titulo']}")
            continue
        if obj["autor"] not in tokens or obj.get("reclamante", "seguridad") not in tokens:
            print(f"  ! Se omite {obj['titulo']}: falta una cuenta")
            continue
        report_id = api.exigir("POST", "/api/reports", tokens[obj["autor"]], {
            "tipo": obj["tipo"], "categoria": obj["categoria"], "titulo": obj["titulo"], "zona": obj["zona"],
            "fecha": (date.today() - timedelta(days=obj["dias"])).isoformat(), "descripcion": obj["descripcion"],
        })["id"]
        escenario = obj.get("escenario", "perdido")

        if escenario not in ("nuevo", "perdido"):
            api.exigir("POST", f"/api/reports/{report_id}/custody", seguridad, {
                "ubicacion": "Garita principal · Estante A1", "custodio": "SEG001",
                "fecha_recepcion": fecha_hora(obj["dias"], 10), "observaciones": "Recibido en garita.",
            })
        if escenario == "traslado":
            api.exigir("POST", f"/api/reports/{report_id}/custody", seguridad, {
                "ubicacion": "Bodega de Seguridad · Casillero 7", "custodio": "SEG001",
                "fecha_recepcion": fecha_hora(obj["dias"] - 1, 16), "observaciones": "Traslado a bodega por falta de espacio.",
            })
        if escenario in ("revision", "aprobada", "rechazada", "devuelto"):
            reclamante = personas[obj["reclamante"]]
            claim_id = api.exigir("POST", "/api/claims", tokens[obj["reclamante"]], {
                "report_id": report_id, "motivo": "Identifico el objeto como propio",
                "descripcion": obj["reclamo"], "identificador": obj.get("identificador", ""),
            })["id"]
            api.exigir("POST", f"/api/claims/{claim_id}/evidence", tokens[obj["reclamante"]],
                       archivo=("evidencia.png", png_evidencia((0, 113, 61)), "image/png"))
            if escenario in ("aprobada", "devuelto"):
                api.exigir("POST", f"/api/claims/{claim_id}/review", seguridad, {"estado": "aprobada"})
            if escenario == "rechazada":
                api.exigir("POST", f"/api/claims/{claim_id}/review", seguridad, {"estado": "rechazada"})
            if escenario == "devuelto":
                api.exigir("POST", "/api/deliveries", seguridad, {
                    "report_id": report_id, "claim_id": claim_id, "receptor_nombre": reclamante["nombre"],
                    "receptor_identificacion": reclamante["identificacion"],
                    "observaciones": "Entrega en garita con presentación de la cédula.",
                })
        print(f"  + {report_id}  {obj['tipo']:<10} {escenario:<10} {obj['titulo']}")

    print("\nListo. Contraseñas de las cuentas de demostración en scripts/demo-cuentas.local.json")


if __name__ == "__main__":
    main()
