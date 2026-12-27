# Instrucción · el Sargento te entrena

Entrenador personal de la familia Trinchera. Web instalable (Android e iPhone): https://dumascougar.github.io/instruccion/

- HTML, CSS y JavaScript sin frameworks, publicada con GitHub Pages.
- Misma cuenta que Avanzada y Rancho (Supabase). Los datos de cada usuario van en su perfil.
- Unidades (grupos, en el código) y clasificación: `grupo.js` y `supabase.sql` (ejecutar una vez en Supabase). La pestaña «Unidad» aparece sola cuando la base de datos está lista.
- Sin trampas: `contador.js` (tiempos creíbles, repeticiones contadas por toque o sensor, GPS) y `retos.js` (retos y galón de honor). Carrera en cinta: pasos con el sensor (`StepDetector`) y km puestos a mano; su marca `tread` necesita el `supabase.sql` de la 0.18.0. Los retos necesitan el de la 0.16.0; sin él, la app funciona pero no enseña retos ni galones.
- Pestaña «Deportes» con Fit Boxing: `saco.js`. Las clases van a `instr_box`; puntúan con foto o confirmadas por alguien de la unidad. Necesita el `supabase.sql` de la 0.19.0; sin él, la clase cuenta para el plan y la racha y espera en el móvil.
- Demo sin servidor: abrir con `?demo`.

## Créditos de sonido
- Toque de diana: «Reveille» interpretado por el Sgt. Codie Lynn Williams, U.S. Marine Corps (Marine Barracks Washington). Obra del Gobierno de EE. UU., dominio público (Wikimedia Commons, File:Reveille.ogg).
- Voz del Sargento: grabada por Raúl Villar.
