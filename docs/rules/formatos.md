# Formatos: catálogo común de presentación
**Regla:** mostrar con shared/ui/format y cargar con shared/ui/fields. Solo shared/format formatea; el back usa DisplayFormatter con cultura y zona explícitas. Ambos consumen los mismos [casos](../../../ArquitecturaBaseMutitenant/docs/contracts/format-cases.json).
## Cómo se hace
- useFormat resuelve cultura efectiva, zona de `/api/me` y moneda del dato; sin sesión, relaciones del catálogo.
- Los instantes se comparan con `shared/time`: el reloj toma `Date` de cada respuesta API y avanza con `performance.now`, independiente de la fecha del dispositivo. Las esperas de reenvío usan tiempo monotónico y su texto m:ss sale de `shared/format/countdown`; la de un 429 (`formatWait`), desde una hora, va en horas y minutos redondeados para arriba («22 h 53 min»), porque un tope diario pide esperar hasta un día (0063).
- Cultura: cuenta → selección del navegador → predeterminada habilitada; define idioma y formato. La zona es la de la cuenta en los tres accesos, salvo la hora en que vuelve el cupo del día dentro de una organización, que va en la zona de la organización y la nombra (`DateInTimeZoneText`, decisión 283 de formularios); fechas civiles y períodos no se convierten.
- La moneda del dato es explícita; DefaultCurrency solo precarga un importe nuevo.
- shared/referenceData entrega todas las filas traducidas con isEnabled; los selectores ofrecen habilitadas y el formato acepta valores guardados deshabilitados.
- Cultures aporta patrones, separadores y AmDesignator/PmDesignator; cultureProfiles adapta sin perfiles fijos. Currencies aporta MinorUnits; CurrencyTranslations, DisplaySymbol. Símbolos alfabéticos pegados al número reciben espacio CLDR.
- El signo se decide tras redondear: un negativo presentado como cero no lleva menos. Compactos/tamaños promueven unidad al llegar a mil.
- parseDecimal lee con la región de la cultura efectiva, permite hasta 15 dígitos significativos y exige que Number recomponga el valor canónico. Si pierde precisión, conserva texto, emite null y marca invalidez. Lo que se lee distinto con y sin los miles («1.500» en es-AR) es el error `numberAmbiguous` de su campo, que pide escribirlo sin separador de miles; al servidor llega el número con punto (207, desde la segunda parte de la base, 214). Un valor numérico de un catálogo o de un campo de catálogo (C6 de la E12: hasta 18 enteros y 10 decimales) pasa los 15 dígitos de `parseDecimal`: se lee con la misma región y el mismo `numberAmbiguous`, pero sin pasar a `Number` (`parseDecimalText`), y llega al servidor como su texto canónico, con punto; se muestra con `formatDecimalText` de shared/format, que agrupa la parte entera sin pasar a `Number` (sin miles, para escribirlo en un campo). Es la única excepción, y sus tests van en la E12 (`formatters.test.ts`, `catalogValues.test.ts`).
- DataTable toma tipo, alineación, vacío y tooltip de cada columna; números, montos y porcentajes van a la derecha con tabular-nums, encabezado incluido. Un texto con un número («En 3 formularios»), una fecha o un código («VIS-000024») no es una columna de números. **El texto largo se ve entero, en todo el sistema** (174): una celda baja de renglón en lugar de cortar con «…», y «un dato por celda» sigue valiendo; un código con guiones («30-71458236-9») no se parte, y una zona horaria se corta solo después de sus barras (137). Cortan con «…» solo lo que su tablero corta: la vista previa de la lista de chats (188, `modules/whatsapp/chats/components/ConversationItem.tsx`), y, por la 259, el título de la barra de arriba del teléfono (`.ap-bar h1` de los M-*, `shared/ui/app/AppBar.tsx`) y el valor elegido de un campo cerrado de un renglón (`button.in2 .val` y `.o-dd > button.ct .val`: la pieza para elegir, `shared/ui/Picker.tsx`, que corta varias con «y N más» (262), y `shared/ui/fields/MonthField.tsx`); `format-usage.test.ts` frena cualquier otro. En una respuesta de solo lectura, varias elegidas no se cortan: se ven enteras y el campo baja de renglón (174 y 266; E15).
- Fuera de tablas se usan los componentes; useFormat sirve fuera de JSX, por ejemplo en aria-label.
- Un texto con una cantidad («1.000 usuarios»): `countOf(format, n)` de `shared/format/countOf` da `count` para el plural y `n` con la cifra de la cultura; el texto usa `{{n}}`, nunca `{{count}}`. Las cantidades de pestañas (`TabCount`), de los segmentados y de los filtros aplicados pasan por `NumberText` (R21).
| Dato | Pieza | Presentación y límite |
|---|---|---|
| Fecha | DateText, date | es-AR 27/09/2026; en-US 09/27/2026; tooltip absoluto |
| Fecha y hora | DateText, dateTime | es-AR 27/09/2026, 14:35; en-US 09/27/2026, 2:35 PM: la hora después de una coma (205), también en el PDF, los correos, WhatsApp, el Excel y el asistente |
| Fecha corta | — | No se usa: una fecha se muestra completa, con su año (decisión del usuario del 2026-10-25). Tampoco en un gráfico por día (E15): cada marca del eje lleva la fecha completa, nunca el día solo, y el cartel de cada barra también; para que entren van menos marcas, una por semana en la compu y, en el teléfono, las que entran sin pisarse, como mínimo la primera y la última (decisión del usuario del 2026-11-10). Por semana, la marca lleva la fecha del lunes y el cartel, el rango («21/09/2026 – 27/09/2026»); por mes, la marca lleva el primer día y el cartel, el rango del mes («01/09/2026 – 30/09/2026», 205) (E15) |
| Hora / mes | time / month | 14:35 / 2:35 PM. **El mes nunca va en letras** (205): se escribe como su rango, «01/10/2026 – 31/10/2026» (`DateRangeText`), y en una frase «del 01/10/2026 al 31/10/2026». No hay fecha larga. La única excepción es el calendario de una pregunta de fecha en un formulario de WhatsApp, que dibuja Meta con su formato (274) |
| Relativa | — | No se usa: nunca «hace 2 horas»; siempre fecha y hora en la zona de quien mira (decisión del usuario del 2026-10-25) |
| Calendario | — | No se usa: nunca «hoy» ni «ayer»; siempre fecha y hora (decisión del usuario del 2026-10-25) |
| Rango | DateRangeText | Dos fechas separadas por guion largo con espacios |
| Entero / decimal | NumberText | Miles y decimal de cultura; decimal con escala fija declarada |
| Cantidad | quantity | Cero a tres decimales, sin ceros sobrantes |
| Porcentaje | PercentText | Fracción 0.125 → 12,5% / 12.5%, pegado en las dos (208); hasta dos decimales. Un texto nunca lo arma a mano |
| Moneda | MoneyText | MinorUnits y símbolo de cultura; extranjera con código/prefijo; negativo sin paréntesis |
| Compacto | compact | Solo KPI con tooltip completo; 1,3 M / 1.3M |
| Tamaño / duración | FileSizeText / DurationText | bytes → 1,5 MB / 1.5 MB; segundos → 2 h 15 min |
| Teléfono | PhoneText / PhoneField | E.164; nacional si corresponde al país de cultura, internacional en otro caso |
| Zona | TimeZoneText / TimeZoneSelect | Ciudad traducida y, en gris, la hora de su país y el desfase actual («Montevideo · hora de Uruguay · GMT−3», 262), en una sola lista; nunca ID crudo; orden por SortOrder, offset y ciudad |
| Cultura | CultureText / CultureSelect | Nombre del catálogo; selector en lengua propia con nombre traducido de respaldo |
| Fiscal | TaxIdText / TaxIdNumberField | Máscara/etiqueta de TaxIdTypes; entrada sin separadores; validación stdnum |
| Correo | EmailField / texto | Trim, NFC, minúsculas, IDN legible y límites UTF-8 del contrato |
| Estado / enum | EnumText / StatusBadge | enums.<Enum>.<Valor>; tono registrado una vez por feature o en shared si se comparte |
| Booleano | BooleanText | Sí/No o Yes/No; en tabla de estado se puede usar StatusDot |
| Vacío | EmptyValue | null → raya larga tenue, aria-label Sin dato |
| Texto | texto | Tal cual y entero: el largo baja de renglón, sin «…» ni tooltip (174) |
- DateField emite DateOnly sin zona; DateTimeField convierte desde zona efectiva a UTC; PercentField devuelve fracción. Los fields leen opciones del catálogo y muestran carga; TaxIdNumberField normaliza separadores antes de limitar dígitos.
- MonthField usa YYYY-MM, años 0001–9999, popup único accesible, sin limitar historia ni elegir por la persona. Cerrado dice el rango del mes; abierto, el año y los meses con su número (01 a 12), nunca su nombre (205).
- parseMonth distingue vacío e inválido; useFormat obtiene el mes actual con reloj central y zona efectiva, sin definir facturación.
- Deshabilitar, cargar o cambiar el valor de MonthField desmonta popup/borrador; invalidez no se acepta como vacío.
- MoneyField precision="technical-tariff" conserva seis decimales y rechaza siete ([ADR 0051](../../../ArquitecturaBaseMutitenant/docs/decisions/0051-precision-tecnica-de-costos-ia.md)); presupuestos y presentación mantienen MinorUnits. `fixedCurrency` muestra la unidad sin selector cuando el contrato fija la moneda: sale de `currencyCode` o del Money recibido. Sin esa opción conserva el selector habitual. Lo verifica `MoneyField.test.tsx`.
- LoginMethodText conserva máscaras recibidas; un Phone completo delega en PhoneText sin enlace ni reconstrucción.
- defineStatusTones exige un tono por enum; StatusMark presenta solo el punto. Colores y tonos salen del [tema](../architecture/tema.md).
- formatTimeZone obtiene offset con cultura fija de Intl; la ciudad viene traducida, sin interpretar texto localizado del navegador.
- Usá time con dateTime ISO para fechas y aria-label con el código monetario para símbolos ambiguos. Al acumular páginas, conservá el orden y desempate de la API. Para invertirlo, usá una copia como en `chronological` de WhatsApp.
- Sumar cultura agrega fila, traducciones, i18n y casos; expected/error del contrato manda sobre variantes de librerías.
## Prohibido
- toLocaleString, toLocaleDateString, toFixed, Intl o new Date para mostrar fuera de shared/format y shared/time. Date.now y Date.parse fuera de shared/time.
- Ordenar instantes UTC como texto. Las fracciones de segundo tienen longitud variable y `12:00:00.1Z` quedaría antes de `12:00:00Z`. Esta restricción no alcanza a las fechas civiles.
- libphonenumber-js fuera de shared/phone y shared/format; nombres de países con Intl.DisplayNames.
- Arrays/switch de monedas, culturas, países, zonas o tipos fiscales; calcular dinero/reglas de negocio en el front.
- Sustituir null por N/A, guion corto, cadena vacía o cero; enums sin traducir; formatos sueltos en JSX; cortar un texto con «…» (`truncate`, `text-ellipsis`, `line-clamp`) o partir un código en sus guiones (174).
## Copiá de
- `src/areas/business/roles/columns.tsx` (E4), `src/shared/ui/format/` y `src/shared/ui/fields/` (E1).
## Lo verifica
- `format-usage.test.ts` (E1) detecta listas y switch con códigos fijos y comparaciones directas entre campos `Utc` con operadores de orden o `localeCompare`. `conversation.test.ts` (E11) cubre empates y fracciones. Revisá a mano alias y paginado. El [arnés del cambio](../architecture/arnes.md#reglas-del-cambio) avisa por códigos literales en listas de referencia, incluidas opciones con `value`, `id` o `code`. También verifican `statusTones.test.ts` (E7) y `countdown.test.ts` (E12).
## Detalle
[Datos de referencia](../../../ArquitecturaBaseMutitenant/docs/architecture/datos-de-referencia.md) y [números y moneda](../../../ArquitecturaBaseMutitenant/docs/rules/numeros-y-moneda.md).
