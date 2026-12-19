FactoryMind AI 8.9.3 | Factory visuals
Incremental update for 8.9.2. Requires the existing 8.9.2 hall and application files.

1. Stop the launcher with Ctrl+C.
2. Back up the current frontend/src/factorymind folder outside the project.
3. Copy the extracted frontend folder into the existing FactoryMind-AI folder.
   Merge folders. Replace only the matching files. Do not delete the earlier models.
4. Check that frontend/public/models/fm893 contains ten GLB files and two JPGs.
5. Double-click the existing Start_FactoryMind.bat. It should rebuild once.

Visual checks
- Overview shows all six machines, illuminated rack trim, rail bases and nameplates.
- 3D Factory uses two side stations with the conveyors running along the aisle.
- Turn on Resume motion if necessary. Watch both grippers complete a cycle.
- Check an individual CNC in full and spindle views.
- Check that Pause motion leaves the simulation clock running.
- Check any open maintenance tickets without changing their state.

The floor images include static lighting and shadows for fixed equipment. Moving robot
arms do not cast dynamic shadows. The previous model assets remain available.
For rollback restore the three previous TSX files and relaunch. No database changes.
