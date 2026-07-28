---
name: clima
description: Consulta el clima actual o el pronóstico de una ciudad usando wttr.in por línea de comandos, sin necesidad de API key. Úsala cuando el usuario pregunte por el clima, temperatura, pronóstico o condiciones meteorológicas de algún lugar (p. ej. "/clima Madrid", "¿qué clima hace en Bogotá?", "dame el pronóstico de 3 días para Lima").
---

# Clima

Consulta información meteorológica desde la terminal usando el servicio público
[wttr.in](https://wttr.in), que no requiere API key ni configuración previa.

## Uso básico

Para el clima actual de una ciudad (formato compacto, una línea):

```bash
curl -s "wttr.in/<CIUDAD>?format=%l:+%c+%t+(sensación+%f),+%h+humedad,+%w+viento"
```

Reemplaza `<CIUDAD>` con el nombre de la ciudad indicado por el usuario
(usa `+` en vez de espacios si el nombre tiene varias palabras, p. ej. `Ciudad+de+Mexico`).

Si el usuario no especifica ciudad, usa `wttr.in` sin argumento para detectar
la ubicación por IP:

```bash
curl -s "wttr.in?format=%l:+%c+%t+(sensación+%f),+%h+humedad,+%w+viento"
```

## Reporte visual (ASCII art con pronóstico de 3 días)

Cuando el usuario quiera un vistazo más completo o "el pronóstico", usa el
reporte por defecto en español y sin colores ANSI (más legible en el output):

```bash
curl -s "es.wttr.in/<CIUDAD>?T"
```

- `T` desactiva los colores ANSI para que el texto se vea limpio.
- Para solo el día de hoy en vez de 3 días, agrega `0` a las opciones: `es.wttr.in/<CIUDAD>?0T`
- Para solo 1 día extra (hoy + mañana): `es.wttr.in/<CIUDAD>?1T`

## Formato JSON (para procesar datos, ej. "compara el clima de Madrid y Lima")

```bash
curl -s "wttr.in/<CIUDAD>?format=j1"
```

Esto devuelve un JSON con `current_condition`, `weather` (por día) y `nearest_area`.
Extrae del JSON solo los campos relevantes para la pregunta (temperatura,
humedad, probabilidad de lluvia, etc.) en vez de mostrar el JSON completo.

## Notas

- No requiere autenticación ni API key.
- Si `curl` falla o no hay conexión a internet, informa al usuario claramente
  en vez de inventar datos del clima.
- Los nombres de ciudad ambiguos pueden devolver un lugar inesperado; si el
  resultado no parece corresponder al lugar pedido, aclara con el usuario
  o intenta agregar el país (p. ej. `Cordoba,Argentina`).
- Presenta el resultado final en español y de forma resumida y legible, no
  pegues el output crudo del comando salvo que el usuario pida el reporte
  ASCII completo.
