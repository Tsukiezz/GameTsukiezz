import argparse
import os
import uvicorn

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8890")))
    args = parser.parse_args()
    uvicorn.run("app:app", host=args.host, port=args.port, proxy_headers=False)
