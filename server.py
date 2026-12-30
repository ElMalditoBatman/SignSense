import asyncio
import os
import ssl
from aiohttp import web

HTTP_PORT = 8097
HTTPS_PORT = 8443
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
CERT_FILE = os.path.join(BASE_DIR, "cert.pem")
KEY_FILE = os.path.join(BASE_DIR, "key.pem")

async def index(request):
    return web.FileResponse(os.path.join(PUBLIC_DIR, "index.html"))

async def main():
    app = web.Application()
    app.router.add_get("/", index)
    app.router.add_static("/", PUBLIC_DIR, show_index=False)

    runner = web.AppRunner(app)
    await runner.setup()

    http_site = web.TCPSite(runner, "0.0.0.0", HTTP_PORT)
    await http_site.start()
    print(f"SignSense HTTP  on http://0.0.0.0:{HTTP_PORT}")

    if os.path.exists(CERT_FILE) and os.path.exists(KEY_FILE):
        ssl_ctx = ssl.create_default_context(ssl.Purpose.CLIENT_AUTH)
        ssl_ctx.load_cert_chain(CERT_FILE, KEY_FILE)
        https_site = web.TCPSite(runner, "0.0.0.0", HTTPS_PORT, ssl_context=ssl_ctx)
        await https_site.start()
        print(f"SignSense HTTPS on https://0.0.0.0:{HTTPS_PORT}")

    await asyncio.Event().wait()

if __name__ == "__main__":
    asyncio.run(main())
