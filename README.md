# PocoF9Pro-Hardware-Lab

Proyecto web personal para revisar compatibilidad física en 3D y comportamiento de audio/Bluetooth de accesorios usados con el **POCO F9 Pro**.

Está hecho con JavaScript puro, WebGL 1.0 y Web Audio API (sin compiladores ni librerías externas de 3D o audio), por lo que se puede abrir directamente en el navegador o publicar con GitHub Pages.

## Qué incluye

### 1. Visor 3D de ajuste físico (`3d-gamesir-x3-pro.html`)
Modelo en 3D a escala `1:1` (1 unidad = 1 mm) del **POCO F9 Pro** montado en el gamepad **GameSir X3 Pro**.

- Vistas rápidas: frontal 3/4, trasera con cooler, perfil superior de grosor, zoom a la isla de cámaras y zoom al conector USB-C.
- Control de ensamblaje/despiece para ver la inserción en el puerto USB-C derecho y el contacto con la placa Peltier.
- Simulador de grosor de funda (`0`, `0.8`, `1.5`, `2.4 mm`) con cálculo de colisión en el módulo de cámaras y alcance del USB-C.
- Desplazamiento lateral del cooler de 12 W, modo Rayos X, grips desmontables y cotas en milímetros proyectadas sobre el canvas.

| Medida | POCO F9 Pro | GameSir X3 Pro | Resultado |
| :--- | :--- | :--- | :--- |
| Largo (horizontal) | `157.49 mm` | `110 - 180 mm` | `+22.51 mm` libres |
| Ancho (alto horizontal) | `75.25 mm` | `68 - 95 mm` | Encaje firme, botones arriba libres |
| Grosor cuerpo / cámara | `8.79 mm` / `11.60 mm` | Máx. `12.50 mm` | `+0.90 mm` libres (sin funda) |
| Espacio cámara ↔ cooler | Módulo superior (~39 mm) | Carcasa `Ø 54 mm` / pad `30×30 mm` | `~12.5 mm` libres |
| Peso total | `206 g` | `322.2 g` | `528.2 g` |

### 2. Comparador y simulador de sonido (`audio-momentum4-vs-xm5.html`)
Simulador en tiempo real con Web Audio API para comparar **Sennheiser Momentum 4 Wireless** frente a **Sony WH-1000XM5** emparejados con el **POCO F9 Pro**.

- Cadena de ecualización de 10 bandas y matriz estéreo Mid/Side ajustadas a las curvas medidas de ambos audífonos (Momentum 4 Stock, Momentum 4 + EQ, Sony WH-1000XM5 y referencia Harman).
- Cuatro pistas sintetizadas de prueba (Sub-Bass/EDM, Voces/Acústico, Gaming/Cine y Rock/Metal) y analizador de espectro FFT en vivo.
- Simulador de ruido ambiental (Casa, Metro, Cafetería y Avión) con atenuación ANC aproximada de cada modelo (`~31 dB` en XM5 vs `~25 dB` en Momentum 4).
- Comparativa de códecs en POCO F9 Pro (`aptX Adaptive` 24-bit/96 kHz y DAC USB-C en Momentum 4 frente a `LDAC` en XM5) con prueba visual/sonora de latencia.

## Estructura

```text
PocoF9Pro-Hardware-Lab/
├── index.html
├── 3d-gamesir-x3-pro.html
├── audio-momentum4-vs-xm5.html
├── css/
│   └── styles.css
├── js/
│   ├── theme.js
│   ├── x3pro-3d.js
│   └── audio-sim.js
└── README.md
```

## Uso local

Abrir `index.html` directamente en el navegador o levantar un servidor estático:

```bash
python3 -m http.server 8080
```

## Notas prácticas de configuración

- **GameSir X3 Pro:** usarlo sin funda para que la isla de cámaras (`11.6 mm`) entre en el rebaje y el USB-C conecte completo. Para el cooler de 12 W a potencia máxima se necesita un cargador externo PD/PPS de al menos `27 W` (`9V/3A`). En HyperOS activar OTG si no lo detecta al instante.
- **Sennheiser Momentum 4:** activar `aptX Adaptive` en los ajustes Bluetooth del POCO F9 Pro. En la app *Smart Control*, bajar `-3` a `-4 dB` en `63 Hz` limpia bastante el sub-grave de fábrica (nota: *Sound Personalization* y el modo `24-bit/96 kHz` no se pueden usar al mismo tiempo en la app).
