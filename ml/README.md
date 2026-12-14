# HunarSetu ML – U²-Net Background Removal

This module provides the image background-removal inference service used by
HunarSetu. It runs in a GPU-enabled Kaggle Notebook and exposes a small FastAPI
service that the HunarSetu backend can call.

## What it does

1. Loads the `u2net` model through `rembg`.
2. Uses ONNX Runtime (GPU provider when available) for inference.
3. Accepts an uploaded image at `POST /remove-background`.
4. Returns a transparent PNG.
5. Exposes `GET /health` for a basic service check.
6. Can optionally expose the notebook-local API through a temporary
   Cloudflare Quick Tunnel.

## Files

- `notebooks/` – Put the cleaned Kaggle notebook here.
- `requirements.txt` – Python packages used by the notebook's inference API.

## Runtime environment

This notebook is designed for a Kaggle Notebook with GPU acceleration enabled.
The model weights are downloaded/managed by `rembg` when `new_session("u2net")`
initializes the model. Do not commit model weights or Kaggle input datasets to
this repository.

Install dependencies in the Kaggle notebook:

```python
%pip install -q -r /kaggle/working/HunarSetu/ml/requirements.txt
```

If you clone/download the repository into a different Kaggle working path,
adjust the path to `requirements.txt` accordingly. Alternatively, install the
same packages directly:

```python
%pip install -q "rembg[gpu]" "fastapi" "uvicorn[standard]" \
    "python-multipart" "Pillow" "requests"
```

## Kaggle secret

Create a Kaggle Notebook Secret with this exact key:

`HUNARSETU_INFERENCE_TOKEN`

The notebook reads it using `kaggle_secrets.UserSecretsClient`. Do not put the
token in notebook source, notebook outputs, `.env` examples, screenshots, or
Git history.

The HunarSetu backend must send the matching token in the HTTP header:

```http
Authorization: Bearer <your-token>
```

Configure the backend's inference URL and token through environment variables.
Never hardcode the temporary tunnel URL or token in source code.

## API

### `GET /health`

Returns service status, model name, and active ONNX Runtime providers.

Example response:

```json
{
  "status": "ok",
  "model": "u2net",
  "providers": ["CUDAExecutionProvider", "CPUExecutionProvider"]
}
```

The exact provider list depends on the Kaggle runtime.

### `POST /remove-background`

- Header: `Authorization: Bearer <HUNARSETU_INFERENCE_TOKEN>`
- Form field: `file`
- Maximum upload size in the notebook service: 5 MB
- Success response: PNG image bytes with transparency
- Common errors: `401` for invalid/missing token, `400` for empty,
  oversized, or invalid image input.

## Running the notebook

1. Open the notebook in Kaggle.
2. Select a GPU accelerator.
3. Add the Kaggle Secret `HUNARSETU_INFERENCE_TOKEN`.
4. Install dependencies.
5. Initialize the U²-Net session.
6. Run the FastAPI service cell.
7. Run the Cloudflare Quick Tunnel cell if remote access from the backend is
   required.
8. Copy the newly generated `https://...trycloudflare.com` URL into the
   backend's local environment configuration.
9. Check `/health`, then test image removal from the HunarSetu application.

Keep the Kaggle notebook session and tunnel running while using this inference
service. A Quick Tunnel URL is temporary and can change when restarted.

## Important limitations

- This is a prototype/demo inference setup, not a production hosting solution.
- Kaggle sessions can stop, disconnect, or time out; inference will then be
  unavailable.
- Cloudflare Quick Tunnel URLs are temporary.
- The API uses a bearer token, but the service is still exposed through a
  public tunnel while it is running. Use a strong, unique token and do not
  publish it.
- The service currently accepts images up to 5 MB. Align backend validation
  and frontend upload limits with this.
- `rembg` model initialization may download model weights at runtime.

## Reproducibility and repository hygiene

Do not commit:

- Kaggle API credentials or notebook secrets
- `.env` files or bearer tokens
- downloaded U²-Net model weights
- datasets or personal test images
- generated processed images
- Cloudflare binaries, logs, or tunnel URLs as fixed configuration

Commit the notebook source (`.ipynb`) after clearing cell outputs and removing
personal paths, credentials, and test-only material.
