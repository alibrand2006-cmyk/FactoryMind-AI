# FactoryMind AI

Explore a six-machine CNC machining hall, run a trained classifier on simulated readings, and follow an inspection from detection through tool replacement.

![3D visualization of the FactoryMind machining hall](docs/factory.png)

## What the demo does

- **Overview and 3D Factory** show six CNC machines, robot arms and conveyors. Select a machine to inspect the spindle, load and live sensor history.
- **AI Predictions** runs individual or fleet checks. A tuned Random Forest takes product type, air and process temperatures, speed, torque and tool wear. Class 1 describes the current sample. The model has no forecast horizon.
- **Maintenance** creates at most one open inspection per machine for eligible flagged fleet results. Manual tests and the independent torque rule do not open AI tickets. Starting service stops the spindle. A tool replacement resets wear.
- **Analytics** compares the share of positive checks with the mean class 1 score. Repeated checks can refer to one incident.

## Run locally

Use Python 3.12 and Node.js 24 with npm. From a trusted checkout in Windows PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-web.txt
npm --prefix frontend ci
.\Start_FactoryMind.bat
```

The launcher builds the frontend and opens http://localhost:5173. Leave the terminal open. The local FastAPI service uses port 8000.

To serve a production build on one origin on Linux or macOS, create a virtual environment, activate it and run:

```bash
python -m pip install -r backend/requirements-web.txt
npm --prefix frontend ci
npm --prefix frontend run build
python -m uvicorn backend.web:app --host 127.0.0.1 --port 10000
```

Open http://127.0.0.1:10000 and check `/ready`. The app uses a single process for the latest telemetry frame.

## Reproduce an inference

Open AI Predictions → Manual test. Select M, air 299.5 K, process 313.7 K and wear 84 min.

| Speed | Torque | Class | Class 1 score |
| ---: | ---: | ---: | ---: |
| 1,474 rpm | 41.7 Nm | 0 | 2.00% |
| 1,355 rpm | 66.8 Nm | 1 | 75.00% |

## Model and evaluation

The training split contains 8,000 rows. On 2,000 held-out examples the selected pipeline detected 55 of 68 positives with five false positives.

| Precision | Recall | F1 | Accuracy | ROC AUC |
| ---: | ---: | ---: | ---: | ---: |
| 91.67% | 80.88% | 85.94% | 99.10% | 98.36% |

See [evaluation results](reports/evaluation/test_metrics.csv), [confusion matrix](reports/evaluation/01_confusion_matrix.png) and [notebooks](notebooks). Install `requirements.txt` for the notebook workflow. Only load joblib files from trusted sources.

Data from S. Matzka (2020), [AI4I 2020 Predictive Maintenance Dataset](https://doi.org/10.24432/C5HS5C), UCI Machine Learning Repository, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The processed files contain selected columns and train/test partitions of this synthetic dataset.

## Verification and hosting

Run `.\Test_FactoryMind.bat` on Windows or `python test_factorymind.py` from the configured environment. The eight groups cover assets, maintenance, service, analytics, simulation, robot logic, HTTP inference and the production build. They do not benchmark browser GPU speed.

The [Dockerfile](Dockerfile) packages the dashboard, FastAPI and the selected model. [render.yaml](render.yaml) describes a demo web service. A deployment must be created separately. The default SQLite file lives in the data directory. Set FACTORYMIND_DB to a writable persistent path to retain records across restarts. Free ephemeral hosting can lose data.

**Demo scope** — The simulator has shared state and no account isolation. Visitors can change tickets and telemetry. Use disposable demo data only. Keep real records and industrial controls separate.

Built by Ali Abbas for an Artificial Intelligence Lab project at Superior University.
