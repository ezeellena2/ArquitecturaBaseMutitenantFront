// Lienzos de consulta. Los datos son ficticios y las operaciones son ilustrativas.
function mostrarAccesos() {
 const root=document.querySelector('#dc-root .viewport')
 if(!root||root.dataset.mode.includes('{'))return requestAnimationFrame(mostrarAccesos)
 const logos='',icons={
  "panel-left": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18\"/>",
  "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>",
  "menu": "<path d=\"M4 5h16\"/><path d=\"M4 12h16\"/><path d=\"M4 19h16\"/>",
  "arrow-down-a-z": "<path d=\"m3 16 4 4 4-4\"/><path d=\"M7 20V4\"/><path d=\"M20 8h-5\"/><path d=\"M15 10V6.5a2.5 2.5 0 0 1 5 0V10\"/><path d=\"M15 14h5l-5 6h5\"/>",
  "id-card": "<path d=\"M13 19a4 4 0 00-8 0\"/><path d=\"M16 10h2\"/><path d=\"M16 14h2\"/><circle cx=\"9\" cy=\"12\" r=\"3\"/><rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"2\"/>",
  "pencil": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/><path d=\"m15 5 4 4\"/>",
  "user-round-minus": "<path d=\"M2 21a8 8 0 0 1 13.292-6\"/><circle cx=\"10\" cy=\"8\" r=\"5\"/><path d=\"M22 19h-6\"/>",
  "power": "<path d=\"M12 2v10\"/><path d=\"M18.4 6.6a9 9 0 1 1-12.77.04\"/>",
  "send": "<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\"/><path d=\"m21.854 2.147-10.94 10.939\"/>",
  "hourglass": "<path d=\"M5 22h14\"/><path d=\"M5 2h14\"/><path d=\"M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22\"/><path d=\"M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2\"/>",
  "search": "<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>",
  "plus": "<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>",
  "sliders-horizontal": "<path d=\"M10 5H3\"/><path d=\"M12 19H3\"/><path d=\"M14 3v4\"/><path d=\"M16 17v4\"/><path d=\"M21 12h-9\"/><path d=\"M21 19h-5\"/><path d=\"M21 5h-7\"/><path d=\"M8 10v4\"/><path d=\"M8 12H3\"/>",
  "settings": "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
  "mail": "<path d=\"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7\"/><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/>",
  "calendar-days": "<path d=\"M8 2v3\"/><path d=\"M16 2v3\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M3 9h18\"/><path d=\"M8 13h.01\"/><path d=\"M12 13h.01\"/><path d=\"M16 13h.01\"/><path d=\"M8 17h.01\"/><path d=\"M12 17h.01\"/><path d=\"M16 17h.01\"/>",
  "contact-round": "<path d=\"M16 2v2\"/><path d=\"M17.915 21a6 6 0 10-12 0\"/><path d=\"M8 2v2\"/><circle cx=\"12\" cy=\"11\" r=\"4\"/><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/>",
  "house": "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>",
  "sparkles": "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>",
  "message-circle": "<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\"/>",
  "ellipsis": "<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>",
  "ellipsis-vertical": "<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"12\" cy=\"5\" r=\"1\"/><circle cx=\"12\" cy=\"19\" r=\"1\"/>",
  "x": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>",
  "circle-minus": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M8 12h8\"/>",
  "clock-3": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6h4\"/>",
  "circle-alert": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/><line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>",
  "building-2": "<path d=\"M10 12h4\"/><path d=\"M10 8h4\"/><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"/><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\"/><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\"/>",
  "shield-check": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>",
  "chevron-down": "<path d=\"m6 9 6 6 6-6\"/>",
  "bell": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>",
  "arrow-up": "<path d=\"m5 12 7-7 7 7\"/><path d=\"M12 19V5\"/>",
  "arrow-down-up": "<path d=\"m3 16 4 4 4-4\"/><path d=\"M7 20V4\"/><path d=\"m21 8-4-4-4 4\"/><path d=\"M17 4v16\"/>",
  "user-round": "<circle cx=\"12\" cy=\"8\" r=\"5\"/><path d=\"M20 21a8 8 0 0 0-16 0\"/>",
  "folders": "<path d=\"M20 5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2.5a1.5 1.5 0 0 1 1.2.6l.6.8a1.5 1.5 0 0 0 1.2.6z\"/><path d=\"M3 8.268a2 2 0 0 0-1 1.738V19a2 2 0 0 0 2 2h11a2 2 0 0 0 1.732-1\"/>",
  "log-out": "<path d=\"m16 17 5-5-5-5\"/><path d=\"M21 12H9\"/><path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/>",
  "building": "<path d=\"M12 10h.01\"/><path d=\"M12 14h.01\"/><path d=\"M12 6h.01\"/><path d=\"M16 10h.01\"/><path d=\"M16 14h.01\"/><path d=\"M16 6h.01\"/><path d=\"M8 10h.01\"/><path d=\"M8 14h.01\"/><path d=\"M8 6h.01\"/><path d=\"M9 22v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3\"/><rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"2\"/>",
  "check": "<path d=\"M20 6 9 17l-5-5\"/>",
  "ban": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M4.929 4.929 19.07 19.071\"/>",
  "key-round": "<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"/><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>",
  "lock-keyhole": "<circle cx=\"12\" cy=\"16\" r=\"1\"/><rect x=\"3\" y=\"10\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M7 10V7a5 5 0 0 1 10 0v3\"/>",
  "shield": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/>",
  "refresh-cw": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>",
  "briefcase-business": "<path d=\"M12 12h.01\"/><path d=\"M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2\"/><path d=\"M22 13a18.15 18.15 0 0 1-20 0\"/><rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"/>",
  "globe": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/><path d=\"M2 12h20\"/>",
  "landmark": "<path d=\"M10 18v-7\"/><path d=\"M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z\"/><path d=\"M14 18v-7\"/><path d=\"M18 18v-7\"/><path d=\"M3 22h18\"/><path d=\"M6 18v-7\"/>",
  "user-round-cog": "<path d=\"m14.305 19.53.923-.382\"/><path d=\"m15.228 16.852-.923-.383\"/><path d=\"m16.852 15.228-.383-.923\"/><path d=\"m16.852 20.772-.383.924\"/><path d=\"m19.148 15.228.383-.923\"/><path d=\"m19.53 21.696-.382-.924\"/><path d=\"M2 21a8 8 0 0 1 10.434-7.62\"/><path d=\"m20.772 16.852.924-.383\"/><path d=\"m20.772 19.148.924.383\"/><circle cx=\"10\" cy=\"8\" r=\"5\"/><circle cx=\"18\" cy=\"18\" r=\"3\"/>",
  "file-text": "<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>",
  "map-pin": "<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>",
  "folder-key": "<path d=\"M13 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v1.36\"/><path d=\"M19 12v6\"/><path d=\"M19 14h2\"/><circle cx=\"19\" cy=\"20\" r=\"2\"/>",
  "trash": "<path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\"/><path d=\"M3 6h18\"/><path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\"/>",
  "rotate-ccw": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>"
},avatars=[["#e1f2ef","#16675e"],["#e6ecff","#3d5697"],["#f2e9fb","#724097"],["#fbefda","#94651a"],["#e0f3f8","#21637b"],["#fce8ef","#98485f"]]
 const ids=["LC1-Roles","LC1-Cuentas","LC1-Operadores","LC1-Empresas","LC1-Miembros","LC1-RolesEmpresa","LC1-Organizaciones"]
 const views=[
  {
    "name": "Roles y permisos",
    "id": "V2A-Roles",
    "icon": "shield-check",
    "n": "7 roles",
    "sub": "4 de empresa",
    "cta": "Crear rol",
    "entity": "Rol",
    "column": "Alcance",
    "search": "Nombre o descripción",
    "filter": "Todos los alcances",
    "detail": "Detalle del rol",
    "rows": [
      {
        "name": "Recursos humanos",
        "icon": "shield-check",
        "color": 0,
        "second": "Organización",
        "short": "Organización",
        "title": "Recursos humanos · Organización",
        "stat": "Personalizado",
        "tone": "plain",
        "role": true,
        "facts": [
          [
            "building-2",
            "Alcance",
            "Toda la organización"
          ],
          [
            "users",
            "Usuarios",
            0
          ],
          [
            "shield-check",
            "Permisos",
            3
          ],
          [
            "file-text",
            "Descripción",
            "Administrar usuarios e invitaciones"
          ]
        ],
        "actions": [
          {
            "icon": "pencil",
            "title": "Editar rol",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": "",
        "limited": [
          {
            "icon": "shield-check",
            "title": "Ver permisos",
            "type": "read",
            "note": "",
            "target": 0
          }
        ]
      },
      {
        "name": "Dueño",
        "icon": "lock-keyhole",
        "color": 1,
        "second": "Organización",
        "short": "Organización",
        "title": "Dueño · Organización",
        "stat": "De sistema",
        "tone": "wait",
        "role": true,
        "facts": [
          [
            "building-2",
            "Alcance",
            "Toda la organización"
          ],
          [
            "users",
            "Usuarios",
            1
          ],
          [
            "shield-check",
            "Permisos",
            32
          ],
          [
            "file-text",
            "Descripción",
            "Administración de la organización"
          ]
        ],
        "actions": [
          {
            "icon": "shield-check",
            "title": "Ver permisos",
            "type": "read",
            "note": "",
            "target": 0
          }
        ],
        "info": "Los roles de sistema están protegidos.",
        "limited": null
      },
      {
        "name": "Auditor",
        "icon": "shield-check",
        "color": 0,
        "second": "Organización",
        "short": "Organización",
        "title": "Auditor · Organización",
        "stat": "Personalizado",
        "tone": "plain",
        "role": true,
        "facts": [
          [
            "building-2",
            "Alcance",
            "Toda la organización"
          ],
          [
            "users",
            "Usuarios",
            2
          ],
          [
            "shield-check",
            "Permisos",
            2
          ],
          [
            "file-text",
            "Descripción",
            "Consulta de usuarios y auditoría"
          ]
        ],
        "actions": [
          {
            "icon": "pencil",
            "title": "Editar rol",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja",
            "type": "risk",
            "note": "Asignado a 2 usuarios. Quitá las asignaciones primero.",
            "target": 0
          }
        ],
        "info": "",
        "limited": [
          {
            "icon": "shield-check",
            "title": "Ver permisos",
            "type": "read",
            "note": "",
            "target": 0
          }
        ]
      },
      {
        "name": "Administrador",
        "icon": "lock-keyhole",
        "color": 1,
        "second": "Cada empresa",
        "short": "Cada empresa",
        "title": "Administrador · Cada empresa",
        "stat": "De sistema",
        "tone": "wait",
        "role": true,
        "facts": [
          [
            "building-2",
            "Alcance",
            "Cada empresa"
          ],
          [
            "users",
            "Usuarios",
            2
          ],
          [
            "shield-check",
            "Permisos",
            2
          ],
          [
            "file-text",
            "Descripción",
            "Gestión de la empresa"
          ]
        ],
        "actions": [
          {
            "icon": "shield-check",
            "title": "Ver permisos",
            "type": "read",
            "note": "",
            "target": 0
          }
        ],
        "info": "Los roles de sistema están protegidos.",
        "limited": null
      },
      {
        "name": "Solo lectura",
        "icon": "shield-check",
        "color": 0,
        "second": "Delta S.A.",
        "short": "Delta S.A.",
        "title": "Solo lectura · Delta S.A.",
        "stat": "Personalizado",
        "tone": "plain",
        "role": true,
        "facts": [
          [
            "building-2",
            "Alcance",
            "Delta S.A."
          ],
          [
            "users",
            "Usuarios",
            4
          ],
          [
            "shield-check",
            "Permisos",
            1
          ],
          [
            "file-text",
            "Descripción",
            "Consulta de miembros"
          ]
        ],
        "actions": [
          {
            "icon": "pencil",
            "title": "Editar rol",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja",
            "type": "risk",
            "note": "Asignado a 4 usuarios. Quitá las asignaciones primero.",
            "target": 0
          }
        ],
        "info": "",
        "limited": [
          {
            "icon": "shield-check",
            "title": "Ver permisos",
            "type": "read",
            "note": "",
            "target": 0
          }
        ]
      },
      {
        "name": "Solo lectura",
        "icon": "shield-check",
        "color": 0,
        "second": "Delta Sur S.R.L.",
        "short": "Delta Sur S.R.L.",
        "title": "Solo lectura · Delta Sur S.R.L.",
        "stat": "Personalizado",
        "tone": "plain",
        "role": true,
        "facts": [
          [
            "building-2",
            "Alcance",
            "Delta Sur S.R.L."
          ],
          [
            "users",
            "Usuarios",
            1
          ],
          [
            "shield-check",
            "Permisos",
            1
          ],
          [
            "file-text",
            "Descripción",
            "Consulta de miembros"
          ]
        ],
        "actions": [
          {
            "icon": "pencil",
            "title": "Editar rol",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja",
            "type": "risk",
            "note": "Asignado a 1 usuarios. Quitá las asignaciones primero.",
            "target": 0
          }
        ],
        "info": "",
        "limited": [
          {
            "icon": "shield-check",
            "title": "Ver permisos",
            "type": "read",
            "note": "",
            "target": 0
          }
        ]
      },
      {
        "name": "Solo lectura",
        "icon": "shield-check",
        "color": 0,
        "second": "Delta Norte S.A.",
        "short": "Delta Norte S.A.",
        "title": "Solo lectura · Delta Norte S.A.",
        "stat": "Personalizado",
        "tone": "plain",
        "role": true,
        "facts": [
          [
            "building-2",
            "Alcance",
            "Delta Norte S.A."
          ],
          [
            "users",
            "Usuarios",
            0
          ],
          [
            "shield-check",
            "Permisos",
            1
          ],
          [
            "file-text",
            "Descripción",
            "Consulta de miembros"
          ]
        ],
        "actions": [
          {
            "icon": "pencil",
            "title": "Editar rol",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": "",
        "limited": [
          {
            "icon": "shield-check",
            "title": "Ver permisos",
            "type": "read",
            "note": "",
            "target": 0
          }
        ]
      }
    ],
    "focus": 0,
    "criterion": "Rol y alcance",
    "why": "El alcance distingue a los tres roles Solo lectura. La ficha muestra descripción, usuarios y permisos. Probá Auditor para ver por qué la baja está bloqueada.",
    "partial": "Solo puede consultar permisos. Los roles del sistema siguen protegidos.",
    "index": 0,
    "platform": false,
    "company": false
  },
  {
    "name": "Cuentas",
    "id": "V2A-Cuentas",
    "icon": "users",
    "n": "10 cuentas",
    "sub": "2 suspendidas",
    "cta": "Invitar operador",
    "entity": "Cuenta",
    "column": "Perfil",
    "search": "Nombre, correo o teléfono",
    "filter": "Todos los tipos",
    "detail": "Detalle de la cuenta",
    "rows": [
      {
        "name": "Laura Díaz",
        "second": "Operador",
        "short": "Operador",
        "color": 0,
        "stat": "Activa",
        "label": "Activa",
        "tone": "warn",
        "facts": [
          [
            "mail",
            "Correo",
            "laura.diaz@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Operador"
          ],
          [
            "clock-3",
            "Último ingreso",
            "15/12/2026 · 15:30"
          ],
          [
            "shield-check",
            "Permisos",
            "Individuales"
          ]
        ],
        "actions": [
          {
            "icon": "shield-check",
            "title": "Cambiar permisos",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "key-round",
            "title": "Restablecer el autenticador",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "log-out",
            "title": "Cerrar sus sesiones",
            "type": "caution",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Suspender",
            "type": "risk",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round-minus",
            "title": "Quitar operador",
            "type": "risk",
            "note": "",
            "target": 0
          },
          {
            "icon": "trash",
            "title": "Borrar la cuenta",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "shield-check",
            "title": "Cambiar permisos",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "key-round",
            "title": "Restablecer el autenticador",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round-minus",
            "title": "Quitar operador",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": "",
        "op": true,
        "inv": false,
        "self": false
      },
      {
        "name": "Lucía Fernández",
        "second": "Personal + 2 org.",
        "short": "",
        "color": 1,
        "stat": "Activa",
        "label": "Activa",
        "tone": "warn",
        "facts": [
          [
            "mail",
            "Correo",
            "lucia.fernandez@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Personal + 2 org."
          ],
          [
            "clock-3",
            "Último ingreso",
            "15/12/2026 · 09:50"
          ],
          [
            "building-2",
            "Organizaciones",
            "2"
          ]
        ],
        "actions": [
          {
            "icon": "log-out",
            "title": "Cerrar sus sesiones",
            "type": "caution",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Suspender",
            "type": "risk",
            "note": "",
            "target": 0
          },
          {
            "icon": "trash",
            "title": "Borrar la cuenta",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [],
        "info": "",
        "op": false,
        "inv": false,
        "self": false
      },
      {
        "name": "Martín Sosa",
        "second": "Operador",
        "short": "Operador",
        "color": 2,
        "stat": "Activa",
        "label": "Activa",
        "tone": "warn",
        "facts": [
          [
            "mail",
            "Correo",
            "martin.sosa@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Operador"
          ],
          [
            "clock-3",
            "Último ingreso",
            "14/12/2026 · 10:05"
          ],
          [
            "shield-check",
            "Permisos",
            "Individuales"
          ]
        ],
        "actions": [],
        "limited": [],
        "info": "Es tu cuenta. No podés modificar tu propio acceso.",
        "op": true,
        "inv": false,
        "self": true
      },
      {
        "name": "Beto Ramírez",
        "second": "Personal + 1 org.",
        "short": "",
        "color": 3,
        "stat": "Activa",
        "label": "Activa",
        "tone": "warn",
        "facts": [
          [
            "mail",
            "Correo",
            "beto.ramirez@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Personal + 1 org."
          ],
          [
            "clock-3",
            "Último ingreso",
            "13/12/2026 · 18:20"
          ],
          [
            "building-2",
            "Organizaciones",
            "1"
          ]
        ],
        "actions": [
          {
            "icon": "log-out",
            "title": "Cerrar sus sesiones",
            "type": "caution",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Suspender",
            "type": "risk",
            "note": "",
            "target": 0
          },
          {
            "icon": "trash",
            "title": "Borrar la cuenta",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [],
        "info": "",
        "op": false,
        "inv": false,
        "self": false
      },
      {
        "name": "Ana Gómez",
        "second": "Personal",
        "short": "",
        "color": 4,
        "stat": "Suspendida",
        "label": "Suspendida",
        "tone": "warn",
        "facts": [
          [
            "mail",
            "Correo",
            "ana.gomez@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Personal"
          ],
          [
            "clock-3",
            "Último ingreso",
            "12/12/2026 · 11:20"
          ],
          [
            "building-2",
            "Organizaciones",
            "0"
          ]
        ],
        "actions": [
          {
            "icon": "log-out",
            "title": "Cerrar sus sesiones",
            "type": "caution",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Reactivar",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "trash",
            "title": "Borrar la cuenta",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [],
        "info": "",
        "op": false,
        "inv": false,
        "self": false
      },
      {
        "name": "Mariana López",
        "second": "Personal",
        "short": "",
        "color": 5,
        "stat": "Activa",
        "label": "Activa",
        "tone": "warn",
        "facts": [
          [
            "mail",
            "Correo",
            "mariana.lopez@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Personal"
          ],
          [
            "clock-3",
            "Último ingreso",
            "12/12/2026 · 02:45"
          ],
          [
            "building-2",
            "Organizaciones",
            "0"
          ]
        ],
        "actions": [
          {
            "icon": "log-out",
            "title": "Cerrar sus sesiones",
            "type": "caution",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Suspender",
            "type": "risk",
            "note": "",
            "target": 0
          },
          {
            "icon": "trash",
            "title": "Borrar la cuenta",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [],
        "info": "",
        "op": false,
        "inv": false,
        "self": false
      },
      {
        "name": "Pablo Ortiz",
        "second": "Personal",
        "short": "",
        "color": 0,
        "stat": "Necesita recuperación",
        "label": "Recuperación",
        "tone": "warn",
        "facts": [
          [
            "mail",
            "Correo",
            "pablo.ortiz@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Personal"
          ],
          [
            "clock-3",
            "Último ingreso",
            "10/12/2026 · 16:00"
          ],
          [
            "building-2",
            "Organizaciones",
            "0"
          ]
        ],
        "actions": [
          {
            "icon": "log-out",
            "title": "Cerrar sus sesiones",
            "type": "caution",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Suspender",
            "type": "risk",
            "note": "",
            "target": 0
          },
          {
            "icon": "trash",
            "title": "Borrar la cuenta",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [],
        "info": "",
        "op": false,
        "inv": false,
        "self": false
      },
      {
        "name": "Diego Ríos",
        "second": "Personal + 1 org.",
        "short": "",
        "color": 1,
        "stat": "Por borrar",
        "label": "Por borrar",
        "tone": "dim",
        "facts": [
          [
            "mail",
            "Correo",
            "diego.rios@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Personal + 1 org."
          ],
          [
            "clock-3",
            "Último ingreso",
            "09/12/2026 · 08:15"
          ],
          [
            "building-2",
            "Organizaciones",
            "1"
          ]
        ],
        "actions": [],
        "limited": [],
        "info": "La cuenta tiene una baja programada.",
        "op": false,
        "inv": false,
        "self": false
      },
      {
        "name": "Julieta Molina",
        "second": "Operador",
        "short": "Operador",
        "color": 2,
        "stat": "Invitación pendiente",
        "label": "Invitación",
        "tone": "wait",
        "facts": [
          [
            "mail",
            "Correo",
            "julieta.molina@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Operador"
          ],
          [
            "send",
            "Entrega",
            "En cola"
          ],
          [
            "calendar-days",
            "Vence",
            "22/12/2026"
          ]
        ],
        "actions": [
          {
            "icon": "send",
            "title": "Reenviar invitación",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "x",
            "title": "Revocar invitación",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "send",
            "title": "Reenviar invitación",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "x",
            "title": "Revocar invitación",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": "La entrega del correo no confirma la aceptación.",
        "op": true,
        "inv": true,
        "self": false
      },
      {
        "name": "Pedro Muñoz",
        "second": "Operador",
        "short": "Operador",
        "color": 3,
        "stat": "Suspendida",
        "label": "Suspendida",
        "tone": "warn",
        "facts": [
          [
            "mail",
            "Correo",
            "pedro.munoz@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Operador"
          ],
          [
            "clock-3",
            "Último ingreso",
            "07/12/2026 · 13:19"
          ],
          [
            "shield-check",
            "Permisos",
            "Individuales"
          ]
        ],
        "actions": [
          {
            "icon": "shield-check",
            "title": "Cambiar permisos",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "key-round",
            "title": "Restablecer el autenticador",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "log-out",
            "title": "Cerrar sus sesiones",
            "type": "caution",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Reactivar",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round-minus",
            "title": "Quitar operador",
            "type": "risk",
            "note": "",
            "target": 0
          },
          {
            "icon": "trash",
            "title": "Borrar la cuenta",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "shield-check",
            "title": "Cambiar permisos",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "key-round",
            "title": "Restablecer el autenticador",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round-minus",
            "title": "Quitar operador",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": "",
        "op": true,
        "inv": false,
        "self": false
      }
    ],
    "focus": 1,
    "criterion": "Persona y perfil",
    "why": "Las cuentas de operador se distinguen de las personales. El estado de excepción se escribe. Abrí a Lucía, Ana o Diego para contrastar gestión, suspensión y baja pendiente.",
    "partial": "Solo administra operadores y sus invitaciones. Sin gestión de cuentas personales.",
    "index": 1,
    "platform": true,
    "company": false
  },
  {
    "name": "Operadores",
    "id": "V2A-Operadores",
    "icon": "shield-check",
    "n": "4 operadores",
    "sub": "1 invitación pendiente",
    "cta": "Invitar operador",
    "entity": "Operador",
    "column": "Último ingreso",
    "search": "Nombre, correo o teléfono",
    "filter": "Operadores",
    "detail": "Detalle del operador",
    "rows": [
      {
        "name": "Laura Díaz",
        "second": "15/12/2026 · 15:30",
        "short": "",
        "color": 0,
        "stat": "Activa",
        "label": "Activa",
        "tone": "warn",
        "facts": [
          [
            "mail",
            "Correo",
            "laura.diaz@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Operador"
          ],
          [
            "clock-3",
            "Último ingreso",
            "15/12/2026 · 15:30"
          ],
          [
            "shield-check",
            "Permisos",
            "Individuales"
          ]
        ],
        "actions": [
          {
            "icon": "shield-check",
            "title": "Cambiar permisos",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "key-round",
            "title": "Restablecer el autenticador",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "log-out",
            "title": "Cerrar sus sesiones",
            "type": "caution",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Suspender",
            "type": "risk",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round-minus",
            "title": "Quitar operador",
            "type": "risk",
            "note": "",
            "target": 0
          },
          {
            "icon": "trash",
            "title": "Borrar la cuenta",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "shield-check",
            "title": "Cambiar permisos",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "key-round",
            "title": "Restablecer el autenticador",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round-minus",
            "title": "Quitar operador",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": "",
        "op": true,
        "inv": false,
        "self": false
      },
      {
        "name": "Martín Sosa",
        "second": "14/12/2026 · 10:05",
        "short": "Vos",
        "color": 2,
        "stat": "Activa",
        "label": "Activa",
        "tone": "warn",
        "facts": [
          [
            "mail",
            "Correo",
            "martin.sosa@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Operador"
          ],
          [
            "clock-3",
            "Último ingreso",
            "14/12/2026 · 10:05"
          ],
          [
            "shield-check",
            "Permisos",
            "Individuales"
          ]
        ],
        "actions": [],
        "limited": [],
        "info": "Es tu cuenta. No podés modificar tu propio acceso.",
        "op": true,
        "inv": false,
        "self": true
      },
      {
        "name": "Julieta Molina",
        "second": "Sin ingresos",
        "short": "",
        "color": 2,
        "stat": "Invitación pendiente",
        "label": "Invitación",
        "tone": "wait",
        "facts": [
          [
            "mail",
            "Correo",
            "julieta.molina@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Operador"
          ],
          [
            "send",
            "Entrega",
            "En cola"
          ],
          [
            "calendar-days",
            "Vence",
            "22/12/2026"
          ]
        ],
        "actions": [
          {
            "icon": "send",
            "title": "Reenviar invitación",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "x",
            "title": "Revocar invitación",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "send",
            "title": "Reenviar invitación",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "x",
            "title": "Revocar invitación",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": "La entrega del correo no confirma la aceptación.",
        "op": true,
        "inv": true,
        "self": false
      },
      {
        "name": "Pedro Muñoz",
        "second": "07/12/2026 · 13:19",
        "short": "",
        "color": 3,
        "stat": "Suspendida",
        "label": "Suspendida",
        "tone": "warn",
        "facts": [
          [
            "mail",
            "Correo",
            "pedro.munoz@ejemplo.com"
          ],
          [
            "user-round",
            "Perfil",
            "Operador"
          ],
          [
            "clock-3",
            "Último ingreso",
            "07/12/2026 · 13:19"
          ],
          [
            "shield-check",
            "Permisos",
            "Individuales"
          ]
        ],
        "actions": [
          {
            "icon": "shield-check",
            "title": "Cambiar permisos",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "key-round",
            "title": "Restablecer el autenticador",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "log-out",
            "title": "Cerrar sus sesiones",
            "type": "caution",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Reactivar",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round-minus",
            "title": "Quitar operador",
            "type": "risk",
            "note": "",
            "target": 0
          },
          {
            "icon": "trash",
            "title": "Borrar la cuenta",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "shield-check",
            "title": "Cambiar permisos",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "key-round",
            "title": "Restablecer el autenticador",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round-minus",
            "title": "Quitar operador",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": "",
        "op": true,
        "inv": false,
        "self": false
      }
    ],
    "focus": 0,
    "criterion": "Filtro de Cuentas",
    "why": "Compará a Laura con Martín, que es la cuenta en uso, y con la invitación de Julieta. Los permisos se asignan de manera individual. Quitar el operador y borrar la cuenta son acciones diferentes.",
    "partial": "Solo administra operadores. Se ocultan la suspensión, la baja de la cuenta y el cierre de sesiones.",
    "index": 2,
    "platform": true,
    "company": false
  },
  {
    "name": "Empresas",
    "id": "V2B-Empresas",
    "icon": "building-2",
    "n": "4 empresas",
    "sub": "3 activas",
    "cta": "Crear empresa",
    "entity": "Empresa",
    "column": "CUIT",
    "search": "Nombre o CUIT",
    "filter": "Todos los estados",
    "detail": "Detalle de la empresa",
    "rows": [
      {
        "name": "Delta S.A.",
        "second": "30-71234567-1",
        "short": "",
        "icon": "building-2",
        "color": 0,
        "stat": "Activa",
        "tone": "dim",
        "facts": [
          [
            "building-2",
            "Organización",
            "Grupo Delta"
          ],
          [
            "id-card",
            "CUIT",
            "30-71234567-1"
          ],
          [
            "map-pin",
            "Zona horaria",
            "Buenos Aires (GMT−3)"
          ],
          [
            "users",
            "Miembros",
            7
          ]
        ],
        "actions": [
          {
            "icon": "users",
            "title": "Ver miembros",
            "type": "nav",
            "note": "",
            "target": 5
          },
          {
            "icon": "shield-check",
            "title": "Ver roles de la empresa",
            "type": "nav",
            "note": "",
            "target": 6
          },
          {
            "icon": "pencil",
            "title": "Editar empresa",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "users",
            "title": "Ver miembros",
            "type": "nav",
            "note": "",
            "target": 5
          }
        ]
      },
      {
        "name": "Delta Sur S.R.L.",
        "second": "30-71555444-1",
        "short": "",
        "icon": "building-2",
        "color": 1,
        "stat": "Activa",
        "tone": "dim",
        "facts": [
          [
            "building-2",
            "Organización",
            "Grupo Delta"
          ],
          [
            "id-card",
            "CUIT",
            "30-71555444-1"
          ],
          [
            "map-pin",
            "Zona horaria",
            "Córdoba (GMT−3)"
          ],
          [
            "users",
            "Miembros",
            4
          ]
        ],
        "actions": [
          {
            "icon": "users",
            "title": "Ver miembros",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "shield-check",
            "title": "Ver roles de la empresa",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "pencil",
            "title": "Editar empresa",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": []
      },
      {
        "name": "Delta Norte S.A.",
        "second": "Sin informar",
        "short": "",
        "icon": "building-2",
        "color": 2,
        "stat": "Activa",
        "tone": "dim",
        "facts": [
          [
            "building-2",
            "Organización",
            "Grupo Delta"
          ],
          [
            "id-card",
            "CUIT",
            "Sin informar"
          ],
          [
            "map-pin",
            "Zona horaria",
            "Buenos Aires (GMT−3)"
          ],
          [
            "users",
            "Miembros",
            2
          ]
        ],
        "actions": [
          {
            "icon": "users",
            "title": "Ver miembros",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "shield-check",
            "title": "Ver roles de la empresa",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "pencil",
            "title": "Editar empresa",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": []
      },
      {
        "name": "Delta Centro S.A.",
        "second": "Sin informar",
        "short": "",
        "icon": "building-2",
        "color": 3,
        "stat": "De baja",
        "tone": "dim",
        "facts": [
          [
            "building-2",
            "Organización",
            "Grupo Delta"
          ],
          [
            "id-card",
            "CUIT",
            "Sin informar"
          ],
          [
            "map-pin",
            "Zona horaria",
            "Buenos Aires (GMT−3)"
          ],
          [
            "users",
            "Miembros",
            1
          ]
        ],
        "actions": [
          {
            "icon": "users",
            "title": "Ver miembros",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "shield-check",
            "title": "Ver roles de la empresa",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "pencil",
            "title": "Editar empresa",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Reactivar",
            "type": "",
            "note": "",
            "target": 0
          }
        ],
        "limited": []
      }
    ],
    "focus": 0,
    "criterion": "Empresa y estado",
    "why": "El CUIT queda en una columna en escritorio y en el detalle móvil. Desde Delta S.A. se puede pasar a Miembros o a Roles. Delta Centro muestra la reactivación.",
    "partial": "Puede consultar miembros de Delta S.A. sin editar empresas ni administrar roles.",
    "index": 3,
    "platform": false,
    "company": false
  },
  {
    "name": "Miembros",
    "id": "V2B-Miembros",
    "icon": "users",
    "n": "7 miembros",
    "sub": "1 invitación pendiente",
    "cta": "Agregar miembro",
    "entity": "Miembro",
    "column": "Rol en la empresa",
    "search": "Nombre o correo",
    "filter": "Todos los roles",
    "detail": "Detalle del miembro",
    "rows": [
      {
        "name": "Lucía Fernández",
        "second": "Administrador",
        "short": "Administrador",
        "stat": "Activo",
        "label": "Activo",
        "tone": "warn",
        "color": 1,
        "facts": [
          [
            "building-2",
            "Empresa",
            "Delta S.A."
          ],
          [
            "mail",
            "Correo",
            "lucia.fernandez@ejemplo.com"
          ],
          [
            "shield-check",
            "Rol en la empresa",
            "Administrador"
          ]
        ],
        "actions": [
          {
            "icon": "shield-check",
            "title": "Cambiar roles",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round",
            "title": "Ver usuario",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja en la empresa",
            "type": "risk",
            "note": "Debe quedar al menos un administrador activo.",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "shield-check",
            "title": "Cambiar roles",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja en la empresa",
            "type": "risk",
            "note": "Debe quedar al menos un administrador activo.",
            "target": 0
          }
        ],
        "info": "Es la única administradora activa de Delta S.A."
      },
      {
        "name": "Tomás Acosta",
        "second": "Solo lectura",
        "short": "",
        "stat": "Activo",
        "label": "Activo",
        "tone": "warn",
        "color": 0,
        "facts": [
          [
            "building-2",
            "Empresa",
            "Delta S.A."
          ],
          [
            "mail",
            "Correo",
            "tomas.acosta@ejemplo.com"
          ],
          [
            "shield-check",
            "Rol en la empresa",
            "Solo lectura"
          ]
        ],
        "actions": [
          {
            "icon": "shield-check",
            "title": "Cambiar roles",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round",
            "title": "Ver usuario",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja en la empresa",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "shield-check",
            "title": "Cambiar roles",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja en la empresa",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": ""
      },
      {
        "name": "Diego Ríos",
        "second": "Solo lectura",
        "short": "",
        "stat": "Por borrar",
        "label": "Por borrar",
        "tone": "warn",
        "color": 3,
        "facts": [
          [
            "building-2",
            "Empresa",
            "Delta S.A."
          ],
          [
            "mail",
            "Correo",
            "diego.rios@ejemplo.com"
          ],
          [
            "shield-check",
            "Rol en la empresa",
            "Solo lectura"
          ]
        ],
        "actions": [
          {
            "icon": "user-round",
            "title": "Ver usuario",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja en la empresa",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "power",
            "title": "Dar de baja en la empresa",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": "La baja de la cuenta está pendiente."
      },
      {
        "name": "Paula Méndez",
        "second": "Solo lectura",
        "short": "",
        "stat": "Activo",
        "label": "Activo",
        "tone": "warn",
        "color": 4,
        "facts": [
          [
            "building-2",
            "Empresa",
            "Delta S.A."
          ],
          [
            "mail",
            "Correo",
            "paula.mendez@ejemplo.com"
          ],
          [
            "shield-check",
            "Rol en la empresa",
            "Solo lectura"
          ]
        ],
        "actions": [
          {
            "icon": "shield-check",
            "title": "Cambiar roles",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round",
            "title": "Ver usuario",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja en la empresa",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "shield-check",
            "title": "Cambiar roles",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja en la empresa",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": ""
      },
      {
        "name": "Martín Paz",
        "second": "Solo lectura",
        "short": "",
        "stat": "Activo",
        "label": "Activo",
        "tone": "warn",
        "color": 5,
        "facts": [
          [
            "building-2",
            "Empresa",
            "Delta S.A."
          ],
          [
            "mail",
            "Correo",
            "martin.paz@ejemplo.com"
          ],
          [
            "shield-check",
            "Rol en la empresa",
            "Solo lectura"
          ]
        ],
        "actions": [
          {
            "icon": "shield-check",
            "title": "Cambiar roles",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "user-round",
            "title": "Ver usuario",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja en la empresa",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "shield-check",
            "title": "Cambiar roles",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Dar de baja en la empresa",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": ""
      },
      {
        "name": "Sofía Herrera",
        "second": "Sin asignar",
        "short": "",
        "stat": "Invitación pendiente",
        "label": "Invitación",
        "tone": "wait",
        "color": 2,
        "facts": [
          [
            "building-2",
            "Empresa",
            "Delta S.A."
          ],
          [
            "mail",
            "Correo",
            "sofia.herrera@ejemplo.com"
          ],
          [
            "shield-check",
            "Rol en la empresa",
            "Sin asignar"
          ],
          [
            "send",
            "Entrega",
            "Sin confirmar"
          ],
          [
            "calendar-days",
            "Vence",
            "20/12/2026"
          ]
        ],
        "actions": [
          {
            "icon": "send",
            "title": "Reenviar invitación",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "x",
            "title": "Revocar invitación",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "send",
            "title": "Reenviar invitación",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "x",
            "title": "Revocar invitación",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "info": "El envío todavía no tiene confirmación."
      },
      {
        "name": "Marcos Giménez",
        "second": "Sin roles",
        "short": "",
        "stat": "De baja",
        "label": "De baja",
        "tone": "dim",
        "color": 0,
        "facts": [
          [
            "building-2",
            "Empresa",
            "Delta S.A."
          ],
          [
            "mail",
            "Correo",
            "marcos.gimenez@ejemplo.com"
          ],
          [
            "shield-check",
            "Rol en la empresa",
            "Sin roles"
          ]
        ],
        "actions": [
          {
            "icon": "user-round",
            "title": "Ver usuario",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Reactivar",
            "type": "",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "power",
            "title": "Reactivar",
            "type": "",
            "note": "",
            "target": 0
          }
        ],
        "info": ""
      }
    ],
    "focus": 1,
    "criterion": "Vínculo en Delta S.A.",
    "why": "El rol se ve en la ficha móvil. La última administradora queda identificada. La baja afecta a la empresa. La invitación de Sofía permite reenvío o revocación.",
    "partial": "Administra solo los vínculos de esta empresa. Sin acceso a la ficha de Usuarios de Organización.",
    "index": 4,
    "platform": false,
    "company": true
  },
  {
    "name": "Roles de empresa",
    "id": "V2B-Roles",
    "icon": "shield-check",
    "n": "1 rol propio",
    "sub": "4 usuarios asignados",
    "cta": "Crear rol",
    "entity": "Rol",
    "column": "Asignaciones",
    "search": "",
    "filter": null,
    "detail": "Detalle del rol",
    "rows": [
      {
        "name": "Solo lectura",
        "icon": "shield-check",
        "color": 0,
        "second": "4 usuarios",
        "short": "4 usuarios",
        "title": "Solo lectura · Delta S.A.",
        "stat": "Personalizado",
        "tone": "plain",
        "role": true,
        "facts": [
          [
            "building-2",
            "Alcance",
            "Delta S.A."
          ],
          [
            "users",
            "Usuarios",
            4
          ],
          [
            "shield-check",
            "Permisos",
            1
          ],
          [
            "file-text",
            "Descripción",
            "Consulta de miembros"
          ]
        ],
        "actions": [
          {
            "icon": "pencil",
            "title": "Editar rol",
            "type": "",
            "note": "",
            "target": 0
          }
        ],
        "info": "Este rol solo tiene efecto en Delta S.A.",
        "limited": []
      }
    ],
    "focus": 0,
    "criterion": "Solo roles propios",
    "why": "La empresa se identifica antes de la lista. No se mezclan los roles globales ni se simulan filas para llenar espacio. El acceso de edición conserva el alcance de Delta S.A.",
    "partial": "Puede consultar el rol, sin edición ni alta.",
    "index": 5,
    "platform": false,
    "company": true
  },
  {
    "name": "Organizaciones",
    "id": "V2B-Organizaciones",
    "icon": "landmark",
    "n": "7 organizaciones",
    "sub": "2 por aprobar",
    "cta": "Crear organización",
    "entity": "Organización",
    "column": "Responsable",
    "search": "Nombre o correo",
    "filter": "Todos los estados",
    "detail": "Detalle de la organización",
    "rows": [
      {
        "name": "Grupo Delta",
        "second": "Lucía Fernández",
        "short": "",
        "stat": "Activa",
        "label": "Activa",
        "tone": "warn",
        "color": 0,
        "icon": "landmark",
        "facts": [
          [
            "user-round",
            "Responsable",
            "Lucía Fernández"
          ],
          [
            "calendar-days",
            "Alta",
            "12/09/2026"
          ],
          [
            "building-2",
            "Empresas",
            4
          ],
          [
            "users",
            "Miembros",
            11
          ]
        ],
        "actions": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Suspender",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          }
        ],
        "info": ""
      },
      {
        "name": "Gamma S.A.",
        "second": "Julio Pérez",
        "short": "",
        "stat": "Espera aprobación",
        "label": "Por aprobar",
        "tone": "warn",
        "color": 1,
        "icon": "landmark",
        "facts": [
          [
            "user-round",
            "Responsable",
            "Julio Pérez"
          ],
          [
            "calendar-days",
            "Alta",
            "15/12/2026"
          ],
          [
            "building-2",
            "Empresas",
            1
          ],
          [
            "users",
            "Miembros",
            1
          ]
        ],
        "actions": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "check",
            "title": "Aprobar",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "x",
            "title": "Rechazar",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          }
        ],
        "info": ""
      },
      {
        "name": "Epsilon S.R.L.",
        "second": "Morena Paz",
        "short": "",
        "stat": "Espera aprobación",
        "label": "Por aprobar",
        "tone": "warn",
        "color": 2,
        "icon": "landmark",
        "facts": [
          [
            "user-round",
            "Responsable",
            "Morena Paz"
          ],
          [
            "calendar-days",
            "Alta",
            "14/12/2026"
          ],
          [
            "building-2",
            "Empresas",
            1
          ],
          [
            "users",
            "Miembros",
            1
          ]
        ],
        "actions": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "check",
            "title": "Aprobar",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "x",
            "title": "Rechazar",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          }
        ],
        "info": ""
      },
      {
        "name": "Omega S.A.",
        "second": "gerencia@omega.example",
        "short": "",
        "stat": "Activa",
        "label": "Activa",
        "tone": "warn",
        "color": 3,
        "icon": "landmark",
        "facts": [
          [
            "user-round",
            "Contacto pendiente",
            "gerencia@omega.example"
          ],
          [
            "calendar-days",
            "Alta",
            "02/12/2026"
          ],
          [
            "building-2",
            "Empresas",
            1
          ],
          [
            "users",
            "Miembros",
            1
          ]
        ],
        "actions": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Suspender",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          }
        ],
        "info": ""
      },
      {
        "name": "Beta S.R.L.",
        "second": "Beto Ramírez",
        "short": "",
        "stat": "Suspendida",
        "label": "Suspendida",
        "tone": "warn",
        "color": 4,
        "icon": "landmark",
        "facts": [
          [
            "user-round",
            "Responsable",
            "Beto Ramírez"
          ],
          [
            "calendar-days",
            "Alta",
            "15/10/2026"
          ],
          [
            "building-2",
            "Empresas",
            1
          ],
          [
            "users",
            "Miembros",
            6
          ]
        ],
        "actions": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "power",
            "title": "Reactivar",
            "type": "",
            "note": "",
            "target": 0
          },
          {
            "icon": "trash",
            "title": "Cerrar organización",
            "type": "risk",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          }
        ],
        "info": ""
      },
      {
        "name": "Sigma S.A.",
        "second": "Rosa Luna",
        "short": "",
        "stat": "Falló el alta",
        "label": "Falló el alta",
        "tone": "warn",
        "color": 5,
        "icon": "landmark",
        "facts": [
          [
            "user-round",
            "Responsable",
            "Rosa Luna"
          ],
          [
            "calendar-days",
            "Alta",
            "15/12/2026"
          ],
          [
            "building-2",
            "Empresas",
            0
          ],
          [
            "users",
            "Miembros",
            0
          ]
        ],
        "actions": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          },
          {
            "icon": "refresh-cw",
            "title": "Reintentar el alta",
            "type": "",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          }
        ],
        "info": "Revisá el alta pendiente antes de reintentar."
      },
      {
        "name": "Kappa S.R.L.",
        "second": "Pablo Ortiz",
        "short": "",
        "stat": "Cerrada",
        "label": "Cerrada",
        "tone": "dim",
        "color": 0,
        "icon": "landmark",
        "facts": [
          [
            "user-round",
            "Responsable",
            "Pablo Ortiz"
          ],
          [
            "calendar-days",
            "Alta",
            "27/08/2026"
          ],
          [
            "building-2",
            "Empresas",
            2
          ],
          [
            "users",
            "Miembros",
            4
          ]
        ],
        "actions": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          }
        ],
        "limited": [
          {
            "icon": "file-text",
            "title": "Ver ficha completa",
            "type": "read",
            "note": "",
            "target": 0
          }
        ],
        "info": ""
      }
    ],
    "focus": 1,
    "criterion": "Organización y situación",
    "why": "Gamma y Epsilon esperan decisión. Grupo Delta permite suspensión. En Beta están la reactivación y el cierre. Sigma muestra el reintento del alta. La ficha de Plataforma no abre una sesión en la organización.",
    "partial": "Solo puede abrir la ficha de Plataforma. Las decisiones sobre el estado requieren permiso de gestión.",
    "index": 6,
    "platform": true,
    "company": false
  }
]
 const action=(icon,title,type)=>({icon,title,type})
 const doc=document
 const ic=(name,n=18)=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'

 const esc=a=>String(a).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const isActive=a=>/^Activ[ao]$/.test(a.stat)
const initials=a=>a.name.split(' ').map(w=>w[0]).slice(0,2).join('')
function ava(a){
 return '<span aria-hidden="true" class="ava" style="--a:'+avatars[a.color][1]+';--p:'+avatars[a.color][0]+'">'+(a.icon?ic(a.icon,17):initials(a))+'</span>'
}
const dot='<i class="active" title="Activo" aria-hidden="true"></i>'
function status(a,full=false){
 return '<span class="state '+(isActive(a)?'ok':a.tone)+'">'+(isActive(a)?dot:ic(({warn:'circle-alert',wait:'mail',dim:'circle-minus',plain:'shield-check'})[a.tone]||'circle-alert',14))+(full?a.stat:(a.label||a.stat))+'</span>'
}
const details=(v,a,j)=>'<dialog class="detail" id="p'+j+'" aria-labelledby="t'+j+'"><div class="grab"></div><div class="dtitle" id="t'+j+'">'+v.detail+'<button aria-label="Cerrar detalle" class="close" data-close>'+ic('x',20)+'</button></div><div class="who">'+ava(a)+'<b>'+esc(a.name)+'</b>'+status(a,true)+'</div><dl>'+a.facts.map(([k,title,value])=>'<div class="info"><dt>'+ic(k,16)+title+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>'+(a.info?'<div class="advice">'+ic('circle-alert',16)+esc(a.info)+'</div>':'')+'<button class="done" data-close>Cerrar</button></dialog>'
function row(v,a,j,mode){
 let options=mode===2?[]:mode===1?(a.limited??a.actions.filter(x=>x.type==='read')):a.actions
 let name=a.title||a.name,active=isActive(a)
 let buttons=[action('id-card','Ver detalle','detail'),...options].map(x=>{
 let cls=(x.type==='risk'?' danger':'')+(x.note?' blocked':'')
 return '<button class="opt'+cls+'" '+(x.type==='detail'?'data-detail="'+j+'"':x.target?'data-go="'+(x.target-1)+'"':'disabled')+'>'+ic(x.icon,18)+'<span>'+x.title+(x.note?'<small>'+x.note+'</small>':'')+'</span></button>'
 }).join('')
 let menu=options.length?'<button class="more" popovertarget="m'+j+'" style="anchor-name:--u'+j+'" aria-label="Acciones de '+esc(name)+'">'+ic('ellipsis-vertical',20)+'</button><section class="menu" popover id="m'+j+'" aria-label="Acciones de '+esc(name)+'" style="position-anchor:--u'+j+'"><div class="grab"></div><div class="menuhead">'+ava(a)+'<strong>'+esc(a.name)+'</strong>'+(active?dot:a.role?'':status(a))+'<button aria-label="Cerrar menú" class="close" popovertarget="m'+j+'" popovertargetaction="hide">'+ic('x',20)+'</button></div><div class="opts">'+buttons+'</div></section>':''
 return '<div class="row" data-i="'+j+'"><div class="person"><button class="name" data-detail="'+j+'" aria-label="Ver detalle de '+esc(name)+', '+a.stat+'">'+ava(a)+'<span>'+esc(a.name)+'</span>'+(active?dot:'')+'</button>'+(active||a.role?'':status(a))+(a.short&&(active||a.role)?'<span class="hint">'+esc(a.short)+'</span>':'')+'</div><span class="company">'+esc(a.second)+'</span><div class="acts">'+menu+'</div></div>'
}

function draw(v,mode){
 const {company,platform,index}=v,org=platform?'Plataforma':'Grupo Delta',person=platform?'Martín Sosa':'María Ponce',title=company?'Delta S.A.':index===2?'Cuentas':v.name
 const cta=mode===0||(mode===1&&[1,2,4].includes(index))
 const navButtons=(list,on)=>list.map(([icon,txt,target],j)=>'<button '+(target!==undefined?'data-go="'+target+'"':'disabled')+' class="'+(j===on?'current':'')+'">'+ic(icon,20)+txt+'</button>').join('')
 const frame=platform?[['landmark','Organizaciones',6],['sparkles','Asistente'],['users','Cuentas',1],['message-circle','Consultas'],['ellipsis','Más']]:[['house','Inicio'],['sparkles','Asistente'],['message-circle','Chats'],['contact-round','Contactos'],['ellipsis','Más']]
 const item=(icon,txt,on,target)=>'<div class="'+(on?'on':'')+'" '+(target!==undefined?'data-go="'+target+'"':'')+'>'+ic(icon,16)+txt+'</div>'
 const rails='<aside class="side"><div class="logo w-mk"><span>'+ic('panel-left',22)+' Portal</span>'+logos+'</div><p>'+org+'</p>'+(platform?item('landmark','Organizaciones',index===6,6)+item('sparkles','Asistente')+item('users','Cuentas',index===1||index===2,1)+item('message-circle','Consultas')+item('settings','Administración'):item('house','Inicio')+item('message-circle','WhatsApp')+item('folders','Formularios')+item('settings','Administración',true))+'</aside>'+(platform?'':'<aside class="admin"><h3>Administración</h3><p>Gestión de usuarios</p>'+item('users','Usuarios')+item('shield-check','Roles y permisos',index===0,0)+item('building-2','Empresas',index>=3,3)+item('settings','Configuración')+'</aside>')
 const header='<header class="top">'+(company?'Inicio　 /　 Empresas　 /　 Delta S.A.　 /　 '+(index===4?'Miembros':'Roles'):platform?'Plataforma　 /　 '+title:'Inicio　 /　 Gestión de usuarios　 /　 '+title)+'<strong>'+ic('bell',17)+'</strong> '+person+' '+ic('chevron-down',16)+'</header><header class="mobile">'+(company?'<button aria-label="Volver a Empresas" data-go="3">'+ic('chevron-down',20)+'</button>':'')+'<div><strong>'+title+'</strong><small>'+org+'</small></div><span class="back">'+ic('bell',19)+'</span></header>'
 const banner='<section class="cover"><div class="cap"><span>'+ic(v.icon,23)+'</span><div><h1>'+title+'</h1><div class="counts">'+v.n+({1:' · <i></i>5 activas',2:' · <i></i>2 activos',4:' · <i></i>4 activos',6:' · <i></i>2 activas'}[index]||'')+'<span class="quiet"> · </span><span class="cnt">'+([3].includes(index)?'<i></i>':'')+v.sub+'</span></div></div></div>'+(cta?'<button class="invite" disabled>'+ic('plus',16)+'<span>'+v.cta.split(' ')[0]+'<em> '+v.cta.split(' ').slice(1).join(' ')+'</em></span></button>':'')+'</section>'
 const tabs=company?'<div class="tabs"><button class="'+(index===4?'sel':'')+'" data-go="4">Miembros <b>7</b></button><button class="'+(index===5?'sel':'')+'" data-go="5">Roles <b>1</b></button></div>':''
 const bar=v.search?'<div class="bar"><label class="search">'+ic('search',17)+'<input type="search" placeholder="'+(index===1||index===2?'Buscar cuenta':v.search)+'" aria-label="Buscar por '+v.search.toLowerCase()+'"></label><button class="filter '+(index===2?'applied':'')+'" '+([1,2].includes(index)?'data-go="'+(index===2?1:2)+'"':'disabled')+'>'+v.filter+ic('chevron-down',15)+'</button>'+([1,2,4,6].includes(index)?'<button class="filter" disabled>'+(index===6?'Todos los orígenes':'Todos los estados')+ic('chevron-down',15)+'</button>':'')+'<button class="tool '+(index===2?'applied':'')+'" aria-label="Filtros" '+([1,2].includes(index)?'data-go="'+(index===2?1:2)+'"':'disabled')+'>'+ic('sliders-horizontal',18)+'</button><button class="tool" aria-label="Orden" disabled>'+ic('arrow-down-up',18)+'</button></div>':''
 const tools=index===2?'<div class="tagbar"><button data-go="1" aria-label="Quitar filtro Operadores">Operadores '+ic('x',14)+'</button></div>':''
 const has=mode!==2&&v.rows.some(a=>mode===0?a.actions.length:a.limited?.length||a.actions.some(z=>z.type==='read'))
 const board='<div class="board '+(has?'':'solo')+'">'+tabs+bar+tools+'<div class="row head"><div class="person">'+v.entity+' '+ic('arrow-down-up',13)+'</div><span class="company">'+v.column+'</span><div class="acts">Acciones</div></div>'+v.rows.map((a,j)=>row(v,a,j,mode)).join('')+'<div class="empty" hidden>Sin coincidencias</div><div class="foot"><span>'+v.rows.length+(v.rows.length===1?' resultado':' resultados')+'</span><span>'+(v.rows.length===1?'1 de 1':'1–'+v.rows.length+' de '+v.rows.length)+'</span></div></div>'
 return '<div class="wrap '+(platform?'platform ':'')+'page'+index+'">'+rails+'<article>'+header+'<main>'+banner+board+'</main><div class="bottom">'+navButtons(frame,platform?(index===6?0:2):4)+'</div></article></div>'+v.rows.map((a,j)=>details(v,a,j)).join('')
}


 root.innerHTML=draw(views[+root.dataset.index],+root.dataset.mode)
 doc.addEventListener('click',e=>{
 let a=e.target.closest('[data-detail],[data-close],[data-go]')
 if(a?.hasAttribute('data-detail')){
 let j=a.dataset.detail,m=doc.querySelector('.menu:popover-open')
 if(m){m.hidePopover();doc.querySelector('[data-i="'+j+'"] .more').focus({preventScroll:true})}
 doc.getElementById('p'+j).showModal()
 } else if(a?.hasAttribute('data-close'))a.closest('dialog').close()
 else if(a?.hasAttribute('data-go')){const link=doc.createElement("a");link.href=(root.dataset.prefix||"")+ids[+a.dataset.go]+".dc.html";root.append(link);link.click();link.remove()}
 else if(e.target.nodeName==='DIALOG'){let r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}
 })
 const norm=s=>s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,'')
 const input=doc.querySelector('.search input')
 input?.addEventListener('input',()=>{
 let count=0
 doc.querySelectorAll('[data-i]').forEach((r,i)=>{let t=doc.getElementById('p'+i).textContent;r.hidden=!norm(t).includes(norm(input.value.trim()));if(!r.hidden)count++})
 doc.querySelector('.empty').hidden=count!==0
 doc.querySelector('.foot').innerHTML='<span>'+count+(count===1?' resultado':' resultados')+'</span>'
 })
 }

mostrarAccesos()
