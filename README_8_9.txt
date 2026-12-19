FactoryMind AI 8.9 | Incremental update for 8.8 on Windows

Stop both old servers. Back up the project. Merge these files into FactoryMind-AI beside .venv.
Keep existing folders and replace matching files only. Do not remove data, models or public assets.

Double-click Start_FactoryMind.bat. The first run builds frontend/dist with npm run build.
That directory is generated output. Source changes trigger a rebuild on the next launch.
Keep the window open and use one localhost:5173 tab. Stop with Ctrl+C.
After a Node or dependency change, remove frontend/dist/.fm-build-89 to force a rebuild.
The original two-terminal development workflow still works when the launcher is closed.

Check the second launch. Terminal timings start after the build and measure HTTP readiness.
In Chrome, open F12 > Console and reload while keeping Overview visible.
Filter for FactoryMind. Timing starts at navigation and includes two animation frames
after the first 3D scene mounts. This is a proxy, not a GPU rendering benchmark.
Compare runs with the same browser, viewport, visible tab and cache settings.

Check Overview, 3D Factory, Machines, AI Predictions, Maintenance and Analytics.
Analytics opens at Last 1h. Use Last 24h or longer for older records.
Flagged checks (%) counts AI flags divided by checks. Average failure score averages
all AI scores. The model classifies simulated snapshots. No future time is predicted.
