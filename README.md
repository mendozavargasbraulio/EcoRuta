# EcoRuta Oaxaca (Plataforma Web)

Plataforma web complementaria a la aplicación Android **EcoRuta Oaxaca** para consultar centros de acopio de residuos especiales en Oaxaca de Juárez y zona conurbada, revisar guías de preparación, registrar confirmaciones ciudadanas y generar reportes de actividad.

---

## 1. Cómo ejecutar la web en tu computadora

### Requisitos
- Tener instalado **Node.js 22 o superior** (la plataforma usa SQLite integrado de Node.js y no requiere instalar dependencias externas).

### Pasos para arrancar
1. Abre una terminal (PowerShell) dentro de la carpeta del proyecto `EcoRuta-Oaxaca`.
2. *(Solo la primera vez)* Si quieres crear una cuenta de administrador para ver el panel de métricas y descargar reportes:
   ```powershell
   npm.cmd run admin
   ```
   - Escribe un nombre de usuario (ejemplo: `AdminEco`).
   - Escribe una contraseña de **al menos 12 caracteres** (no se muestran letras al escribir).
   - Confirma la contraseña y pulsa `Enter`.
3. Inicia el servidor web:
   ```powershell
   npm.cmd start
   ```
4. Abre tu navegador en:
   - `http://127.0.0.1:8787` (o `http://localhost:8787`)

> Para detener el servidor, vuelve a la terminal y presiona `Ctrl + C`.

---

## 2. Manual de uso: qué muestra cada sección y para qué sirve cada botón

### Barra superior fija
Permanece visible en todo momento al desplazarte por la página y contiene:
- **EcoRuta Oaxaca (logo)**: te lleva de regreso a la vista principal del Directorio.
- **Directorio**: muestra el buscador, las guías y la lista de centros de acopio.
- **Encuesta**: abre la vista de la encuesta ciudadana anónima.
- **Administración** *(solo visible cuando inicias sesión como administrador)*: abre el panel de métricas y descarga de reportes.
- **Botón de luna / sol**: cambia entre **tema claro** y **tema oscuro**. Tu preferencia se guarda automáticamente en el navegador.
- **Iniciar sesión** y **Registrarse** *(cuando no has iniciado sesión)*: te llevan a la pantalla dedicada de acceso.
- **Nombre de usuario + Cerrar sesión** *(cuando ya iniciaste sesión)*: muestra con qué cuenta estás activo y permite salir en cualquier momento.

---

### Vista 1: Directorio (Centros de acopio)
Es la pantalla principal. No requiere crear cuenta para consultarla.
- **Aviso preliminar**: recuerda al usuario confirmar horario y materiales antes de acudir al centro.
- **Buscar un centro**: caja de texto para filtrar en tiempo real por nombre del lugar, colonia o municipio (por ejemplo: *Xoxocotlán*, *Centro*, *Santa Lucía*).
- **Tipo de residuo**: lista desplegable para elegir entre *Todos los residuos*, *Electrónicos*, *Pilas y baterías*, *Medicamentos caducos* o *Aceite de cocina usado*.
- **Guías de preparación**:
  - Cuando está seleccionado *Todos los residuos*, permanece plegada y ofrece el botón **Ver todas las guías**.
  - Al elegir un tipo de residuo específico, se despliega automáticamente su guía organizada en tres bloques: **Qué puedes llevar**, **Antes de entregarlo** y **Qué no llevar**, con un botón para **Ocultar guía** o **Ver guía**.
- **Tarjetas de centros de acopio**: muestran el nombre, municipio, etiquetas de residuos que recibe, dirección y dos controles principales:
  - **Ver ficha**: despliega el detalle completo del centro (qué recibe, horario, teléfono en texto plano con botón **Copiar**, notas, fuente y estado de verificación). Dentro de la ficha también aparece el bloque **Confirmaciones de la comunidad**:
    - Si **no tienes sesión iniciada**, te muestra cuántas personas han confirmado ese residuo y un enlace **Inicia sesión para confirmar**.
    - Si **tienes sesión iniciada**, aparece el botón **Fui y sí reciben este residuo** para registrar tu confirmación (cada cuenta puede confirmar una vez por centro y residuo).
  - **Cómo llegar**: abre Google Maps en una pestaña nueva con la ruta trazada hacia la dirección del centro y registra la consulta de forma anónima para las estadísticas.
- **Ver más centros**: carga bloques adicionales de 8 centros cuando hay más resultados disponibles.

---

### Vista 2: Iniciar sesión y Registrarse (`/login` y `/registro`)
Pantalla separada para el manejo de cuentas:
- **Pestañas Iniciar sesión / Registrarse**: permiten alternar entre entrar con una cuenta existente o crear una nueva.
- **Campo Usuario**: acepta entre 3 y 32 caracteres (letras, números, puntos, guiones o guion bajo).
- **Campo Contraseña** *(y Confirmar contraseña al registrarse)*: incluye el **botón de ojito** para mostrar u ocultar lo que escribes. Para crear una cuenta nueva se requieren al menos 12 caracteres.
- **Botón Entrar / Crear cuenta**:
  - Si eres **usuario ciudadano**, te redirige automáticamente al **Directorio** con tu sesión activa para poder confirmar centros.
  - Si eres **administrador**, el sistema detecta tu rol y te envía directamente al **Panel de administración**.
- **Volver al directorio**: regresa a la pantalla principal sin iniciar sesión.

---

### Vista 3: Encuesta ciudadana anónima
Formulario breve de **4 preguntas** (no solicita nombre ni correo):
1. Si antes de usar EcoRuta sabías dónde entregar tu residuo.
2. Si sabías que requiere un manejo distinto al de la basura común.
3. Si después de consultar EcoRuta ya sabes dónde entregarlo.
4. Calificación de claridad y facilidad de uso en escala del **1 al 5**.

El botón **Enviar encuesta** guarda la respuesta de forma anónima (una vez por sesión) para calcular el impacto real de la plataforma.

---

### Vista 4: Panel de administración *(solo administradores)*
Permite consultar en tiempo real el reporte de actividad guardado en SQLite:
- **Tarjetas de resumen**: usuarios registrados, usuarios que han verificado centros, confirmaciones ciudadanas, clics en *Cómo llegar*, encuestas respondidas, porcentajes de conocimiento previo/posterior, porcentaje de personas que pasaron de no saber a saber dónde entregar y porcentaje de satisfacción positiva (calificaciones 4 o 5).
- **Tabla "Centros más consultados"**: muestra los centros con más clics en *Cómo llegar*.
- **Tabla "Confirmaciones ciudadanas"**: muestra qué centros y qué residuos han sido confirmados por usuarios registrados.
- **Botón Actualizar**: vuelve a consultar los datos más recientes sin recargar toda la página.
- **Botón Descargar CSV**: genera y descarga el archivo `ecoruta-reporte.csv` listo para abrirse en Excel o adjuntarse como evidencia.
