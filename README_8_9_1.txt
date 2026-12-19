FactoryMind AI 8.9.1 | Design 2 | Incremental update for 8.9

1. Stop Start_FactoryMind.bat with Ctrl+C. If using separate servers, stop both.
2. Keep a backup of the current frontend/src folder outside the project.
3. Copy the included frontend folder into the existing FactoryMind-AI folder.
   Merge folders and replace matching files. Keep all other files.
   Check that frontend/src/factorymind/industrial.css is present.
4. Run the existing Start_FactoryMind.bat. It should rebuild once after the source change.
5. Open http://localhost:5173/ at 100% zoom if the browser does not open automatically.

Check the dashboard
- The dark navigation runs across the top of every page.
- Hover the factory to reveal Reset camera. Expand the factory and use Esc to return.
- Pause motion freezes the 3D view only. Pause simulation also stops simulated time.
- Review ticket opens the selected machine's open register. Click the count for all open tickets.
- A saved AI ticket can remain pending after a clear reading. Torque Inspect is separate.
- Select a machine and sensor on the chart, then click a machine in Machine status to inspect it.
- The chart shows the last two minutes of simulated readings.
- For narrow windows the chart moves below the other panels.

This patch changes five frontend files. It uses the existing live 3D models and simulation.
No new packages, model files, backend files or database files are included.
