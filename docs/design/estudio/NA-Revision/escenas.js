(function start(){
const DATA=[["avisos","Revision","Avisos puntuales","LC3-V3B-Reglas","Centro de avisos · Organización","N4 F9 · N8 F7","Todos|Borradores|Programados|Historial|Desde una ficha|Empresa delegada|Solo lectura|Sin coincidencias"],["crear","Crear","Crear aviso","V3C-Plantilla","Organización","N4 F9 · N8 F7","Destinatarios|Contenido y canales|Programación|Revisión|Cambió la empresa|Límite excedido|Aprobado|Guardado|Desde Asistente"],["seguir","Seguimiento","Seguimiento del aviso","LC3-V3B-Entregas","Organización","N4 F9","En curso|Saldo cancelado|Solo lectura|Acuse pendiente"],["guardia","Guardia","Reglas de guardia","V3E-Operacion","Plataforma","N12 F5","Todas|Solo lectura|Guardia ausente|Señal retirada|Pausada|Sin Automations"],["alerta","Alerta","Editor de alertas","V3D-Secuencia","Plataforma","N12 F5","Condiciones|Guardia y canales|Pico breve|Persistencia|Sin muestras|Recuperación|Caída total|Revisión|Solo información"],["centro","Incidencias","Centro de incidencias","V3E-Resultados","Organización","N12 F6","Abiertas|Sin acuse|Sin responsable|Sin resolver|Solo lectura|Sin coincidencias"],["episodio","Detalle","Detalle de incidencia","V3E-Detalle","Organización","N12 F6","Sin responsable|Toma simultánea|Perdió acceso el responsable|Permiso revocado|Resuelta en origen|Reaparición|Solo lectura"],["centroP","Operacion","Centro de incidencias","V3E-Operacion","Plataforma","N12 F6","Abiertas|Sin acuse|Sin responsable|Sin resolver|Solo lectura|Sin coincidencias"],["episodioP","Operativa","Detalle de incidencia","V3E-Detalle","Plataforma","N12 F6","Sin responsable|Toma simultánea|Perdió acceso el responsable|Permiso revocado|Cierre con evidencia|Reaparición|Recuperación|Error de baja"],["campana","Campana","Notificaciones","LC3-V2G-Campana","Organización","01–03 · D65–66","Tres causas|Mi copia|Sin acceso|Una regla retirada|Banda en sesión|Descartada|Personal"],["forms","Forms","Solicitud S-082","LC3-V4D-Campana","Organización","G086 · 56–57","Desde Formularios|Banda en sesión|Descartada|Cambios sin guardar"],["regla","Condiciones","Regla de organización","V3D-Secuencia","Organización","06–09 · 39–44 · 50","Institucional|Autor retirado|Sin mandato|Cobertura incompleta|Hora repetida|Recuperación|Silencio por canal|Regla personal|Sin incidencias"],["impacto","Impacto","Impacto de publicación","V3B-Simulacion","Organización","08–09 · 20–21 · 42","Solo nuevos|Incluir pendientes compatibles|Cambió el corte|Conservan el horario anterior|Resuelto en origen|Aceptado o incierto|Publicado"],["revision","Aprobacion","Revisión del aviso","V3C-Aprobaciones","Organización","15–22 · 20","Aprobación humana|Otro revisor|Nueva audiencia|Sin permiso|Revisión vencida|Riesgo bajo"],["propio","WhatsApp","WhatsApp de la organización","V3D-WhatsApp","Organización","36–38","Número propio|Plantilla retirada|Sin autorización|Sin número"],["entrega","Entrega","Evidencia de entrega","V3B-Diagnostico","Organización","11–13 · 58–61","Hora original|Fecha sustituida|Resultado incierto|Omisión|Cobertura incompleta|Acuse acreditado"],["ia","Asistente","Asistente","V3D-Asistente","Organización","45 · AV-09C","Aplicación|Voz|WhatsApp interno|MCP · Codex|MCP · Claude|Ambigüedad|Canal sin certificar|Prueba reforzada|Permiso revocado|Repetición|Mandato técnico"],["baja","Baja","Baja de cuentas","V2D-Retencion","Plataforma","E10 · D21","Política de bajas|Simulador ficticio|Cuenta de Plataforma|Sesiones revocadas|Error de eliminación"],["plantilla","Protegida","Plantilla de seguridad","V3C-Plantilla","Plataforma","19 · E10","Español|English|Omisiones|Aviso de cancelación"],["cuenta","Cuenta","Mi cuenta","V2D-Retencion","Personal","E10 · baja aceptada","Fecha confirmada|Cuenta suspendida"],["comunicado","Comunicado","Comunicado institucional","V3C-Comunicados","Plataforma","23–25 · 27","Borrador de incidente|Aprobación independiente|Acuse institucional"],["campanaP","CampanaP","Avisos de Plataforma","LC3-V2G-CampanaPlataforma","Plataforma","D67–68 · 59","Guardia vigente|Sin guardia|Recuperación|Resultado incierto"],["revisionP","AprobacionP","Aprobación de guardia","LC3-V3C-Operadores","Plataforma","21 · N12","Revisión pendiente|Solo lectura|Revisión vencida|Publicado"],["impactoP","ImpactoP","Impacto de publicación","V3B-Revision","Plataforma","21 · N12 F5","Solo nuevos|Incluir pendientes compatibles|Cambió el corte|Conservan el horario anterior|Resuelto en origen|Aceptado o incierto|Publicado"],["banda","Sesion","Avisos en sesión","V3E-Aviso","Personal","56–57","Banda en sesión|Descartada|Mi copia|Silencio por canal"]], EX=["Cargando","Sin registros","Error recuperable","Datos parciales","Sin conexión","Hay cambios","Límite alcanzado","Mantenimiento","Módulo inactivo","No disponible"], DICT={"Avisos puntuales":"One-time notices","Crear aviso":"Create notice","Seguimiento del aviso":"Notice delivery","Reglas de guardia":"On-call rules","Editor de alertas":"Alert rule editor","Centro de incidencias":"Incident center","Detalle de incidencia":"Incident details","Inicio":"Home","Centro de avisos":"Notification center","Administración":"Administration","Gestión de formularios":"Forms management","Asistente":"Assistant","Contactos":"Contacts","Más":"More","Nuevo aviso":"New notice","Todos":"All","Borradores":"Drafts","Programados":"Scheduled","Historial":"History","Filtros":"Filters","Asunto":"Subject","Fecha":"Date","Estado":"Status","Origen":"Source","Programado":"Scheduled","Entregado":"Delivered","Cancelado":"Canceled","Entrega incierta":"Delivery not confirmed","Borrador":"Draft","Buscar por asunto":"Search by subject","Programación":"Schedule","Destinatarios":"Recipients","Contenido":"Content","Revisión":"Review","Guardar borrador":"Save draft","Vista previa":"Preview","Ámbito":"Scope","Recurso":"Resource","Elegir por":"Select by","Destinatarios internos":"Internal recipients","Prioridad":"Priority","Continuar":"Continue","Cancelar":"Cancel","Anterior":"Previous","Alta":"High","Normal":"Normal","Urgente":"Urgent","Responsabilidad":"Responsibility","Persona":"Person","Rol":"Role","Correo":"Email","Campana":"In-app notification","Reglas":"Rules","Aprobaciones":"Approvals","Incidencias":"Incidents","Resultados":"Results","Formularios":"Forms","Revisión pendiente · S-082":"Request pending approval · S-082","Cierre de caja":"Cash register closing","Reunión de responsables":"Team leads meeting","Control de documentos":"Review of supporting documents","Cambio de horario":"Schedule change","Resumen de la semana":"Weekly activity summary","Plataforma":"Platform","Operación":"Operations","Gestión":"Management","Organizaciones":"Organizations","Cuentas":"Accounts","Consultas":"Inquiries","Comunicados":"Bulletins","Plantillas":"Templates","Privacidad y retención":"Privacy and data retention","Crear regla":"Create rule","Todas":"All","Activas":"Active","Pausadas":"Paused","Regla":"Rule","Señal":"Signal","Guardia":"On-call team","Activa":"Active","Pausada":"Paused","Falta guardia":"No on-call team","Señal retirada":"Signal withdrawn","Servicio degradado":"Degraded service","Error de eliminación":"Deletion failure","Demora de entregas":"Delivery delay","Recuperación de conexión":"Connection restored","Condiciones":"Conditions","Simulación":"Simulation","Alcance":"Scope","Titular":"Owner","Autor":"Author","Mandato":"Authorization","Vigente":"Valid","Salida":"Outcome","Señal certificada":"Certified signal","Condición":"Condition","Supera el umbral":"Exceeds threshold","Umbral (%)":"Threshold (%)","Duración mínima (min)":"Minimum duration (min)","Grupo de condiciones":"Condition group","Recuperación":"Recovery","Nivel normal sostenido":"Sustained normal level","Guardia y canales":"On-call team and channels","Abiertas":"Open","Sin acuse":"Unacknowledged","Sin responsable":"Unassigned","Sin resolver":"Unresolved","Responsable":"Assignee","Sin asignar":"Unassigned","Incidencia":"Incident","Resuelta":"Resolved","Abrir solicitud":"Open request","Ver entrega":"View delivery","Cronología":"Timeline","Recurso protegido":"Protected resource","Atención":"Response","Tomar incidencia":"Take ownership","Acusar recibo":"Acknowledge","Consultar resolución":"Check for resolution","Objeto":"Object","Acuse":"Acknowledgment","Pendiente":"Pending","Escalamiento":"Escalation","Causa":"Cause","Estado del envío":"Delivery status","Destinos y canales":"Recipients and channels","Usar como base":"Reuse content","Cancelar pendientes":"Cancel pending deliveries","Saldo cancelable":"Can still be canceled","Aceptadas":"Accepted","Entregas acreditadas":"Confirmed deliveries","Cerrar":"Close","Volver":"Back","Ver detalle":"View details","Ver seguimiento":"Track delivery","Aplicar":"Apply","Limpiar filtros":"Clear filters","Abrir secciones":"Open sections","Abrir avisos":"Open notifications","Diseño aprobado":"Design approved","Ver incidencias":"View incidents","Ver aprobación":"View approval","Buscar por señal o guardia":"Search by signal or team","Buscar por recurso u origen":"Search by resource or source","Buscar":"Search","Solo lectura":"Read only","Enviar ahora":"Send now","Centro":"Center","Ver resultados":"View results","Evidencia operativa":"Operational evidence","Abrir incidencia":"Open incident","Operaciones":"Operations","Cambiar orden":"Change order","Revisá la solicitud antes de mañana y confirmá la recepción.":"Please review the request before tomorrow and acknowledge receipt.","Revisá la solicitud S-082":"Review request S-082","Canales":"Channels","Empresa":"Company","Cuándo":"When","Solicitado":"Requested","Prioridad alta":"High priority","Responsables de Norte":"North team leads","Solicitud S-082":"Request S-082","Contenido y canales":"Content and channels","Idioma":"Language","Mensaje":"Message","Pedir confirmación de recepción":"Request acknowledgment","Acciones de incidencia":"Incident actions","La entrega no resuelve la incidencia.":"Delivery does not resolve the incident.","Guardia vigente":"Current on-call team","El monitor externo de E10 sigue activo.":"The independent external monitor remains active."};
const icons={"panel-left":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18\"/>","users":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>","menu":"<path d=\"M4 5h16\"/><path d=\"M4 12h16\"/><path d=\"M4 19h16\"/>","arrow-down-a-z":"<path d=\"m3 16 4 4 4-4\"/><path d=\"M7 20V4\"/><path d=\"M20 8h-5\"/><path d=\"M15 10V6.5a2.5 2.5 0 0 1 5 0V10\"/><path d=\"M15 14h5l-5 6h5\"/>","id-card":"<path d=\"M13 19a4 4 0 00-8 0\"/><path d=\"M16 10h2\"/><path d=\"M16 14h2\"/><circle cx=\"9\" cy=\"12\" r=\"3\"/><rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"2\"/>","pencil":"<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/><path d=\"m15 5 4 4\"/>","user-round-minus":"<path d=\"M2 21a8 8 0 0 1 13.292-6\"/><circle cx=\"10\" cy=\"8\" r=\"5\"/><path d=\"M22 19h-6\"/>","power":"<path d=\"M12 2v10\"/><path d=\"M18.4 6.6a9 9 0 1 1-12.77.04\"/>","send":"<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\"/><path d=\"m21.854 2.147-10.94 10.939\"/>","hourglass":"<path d=\"M5 22h14\"/><path d=\"M5 2h14\"/><path d=\"M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22\"/><path d=\"M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2\"/>","search":"<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>","plus":"<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>","sliders-horizontal":"<path d=\"M10 5H3\"/><path d=\"M12 19H3\"/><path d=\"M14 3v4\"/><path d=\"M16 17v4\"/><path d=\"M21 12h-9\"/><path d=\"M21 19h-5\"/><path d=\"M21 5h-7\"/><path d=\"M8 10v4\"/><path d=\"M8 12H3\"/>","settings":"<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","mail":"<path d=\"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7\"/><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/>","calendar-days":"<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M8 13h.01\"/><path d=\"M12 13h.01\"/><path d=\"M16 13h.01\"/><path d=\"M8 17h.01\"/><path d=\"M12 17h.01\"/><path d=\"M16 17h.01\"/>","contact-round":"<path d=\"M16 2v2\"/><path d=\"M17.915 21a6 6 0 10-12 0\"/><path d=\"M8 2v2\"/><circle cx=\"12\" cy=\"11\" r=\"4\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/>","house":"<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>","sparkles":"<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>","message-circle":"<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\"/>","ellipsis":"<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>","ellipsis-vertical":"<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"12\" cy=\"5\" r=\"1\"/><circle cx=\"12\" cy=\"19\" r=\"1\"/>","x":"<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>","circle-minus":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M8 12h8\"/>","clock-3":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6h4\"/>","circle-alert":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/><line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>","building-2":"<path d=\"M10 12h4\"/><path d=\"M10 8h4\"/><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"/><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\"/><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\"/>","shield-check":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>","chevron-down":"<path d=\"m6 9 6 6 6-6\"/>","bell":"<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>","arrow-up":"<path d=\"m5 12 7-7 7 7\"/><path d=\"M12 19V5\"/>","arrow-down-up":"<path d=\"m3 16 4 4 4-4\"/><path d=\"M7 20V4\"/><path d=\"m21 8-4-4-4 4\"/><path d=\"M17 4v16\"/>","user-round":"<circle cx=\"12\" cy=\"8\" r=\"5\"/><path d=\"M20 21a8 8 0 0 0-16 0\"/>","folders":"<path d=\"M20 5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2.5a1.5 1.5 0 0 1 1.2.6l.6.8a1.5 1.5 0 0 0 1.2.6z\"/><path d=\"M3 8.268a2 2 0 0 0-1 1.738V19a2 2 0 0 0 2 2h11a2 2 0 0 0 1.732-1\"/>","log-out":"<path d=\"m16 17 5-5-5-5\"/><path d=\"M21 12H9\"/><path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/>","building":"<path d=\"M12 10h.01\"/><path d=\"M12 14h.01\"/><path d=\"M12 6h.01\"/><path d=\"M16 10h.01\"/><path d=\"M16 14h.01\"/><path d=\"M16 6h.01\"/><path d=\"M8 10h.01\"/><path d=\"M8 14h.01\"/><path d=\"M8 6h.01\"/><path d=\"M9 22v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3\"/><rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"2\"/>","check":"<path d=\"M20 6 9 17l-5-5\"/>","ban":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M4.929 4.929 19.07 19.071\"/>","key-round":"<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"/><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>","lock-keyhole":"<circle cx=\"12\" cy=\"16\" r=\"1\"/><rect x=\"3\" y=\"10\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M7 10V7a5 5 0 0 1 10 0v3\"/>","shield":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/>","refresh-cw":"<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>","briefcase-business":"<path d=\"M12 12h.01\"/><path d=\"M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2\"/><path d=\"M22 13a18.15 18.15 0 0 1-20 0\"/><rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"/>","globe":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/>","landmark":"<path d=\"M10 18v-7\"/><path d=\"M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z\"/><path d=\"M14 18v-7\"/><path d=\"M18 18v-7\"/><path d=\"M3 22h18\"/><path d=\"M6 18v-7\"/>","user-round-cog":"<path d=\"m14.305 19.53.923-.382\"/><path d=\"m15.228 16.852-.923-.383\"/><path d=\"m16.852 15.228-.383-.923\"/><path d=\"m16.852 20.772-.383.924\"/><path d=\"m19.148 15.228.383-.923\"/><path d=\"m19.53 21.696-.382-.924\"/><path d=\"M2 21a8 8 0 0 1 10.434-7.62\"/><path d=\"m20.772 16.852.924-.383\"/><path d=\"m20.772 19.148.924.383\"/><circle cx=\"10\" cy=\"8\" r=\"5\"/><circle cx=\"18\" cy=\"18\" r=\"3\"/>","file-text":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>","map-pin":"<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>","folder-key":"<path d=\"M13 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v1.36\"/><path d=\"M19 12v6\"/><path d=\"M19 14h2\"/><circle cx=\"19\" cy=\"20\" r=\"2\"/>","trash":"<path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>","rotate-ccw":"<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>","back":"<path d=\"m15 18-6-6 6-6\"/>"};

const R=document.querySelector('#dc-root .viewport')
if(!R||R.dataset.mode.includes('{'))return requestAnimationFrame(start)
const by=Object.fromEntries(DATA.map(a=>[a[0],a])),frames=[],q=s=>R.querySelector(s),all=s=>Array.from(R.querySelectorAll(s))
const pick=(id,i=0)=>({id,s:by[id][6].split('|').concat(EX)[i],v:{},i})
let x=pick(R.dataset.page,+R.dataset.mode),d={},en=R.dataset.language==='en',last
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ic=(id,size=18)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[id]||icons.bell}</svg>`
const b=(t,a,c='',i='',name='')=>`<button type="button" class="${c}" data-a="${esc(a)}"${name?` aria-label="${esc(name)}"`:''}>${i?ic(i):''}${t?`<span>${t}</span>`:''}</button>`
const go=(t,id,style='',icon='',n=0)=>b(t,'go:'+id+':'+n,style,icon)
const action=(text,a,icon)=>b(text,a,'cta',icon)
const badge=(t,c='')=>`<span class="status ${c}">${t}</span>`
const card=(name,body,icon='file-text',right='')=>`<section class="card"><div class="hd">${ic(icon)}<h2>${name}</h2>${right}</div><div class="pad">${body}</div></section>`
const grid=(a,b)=>`<div class="grid"><div class="stack">${a}</div><div class="stack">${b}</div></div>`
const info=(t,c='')=>`<div class="callout ${c}">${ic(c==='good'?'check':'circle-alert')}<div>${t}</div></div>`
const kv=rows=>`<dl>${rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`
const steps=arr=>`<ol class="time">${arr.map(([a,b,i])=>`<li>${ic(i||'check',16)}<div><strong>${a}</strong><small>${b}</small></div></li>`).join('')}</ol>`
const field=(k,label,v,options,type='text')=>{
 const value=x.v[k]??v
 return `<label class="field"><span>${label}</span>`+(Array.isArray(options)?`<select data-k="${k}">${options.map(o=>`<option value="${esc(o)}"${value===o?' selected':''}>${esc(o)}</option>`).join('')}</select>`:options==='area'?`<textarea rows="3" data-k="${k}">${esc(value)}</textarea>`:`<input type="${type}" data-k="${k}" value="${esc(value)}">`)+'</label>'
}
const check=(k,label,on=true)=>`<label class="check"><input type="checkbox" data-k="${k}" ${x.v[k]??on?'checked':''}>${label}</label>`
const cols=(...arr)=>`<div class="cols">${arr.join('')}</div>`
const buttons=(...v)=>`<div class="buttons">${v.join('')}</div>`
const footer=(...v)=>`<div class="actions">${v.join('')}</div>`
const tabs=(labels,n,a='tab')=>`<div class="tabs">${labels.map((l,i)=>b(l,a+':'+i,n===i?'chosen':'').replace('<button','<button aria-pressed="'+(n===i)+'"')).join('')}</div>`
const brand=(t,sub='',act='',i='bell')=>`<div class="cover"><div class="stamp">${ic(i,23)}</div><div class="summary"><h1 tabindex="-1">${t}</h1>${sub?`<p>${sub}</p>`:''}</div>${act}</div>`
const urgent=['Sin acuse','Falta guardia','Entrega incierta','Prioridad alta','Sin confirmar','Sin responsable','Sin muestras','Hay cambios']
const tag=t=>badge(t,urgent.includes(t)?'warn':/Activa|Entregado|Acusado|Programado|Resuelta|Aprobado|Vigente/.test(t)?'good':/Pausada|Borrador|Cancelado/.test(t)?'neutral':'')
const see=(t,a,i='file-text',sub='',tail='',extra='')=>`<div class="line"><div class="glyph">${ic(i)}</div><button class="name" data-a="${a}"><strong>${esc(t)}</strong>${sub?`<small>${esc(sub)}</small>`:''}</button>${tail}${extra}</div>`
const plat=()=>by[x.id][4]==='Plataforma',personal=()=>by[x.id][4]==='Personal'||x.s==='Personal'
const read=()=>x.s==='Solo lectura'||!!x.restricted
const toasts=t=>{let live=q('.flash');if(!live)return;live.textContent=t;live.hidden=false;clearTimeout(last);last=setTimeout(()=>{live.hidden=true},3800)}
function focus(a){let e=all('[data-a]').find(t=>t.dataset.a===a&&t.getClientRects().length);(e||(innerWidth<768?q('header strong'):q('h1'))||q('.page')).focus({preventScroll:true})}
function next(id,i=0,data={},reset=false){
 if(!reset){x.pos=q('.page')?.scrollTop||0;frames.push(x)}
 x=Object.assign(pick(id,i),data);paint()
}
function back(){const y=frames.pop();if(y){x=y;paint(true)}else{let dest=({crear:'avisos',seguir:'avisos',alerta:'guardia',episodio:'centro',episodioP:'centroP',comunicado:'guardia',impacto:'regla',impactoP:'alerta',revisionP:'guardia',revision:'avisos',entrega:'seguir',plantilla:'baja',forms:'campana',propio:'avisos',ia:'avisos',regla:'avisos',campanaP:'guardia'})[x.id];if(dest)next(dest,0,{},true);else menu()}}
function dialog(title,body,primary='',options=''){
 const el=q('dialog')
 if(el.open)el.close()
 el.className=options
 el.innerHTML=`<div class="hd"><h2 id="modalTitle">${esc(title)}</h2>${b('','close','icon','x','Cerrar')}</div><div class="pad">${body}</div>`+(primary?footer(b('Cancelar','close','plain'),primary):'')
 el.showModal();el.querySelector('input,select,textarea')?.focus()
}
function request(title,message,cta,code,more=''){dialog(title,info(message,'warn')+more,action(cta,code))}
function menu(){dialog('Secciones',links().map(([id,title,i])=>go(title,id,'item',i)).join(''),'','sheet')}
function links(){
 if(read()||x.s==='Permiso revocado'||x.s==='Sin permiso'){
 if(plat())return [['guardia','Reglas de guardia','shield-check'],['centroP','Incidencias','circle-alert'],['campanaP','Campana','bell']]
 return [['avisos','Avisos puntuales','send'],['centro','Incidencias','circle-alert'],['campana','Campana','bell']]
 }
 if(plat())return [['guardia','Reglas de guardia','shield-check'],['centroP','Incidencias','circle-alert'],['campanaP','Campana','bell'],['revisionP','Aprobaciones','check'],['comunicado','Comunicados','mail'],['plantilla','Plantillas','file-text'],['baja','Privacidad y retención','lock-keyhole']]
 if(personal())return [['banda','Mensajes','mail'],['cuenta','Mi cuenta','user-round']]
 return [['avisos','Avisos puntuales','send'],['campana','Campana','bell'],['regla','Reglas','settings'],['revision','Aprobaciones','check'],['centro','Incidencias','circle-alert'],['entrega','Resultados','rows'],['propio','WhatsApp','message-circle'],['ia','Asistente','sparkles'],['forms','Formularios','file-text']]
}
function paint(restore=false){
 const p=plat(),pers=personal(),who=p?'Plataforma':pers?'Personal':x.company||(x.s==='Empresa delegada'?'Delta Norte':'Grupo Delta'),scope=p?'Operación':pers?'Mensajes':'Centro de avisos'
 const nav=links(),selected=({seguir:'avisos',crear:'avisos',episodio:'centro',episodioP:'centroP',alerta:'guardia',impactoP:'guardia',impacto:'regla'})[x.id]||x.id
 const title=x.id.startsWith('episodio')&&(x.s!=='Permiso revocado')?(x.title||(p?'Incidencia operativa':'Solicitud S-082')):by[x.id][2],top=p?'Organizaciones':pers?'Inicio':'Inicio',bell=p?'campanaP':pers?'banda':'campana'
 const core=exception()||content()
 const side=(t,i,a,on=false)=>a?b(t,a,on?'nav on':'nav',i):`<div class="nav">${ic(i)}${t}</div>`
 R.innerHTML=`<div class="layout"><aside class="rail"><div class="w-mk">Grupo Delta</div><strong>${who}</strong>${side('Inicio','house','menu')}${p?side('Gestión','building-2','menu'):''}${pers||read()?'':side('WhatsApp','message-circle',p?null:'go:propio:0')}${!p&&!pers&&!read()?side('Gestión de formularios','folders','go:forms:0'):''}${side(pers?'Mensajes':'Administración',pers?'mail':'settings','menu',true)}<div class="account"><span class="avatar">${p?'AR':'LF'}</span><div>${p?'Alicia Ríos':'Lucía Fernández'}<small>${who}</small></div></div></aside>
 <aside class="sub"><div class="label">${scope}</div>${nav.map(([id,t,i])=>side(t,i,'go:'+id+':0',id===selected)).join('')}</aside>
 <div class="workspace"><div class="mast">${b('','menu','icon','panel-left','Abrir secciones')}<span>${scope}</span><span class="sep">/</span><b>${title}</b><span class="spacer"></span><span class="preview">Diseño aprobado</span>${go('',bell,'icon bell','bell').replace('<button','<button aria-label="Abrir avisos"')}</div>
 <header>${b('','back','icon','back','Volver')}<div><strong role="heading" aria-level="1" tabindex="-1">${title}</strong><small>${who}</small></div>${b('','menu','icon','menu','Abrir secciones')}</header>
 <main class="page" tabindex="-1"><div class="flow">${frames.length?b('Volver','back','back','back'):''}${core}</div></main>
 <nav class="dock">${(read()?[[top,'house','menu'],['Campana','bell',p?'go:campanaP:0':'go:campana:0']]:pers?[[top,'house','menu'],['Asistente','sparkles','context'],['Mensajes','mail','go:banda:0']]:[[top,p?'building-2':'house','menu'],['Asistente','sparkles',p?'context':'go:ia:0'],[p?'Cuentas':'Chats',p?'user-round':'message-circle',p?'go:baja:2':'go:propio:0'],[p?'Consultas':'Contactos',p?'message-circle':'contact-round','context']]).map(([l,i,a])=>b(l,a,'docklink',i)).join('')}${b('Más','menu','docklink selected','ellipsis')}</nav></div></div>
 <dialog aria-labelledby="modalTitle"></dialog><div class="flash" role="status" hidden></div>`
 const main=q('.page')
 main.scrollTop=restore?x.pos||0:0
 if(restore)focus(x.trigger)
 else if(frames.length)focus('')
 if(en)translate()
}


const titles=['Revisión pendiente · S-082','Cierre de caja','Reunión de responsables','Control de documentos','Cambio de horario','Resumen de la semana']
function listing(){
 const g=x.id==='guardia',n=x.id==='avisos',P=plat(),v=x.v
 const data=n?[
 [titles[0],'Programado','21 dic · 09:00','Formularios','clock-3'],[titles[1],'Borrador','Hoy · 10:15','Centro','pencil'],[titles[2],'Entregado','19 dic · 14:00','Asistente','check'],[titles[3],'Entrega incierta','19 dic · 08:30','Formularios','circle-alert'],[titles[4],'Programado','22 dic · 11:00','Centro','calendar-days'],[titles[5],'Cancelado','18 dic · 16:55','Centro','ban']
 ]:g?[
 ['Servicio degradado',d.paused||x.i===4?'Pausada':'Activa','Operaciones · v3','API','shield-check'],['Demora de entregas','Falta guardia','Sin reemplazo · v2','Entregas','clock-3'],['Error de eliminación','Borrador','Identidad · v1','Identidad','lock-keyhole'],['Recuperación de conexión','Señal retirada','Operaciones · v4','Conexión','power']
 ]:[
 [P?'API · Degradación sostenida':'Solicitud S-082',d[x.id]?.ack?'Sin resolver':'Sin acuse','Hace 30 min',P?'API':'Formularios','circle-alert',d[x.id]?.owner||'Sin asignar','Alta','Campana','Hoy','Norte'],
 [P?'Eliminación incompleta':'Entrega de comprobante', 'Sin responsable','Hace 45 min',P?'Identidad':'Entregas','hourglass','Sin asignar','Media','Correo','Hoy','Sur'],
 [P?'Conexión recuperada':'Solicitud S-063','Resuelta','Ayer · 18:00',P?'Conexión':'Formularios','check','Martín Sosa','Media','Campana','Ayer','Norte'],
 [P?'Demora de entregas':'Nuevo vencimiento','Sin resolver','Hace 1 h','Entregas','clock-3','Alicia Ríos','Alta','Correo','Hoy','Norte']
 ]
 if(x.hiddenCase)data.splice(0,1);if(n&&d.notice)data.unshift([d.notice.name,d.notice.status,d.notice.when,'Centro','send'])
 if(g&&d.guard)data.push([d.guard,'Borrador','Operaciones · v4','API','shield-check'])
 const choices=n?['Todos','Borradores','Programados','Historial']:g?['Todas','Activas','Pausadas','Borradores']:['Abiertas','Sin acuse','Sin responsable','Sin resolver','Todas']
 x.tab??=n&&x.i<=3||!n&&!g&&x.i<=3?x.i:0
 if(g&&x.i===2)v.state??='Falta guardia'
 if(g&&x.i===3)v.state??='Señal retirada'
 if(x.s==='Sin coincidencias')v.search??='Inventario'
 if(n&&x.i===5)x.company='Delta Norte'
 if(x.id.startsWith('centro')&&!x.hiddenCase)for (const [j,r] of Object.entries(d[x.id]||{})){data[j][5]=r.owner;data[j][1]=r.done?'Resuelta':!r.ack?'Sin acuse':r.owner==='Sin asignar'?'Sin responsable':'Sin resolver'};x.data=data
 const act=read()?badge('Solo lectura','neutral'):n?go('Nuevo aviso','crear','cta','plus'):g?go('Crear regla','alerta','cta','plus'):b('Filtros','filters','cta','sliders-horizontal')
 const sub=n?(x.company?'Delta Norte · Avisos internos':`${data.length} avisos · ${data.filter(z=>z[1]==='Programado').length} programados`):g?`${data.length} reglas · 1 sin guardia`:`${data.filter(r=>r[1]!=='Resuelta').length} abiertas · ${data.filter(r=>r[1]==='Sin acuse').length} sin acuse`
 return brand(by[x.id][2],sub,act,n?'send':g?'shield-check':'circle-alert')+
 (n&&x.i===4?card('Solicitud S-082',buttons(b('Avisar a responsables','fromRecord','cta','send')),'file-text'):'')+
 (g&&x.i===5?info('Monitor independiente de E10 activo. Sin módulos de clientes.','good'):'')+
 `<section class="card">${tabs(choices,x.tab)}<div class="tools"><label class="search">${ic('search')}<input type="search" aria-label="Buscar" placeholder="${n?'Buscar por asunto':g?'Buscar regla':'Buscar incidencia'}" data-k="search" value="${esc(v.search)}"></label>${n||g||read()?b('Filtros','filters','filter','sliders-horizontal','Filtros'):''}${b('','sort','icon','arrow-down-up','Cambiar orden')}</div><div id="rows">${rows()}</div></section>`+
 (!n&&!g?buttons(go('Ver resultados',P?'campanaP':'entrega','link','rows')):'')
}
function rows(){
 const v=x.v,g=x.id==='guardia',n=x.id==='avisos',matches=(k,z)=>!v[k]||v[k]==='Todos'||v[k]===z
 let arr=x.data.map((r,i)=>[r,i]).filter(([[t,s,date,org,icon,owner,priority,ch,period,company]])=>{
 const bytab=n?[true,s==='Borrador',s==='Programado',!['Programado','Borrador'].includes(s)]:g?[true,s==='Activa',s==='Pausada',s==='Borrador']:[s!=='Resuelta',s==='Sin acuse',owner==='Sin asignar',s!=='Resuelta',true]
 return bytab[x.tab]&&[t,s,date,org,owner].join(' ').toLowerCase().includes((v.search||'').toLowerCase())&&matches('state',s)&&matches('source',org)&&matches('agent',owner)&&matches('priority',priority)&&matches('channel',ch)&&matches('period',period)&&matches('company',company)&&matches('ack',s==='Sin acuse'?'Pendiente':'Confirmado')
 })
 if(x.rev)arr.reverse()
 const filters=['source','state','agent','priority','channel','period','company','ack'].map(k=>v[k]).filter(s=>s&&s!=='Todos')
 const head=filters.length?buttons(...filters.map(t=>badge(esc(t))),b('Limpiar','clear','link')):''
 if(!arr.length)return head+`<div class="empty">${ic('search',28)}<h2>Sin coincidencias</h2>${b('Limpiar filtros','clear','link')}</div>`
 return head+`<div class="rhead"><span>${n?'Asunto':g?'Regla':'Incidencia'}</span><span>${g?'Señal':'Origen'}</span><span>${n?'Fecha':g?'Guardia':'Responsable'}</span><span>Estado</span></div>`+arr.map(([[t,s,date,org,i,owner],j])=>`<div class="rline"><button class="identity" data-a="open:${j}"><span class="glyph">${ic(i)}</span><span>${esc(t)}<small>${esc(date)}</small></span></button><span class="wide">${org}</span><span class="wide">${owner||date}</span>${tag(s)}${b('','more:'+j,'icon','ellipsis-vertical','Acciones de '+t)}</div>`).join('')+`<div class="count" role="status">${arr.length} de ${x.data.length} · ${n?'Avisos internos':g?'Plataforma':'Incidencias'}</div>`
}
function filterBox(){
 const f=(k,t,j)=>field(k,t,'Todos',['Todos',...new Set(x.data.map(r=>r[j]))])
 x.temp={...x.v}
 let more=x.id.startsWith('centro')?f('period','Período',8)+f('priority','Prioridad',6)+(plat()?'':f('company','Empresa',9))+f('agent','Responsable',5)+field('ack','Acuse','Todos',['Todos','Pendiente','Confirmado'])+f('channel','Canal',7):''
 dialog('Filtros',cols(f('state','Estado',1),f('source','Origen',3),more)+b('Limpiar filtros','clear','link'),action('Aplicar','apply'),'full')
}
function openRow(j,menu=false){
 const [t,s,date,org,,,pri]=x.data[j],a=x.id==='avisos',g=x.id==='guardia',actionId='visit:'+j
 if(!menu&&x.id.startsWith('centro'))return visit(j)
 const label=a?s==='Borrador'?'Editar borrador':'Ver seguimiento':g?'Revisar regla':'Ver incidencia'
 const more=read()?'':g?(j===0?b(s==='Pausada'?'Reanudar':'Pausar','pause','item','power'):''):a?s==='Borrador'?b('Revisar','reviewNotice:'+j,'item','check'):b('Usar como base','copy:'+j,'item','pencil'):s!=='Resuelta'&&x.data[j][5]==='Sin asignar'?b('Tomar incidencia','takeRow:'+j,'item','user-round'):''
 const body=menu?b('Ver detalle','open:'+j,'item','file-text')+(!read()||!g&&s!=='Borrador'?b(label,actionId,'item','rows'):'')+more:kv([['Estado',tag(s)],['Origen',org],[g?'Guardia':'Fecha',date],...(pri?[['Prioridad',pri]]:[])])+(s==='Señal retirada'?info('La señal dejó de estar certificada. No se puede activar.','warn'):'')+(!read()||!g&&s!=='Borrador'?buttons(action(label,actionId)):'')
 dialog(t,body,'',menu?'sheet':'')
}
function visit(j,take=false){
 const [t,s,date,org,ic,owner,priority]=x.data[j]
 if(x.id==='avisos')return next(s==='Borrador'||s==='Aprobado'&&!read()?'crear':'seguir',s==='Aprobado'&&!read()?6:s==='Cancelado'?1:read()?2:0,{restricted:read(),title:t,status:s,company:x.company,v:{title:t,...(d.notice?.name===t?d.notice.v:{})},date})
 if(x.id==='guardia')return next('alerta',s==='Falta guardia'?1:0,{title:t,v:{signal:org},blocked:s==='Señal retirada',missing:s==='Falta guardia'})
 const id=plat()?'episodioP':'episodio'
 next(id,s==='Resuelta'?(plat()?6:4):0,{title:t,j,owner,priority,org,restricted:read(),company:plat()?undefined:x.data[j][9],done:s==='Resuelta',ack:s!=='Sin acuse',...(d[x.id]?.[j]||{})})
 if(take)handle('take')
}
function content(){
 if(['avisos','guardia','centro','centroP'].includes(x.id))return listing()
 if(x.id==='crear')return editor()
 if(x.id==='seguir')return tracking()
 if(['alerta','regla'].includes(x.id))return rule()
 if(x.id.startsWith('episodio'))return episode()
 if(x.id.startsWith('impacto'))return impact()
 if(x.id==='ia')return assistant()
 return variant()
}


function editor(){
 const v=x.v
 x.step??=x.i===8?0:Math.min(x.i,3)
 const i=x.step
 if(x.i===4&&x.changed==null){x.changed=true;v.scope='Delta Sur';v.source='Sin recurso';v.person=''}
 if(x.i===5)x.limit??=true
 if(x.i===6)x.approved??=true
 if(x.i===7)x.saved??=true
 v.title??=x.title||'Revisá la solicitud S-082'
 v.scope??=x.company||'Delta Norte'
 v.person??='Responsables de Norte'
 v.time??='2026-12-21T09:00'
 v.body??='Revisá la solicitud antes de mañana y confirmá la recepción.'
 const summary=kv([['Empresa',esc(v.scope)],['Origen',esc(v.source||'Solicitud S-082')],['Destinatarios',esc(v.person||'Volvé a elegir')],['Canales',channels()||'Sin elegir'],['Cuándo',when()],['Acuse',v.receipt===false?'No solicitado':'Solicitado']])
 const preview=card('Vista previa',`<div class="sample"><strong>${esc(v.title)}</strong><p>${esc(v.lang==='English'?v.english||'Review the request and confirm receipt.':v.body)}</p>${badge(v.priority||'Prioridad alta')}</div>`+summary,'bell')
 const sections=[
 field('scope','Ámbito','Delta Norte',x.company?[x.company]:['Grupo Delta','Delta Norte','Delta Sur'])+field('source','Recurso','Solicitud S-082',v.scope==='Delta Sur'?['Sin recurso','Solicitud S-028']:['Solicitud S-082','Sin recurso','Solicitud S-063'])+field('target','Elegir por','Responsabilidad',['Responsabilidad','Persona','Rol'])+field('person','Destinatarios internos',v.person,['',...(v.target==='Persona'?['Lucía Fernández','Tomás Acosta']:v.target==='Rol'?['Supervisión','Auditoría']:['Responsables de '+(v.scope==='Delta Sur'?'Sur':v.scope==='Delta Norte'?'Norte':'la organización'),'Coordinación'])])+field('priority','Prioridad','Alta',['Normal','Alta','Urgente']),
 cols(field('lang','Idioma','Español',['Español','English']),field('template','Contenido','Redactar',['Redactar','Recordatorio interno']))+field('title','Asunto',v.title)+(v.lang==='English'?field('english','Message','Review the request and confirm receipt.', 'area'):field('body','Mensaje',v.body,'area'))+`<fieldset><legend>Canales</legend>${check('bell','Campana')}${check('email','Correo')}${check('wa','WhatsApp propio',false)}</fieldset>`+check('receipt','Pedir confirmación de recepción'),
 field('timing','Envío','Programar',['Programar','Ahora'])+(v.timing==='Ahora'?'':field('time','Fecha y hora',v.time,null,'datetime-local')+field('zone','Zona horaria','Buenos Aires · UTC−3',['Buenos Aires · UTC−3','Bogotá · UTC−5']))+info('La audiencia se vuelve a comprobar antes de entregar.'),
 kv([['Revisión',`v${x.ver||3} · ${x.approved?'Aprobada':'Requiere aprobación'}`],['Alcance',v.target==='Persona'?'1 persona':'12 de 15 personas'],['Tope',x.limit?'10 personas':'50 personas'],['Costo máximo',v.wa?'ARS 360,00':'ARS 0,00'],['Prioridad',v.priority||'Alta']])+(v.target==='Persona'?'':`<details><summary>3 exclusiones</summary>${kv([['Sin acceso vigente','2'],['Sin canal autorizado','1']])}</details>`)+(x.limit?info('El alcance supera el tope. Ajustá la selección.','warn'):'')+(!x.approved?info('Otro revisor debe aprobar esta versión antes del envío.')+go('Ver circuito de aprobación','revision','link','shield-check'):info('La aprobación corresponde a esta revisión. Aún no se despachó.','good'))
 ]
 const done=x.saved?info('Borrador guardado · Sin envío','good'):''
 return brand('Crear aviso',`${x.ref||'Aviso interno'} · ${esc(v.scope)}`,b('Guardar borrador','save','cta','file-text'),'send')+done+(x.changed?info('Cambió el ámbito. Volvé a elegir destinatarios y revisá la muestra.','warn'):'')+
 tabs(['Destinatarios','Contenido','Programación','Revisión'],i,'step')+
 grid(card(['Destinatarios','Contenido y canales','Programación','Revisar el aviso'][i],sections[i],['users','pencil','calendar-days','shield-check'][i])+footer(b(i?'Anterior':'Cancelar',i?'step:'+(i-1):'back','plain'),i<3?action('Continuar','step:'+(i+1)):x.limit?action('Ajustar alcance','step:0'):x.approved?action(v.timing==='Ahora'?'Enviar ahora':'Programar aviso','dispatch'):action('Pedir aprobación','submit')),preview)
}
function channels(){return [x.v.bell!==false?'Campana':'',x.v.email!==false?'Correo':'',x.v.wa?'WhatsApp':''].filter(Boolean).join(' · ')}
function when(){return x.v.timing==='Ahora'?'Ahora':esc((x.v.time||'2026-12-21T09:00').replace('T',' · ')+' · '+(x.v.zone||'Buenos Aires · UTC−3'))}
function tracking(){
 const canceled=x.i===1||x.canceled,received=x.status==='Entregado',only=x.status==='Programado',audit=x.status==='En revisión',finished=canceled||received||audit
 const stats=canceled&&only?['0','0','0','0']:only?['0','0','0','12']:received?['12','0','0','0']:audit?['0','0','0','0']:['8','2','1',canceled?'0':'1']
 return brand('Seguimiento del aviso',esc(x.title||titles[0]),!read()?b('Usar como base','convert','cta','plus'):'','send')+
 grid(card('Estado del envío',kv([['Revisión',`v${x.ver||3} · ${canceled?'Saldo cancelado':x.status||'En curso'}`],['Alcance',(x.v.target==='Persona'?'1 persona':'12 personas')+' · '+esc(x.v.scope||'Delta Norte')],['Programación',esc(x.date||'21 dic · 09:00 · UTC−3')],['Entregas acreditadas',stats[0]],['Aceptadas',stats[1]],['Entrega incierta',stats[2]],['Saldo cancelable',stats[3]]]),'clock-3')+
 (!finished&&!read()?buttons(b('Cancelar pendientes','cancelRest','danger')):'')+
 (canceled?info('Solo se canceló lo aún no aceptado. El resto conserva su evidencia.','good'):''),
 card('Destinos y canales',audit?info('Esperando una revisión independiente.')+(!read()?buttons(b('Simular revisión independiente','human','plain')):''):only?info(canceled?'Programación cancelada antes del primer intento.':'Programación vigente. Todavía no hay intentos.'):see('Lucía Fernández','receipt','bell','Campana · Leído',tag(x.i===3?'Sin acuse':'Acusado'))+see('Tomás Acosta','go:entrega:'+(received?0:2),'mail','Correo · t•••@ejemplo.test',tag(received?'Entregado':'Incierto'))+go('Ver evidencia por canal','entrega','link','rows'),'users')+
 card('Historial',steps([['Revisión enviada','20 dic · 09:30'],[audit?'En revisión':'Versión aprobada',audit?'Sin envío':'20 dic · 11:00'],...(!audit?[['Programación registrada',esc(x.date||'21 dic · 09:00')]]:[])]),'clock-3'))
}
function rule(){
 const p=plat(),v=x.v,s=x.s
 x.step??=p?[0,1,2,2,2,2,2,3,0][x.i]:[0,0,0,2,1,2,3,0,0][x.i]
 const i=x.step,disabled=x.blocked||read()||s==='Sin mandato'
 x.sim??=p?Math.max(0,Math.min(4,x.i-2)):x.i===3?2:x.i===5?3:1
 const results=['Pico breve · Sin aviso','Persistencia · Un episodio','Desconocido · Sin evidencia suficiente','Recuperada · Escalamiento detenido','Caída total · Un único episodio']
 const evidence=['La señal duró 2 min. No alcanzó el mínimo.','La condición duró 16 min. Se notificará a la guardia vigente.','Faltan muestras entre 09:10 y 09:25. Una cobertura incompleta no demuestra ausencia.','La recuperación canceló los pasos pendientes. Se conserva la entrega aceptada.','Al volver, la señal coincide con E10-43. El monitor externo ya avisó. No se repite el aviso.']
 const sim=field('sim','Escenario',['Pico breve','Persistencia','Sin muestras','Recuperación','Caída total'][x.sim],['Pico breve','Persistencia','Sin muestras','Recuperación',...(p?['Caída total']:[])])+info(results[x.sim],x.sim===2?'warn':'good')+`<p>${!p&&x.sim===1?'S-082 coincide por urgencia, demora y sucursal. Se agrupan los motivos compatibles.':evidence[x.sim]}</p>`+
 steps([['09:00 · Inicio','Buenos Aires · 12:00 UTC','clock-3'],['09:15 · Evaluación',x.sim===2?'Cobertura desconocida':results[x.sim],'shield-check']])
 const contents=[
 field('signal',p?'Señal certificada':'Origen autorizado',p?'API':'Solicitudes',p?['API','Entregas','Identidad','Conexión']:['Solicitudes','Formularios','Catálogos'])+
 field('condition','Condición',p?'Supera el umbral':'Cambia de estado',['Supera el umbral','Cambia de estado','Ausencia con cobertura'])+
 cols(field('threshold',p?'Umbral (%)':'Valor esperado',p?'90':'Pendiente'),field('duration','Duración mínima (min)','15',null,'number'))+
 field('group','Grupo de condiciones','Todas',['Todas','Alguna'])+field('recovery','Recuperación',p?'Nivel normal sostenido':'Se resuelve el recurso',p?['Nivel normal sostenido','Recuperación certificada']:['Se resuelve el recurso','Cambia de estado'])+
 (!p?check('north','Sucursal Norte')+check('urgent','Prioridad alta'):''),
 field('team',p?'Guardia':'Responsable',x.missing?'Sin guardia':p?'Operaciones':'Supervisión',p?['Operaciones','Seguridad','Sin guardia']:['Supervisión','Coordinación'])+
 field('alt','Reemplazo',p?'Seguridad':'Coordinación',p?['Seguridad','Operaciones']:['Coordinación','Supervisión'])+
 cols(field('schedule','Calendario','Todos los días',['Todos los días','Días hábiles']),field('timezone','Zona','Buenos Aires',['Buenos Aires','Nueva York']))+
 check('route',p?'Campana de operador':'Campana')+check('mail',p?'Correo institucional verificado':'Correo')+
 field('escalate','Escalar cuando siga','Sin acuse',['Sin acuse','Sin responsable','Sin resolver'])+field('delay','Plazo de escalamiento (min)','30',null,'number')+
 (x.i===4&&!p?info('01:30 ocurre dos veces en Nueva York. Elegí un instante.','warn')+field('hour','Ocurrencia','Primera · 05:30 UTC',['Primera · 05:30 UTC','Segunda · 06:30 UTC']):''),
 sim,
 p?kv([['Revisión activa','v3 · 48 horas'],['Borrador','v4 · 24 horas'],['Audiencia','Guardia de '+esc(v.team||'Operaciones')]])+go('Revisar impacto','impactoP','link','clock-3')+info('Aprobación independiente pendiente. Sin avisos a clientes.'):
 field('object','Recurso','S-082',['S-082','S-091'])+field('muted','Silenciar en este recurso',d.pref?.[v.object||'S-082']||'Ningún canal',['Solo correo','Solo campana','Ningún canal'])+info('Las comunicaciones obligatorias siguen activas. Seguir un objeto no habilita WhatsApp.')+buttons(action('Guardar preferencia','silence'),b('Restablecer','resetSilent','plain'))]
 const nextTitle=['Continuar','Simular',p?'Comparar revisiones':'Revisar impacto','Solicitar aprobación'][i]
 return brand(p?'Editor de alertas':'Regla de organización',esc(x.title||(p?'Servicio degradado · v4':'Solicitud sin atender · v4')),disabled?tag('Solo lectura'):b('Guardar borrador','saveRule','cta','file-text'),'shield-check')+
 (s==='Autor retirado'?info('Autor retirado. La organización conserva la titularidad y la regla vigente.'):'')+(disabled?info(x.blocked?'Señal retirada. No se puede publicar.':'Falta un mandato vigente para gestionar esta regla.','warn'):'')+
 tabs(['Condiciones',p?'Guardia':'Calendario','Simulación',p?'Revisión':'Silencios'],i,'ruleTab')+
 grid(card(['Condiciones',p?'Guardia y escalamiento':'Calendario y canales','Simular',p?'Comparar revisiones':'Silencio por canal'][i],`<fieldset ${disabled?'disabled':''}>${contents[i]}</fieldset>`,'settings')+
 (!disabled&&(p||i<3)?footer(b(i?'Anterior':'Cancelar',i?'ruleTab:'+(i-1):'back','plain'),action(nextTitle,i===3?'approvalRequest':!p&&i===2?'go:impacto:0':'ruleTab:'+(i+1))):''),
 card('Alcance',kv([['Titular',p?'Plataforma':s==='Regla personal'?'Lucía Fernández':'Grupo Delta'],['Autor',s==='Autor retirado'?'Retirado':p?'Alicia Ríos':'Lucía Fernández'],['Mandato',s==='Sin mandato'?'Vencido':'Vigente'],['Prioridad','Alta']])+
 `<fieldset ${disabled?'disabled':''}>`+field('effect','Salida',s==='Solo información'||s==='Sin incidencias'?'Solo informar':'Abrir incidencia',s==='Sin incidencias'?['Solo informar']:['Solo informar','Abrir incidencia'])+'</fieldset>'+
 (p?info('El monitor externo de E10 sigue activo.'):go('Ver coincidencias','campana','link','bell')),'building-2')+
 (p?buttons(go('Ver incidencias','centroP','link'),go('Ver aprobación','revisionP','link')):buttons(go('Revisar impacto','impacto','link'),go('Abrir calendario','regla','link','calendar-days',4))))
}
function impact(){
 const v=x.v,include=v.impact==='Incluir pendientes compatibles'||x.i>0&&v.impact==null,changed=x.i===2&&!x.recalc,done=x.published||x.i===6
 const select=field('impact','Aplicar a',include?'Incluir pendientes compatibles':'Solo nuevos',['Solo nuevos','Incluir pendientes compatibles'])
 return brand('Impacto de publicación','v3 → v4 · Plazo de 48 a 24 horas','','clock-3')+
 grid(card('Simulación',select+info('Corte del 20 dic a las 12:00 en Buenos Aires · 15:00 UTC. Sin envío al publicar.')+
 kv([['A · Abierto hace 30 h',x.i===4?'Resuelto · Aviso invalidado':x.group?(v.choice==='Solicitar adelanto separado'?'Adelanto solicitado · Sujeto a revalidación':'Horario conservado · En 18 h · 09:00 UTC'):'v3 · En 18 h · 21 dic, 06:00 · 09:00 UTC'],['B · Abierto hace 10 h',include?'v4 · En 14 h · 21 dic, 02:00 · 05:00 UTC':'v3 · En 38 h · 22 dic, 02:00 · 05:00 UTC'],['Tope y costo','2 casos · ARS 0,00']])+
 (include&&x.i!==4?info('Conservan el horario anterior · A quedaría vencido con el nuevo plazo. Se evalúa a las 48 h si sigue vigente.','warn'):'')+
 (changed?info('Cambió el corte. Un caso venció durante la revisión. Volvé a calcular antes de confirmar.','warn'):'')+
 (done?info(include?x.i===4?'B migró. A se resolvió y quedó sin aviso.':'Publicación simulada · B migró y se anuló su fecha anterior. A conserva su horario salvo decisión independiente.':'Publicación simulada · Solo se aplicará a casos nuevos.','good'):''),
 'calendar-days')+footer(b('Volver','back','plain'),changed?action('Recalcular','recalc'):done?b('Ver resultado','result','cta'):action('Revisar publicación','publish')),
 card('Exclusiones',kv([['Aceptado','1 · Mantiene su evidencia'],['Incierto','1 · Conciliar sin repetir'],['Sin acceso o canal','2 · Excluidos'],['Bajas aceptadas','Fuera de alcance']])+info('Reanudar una regla solo contempla hechos nuevos. Un cliente anterior conserva la opción Solo nuevos.'),'ban')+
 (include&&!changed&&!x.group&&x.i!==4?card('Decisión independiente',buttons(b('Revisar grupo A','group','plain')),'users'):'')+
 buttons(b('Simular cambio de corte','cut','link'),b('Resolver A en origen','resolveA','link')))
}


function episode(){
 const p=plat(),s=x.s
 if(s==='Permiso revocado')return brand('Incidencias','Permiso actualizado')+info('Ya no tenés acceso a este caso.','warn')+buttons(b('Volver al centro','safe','cta'))
 const op=p?'Alicia Ríos':'Lucía Fernández',sibling=p?'Sofía':'Eva'
 x.owner??=x.i===2?'Sin asignar':x.i===4?'Martín':'Sin asignar'
 x.done??=p?x.i===6:x.i===4
 x.ack??=false
 const sub=x.done?'Resuelta':x.owner==='Sin asignar'?'Sin responsable':'En atención'
 const title=x.title||(p?x.i===7?'Error de eliminación':'API · Degradación sostenida':'Solicitud S-082')
 const editable=!read()&&!x.done
 return brand(title,`${p?'Operación':x.company?'Delta '+x.company:'Delta Norte'} · ${x.i===5?'Episodio 44':'Episodio 43'}`,editable?b('','options','icon white','ellipsis-vertical','Acciones de incidencia'):tag(sub),'circle-alert')+
 (x.i===2?info('Se liberó la asignación al retirarse el permiso del responsable.','warn'):x.i===5?info('Nuevo episodio. El anterior quedó resuelto.')+buttons(b('Ver episodio anterior','past','link')):'')+
 grid(card('Atención',kv([['Estado',tag(sub)],['Responsable',esc(x.owner)],['Acuse',tag(x.ack?'Acusado':'Sin acuse')],['Prioridad',x.priority||'Alta'],['Escalamiento',x.done?'Detenido':x.ack?'Si sigue sin resolver':'Si sigue sin acuse']])+
 (editable?buttons(!x.ack?b('Acusar recibo','ack','plain'):'',x.owner==='Sin asignar'?action('Tomar incidencia','take'):b('Reasignar','assign','plain')):'')+
 (x.i===1&&x.owner===sibling?info(`Otra persona se adelantó. ${sibling} tomó el caso. Se actualizó la versión.`,'warn'):'')+
 (x.done?info(x.note||'Resolución confirmada. Se cancelaron los pasos aún pendientes.','good'):''),
 'user-round')+
 card(p?'Evidencia operativa':'Recurso protegido',kv([['Origen',x.org||(p?x.i===7?'Identidad':'API':'Formularios')],['Causa',p?x.i===7?'Eliminación incompleta · Referencia BA-41':'Demora sostenida':'Urgencia · Demora · Norte'],['Revisión','v3']])+
 buttons(p?b('Ver evidencia','evidence','link'):x.title&&x.title!=='Solicitud S-082'?b('Ver origen','sourceInfo','link','file-text'):go('Abrir solicitud','forms','link','file-text'),editable?b(p?'Cerrar con evidencia':'Consultar resolución',p?'closeOp':'resolve','plain'):'')+
 (p&&!read()&&x.i!==7?go('Preparar comunicado','comunicado','link','mail'):'')+(x.i===7?info('La revisión de la incidencia no permite repetir la baja.'):''),'shield-check'),
 card('Cronología',steps([...(x.done?[['Cierre acreditado','10:32 · Historial conservado']]:[]),...(x.events||[]),['Aviso entregado',p?'10:16 · Campana · Guardia vigente':'10:16 · Campana · Responsable vigente','bell'],['Episodio registrado','10:15 · Revisión v3','clock-3']])+buttons(b('Ver entrega','evidence','link','mail')),'clock-3'))
}
function assistant(){
 const mode=x.s,stage=x.stage||0
 const channel=x.i<5?mode:'Aplicación'
 if(x.i===8)return brand('Asistente','Permiso actualizado','','sparkles')+info('Ya no podés consultar esta propuesta. Se descartó el contexto anterior.','warn')
 const sample=channel==='Voz'?'Transcripción confirmada':'Mensaje'
 const intent=x.v.intent||'Avisales a los responsables de Norte que revisen la solicitud S-082 mañana.'
 const ref=x.ref||'AV-218'
 return brand('Asistente',channel+' · Grupo Delta','','sparkles')+
 grid(card('Preparar un aviso',field('input','Entrada',channel,['Aplicación','Voz','WhatsApp interno','MCP · Codex','MCP · Claude'])+
 `<div class="bubble mine"><small>${sample}</small>${esc(intent)}</div>`+
 (x.cancel?info('Propuesta cancelada. No se guardó ningún borrador.'):x.i===10?info('Un mandato técnico no identifica a una persona. Operación no disponible.'):
 x.i===5&&!x.clarified?info('Hay dos equipos llamados Norte. Elegí el de la empresa autorizada.')+buttons(action('Delta Norte','clarify'),b('Cancelar','stopAI','plain')):
 x.i===6||x.i===7?info(x.i===6?'Canal aún sin certificar. No se creó el borrador.':'Necesitás confirmar tu identidad en la aplicación.','warn')+buttons(b('Revisar en la app','portal','cta')):
 stage===3||x.i===9?info((x.i===9?'Solicitud repetida · Mismo comprobante. ':'')+'Borrador creado · inactivo','good')+kv([['Referencia',ref],['Canal',channel],['Entrega','Sin envío'],['Revisión','v1']])+buttons(b('Volver a consultar','reread','plain'),b('Abrir borrador','openAI','cta')):
 `<div class="bubble">Puedo preparar un aviso interno para Norte, con campana y correo. ¿Querés pedir acuse?</div>`+
 field('intent','Ajustar propuesta',intent,'area')+check('receipt','Pedir acuse')+
 (stage===1?info('Coinciden 12 responsables de Norte. Quedan fuera 2 sin acceso y 1 sin canal autorizado. Costo estimado ARS 0,00.'):stage===2?info('Confirmá el alta del borrador en Delta Norte. No se activa ni se envía.','warn'):'')+
 footer(b('Cancelar','stopAI','plain'),stage===0?action('Simular','simulate'):stage===1?action('Revisar alta','askAI'):action('Crear borrador','makeAI'))),'sparkles')+
 (x.reloaded?info('Relectura autorizada · '+ref+' · Inactivo · v1','good'):''),
 card('Propuesta',kv([['Acceso','Organización · Delta Norte'],['Canal de gestión',channel],['Origen','Formularios · S-082'],['Entrega','Campana y correo'],['Fecha','21 dic · 09:00 · UTC−3'],['Acuse',x.v.receipt===false?'No':'Sí']])+b('Cómo crear una alerta','help','link','circle-alert'),'file-text')+
 (channel.startsWith('MCP')?info('Autorización personal del cliente actual. Otro cliente requiere su propia autorización.'):channel==='WhatsApp interno'?info('Cuenta vinculada · La sesión de gestión está separada del número emisor.'):''))
}
function variant(){
 const i=x.i,s=x.s,id=x.id,head=(name,sub,icon,button='')=>brand(name,sub,button,icon)
 if(id==='forms'||id==='campana'||id==='banda'){
 const f=id==='forms',a=id==='banda',lost=!f&&!a&&i===2
 const showBand=!x.dismiss&&(s==='Banda en sesión'||f&&i===0)
 const recipient=a||s==='Mi copia'||s==='Personal'
 return head(f?'Solicitud S-082':a?'Mensajes':'Notificaciones',recipient?'Bandeja personal':f?'Formularios · Delta Norte':'Grupo Delta · Norte',f?'file-text':'bell',!recipient&&!read()&&!lost?b('Avisar','fromRecord','cta','send'):'')+
 (recipient&&(x.pref||s==='Silencio por canal')?info('Preferencia de este emisor · '+(x.v.purpose||'Seguimiento')+' · '+(x.v.muted||'Solo correo')+' · '+(x.v.period||'Hasta mañana')):'')+
 (showBand?`<div class="band">${ic('bell')}<div><strong>${recipient?'Nuevo aviso':'S-082 requiere atención'}</strong><small>Hoy · 10:12</small></div>${b('','dismiss','icon','x','Descartar banda')}</div>`:'')+
 (lost?info('Ya no tenés acceso al recurso.','warn')+buttons(b('Volver a la bandeja','safe','plain')):f?
 grid(card('Revisión de la solicitud',field('draft','Observación sin guardar','Pendiente de revisar el importe.','area')+kv([['Titular','Lucía Fernández'],['Decisor','Martín Sosa'],['Estado','En revisión']])+buttons(b('Revisar en Formularios','formsAction','cta')),'file-text'),
 card('Avisos de este recurso',see('Solicitud S-082','go:campana:0','bell','Tres motivos · 10:12',tag('Sin acuse')),'bell')):
 grid(card('Bandeja',see(recipient?'Revisá tu solicitud':'Revisá la solicitud S-082','copyDetail','bell',recipient?'Solo tu copia · 10:12':i===3?'2 motivos · 10:12':'3 motivos · 10:12',tag(x.seen?'Leído':'Sin leer'))+
 buttons(b('Marcar como leído','seen','plain'),b('Acusar recibo','ackCopy','plain')),'mail'),
 card(recipient?'Mi aviso':'Motivos agrupados',kv([...(recipient?[]:[['Solicitud','S-082'],['Causas',i===3?'Demora · Norte':'Demora · Urgencia · Norte']]),['Entrega','Una comunicación compatible'],['Acuse',x.acked?'Confirmado':'Pendiente'],...(!recipient?[['Escalamiento','Si sigue pendiente · Eva']]:[])])+
 (!recipient?`<details><summary>Historial por motivo</summary>${kv([['Demora','v3 · A la espera de acuse'],...(i===3?[]:[['Urgencia','v2 · Escala en 15 min']]),['Sucursal Norte','v4 · Escala si sigue sin resolver']])}</details>`+buttons(go('Abrir en Formularios','forms','link'),go('Ver entrega','entrega','link')):buttons(b('Preferencias','personalPref','link'))),'shield-check')))
 }
 if(id==='revision'||id==='revisionP'){
 const p=plat(),locked=read()||s==='Otro revisor'||s==='Revisión vencida'||s==='Nueva audiencia'
 if(s==='Sin permiso')return head('Aprobaciones','Grupo Delta','shield')+info('Se retiró tu permiso. El detalle ya no está disponible.','warn')
 return head(by[id][2],p?'Plataforma · Guardia':'Delta Norte · Aviso interno','shield-check')+
 grid(card('Versión para aprobar',kv([['Objeto',p?'Servicio degradado':esc(x.title||'Solicitud S-082')],['Versión',x.independent?'v'+(x.ver||3):'v4'],['Alcance',p?'Guardia vigente':x.v.target==='Persona'?'1 persona':'12 personas · 3 exclusiones'],['Riesgo',i===5?'Bajo · Política vigente':'Alto · Otra persona debe revisar'],['Costo máximo',x.v.wa?'ARS 360,00':'ARS 0,00']])+
 (locked?info(s==='Nueva audiencia'?'El público cambió. Generá otra revisión.':s==='Otro revisor'?'Quien creó esta versión no puede aprobarla.':s,'warn'):'')+
 (x.approved||s==='Publicado'?info('Revisión aprobada. La ejecución sigue separada.','good'):locked?'':footer(b('Devolver','reject','plain'),action('Aprobar versión','approve'))),'shield-check'),
 x.independent?card('Revisión de otra persona',kv([['Canales',channels()],['Fecha',when()],['Ámbito',esc(x.v.scope)]])+info('Si se incorpora alguien al rol queda fuera de esta versión. Ampliar el alcance exige otra aprobación.')+(x.approved?buttons(action('Volver al emisor','resumeNotice')):''),'users'):card('Cambios',kv([['Plazo anterior','48 horas'],['Nuevo plazo','24 horas'],['Al publicar','Solo nuevos']])+go('Comparar impacto',p?'impactoP':'impacto','link','clock-3'),'file-text'))
 }
 if(id==='propio')return head('WhatsApp propio','Organización · Delta','message-circle')+grid(card('Número de la organización',kv([['Emisor',i===3?'Sin número':'Delta · •••• 4620'],['Plantilla',i===1?'Retirada':'Aviso interno · v2'],['Finalidad','Servicio'],['Autorización',i===2?'Retirada':'Vigente']])+(i?info('No se enviará por este canal. Revisá los requisitos.','warn'):info('El emisor pertenece a Delta. No usa el número de Plataforma.','good')),'message-circle'),card('Alternativas',info('Una entrega aceptada o incierta no se reemplaza.')+buttons(go('Ver entrega','entrega','link'),b('Volver','back','plain')),'mail'))
 if(id==='entrega')return head('Evidencia de entrega','Delta Norte · S-082','mail')+grid(card('Correo',kv([['Destino','t•••@ejemplo.test'],['Resultado',tag(i===2?'Incierto':i===3?'Omitido':i===4?'Cobertura parcial':'Entregado')],['Fecha prevista','20 dic · 09:00 · 12:00 UTC'],['Fecha real',i===1?'21 dic · 02:02 · 05:02 UTC':i===2||i===3||i===4?'Sin acreditar':'20 dic · 09:02 · 12:02 UTC'],['Sustitución',i===1?'21 dic · 02:00 · 05:00 UTC':'Ninguna'],['Acuse',i===5?'20 dic · 10:15':'Sin confirmar']]),'mail'),card('Cronología',steps([['Revisión v3','20 dic · 08:58'],[s,['Entrega confirmada','Se invalidó la fecha anterior','Conciliación pendiente · No reenviar','Sin canal autorizado','No inferir ausencia','Solo para esta revisión'][i],'clock-3']])+buttons(b('Volver','back','link')),'clock-3'))
 if(id==='comunicado')return head('Comunicado institucional','Plataforma · Mantenimiento','mail')+grid(card('Borrador independiente',field('aud','Organizaciones por tema','Servicio contratado',['Servicio contratado','Responsables de operación'])+field('public','Texto para clientes','Estamos revisando una interrupción del servicio. Te avisaremos cuando se restablezca.','area')+(i||x.sent?'':buttons(b('Solicitar aprobación','bulletin','cta'))),'mail'),card('Revisión',info('Sin detalles técnicos. Requiere aprobación propia antes de comunicar.')+kv([['Publicación',i===2?'Comunicado acreditado':x.sent||i===1?'Pendiente de aprobación':'Borrador'],['Acuse institucional',i===2?'Registrado · v2':'Sin registrar'],['Incidencia','Su estado es independiente']]),'shield'))
 if(id==='campanaP')return head('Avisos de Plataforma','Operación · Interno','bell')+grid(card('Campana',see(s,'evidence','bell','API · Episodio 43',tag(i===2?'Resuelta':'Sin acuse'))+buttons(go('Abrir incidencias','centroP','link'),go('Reglas de guardia','guardia','link')),'bell'),card('Guardia',info(['Confirmación del operador independiente del acuse de una organización.','Sin guardia. Derivar al reemplazo autorizado.','E10 confirmó la recuperación. No quedan escaladas pendientes.','Resultado incierto. Conciliar antes de cualquier intento.'][i]),'shield'))
 if(id==='cuenta')return head('Mi cuenta','Acceso personal','user-round')+card('Baja de cuenta',kv([['Solicitud','Aceptada el 20 dic'],['Fecha confirmada','27 dic · 10:00 · UTC−3 · v2'],['Plazo confirmado','7 días']])+(i?info('La cuenta suspendida no permite cancelar la baja.','warn'):info('El plazo aceptado se conserva aunque cambie la política.')),'lock-keyhole')
 if(id==='plantilla')return head('Plantilla protegida','Identidad · Baja de cuenta','lock-keyhole')+grid(card('Mensaje obligatorio',tabs(['Español','English'],i===1?1:0,'locale')+`<div class="sample">${i===1?'Your account is scheduled for deletion on December 27 at 10:00 (UTC−3). Open My account to cancel.':i===3?'Se canceló la baja de tu cuenta.':'Pediste dar de baja tu cuenta. La fecha confirmada es el 27 dic a las 10:00 (UTC−3). Podés cancelar desde Mi cuenta.'}</div>`+info('Texto y variables protegidos. Sin reenvío manual.'),'shield-check'),card('Estado por canal',kv([['Correo','Aceptado'],['WhatsApp',i===2?'Omitido · Sin verificación':'Entregado'],['Campana','Sesión revocada']])+go('Ver política de bajas','baja','link'),'mail'))

 if(id==='baja'){
 const v=x.v,short=v.grace==='7 días',off=v.notice==='Sin recordatorios',few=v.notice==='1 día antes',bad=short&&!off&&!few,blocked=v.available==='Aceptado'||v.available==='Incierto',both=v.strategy==='Todos los disponibles',single=v.strategy?.startsWith('Solo'),whats=v.method==='WhatsApp',known=i===2,zone=v.zone==='Bogotá'?'UTC−5':'UTC−3',main=v.method||'Correo',other=whats?'Correo':'WhatsApp',when=short?'27 dic':'19 ene'
 const help=info('Los cambios solo afectan a solicitudes nuevas. La fecha aceptada y su revisión se mantienen.')
 const account=card('Cuenta de Plataforma',kv([['Plazo confirmado','7 días · v2'],['Vencimiento','27 dic · 10:00 · UTC−3'],['Iniciada por','Plataforma']])+help,'user-round')
 const policy=card('Política de bajas',cols(field('grace','Gracia','30 días',['30 días','7 días']),field('notice','Recordatorios','7 y 1 días antes',['7 y 1 días antes','1 día antes','Sin recordatorios']))+
 (bad?info('Con 7 días de gracia, avisar 7 días antes no es válido. Corregí la anticipación.','warn'):'')+
 (!off?field('strategy','Canales verificados','Principal y alternativa',['Principal y alternativa','Todos los disponibles','Solo correo','Solo WhatsApp'])+info('A las 10:00 en la zona de la persona. WhatsApp requiere módulo y plantilla vigentes.'):'')+
 help+(i===4?info('Error de eliminación · Sin acciones sobre la cuenta.','warn')+go('Ver incidencia','episodioP','link','shield-check',7):i===3?info('Sesiones revocadas. Sin dependencia de la campana.'):'')+
 '<details><summary>Avisos de seguridad protegidos</summary><p>Al solicitar o cancelar, todos los métodos verificados sin duplicar. Al completar, solo el principal.</p></details>'+go('Revisar plantilla protegida','plantilla','link','lock-keyhole'),'settings')
 const trial=card('Simulación ficticia',cols(field('origin','Inicia','Persona',['Persona','Plataforma']),field('account','Cuenta','Activa',['Activa','Suspendida']))+
 field('zone','Zona horaria','Buenos Aires',['Buenos Aires','Bogotá'])+cols(field('method','Método principal','Correo',['Correo','WhatsApp']),field('available','Resultado del principal','No disponible',['No disponible','Aceptado','Incierto']))+
 (bad?'':buttons(action('Ver simulación','simulateDelete'))),'clock-3')
 const route=both?'Correo y WhatsApp · Una vez por destino':single?v.strategy===('Solo '+main.toLowerCase())&&!blocked?'Omitido · Principal no disponible':v.strategy:blocked?main+' · '+v.available:other+' · Principal no disponible'
 const result=`<div class="simulation" tabindex="-1">`+card('Cronología · '+zone,steps([['20 dic · 10:00 · '+(v.origin||'Persona'),'Correo y WhatsApp verificados · '+(v.account==='Suspendida'?'Suspensión vigente, sin cancelación':'Incluye cómo cancelar')],...(!off?[...(!few?[['12 ene · 10:00',route]]:[]),[(short?'26 dic':'18 ene')+' · 10:00',route]]:[]),[when+' · 10:00 · Vencimiento','Comienza el procesamiento'],[when+' · 10:05 · Cierre confirmado','Solo al principal · '+main]])+kv([['Alternativa',off||single||both?'No corresponde':blocked?'Bloqueada':other]])+info('Sin cuentas reales, envíos ni reservas.'),'calendar-days')+'</div>'
 return head(known?'Cuenta de Plataforma':'Baja de cuentas',known?'Cuentas · Plataforma':'Privacidad y retención · Plataforma','lock-keyhole')+(known?account:grid(policy,trial+(!bad&&(x.ran??(i===1))?result:'')))
 }

}

function translate(){
 const lex=DICT
 let walker=document.createTreeWalker(R,NodeFilter.SHOW_TEXT)
 while(walker.nextNode()){
 const node=walker.currentNode,text=node.textContent.trim()
 if(Object.hasOwn(lex,text))node.textContent=lex[text]
 }
 for(const el of all('[aria-label],[placeholder]'))for(const a of ['aria-label','placeholder']){
 const text=el.getAttribute(a);if(Object.hasOwn(lex,text))el.setAttribute(a,lex[text])
 }
}
function exception(){
 const label=x.s
 if(!EX.includes(label))return null
 const notes=['Consultando los datos autorizados…','Todavía no hay registros para este ámbito.','No pudimos cargar los datos. Conservamos tu borrador.','Solo se muestran los registros confirmados.','Se perdió la conexión. El borrador se conserva.','Otra persona guardó una revisión. Compará los cambios antes de continuar.','Se alcanzó el límite de solicitudes. Volvé a intentarlo más tarde.','Este servicio está en mantenimiento.','El módulo no está habilitado para esta organización.','El recurso ya no está disponible en este acceso.']
 return brand(by[x.id][2],plat()?'Plataforma':'Grupo Delta')+card(label,info(notes[EX.indexOf(label)],'warn')+buttons(b('Volver','back','plain'),[0,2,3,4,5].includes(EX.indexOf(label))?b(label==='Hay cambios'?'Revisar versión':'Reintentar','retry','cta'):''),'circle-alert')
}


function close(){const el=q('dialog');if(el?.classList.contains('full')&&x.temp){x.v=x.temp;delete x.temp}if(el?.open)el.close();if(x.trigger)focus(x.trigger)}
function setRow(){
 if(!x.id.startsWith('episodio'))return
 const list=x.id.endsWith('P')?'centroP':'centro'
 const key=x.j||0
 d[list]??={}
 d[list][key]={ack:x.ack,owner:x.owner,done:x.done,events:x.events,note:x.note}
}
function eventLog(t,msg){x.events=[[t,msg],...(x.events||[])];setRow();paint()}
function handle(cmd){
 const [a,k,l]=cmd.split(':'),i=+k,v=x.v,p=plat()
 const redraw=()=>{const pos=q('.page').scrollTop;paint();q('.page').scrollTop=pos;focus(cmd)}
 const jump=(n)=>{x.step=n;paint();focus('')}
 const issue=(m,key)=>{toasts(m);q(`[data-k="${key}"]`)?.focus()}
 const sourceList=()=>[...frames].reverse().find(f=>f.id==='avisos')
 if(a==='retry')return next(x.id,0,{v:x.v},true)
 if(a==='go')return next(k,+l||0,{company:x.company==='Norte'||x.company==='Sur'?'Delta '+x.company:x.company,restricted:read()||x.s==='Permiso revocado'||x.s==='Sin permiso'})
 if(a==='menu')return menu()
 if(a==='close')return close()
 if(a==='back')return back()
 if(a==='context')return dialog('Vista de referencia',info('Esta sección pertenece a otro recorrido. La propuesta solo contiene las diferencias de Avisos.'))
 if(a==='tab'){x.tab=i;delete v.state;return redraw()}
 if(a==='filters')return filterBox()
 if(a==='apply'){delete x.temp;close();paint(true);return}
 if(a==='clear'){x.restricted=read();x.v={search:''};x.tab=0;x.i=0;x.s=by[x.id][6].split('|')[0];delete x.temp;return paint()}
 if(a==='sort'){x.rev=!x.rev;redraw();return toasts(x.rev?'Orden inverso':'Orden original')}
 if(a==='more'||a==='open')return openRow(i,a==='more')
 if(a==='visit'||a==='takeRow')return visit(i,a==='takeRow')
 if(a==='copy'||a==='reviewNotice')return next('crear',a==='copy'?0:3,{company:x.company,v:{title:x.data[i][0],person:a==='copy'?'':'Responsables de Norte'}})
 if(a==='pause')return request(x.i===4||d.paused?'Reanudar la regla':'Pausar la regla','La reanudación solo evalúa hechos nuevos.','Confirmar','pauseOk')
 if(a==='pauseOk'){d.paused=!(x.i===4||d.paused);x.i=0;paint(true);return toasts(d.paused?'Regla pausada':'Reanudada · Solo hechos nuevos')}
 if(a==='fromRecord')return next('crear',0,{company:x.company==='Norte'?'Delta Norte':x.company,v:{source:'Solicitud S-082'}})
 if(a==='step'||['dispatch','submit'].includes(a)){
 if(i>x.step||a!=='step'){
 if(!v.person)return jump(0),issue('Elegí al menos un destinatario interno.','person')
 if((x.step>0||i>1)&&(!v.title.trim()||!(v.lang==='English'?v.english??'review':v.body).trim()||!channels()))return jump(1),issue('Completá el contenido y elegí un canal.','title')
 if((i===3||a!=='step')&&v.timing!=='Ahora'&&!v.time)return jump(2),issue('Elegí fecha y hora.','time')
 }
 if(a==='step'){x.changed=false;return jump(i)}
 if(a==='submit')return request('Pedir aprobación','La versión queda en revisión. Todavía no se envía.','Pedir aprobación','sentReview')
 if(!x.approved||x.limit)return toasts('La revisión ya no es válida.')
 return request('Confirmar el envío',`${esc(v.title)} · ${when()} · ${channels()}. Se volverá a comprobar cada destinatario.`,v.timing==='Ahora'?'Enviar ahora':'Programar','dispatchOk')
 }
 if(['save','sentReview','dispatchOk'].includes(a)){
 const status=a==='save'?'Borrador':a==='sentReview'?'En revisión':v.timing==='Ahora'?'En curso':'Programado'
 d.notice={name:v.title,status,when:a==='dispatchOk'?when():'Hoy · 12:00',v:{...v}}
 if(a==='save'){x.saved=true;redraw();return toasts('Borrador guardado · Sin envío')}
 return next('seguir',0,{title:v.title,status,date:d.notice.when,ver:x.ver,v:{...v},company:x.company},true)
 }
 if(a==='human')return next('revision',0,{independent:true,title:x.title,v:{...v},company:x.company,ver:x.ver})
 if(a==='resumeNotice')return next('crear',6,{v:{...v},company:x.company,ver:x.ver},true)
 if(a==='cancelRest')return request('Cancelar pendientes','Se cancela solo el saldo disponible. Lo aceptado o incierto no se vuelve a enviar.','Cancelar pendientes','cancelOk')
 if(a==='cancelOk'){x.canceled=true;if(d.notice?.name===x.title)d.notice.status='Cancelado';paint();return toasts('Saldo cancelado')}
 if(a==='convert')return dialog('Usar como base',info('Solo se copia contenido autorizado. Sin audiencia, aprobación, historial ni reenvío.')+buttons(b('Crear plantilla','template','plain'),b('Crear borrador de regla','newRule','plain')))
 if(a==='template')return dialog('Plantilla nueva',info('Borrador de plantilla creado · Sin audiencia ni aprobación.','good')+kv([['Contenido',esc(x.title||titles[0])],['Referencia','PL-219']]))
 if(a==='newRule')return next('regla',0,{title:'Borrador · '+(x.title||titles[0])})
 if(a==='receipt')return dialog('Acuse de Lucía',kv([['Canal','Campana'],['Lectura','21 dic · 09:15'],['Acuse',x.i===3?'Pendiente':'21 dic · 09:20']]))
 if(a==='ruleTab'){
 if(i>=2&&(v.team==='Sin guardia'||(x.missing&&!v.team)))return jump(1),issue('Elegí una guardia vigente.','team')
 if(i>=2&&v.route===false&&v.mail===false)return jump(1),issue('Elegí un canal.','route')
 return jump(i)
 }
 if(a==='saveRule'){if(p)d.guard=x.title||'Servicio degradado';return toasts('Borrador v4 guardado · Inactivo')}
 if(a==='approvalRequest')return dialog('Aprobación solicitada',info('Borrador v4 · Pendiente de revisión independiente. No se activó la alerta.','good')+go('Ver revisión','revisionP','link'))
 if(a==='silence'){d.pref??={};d.pref[v.object||'S-082']=v.muted||'Solo correo';return toasts('Preferencia guardada para '+(v.object||'S-082'))}
 if(a==='resetSilent'){if(d.pref)delete d.pref[v.object||'S-082'];v.muted='Ningún canal';redraw();return toasts('Canales restablecidos')}
 if(a==='publish')return request('Revisar publicación','Plazo de 24 horas. '+(x.v.impact==='Incluir pendientes compatibles'||x.i&&x.v.impact==null?'Solo migra el saldo compatible. Los vencidos se revisan por separado.':'Los casos abiertos conservan su programación.')+' No se envían avisos al publicar.','Simular publicación','pubOk')
 if(a==='pubOk'){x.published=true;return paint()}
 if(a==='group')return dialog('Grupo A · Decisión aparte',info('Un caso quedaría vencido. Sin otra decisión se conserva v3 hasta el 21 dic a las 06:00 de Buenos Aires.')+field('choice','Decisión autorizada','Conservar horario',['Conservar horario','Solicitar adelanto separado'])+field('why','Motivo si pedís adelantar','','area'),action('Confirmar decisión','groupOk'))
 if(a==='groupOk'){if(v.choice==='Solicitar adelanto separado'&&!v.why?.trim())return issue('Escribí un motivo.','why');x.group=true;paint();return toasts('Grupo A · Decisión registrada')}
 if(a==='cut'||a==='resolveA'){x.group=false;x.i=a==='cut'?2:4;x.recalc=false;x.published=false;x.v.impact='Incluir pendientes compatibles';return paint()}
 if(a==='recalc'){x.recalc=true;paint();return toasts('Corte actualizado. Revisá el grupo antes de confirmar.')}
 if(a==='result')return dialog('Simulación',info('Sin envíos. Se conserva el comprobante de cada caso.','good'))
 if(a==='approve')return request('Aprobar versión','Confirmá la identidad y el alcance. Aprobar no activa ni envía.','Confirmar aprobación','approveOk',field('reason','Motivo','Revisión de alcance'))
 if(a==='approveOk'){if(!v.reason?.trim()&&v.reason!==undefined)return issue('Escribí un motivo.','reason');x.approved=true;if(x.independent){frames.pop();if(d.notice)d.notice.status='Aprobado'}return paint()}
 if(a==='reject')return dialog('Devolver',field('reason','Motivo','','area'),action('Confirmar devolución','rejectOk'))
 if(a==='rejectOk'){if(!v.reason?.trim())return issue('Escribí un motivo.','reason');close();if(x.independent){frames.pop();if(d.notice)d.notice.status='Borrador'}x.s='Revisión vencida';x.i=4;paint();return toasts('Devuelta para revisión')}
 if(a==='options')return dialog('Acciones de incidencia',b(x.owner==='Sin asignar'?'Asignar':'Reasignar','assign','item','users')+b('Ver evidencia','evidence','item','file-text')+b('Simular retiro de permiso','revoke','item','lock-keyhole'))
 if(a==='revoke'){frames.length=0;next(x.id,3,{restricted:true},true);focus('safe');return}
 if(a==='safe'){frames.length=0;if(x.id==='campana')return next('campana',1,{restricted:true},true);next(p?'centroP':'centro',0,{restricted:true,hiddenCase:true},true);focus('filters');return}
 if(a==='ack')return request('Acusar recibo','Confirma recepción de la revisión actual. La incidencia sigue abierta.','Acusar recibo','ackOk')
 if(a==='ackOk'){x.ack=true;return eventLog('Acuse acreditado','10:20 · v3')}
 if(a==='take')return request('Tomar incidencia','Quedarás a cargo de este episodio.','Tomar','takeOk')
 if(a==='takeOk'){x.owner=x.i===1?(p?'Sofía':'Eva'):(p?'Alicia Ríos':'Lucía Fernández');return eventLog('Asignación registrada',x.owner+' · '+(x.i===1?'Otra sesión tomó el caso':'Versión vigente'))}
 if(a==='assign')return dialog('Asignar responsable',field('assignee','Persona habilitada',p?'Alicia Ríos':'Lucía Fernández',p?['Alicia Ríos','Sofía']:['Lucía Fernández','Eva'])+field('why','Motivo','','area'),action('Confirmar asignación','assignOk'))
 if(a==='assignOk'){if(!v.why?.trim())return issue('Escribí un motivo.','why');x.owner=v.assignee||(p?'Alicia Ríos':'Lucía Fernández');return eventLog('Responsable actualizado',x.owner+' · '+esc(v.why))}
 if(a==='resolve')return request('Consultar resolución','Solo el origen puede resolver esta solicitud. Probá la llegada del cierre confirmado por su titular.','Simular respuesta del origen','resolveOk')
 if(a==='closeOp')return dialog('Cerrar incidencia operativa',field('why','Motivo de cierre','','area')+field('proof','Referencia de evidencia',''),action('Confirmar cierre','resolveOk'))
 if(a==='resolveOk'){if(p&&(!v.why?.trim()||!v.proof?.trim()))return issue('Completá el motivo y la evidencia.',v.why?'proof':'why');x.done=true;x.note=p?'Cierre operativo con evidencia':(x.org||'Formularios')+' confirmó la resolución';return eventLog(x.note,p?esc(v.proof)+' · '+esc(v.why):esc(x.title||'Solicitud S-082')+' · 10:32')}
 if(a==='past'||a==='evidence')return dialog(a==='past'?'Episodio 43 · Resuelto':'Evidencia de ejecución',kv([['Canal','Campana'],['Confirmación','10:16 · Aceptada'],['Destino',p?'Guardia vigente':'Responsable habilitado'],['Revisión','v3']])+info('La entrega no resuelve la incidencia.')+(!p?go('Abrir cronología','entrega','link'):''))
 if(a==='dismiss'){x.dismiss=true;redraw();return toasts('Banda descartada · Sin lectura ni acuse')}
 if(a==='seen'||a==='ackCopy'){x[a==='seen'?'seen':'acked']=true;redraw();return toasts(a==='seen'?'Lectura registrada':'Acuse registrado')}
 if(a==='copyDetail'){x.seen=true;paint();return dialog('Tu copia',kv([['Entrega','Campana'],['Lectura','Ahora'],['Acuse',x.acked?'Confirmado':'Pendiente']])+buttons(b('Acusar recibo','ackCopy','plain')))}
 if(a==='sourceInfo')return dialog('Recurso protegido',kv([['Origen',x.org],['Recurso',esc(x.title)]]))
 if(a==='formsAction')return dialog('Formularios · S-082',info('La decisión se conserva en el formulario. El aviso no la sustituye.')+b('Volver al formulario','close','plain'))
 if(a==='personalPref')return dialog('Preferencias',field('purpose','Finalidad','Seguimiento',['Seguimiento','Novedades'])+field('muted','Canal que querés silenciar','Solo correo',['Solo correo','Solo campana','Ningún canal'])+field('period','Duración','Hasta mañana',['Hasta mañana','Una semana','Hasta restablecer'])+info('Solo para el emisor actual. Los avisos obligatorios se conservan.'),action('Guardar','prefOk'))
 if(a==='prefOk'){x.pref=true;close();return paint()}
 if(a==='simulateDelete'){x.ran=true;paint();q('.simulation')?.focus();return}
 if(a==='locale'){x.i=i;return redraw()}
 if(a==='bulletin'){x.sent=true;return redraw()}
 if(a==='help')return dialog('Crear una alerta',steps([['Contá qué querés detectar','Por voz o por texto'],['Revisá coincidencias y exclusiones','Indicá cuándo y a quién avisar'],['Confirmá el borrador','La activación es una decisión aparte']]))
 if(a==='stopAI'){x.cancel=true;return paint()}
 if(a==='clarify'){x.clarified=true;return paint()}
 if(a==='simulate'||a==='askAI'||a==='makeAI'){if(v.intent!==undefined&&!v.intent.trim())return issue('Describí el aviso que querés crear.','intent');x.stage={simulate:1,askAI:2,makeAI:3}[a];if(a==='makeAI'){d.ref='AV-218';d.notice={name:'Solicitud S-082',status:'Borrador',when:'Hoy · 12:00',v:{body:v.intent||'Revisá la solicitud S-082 mañana.'}}}return paint()}
 if(a==='portal')return dialog('Revisar en la app',info('Verificación personal requerida. La propuesta se conserva sin guardar.','warn')+b('Continuar en el editor','openAI','plain'))
 if(a==='openAI')return next('crear',8,{ref:d.ref||(x.i===9?'AV-218':''),v:{body:v.intent||'Revisá la solicitud S-082 mañana.',receipt:v.receipt??true}})
 if(a==='reread'){x.reloaded=true;return redraw()}
}
R.addEventListener('click',e=>{const t=e.target.closest('[data-a]');if(!t)return
 if(!t.closest('dialog'))x.trigger=t.dataset.a
 handle(t.dataset.a);if(en)translate()
})
R.addEventListener('cancel',e=>{e.preventDefault();close()},true)
R.addEventListener('input',e=>{
 const t=e.target,k=t.dataset.k;if(!k)return
 x.v[k]=t.type==='checkbox'?t.checked:t.value
 if(k==='search'){q('#rows').innerHTML=rows();if(en)translate()}
 if(x.id==='crear'){x.approved=false;x.saved=false;x.ver=4}
 if(x.id==='ia'&&k!=='input'){const changed=x.stage>0;x.stage=0;x.reloaded=false;if(changed){const end=t.selectionStart;paint();const again=q(`[data-k=${k}]`);again?.focus();if(end!==null)again?.setSelectionRange(end,end)}}
})
R.addEventListener('change',e=>{
 const t=e.target,k=t.dataset.k;if(!k||t.closest('dialog'))return
 if(k==='scope'||k==='target'){x.v.person='';if(k==='scope')x.v.source='Sin recurso';x.changed=true;x.limit=false}
 if(k==='object'){vMuted();return}
 function vMuted(){x.v.muted=d.pref?.[t.value]||'Ningún canal';paint();q('[data-k=object]').focus()}
 if(k==='sim')x.sim=t.selectedIndex
 if(k==='input')return next('ia',t.selectedIndex,{},true)
 if(k==='impact'){x.published=false;x.i=t.selectedIndex;x.group=false}
 if(['available','method','origin','account','grace','notice','strategy','zone'].includes(k))x.ran=false
 if(['scope','target','lang','timing','sim','impact','template','available','method','origin','account','grace','notice','strategy','zone'].includes(k)){
 if(k==='template'&&t.selectedIndex)x.v.body='Revisá el trámite pendiente y confirmá la recepción.'
 paint();q(`[data-k="${k}"]`)?.focus()
 }
})
paint()

})();