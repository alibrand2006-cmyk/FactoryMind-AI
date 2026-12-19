FactoryMind AI | 8.2 | Asset review
Extract the archive into frontend (beside package.json). With the existing Vite + Three.js setup run npm.cmd run dev -- --open /fm82.html
This is a separate development page. The default React route remains untouched.
Check Overview, 3D Factory and Inspector. Drag to orbit, scroll to zoom, click any CNC or select it by name. Reset camera restores each view.
The machines are static meshes. Status lights are decorative. No live signals, predictions or backend connection.
The two photos are Blender reference renders. WebGL uses cheaper lighting and contact shadows.
Optional source regeneration only (Linux, Blender 4.3.2, DejaVu Sans Bold): copy model.py and check.py into an empty working folder, create pack/public/models/fm82 and run blender -b -P model.py then blender -b -P check.py. No Blender required for the website.
