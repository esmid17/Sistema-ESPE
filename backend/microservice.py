import argparse

from backend.app import app, create_microservice_app, init_db


SERVICE_PORTS = {
    "accounts": 5001,
    "reports": 5002,
    "cases": 5003,
}


def main():
    parser = argparse.ArgumentParser(description="Run an ESPE microservice.")
    parser.add_argument("service", choices=SERVICE_PORTS)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int)
    args = parser.parse_args()

    with app.app_context():
        init_db()
    service_app = create_microservice_app(args.service)
    service_app.run(host=args.host, port=args.port or SERVICE_PORTS[args.service], debug=False)


if __name__ == "__main__":
    main()
