# Artifact Scan Station

Laptop-based scan station for recognizing Nigerian cultural artifacts with a hidden USB webcam capture flow.

## Run

1. Put the server API key in `.env`:

   ```text
   OPENAI_API_KEY=your_api_key
   OPENAI_MODEL=gpt-4.1-mini
   PORT=3000
   ```

2. Start the station:

   ```powershell
   npm start
   ```

3. Open:

   ```text
   http://localhost:3000/scan
   ```

The camera feed is never shown publicly. `public/scan.html` contains a hidden video element and hidden canvas used only for still-frame capture.

## Demo Controls

- `Scan Now`: captures one still frame immediately.
- `Reset Scan`: clears recognition state and restarts scanning.
- `Ctrl + Shift + O`: opens the operator-only manual fallback panel.

The frontend requires the same non-unknown label twice before redirecting to reduce false positives.

## Routes

- `/scan`
- `/api/recognize-artifact`
- `/artifacts/benin-bronze-head`
- `/artifacts/nok-terracotta-figure`
- `/artifacts/calabash`
- `/artifacts/adire-fabric-swatch`
- `/artifacts/unknown`
