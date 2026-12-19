FactoryMind AI | Phase 8.9.4 | Update for an existing 8.9.3 installation

1. Stop the launcher with Ctrl+C. Back up your existing Scene.tsx and Finish.tsx outside frontend.
2. Merge the included frontend folder into FactoryMind-AI, replacing matching files.
   Keep all earlier model folders, including fm833 and fm893.
3. Check frontend/public/models/fm894 contains wide.glb and aisle.glb.
4. Run .\Start_FactoryMind.bat from the project root in PowerShell.
   The first launch rebuilds the frontend. No new packages are required.

Visual and motion checks
- In Overview look for the sign above the rear doors and outdoor trees.
- Resume motion. Observe at least two pick and place cycles and turn the camera.
- Open 3D Factory. Check both side conveyors, then inspect one CNC and its spindle.
- Pause motion and check that simulation time continues. Resume motion.
- Check that open maintenance tickets are unchanged.

Performance notes
- The motion loop still targets 30 frames per second.
- If two consecutive two-second windows average below 23 rendered fps,
  the moving hall switches to 85% linear resolution until the scene unmounts.
  Paused views and the single-machine viewer stay at full scale.
- No live mirror rendering, dynamic shadows or additional animation loops.
  Trees use a fixed outdoor backdrop with limited parallax.
- Static hall meshes only, excluding CNC machines, robots and floor textures
  Overview   39,000 to 19,346 triangles  | 19 to 4 material primitives
  3D Factory 34,632 to 17,738 triangles  | 20 to 4 material primitives
  These counts do not measure frame rate on your device.

Rollback
Restore your backup of Scene.tsx and Finish.tsx and relaunch. The new helper
and models can remain unused. No database changes are required.
