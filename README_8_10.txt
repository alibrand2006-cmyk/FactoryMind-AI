FactoryMind AI | 8.10 | Final checks for an existing 8.9.4 project

Stop the launcher with Ctrl+C. Back up backend/main.py and backend/inference.py.
Merge the extracted folders and files into the existing FactoryMind-AI project.
Keep all earlier files. No model or database is included. The backend now builds a
single table per fleet request. The model and its original input order stay the same.

In PowerShell from the project folder run
.\Test_FactoryMind.bat

Use the existing Python .venv and frontend dependencies. The Node tests use native
TypeScript stripping (Node 24 recommended). No package installation is performed.
Leave the window open until RESULT appears. The build can take several minutes.
The runner creates FactoryMind_810_<timestamp>.txt in the project root.
If a group fails, inspect FAILED and the error above it. All other groups still run.
Each group has multiple checks. 8/8 is the target for the automated groups.

The HTTP test uses a loopback port selected by Windows and a fresh temporary SQLite
database. It loads your trusted local models/best_model.joblib. It compares raw
pipeline, single and batch results for six reference inputs, including both classes.
Its timing is warm HTTP latency, not prediction accuracy or browser frame rate.
The production build uses a temporary output folder. Existing app history stays intact.

Once the tests pass run
.\Start_FactoryMind.bat

Browser verification
1. Check API online and all six machines. Maintenance counts depend on current tickets.
2. Resume motion, watch two robot cycles and rotate the camera in both halls.
3. Pause motion and confirm the simulation clock continues. Resume motion.
4. Pause simulation and verify the clock freezes. Resume simulation.
5. Inspect a running CNC and switch the chart sensor. Check the spindle view.
6. Open AI Predictions, Maintenance and Analytics. Confirm existing records remain.
Do not close real tickets for testing. Automatic checks in the normal dashboard
can create records as usual. The separate test runner does not use the live API.
