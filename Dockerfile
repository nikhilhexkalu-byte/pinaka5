FROM python:3.11-slim

WORKDIR /app

RUN pip install flask --no-cache-dir

COPY app/ .

ENV FLAG="Zer0d4yh31st{sst1_t0_rce_b3ll4_c14o}"

EXPOSE 5000

CMD ["python", "app.py"]
