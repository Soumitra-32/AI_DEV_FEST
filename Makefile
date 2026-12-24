# Shonchoy Copilot — shortcuts for the commands in README.md.

.PHONY: data seed train test api web deploy clean

data:            ## Generate synthetic dataset
	python backend/scripts/generate_data.py

seed:            ## Seed the demo user "Rahim"
	python backend/scripts/seed_demo_user.py

train:           ## Train all models and write ml/artifacts/metrics.json
	python backend/scripts/train_all.py

test:            ## Run backend and web tests
	python -m pytest backend/tests -q
	cd web && npm test

api:             ## Start FastAPI server
	python -m uvicorn backend.app.main:app --reload --port 8000

web:             ## Start Next.js dev server
	cd web && npm run dev

deploy:          ## Deploy (Vercel + Render) — see docs/DEPLOYMENT.md
	@echo "Render reads render.yaml (dashboard secret for DEMO_AUTH_TOKEN); Vercel builds web/ (NEXT_PUBLIC_* env)."

clean:           ## Remove generated data and artifacts
	rm -f backend/data/shonchoy.db backend/data/*.sqlite* backend/ml/artifacts/requests.jsonl backend/ml/artifacts/feedback.jsonl

