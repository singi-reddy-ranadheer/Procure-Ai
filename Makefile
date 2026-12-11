install:
	python -m pip install -r requirements.txt

test:
	python -m unittest discover -s backend/tests -p "test_*.py"

api:
	uvicorn backend.app.main:app --reload --port 8000

frontend:
	cd frontend && npm install && npm run dev

frontend-build:
	cd frontend && npm install && npm run build
