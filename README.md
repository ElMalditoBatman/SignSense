# SignSense 🤟

Real-time webcam **ASL (American Sign Language) coach** with MediaPipe Face & Hand line-skeleton tracking, SVG hand-pose diagrams, live corrective coaching, and hold-to-score progression.

## Features
- **Face & Hand Wireframe Overlay**: Real-time `@mediapipe/tasks-vision` (`FaceLandmarker` + `HandLandmarker`) in the browser.
- **33 Built-in Lessons**: Full ASL alphabet (`A–Z`) + 7 core words (`HELLO`, `THANK YOU`, `I LOVE YOU`, `YES`, `NO`, `GOOD`, `OK`).
- **Live Pose Coach**: Palm-normalized finger geometry evaluator with specific corrective cues + optional Voice Coach.
- **Desktop & Mobile Ready**: Dual HTTP (`8097`) + HTTPS (`8443`) `aiohttp` server for mobile Safari/Chrome webcam support.

## Quick Start
```bash
# Optional: generate self-signed cert for mobile HTTPS webcam access
openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 365 -subj "/CN=localhost"

python3 server.py
```
- Desktop: `http://127.0.0.1:8097/`
- Mobile / LAN: `https://<host-ip>:8443/`
