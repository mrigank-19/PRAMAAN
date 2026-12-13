FROM python:3.12-slim
WORKDIR /app
# LightGBM needs the OpenMP runtime, which the slim image leaves out.
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY scoring/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY scoring/ .
COPY data-gen/output /data-gen/output
RUN python train.py
EXPOSE 8000
# Hosts such as Render pass the port in $PORT; locally it falls back to 8000.
CMD ["sh", "-c", "python -m uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
