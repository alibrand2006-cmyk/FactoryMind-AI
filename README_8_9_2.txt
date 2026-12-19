FactoryMind AI | 8.9.2 dashboard patch for 8.9.1

Stop the existing launcher with Ctrl+C. Back up frontend/src outside the project.
Merge the supplied frontend folder into FactoryMind-AI. Keep all other files.
Check frontend/public/models/fm892/panorama.glb is present.
Run the existing Start_FactoryMind.bat. It should rebuild the frontend once.

Overview uses the new panoramic hall. The separate 3D Factory retains the existing aisle.
Check both conveyors, status pins with motion paused and resumed, and the ticket link.
Maintenance stays blue and reads zero RPM during active service. Inspect is amber.
A stopped spindle retains its earlier speed in the two-minute chart until it rolls off.
Use F11 for a presentation without browser chrome. Esc closes the in-app expanded view.
No model retraining, database changes, or simulation reset needed.
