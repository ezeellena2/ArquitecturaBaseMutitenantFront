// Maqueta local V2C. Solo se simulan acciones con datos ficticios.
function abrirConfiguracion() {
  const mount = document.querySelector("#dc-root .viewport");
  if (!mount || mount.dataset.initial.includes("{"))
    return requestAnimationFrame(abrirConfiguracion);
  const icons = {
    "ChevronDown-14":
      '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-down" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>',
    "House-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-house lucide-home" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"></path><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>',
    "MessageCircle-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-message-circle" aria-hidden="true"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"></path></svg>',
    "ChevronRight-14":
      '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    "Files-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-files" aria-hidden="true"><path d="M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"></path><path d="M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z"></path><path d="M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1"></path></svg>',
    "ShieldCheck-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    "Users-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-users" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><path d="M16 3.128a4 4 0 0 1 0 7.744"></path><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><circle cx="9" cy="7" r="4"></circle></svg>',
    "Building2-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-building-complex lucide-building-2" aria-hidden="true"><path d="M10 12h4"></path><path d="M10 8h4"></path><path d="M14 21v-3a2 2 0 0 0-4 0v3"></path><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"></path><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"></path></svg>',
    "Settings2-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-settings-2" aria-hidden="true"><path d="M14 17H5"></path><path d="M19 7h-9"></path><circle cx="17" cy="17" r="3"></circle><circle cx="7" cy="7" r="3"></circle></svg>',
    "LayoutGrid-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg>',
    "PanelTop-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-panel-top" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path></svg>',
    "Bot-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bot" aria-hidden="true"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg>',
    "ClipboardList-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clipboard-list" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="M12 11h4"></path><path d="M12 16h4"></path><path d="M8 11h.01"></path><path d="M8 16h.01"></path></svg>',
    "ChevronRight-13":
      '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    "Bell-19":
      '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bell" aria-hidden="true"><path d="M10.268 21a2 2 0 0 0 3.464 0"></path><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"></path></svg>',
    "Signal-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-signal" aria-hidden="true"><path d="M2 20h.01"></path><path d="M7 20v-4"></path><path d="M12 20v-8"></path><path d="M17 20V8"></path><path d="M22 4v16"></path></svg>',
    "Wifi-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-wifi" aria-hidden="true"><path d="M12 20h.01"></path><path d="M2 8.82a15 15 0 0 1 20 0"></path><path d="M5 12.859a10 10 0 0 1 14 0"></path><path d="M8.5 16.429a5 5 0 0 1 7 0"></path></svg>',
    "BatteryFull-20":
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-battery-full" aria-hidden="true"><path d="M10 10v4"></path><path d="M14 10v4"></path><path d="M22 14v-4"></path><path d="M6 10v4"></path><rect x="2" y="6" width="16" height="12" rx="2"></rect></svg>',
    "ChevronLeft-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
    "House-20":
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-house lucide-home" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"></path><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>',
    "Bot-20":
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bot" aria-hidden="true"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg>',
    "MessagesSquare-20":
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-messages-square" aria-hidden="true"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"></path></svg>',
    "Contact-20":
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-contact" aria-hidden="true"><path d="M16 2v2"></path><path d="M7 21v-2a2 2 0 012-2h6a2 2 0 012 2v2"></path><path d="M8 2v2"></path><circle cx="12" cy="10" r="3"></circle><rect x="3" y="3" width="18" height="18" rx="2"></rect></svg>',
    "Ellipsis-20":
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-ellipsis lucide-more-horizontal" aria-hidden="true"><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle><circle cx="5" cy="12" r="1"></circle></svg>',
    "Building2-20":
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-building-complex lucide-building-2" aria-hidden="true"><path d="M10 12h4"></path><path d="M10 8h4"></path><path d="M14 21v-3a2 2 0 0 0-4 0v3"></path><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"></path><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"></path></svg>',
    "Users-20":
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-users" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><path d="M16 3.128a4 4 0 0 1 0 7.744"></path><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><circle cx="9" cy="7" r="4"></circle></svg>',
    "ShieldCheck-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    "Clock3-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clock-3" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6h4"></path></svg>',
    "Settings2-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-settings-2" aria-hidden="true"><path d="M14 17H5"></path><path d="M19 7h-9"></path><circle cx="17" cy="17" r="3"></circle><circle cx="7" cy="7" r="3"></circle></svg>',
    "Building2-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-building-complex lucide-building-2" aria-hidden="true"><path d="M10 12h4"></path><path d="M10 8h4"></path><path d="M14 21v-3a2 2 0 0 0-4 0v3"></path><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"></path><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"></path></svg>',
    "Plus-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus" aria-hidden="true"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>',
    "Globe-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-globe" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>',
    "Info-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "X-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>',
    "Globe-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-globe" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>',
    "TriangleAlert-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-triangle-alert lucide-alert-triangle" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>',
    "PanelTop-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-panel-top" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path></svg>',
    "Eye-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-eye" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"></path><circle cx="12" cy="12" r="3"></circle></svg>',
    "Trash2-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-trash lucide-trash-2" aria-hidden="true"><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path><path d="M3 6h18"></path><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>',
    "PanelTop-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-panel-top" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path></svg>',
    "Mail-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-mail" aria-hidden="true"><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"></path><rect x="2" y="4" width="20" height="16" rx="2"></rect></svg>',
    "Mail-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-mail" aria-hidden="true"><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"></path><rect x="2" y="4" width="20" height="16" rx="2"></rect></svg>',
    "Phone-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-phone" aria-hidden="true"><path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"></path></svg>',
    "MapPin-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-map-pin" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"></path><circle cx="12" cy="10" r="3"></circle></svg>',
    "ArrowUpRight-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-up-right" aria-hidden="true"><path d="M7 7h10v10"></path><path d="M7 17 17 7"></path></svg>',
    "ClipboardList-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clipboard-list" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="M12 11h4"></path><path d="M12 16h4"></path><path d="M8 11h.01"></path><path d="M8 16h.01"></path></svg>',
    "Search-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>',
    "SlidersHorizontal-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sliders-horizontal" aria-hidden="true"><path d="M10 5H3"></path><path d="M12 19H3"></path><path d="M14 3v4"></path><path d="M16 17v4"></path><path d="M21 12h-9"></path><path d="M21 19h-5"></path><path d="M21 5h-7"></path><path d="M8 10v4"></path><path d="M8 12H3"></path></svg>',
    "Users-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-users" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><path d="M16 3.128a4 4 0 0 1 0 7.744"></path><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><circle cx="9" cy="7" r="4"></circle></svg>',
    "ChevronRight-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    "Building2-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-building-complex lucide-building-2" aria-hidden="true"><path d="M10 12h4"></path><path d="M10 8h4"></path><path d="M14 21v-3a2 2 0 0 0-4 0v3"></path><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"></path><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"></path></svg>',
    "Search-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>',
    "ChevronLeft-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
    "ArrowRight-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>',
    "Info-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "LogIn-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-log-in" aria-hidden="true"><path d="m10 17 5-5-5-5"></path><path d="M15 12H3"></path><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path></svg>',
    "UserRound-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-round lucide-user-2" aria-hidden="true"><circle cx="12" cy="8" r="5"></circle><path d="M20 21a8 8 0 0 0-16 0"></path></svg>',
    "ShieldAlert-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-alert" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="M12 8v4"></path><path d="M12 16h.01"></path></svg>',
    "Layers-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-layers lucide-layers-3" aria-hidden="true"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"></path><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"></path><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"></path></svg>',
    "RefreshCcw-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-refresh-ccw" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"></path><path d="M16 16h5v5"></path></svg>',
    "CircleCheck-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-check lucide-check-circle-2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m16 9-5.5 5.5L8 12"></path></svg>',
    "Info-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "Image-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-image" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"></rect><circle cx="9" cy="9" r="2"></circle><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"></path></svg>',
    "TriangleAlert-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-triangle-alert lucide-alert-triangle" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>',
  };
  const ix = (name, size = 18) => icons[name + "-" + size];
  const logo = '<div class="logo w-mk"><strong>Portal</strong></div>';
  const side = (ic, txt, active = false, arrow = false) =>
    '<div class="navitem ' +
    (active ? "navOn" : "") +
    '">' +
    ix(ic, 16) +
    txt +
    (arrow ? ix("ChevronRight", 14) : "") +
    "</div>";
  const account =
    '<div class="identity"><b>LF</b><div>Lucía Fernández<small>Grupo Delta</small></div>' +
    ix("ChevronDown", 14) +
    "</div>";
  const frame =
    '<aside class="side">' +
    logo +
    '<div class="tenant">Grupo Delta<small>Organización</small></div>' +
    side("House", "Inicio") +
    side("MessageCircle", "WhatsApp", false, true) +
    side("Files", "Gestión de formularios", false, true) +
    '<div class="fill"></div>' +
    side("ShieldCheck", "Administración", true, true) +
    account +
    '</aside><aside class="menu"><strong>Administración</strong>' +
    side("Users", "Gestión de usuarios", false, true) +
    side("Building2", "Empresas") +
    side("Settings2", "Configuración") +
    side("LayoutGrid", "Módulos", true) +
    side("PanelTop", "Página pública") +
    side("Bot", "Asistente", false, true) +
    side("ClipboardList", "Auditoría") +
    "</aside>";
  const head =
    '<div class="deskHead"><span>Inicio</span>' +
    ix("ChevronRight", 13) +
    '<b>Módulos</b><i class="fill"></i>' +
    ix("Bell", 19) +
    account +
    '</div><div class="phoneHead"><div class="status">9:41<i class="fill"></i>' +
    ix("Signal", 16) +
    ix("Wifi", 16) +
    ix("BatteryFull", 20) +
    '</div><div class="pnav">' +
    ix("ChevronLeft", 23) +
    "<div><b>Módulos</b><small>Grupo Delta</small></div></div></div>";

  const glyph = (n, s = 18) => "<i>" + ix(n, s) + "</i>";
  const jump = (k, t, cls = "", aria = "") =>
    '<a href="#' +
    k +
    '" class="' +
    cls +
    '" ' +
    (aria ? 'aria-label="' + aria + '"' : "") +
    ">" +
    t +
    "</a>";
  const section = (id, html) =>
    '<div class="scene s-' + id + '">' + html + "</div>";
  const footer =
    "<footer>" +
    [
      ["House", "Inicio"],
      ["Bot", "Asistente"],
      ["MessagesSquare", "Chats"],
      ["Contact", "Contactos"],
      ["Ellipsis", "Más"],
    ]
      .map(([k, t]) => "<span>" + ix(k, 20) + t + "</span>")
      .join("") +
    "</footer>";
  const operator = account
    .replace("LF", "MS")
    .replace("Lucía Fernández", "Martín Sosa")
    .replace("Grupo Delta", "Plataforma");
  const nav = (org) =>
    '<aside class="side">' +
    logo +
    '<div class="tenant">Plataforma<small>Administración del servicio</small></div>' +
    side("House", "Inicio") +
    side("Layers", "Gestión", true, true) +
    side("MessageCircle", "WhatsApp", false, true) +
    '<div class="fill"></div>' +
    side("ShieldCheck", "Administración", false, true) +
    operator +
    '</aside><aside class="menu"><strong>Gestión</strong>' +
    side("Building2", "Organizaciones", org) +
    side("Users", "Cuentas") +
    side("RefreshCcw", "Recuperaciones") +
    side("LayoutGrid", "Módulos", false, true) +
    (org
      ? ""
      : '<div class="branch">' +
        side("Library", "Catálogo") +
        side("Inbox", "Pedidos") +
        side("ReceiptText", "Suscripciones", true) +
        "</div>") +
    "</aside>";
  const platformHead = (org) =>
    head
      .replace("Inicio", "Plataforma")
      .replace(
        "<b>Módulos</b>",
        "<span>" +
          (org ? "Organizaciones" : "Módulos") +
          "</span>" +
          ix("ChevronRight", 13) +
          "<b>" +
          (org ? "Grupo Delta" : "Suscripciones") +
          "</b>",
      )
      .replace(account, operator)
      .replace(
        "<b>Módulos</b><small>Grupo Delta</small>",
        "<b>" +
          (org ? "Grupo Delta" : "Suscripciones") +
          "</b><small>Plataforma</small>",
      );
  const pfoot = footer
    .replace("Inicio", "Organizaciones")
    .replace("Chats", "Cuentas")
    .replace("Contactos", "Consultas")
    .replace(ix("House", 20), ix("Building2", 20))
    .replace(ix("MessagesSquare", 20), ix("Users", 20))
    .replace(ix("Contact", 20), ix("MessagesSquare", 20));

  const motif =
    '<svg class="pattern" viewBox="0 0 360 180" aria-hidden="true">' +
    Array.from(
      { length: 26 },
      (_, i) =>
        '<path d="M ' +
        (10 + i * 6) +
        " 210 C " +
        (142 + i * 5) +
        " 120 " +
        (125 + i * 5) +
        " 6 " +
        (360 + i * 7) +
        ' -10" fill="none" stroke="var(--detalle)" stroke-width="1.5" opacity="' +
        (0.1 + 0.016 * i) +
        '"/>',
    ).join("") +
    "</svg>";
  const screens = [
      [
        "Configuración",
        "prefs",
        "Revisá el nombre, la región, la zona y la moneda. Un dominio de correo no cambia la dirección de la página.",
        0,
      ],
      [
        "Agregar dominio",
        "add",
        "Escribí el dominio sin arroba. Agregarlo inicia la verificación y todavía no administra correos.",
        1,
      ],
      [
        "Verificar dominio",
        "verify",
        "Compará el TXT de ejemplo y comprobá qué métodos de ingreso pasan a estar administrados.",
        2,
      ],
      [
        "Quitar dominio",
        "remove",
        "Revisá el dominio exacto y los 10 correos que siguen administrados. Solo se detienen las asociaciones nuevas.",
        3,
      ],
      [
        "Página en borrador",
        "draft",
        "Distinguí los datos guardados de las ediciones locales. La publicación se decide aparte.",
        10,
      ],
      [
        "Vista previa",
        "preview",
        "Revisá la identidad de Grupo Delta y sus datos de contacto. El visitante no ve controles privados.",
        11,
      ],
      [
        "Página publicada",
        "live",
        "La dirección visible corresponde a la versión guardada. Ver página abre una muestra local.",
        4,
      ],
      [
        "Despublicar página",
        "unpublish",
        "Confirmá qué dirección deja de verse. El contenido sigue disponible para editarlo.",
        5,
      ],
      [
        "Auditoría de Organización",
        "audit",
        "Leé los movimientos en la zona de Grupo Delta y abrí un cambio. La lista avanza sin calcular el total.",
        6,
      ],
      [
        "Filtrar movimientos",
        "filter",
        "Combiná período, tema y autor. La búsqueda se conserva al volver de un detalle.",
        6,
      ],
      [
        "Detalle de un cambio",
        "change",
        "Compará los valores anterior y nuevo. Una modificación de roles deja una sola entrada por ámbito.",
        9,
      ],
      [
        "Acción de Plataforma",
        "external",
        "La organización ve quién actuó como Plataforma y el cambio de estado. Identidad interna, motivo e IP quedan reservados.",
        9,
      ],
      [
        "Auditoría de Plataforma",
        "security",
        "Revisá eventos e ingresos como operador con permiso individual. El día se calcula en tu zona.",
        7,
      ],
      [
        "Filtrar eventos",
        "pfilter",
        "Buscá organizaciones con actividad sin entrar en sus datos privados. Combiná tipo y período.",
        7,
      ],
      [
        "Detalle de seguridad",
        "event",
        "Compará la misma aprobación del paso 12. Este acceso permite conocer el operador, el motivo y la IP parcial.",
        8,
      ],
      [
        "Detalle de ingreso",
        "login",
        "Revisá el método y el resultado sin exponer IP, credenciales ni códigos.",
        8,
      ],
    ],
    alt = [
      [
        "Configuración de solo lectura",
        0,
        "read",
        "Los datos y dominios siguen visibles. No hay controles de edición ni TXT.",
      ],
      [
        "Cambios pendientes",
        0,
        "edit",
        "El nombre sigue en edición hasta guardar. Descartar recupera los valores iniciales.",
      ],
      [
        "Nombre obligatorio",
        0,
        "blank",
        "Corregí el nombre junto al campo sin perder la región elegida.",
      ],
      [
        "Configuración modificada",
        0,
        "conflict",
        "Conservá el borrador y revisá la última versión antes de intentar guardar.",
      ],
      [
        "Configuración guardada",
        0,
        "saved",
        "El ejemplo confirma el guardado. Ningún otro dato de la organización cambia.",
      ],
      [
        "Sin dominios",
        0,
        "empty",
        "El primer dominio se agrega desde la sección de correo.",
      ],
      [
        "Solo pendientes",
        0,
        "pending",
        "Quitá el filtro recibido desde Inicio para recuperar todos los dominios.",
      ],
      [
        "Datos extensos",
        0,
        "long",
        "Revisá el salto de línea del dominio y el acceso al contenido del nombre largo.",
      ],
      [
        "Error al leer dominios",
        0,
        "domerr",
        "Reintentá esa sección sin confundir un fallo con una lista vacía.",
      ],
      ["Dominio obligatorio", 1, "missing", "Pedí solo el dominio de correo."],
      [
        "Formato incorrecto",
        1,
        "invalid",
        "No se admite una dirección de correo como dominio.",
      ],
      [
        "Dominio ya registrado",
        1,
        "duplicate",
        "La respuesta no revela qué organización lo registró.",
      ],
      [
        "Verificando",
        2,
        "checking",
        "Evitá otro intento mientras se comprueba el registro.",
      ],
      [
        "TXT no encontrado",
        2,
        "txt",
        "Revisá el valor y esperá la propagación antes de volver a comprobar.",
      ],
      [
        "DNS no disponible",
        2,
        "dns",
        "Una consulta fallida no equivale a un registro ausente.",
      ],
      [
        "Registro copiado",
        2,
        "copied",
        "La confirmación es local. La maqueta no modifica el portapapeles.",
      ],
      [
        "Dominio verificado",
        2,
        "verified",
        "Los correos de ese dominio quedan administrados, incluidos los ya existentes.",
      ],
      [
        "Un correo administrado",
        3,
        "one",
        "El texto en singular evita interpretar que se libera ese método de ingreso.",
      ],
      [
        "Sin correos asociados",
        3,
        "zero",
        "Omití la cantidad cuando todavía no hay correos administrados.",
      ],
      [
        "Quitar un pendiente",
        3,
        "rmpending",
        "Diferenciá el registro pendiente del dominio ya verificado.",
      ],
      [
        "Dominio retirado",
        3,
        "removed",
        "La lista deja de ofrecer acciones sobre el registro retirado.",
      ],
      [
        "Dominio modificado",
        3,
        "stale",
        "Revisá el estado actual antes de volver a quitar el dominio.",
      ],
      [
        "Primera configuración",
        4,
        "initial",
        "La página nace al guardar por primera vez.",
      ],
      [
        "Sin dirección guardada",
        4,
        "noaddr",
        "La publicación queda bloqueada hasta guardar una dirección válida.",
      ],
      [
        "Cómo habilitar la dirección",
        4,
        "whyaddr",
        "Mostrá los dos pasos para desbloquear la publicación.",
      ],
      [
        "Dirección disponible",
        4,
        "free",
        "El indicador de disponibilidad no reserva la dirección.",
      ],
      [
        "Dirección ocupada",
        4,
        "taken",
        "No se identifica al dueño del subdominio.",
      ],
      [
        "Dirección reservada",
        4,
        "reserved",
        "Elegí otra dirección sin descartar la descripción.",
      ],
      [
        "Imagen no admitida",
        4,
        "badlogo",
        "Conservá el logo anterior y explicá formatos y tamaño.",
      ],
      [
        "Sin logo",
        4,
        "nologo",
        "La página conserva su nombre y ofrece subir una imagen.",
      ],
      [
        "Datos de contacto",
        4,
        "contact",
        "Revisá correo, teléfono, dirección y sitio web en la parte inferior del editor.",
      ],
      [
        "Correo inválido",
        4,
        "badmail",
        "Marcá el error en el contacto sin ocultar los demás campos.",
      ],
      [
        "Retirada por Plataforma",
        4,
        "blocked",
        "Se puede corregir la página. El bloqueo impide volver a publicarla.",
      ],
      [
        "Motivo y recuperación",
        4,
        "whyblocked",
        "Mostrá el motivo comunicable y los pasos para solicitar la habilitación.",
      ],
      [
        "Bloqueo sin motivo visible",
        4,
        "noReason",
        "Usá el mensaje de respaldo sin revelar el motivo de auditoría.",
      ],
      [
        "Vista previa mínima",
        5,
        "simple",
        "Comprobá cómo queda una página sin logo ni información de contacto.",
      ],
      [
        "Vista publicada local",
        5,
        "visit",
        "El ejemplo del sitio no hereda la marca del panel administrativo.",
      ],
      [
        "Cambios sin guardar",
        6,
        "changed",
        "El subdominio nuevo y la dirección visible pueden diferir hasta guardar.",
      ],
      [
        "Error al guardar",
        6,
        "siteerror",
        "La página visible sigue con la versión anterior. El contenido escrito queda disponible.",
      ],
      [
        "Otra versión de página",
        6,
        "pageconflict",
        "Evitá sobrescribir cambios ajenos sin revisarlos.",
      ],
      [
        "Publicación en curso",
        6,
        "publishing",
        "El interruptor espera la respuesta de la operación.",
      ],
      [
        "Página publicada con éxito",
        6,
        "ready",
        "La confirmación identifica la página y su dirección guardada.",
      ],
      [
        "Despublicando",
        7,
        "unpublishing",
        "La confirmación espera el resultado y bloquea otro envío.",
      ],
      [
        "Página despublicada",
        7,
        "offline",
        "El contenido continúa como borrador con posibilidad de publicar de nuevo.",
      ],
      [
        "No se pudo despublicar",
        7,
        "failed",
        "El error vuelve al editor y mantiene el estado publicado.",
      ],
      [
        "Cargando movimientos",
        8,
        "aload",
        "La lista aún no conoce el resultado.",
      ],
      [
        "Sin movimientos",
        8,
        "ano",
        "No se ofrecen filtros para limpiar cuando no hay ninguno aplicado.",
      ],
      [
        "Sin coincidencias",
        8,
        "anone",
        "Limpiá la consulta y recuperá los movimientos.",
      ],
      [
        "Falló la consulta",
        8,
        "aerr",
        "Reintentá la lectura sin iniciar operaciones sobre los registros.",
      ],
      [
        "Movimientos anteriores",
        8,
        "older",
        "La navegación se hace por cursor y no muestra un total inventado.",
      ],
      [
        "Se retiró el permiso",
        8,
        "denied",
        "Limpiá los datos visibles al perder el acceso a la auditoría.",
      ],
      [
        "Elegir autor",
        9,
        "people",
        "Diferenciá personas, Sistema, Plataforma e Integración. Solo se ofrecen actores con actividad.",
      ],
      [
        "Roles filtrados",
        9,
        "byrole",
        "Un único tema reduce el listado y mantiene el filtro accesible.",
      ],
      [
        "Filtro de Plataforma",
        9,
        "byplat",
        "El filtro agrupa acciones sin identificar al operador.",
      ],
      [
        "Invitación",
        10,
        "invite",
        "Enmascará el correo del destinatario y separá empresa y rol.",
      ],
      [
        "Invitación revocada",
        10,
        "revoked",
        "La entrada conserva solo la transición de la invitación.",
      ],
      [
        "Acción del sistema",
        10,
        "system",
        "El autor automático se distingue de una persona.",
      ],
      [
        "Acción de integración",
        10,
        "api",
        "La actividad se lee sin identificadores ni secretos de integración.",
      ],
      [
        "Miembro anterior",
        10,
        "former",
        "El autor ya no pertenece a la organización. Solo se muestra su nombre.",
      ],
      [
        "Organización no disponible",
        11,
        "noorg",
        "No se conserva el detalle anterior al perder el contexto.",
      ],
      [
        "Cargando eventos",
        12,
        "pload",
        "No anticipes un estado vacío durante la lectura.",
      ],
      [
        "Sin eventos",
        12,
        "pno",
        "El listado no incluye datos privados de otras pantallas.",
      ],
      [
        "Búsqueda sin resultados",
        12,
        "pnone",
        "Restablecé la búsqueda y los filtros del operador.",
      ],
      [
        "Error de auditoría",
        12,
        "perr",
        "El reintento queda disponible sin incluir información técnica.",
      ],
      [
        "Acceso de operador retirado",
        12,
        "pdenied",
        "El detalle desaparece aunque el operador haya consultado antes.",
      ],
      [
        "Espera por cuota",
        12,
        "limit",
        "Respetá la espera indicada antes de volver a consultar.",
      ],
      [
        "Eventos anteriores",
        12,
        "polder",
        "El listado mantiene su orden al avanzar a registros más antiguos.",
      ],
      [
        "Selector de organización",
        13,
        "orgs",
        "Mostrá las organizaciones que aparecen como destino de eventos.",
      ],
      [
        "Una organización",
        13,
        "byorg",
        "Solo se ven eventos cuyo destino coincide. No concede acceso a la organización.",
      ],
      [
        "Solo ingresos",
        13,
        "bylogin",
        "Compará métodos y resultados sin mostrar direcciones IP.",
      ],
      [
        "Dirección IPv6",
        14,
        "ipv6",
        "La IP queda reducida a sus primeros 48 bits.",
      ],
      [
        "Acción automática",
        14,
        "auto",
        "Mostrá el origen automático sin inventar una persona responsable.",
      ],
      [
        "Evento sin motivo",
        14,
        "notgiven",
        "La ausencia de motivo se representa sin inferir una justificación.",
      ],
      [
        "Ingreso fallido",
        15,
        "badlogin",
        "Mostrá el resultado sin revelar códigos ni el identificador de acceso.",
      ],
      [
        "Segundo factor",
        15,
        "factor",
        "Distinguí una confirmación de identidad de un ingreso común.",
      ],
      [
        "Ingreso por WhatsApp",
        15,
        "wapp",
        "El módulo aporta el texto sin mostrar número ni enlace.",
      ],
    ],
    home = screens.map((x) => x[1]),
    stateMeta = [...screens.map(([l, id], i) => [l, i, id]), ...alt];
  const go = (id, text, cl = "btn", label = "") =>
    '<button type="button" class="' +
    cl +
    '" data-go="' +
    id +
    '" ' +
    (label ? 'aria-label="' + label + '" title="' + label + '"' : "") +
    ">" +
    text +
    "</button>";
  const ic = (id, icon, label) => go(id, ix(icon, 18), "icon", label);
  const av = (name, j = 0) =>
    '<span class="av c' +
    (j % 5) +
    '">' +
    name
      .split(" ")
      .map((k) => k[0])
      .slice(0, 2)
      .join("") +
    "</span>";
  const chip = (s) =>
    '<span class="pill ' +
    (/Activo|Activa/.test(s)
      ? "good"
      : /vencida|Suspendida|Fallida/.test(s)
        ? "bad"
        : /pendiente|borrar|recuperación/.test(s)
          ? "warn"
          : "") +
    '">' +
    s +
    "</span>";
  const title = (icn, l, action = "") =>
    '<div class="bar">' +
    ix(icn, 18) +
    "<h3>" +
    l +
    "</h3>" +
    action +
    "</div>";
  const email = (s, i) => s + "@" + (i ? "equipo" : "delta") + ".example";
  const btn = (id, l, icon = "Plus") => go(id, ix(icon, 16) + l, "btn primary");
  const block = (t, icon, body, action = "") =>
    '<section class="box">' + title(icon, t, action) + body + "</section>";
  const opts = (label, items, i = 0, cl = "") =>
    '<select class="' +
    cl +
    '" aria-label="' +
    label +
    '">' +
    items
      .map(
        (k, j) =>
          "<option " + (i === j ? "selected" : "") + ">" + k + "</option>",
      )
      .join("") +
    "</select>";
  const field = (label, el) =>
    '<label class="field"><b>' + label + "</b>" + el + "</label>";
  const inp = (val = "", hint = "") =>
    '<input class="in" value="' + val + '" placeholder="' + hint + '">';
  const strip = (s, w = false) =>
    '<div class="note ' +
    (w ? "alert" : "") +
    '">' +
    ix(w ? "TriangleAlert" : "Info", 17) +
    "<span>" +
    s +
    "</span></div>";
  const hero = (title, sub, lead, buttons = "", tag = "") =>
    '<section class="hero">' +
    motif +
    lead +
    '<div class="who"><h1>' +
    title +
    "</h1><p>" +
    sub +
    "</p></div>" +
    tag +
    buttons +
    "</section>";
  const actions = (back, label, id = "saved", danger = false, ignore = false) =>
    '<div class="actions">' +
    go(back, "Cancelar") +
    go(
      id,
      label,
      "btn primary " + (danger ? "danger" : "") + (ignore ? "" : " save"),
    ) +
    "</div>";
  const ghost = (ico) => '<span class="symbol">' + ix(ico, 23) + "</span>";

  const modal = function (t, body, back, foot = "", wide = false) {
    return (
      '<div class="veil"><section class="dialog ' +
      (wide ? "wide" : "") +
      '" role="dialog" aria-modal="true" aria-label="' +
      t +
      '"><header><h2>' +
      t +
      "</h2>" +
      ic(back, "X", "Cerrar") +
      '</header><div class="inside">' +
      body +
      "</div>" +
      foot +
      "</section></div>"
    );
  };

  const facts = (items) =>
    '<div class="facts">' +
    items
      .map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>")
      .join("") +
    "</div>";
  const badge = (s, cl = "") =>
    '<span class="badge ' + cl + '">' + s + "</span>";
  const box = (a, b, body, more = "") =>
    block(a, b, '<div class="pad">' + body + "</div>", more);
  const ok = (s) =>
    '<div class="positive">' + ix("CircleCheck", 17) + s + "</div>";
  const warn = (s) => '<span class="warn">' + s + "</span>";
  const txt = (a, t) =>
    '<div class="ct"><small>' + a + "</small><b>" + t + "</b></div>";
  const backbtn = (k) =>
    '<div class="actions">' + go(k, "Cerrar", "btn primary") + "</div>";
  const tools = (back, save, dirty = false) =>
    '<div class="decision">' +
    go(back, "Descartar") +
    go(save, "Guardar cambios", "btn primary sv").replace(
      "<button",
      "<button " + (dirty ? "" : "disabled"),
    ) +
    "</div>";
  const set = (l, v) => field(l, opts(l, v));
  const line = (icn, n, t, buttons = "") =>
    '<div class="dx">' +
    ghost(icn) +
    '<div class="grow"><strong>' +
    n +
    "</strong><small>" +
    t +
    "</small></div>" +
    buttons +
    "</div>";
  const fail = (t, k) => strip(t + " " + go(k, "Reintentar", "mini"), true);
  function settings(k, n) {
    let read = k === "read",
      dirty = ["edit", "conflict", "blank"].includes(k),
      name =
        k === "long"
          ? "Grupo Delta Comercializadora de Productos y Servicios del Litoral"
          : k === "blank"
            ? ""
            : dirty || k === "saved"
              ? "Grupo Delta Sur"
              : "Grupo Delta";
    let data = [
      ["Nombre de la organización *", [name]],
      ["Idioma y región", ["Español (Argentina)", "English (United States)"]],
      ["Zona horaria", ["Buenos Aires (UTC−03:00)", "Montevideo (UTC−03:00)"]],
      ["Moneda", ["Peso argentino · ARS", "Dólar estadounidense · USD"]],
    ];
    let fields =
      '<div class="fieldsC">' +
      data
        .map(([label, v], i) =>
          read
            ? txt(label.replace(" *", ""), v[0])
            : i
              ? set(label, v)
              : field(
                  label,
                  inp(v[0]) +
                    (k === "blank"
                      ? warn("Escribí el nombre de la organización.")
                      : ""),
                ),
        )
        .join("") +
      "</div>";
    let dom =
        k === "long"
          ? "administracion.regional.grupodeltalitoral.example"
          : "delta.example",
      count = k === "one" ? 1 : k === "zero" ? 0 : 10;
    let verified = line(
      "ShieldCheck",
      dom,
      badge("Verificado", "green") +
        (count
          ? " · " +
            count +
            (count === 1 ? " correo administrado" : " correos administrados")
          : ""),
      read ? "" : go(n === 3 ? k : "remove", "Quitar", "mini red"),
    );
    let pending = line(
      "Clock3",
      "sur.delta.example",
      k === "verified"
        ? badge("Verificado", "green")
        : badge("Pendiente", "amber"),
      read
        ? ""
        : (k === "verified" ? "" : go("verify", "Verificar", "mini")) +
            go(
              k === "verified" ? "rmverified" : "rmpending",
              "Quitar",
              "mini red",
            ),
    );
    let domains =
      k === "domerr"
        ? fail("No pudimos leer los dominios.", "prefs")
        : k === "empty"
          ? '<p class="sub">Todavía no agregaste dominios de correo.</p>'
          : (k === "pending"
              ? go("prefs", "Pendientes · Limpiar filtro", "mini")
              : k === "removed"
                ? ""
                : verified) + pending;
    let msg =
      k === "conflict"
        ? strip(
            "Otra persona modificó la configuración. Revisá la versión actual antes de guardar. " +
              go("prefs", "Revisar versión", "mini"),
            true,
          )
        : k === "saved"
          ? ok("Guardamos la configuración.")
          : k === "verified"
            ? ok("Verificamos sur.delta.example.")
            : k === "removed"
              ? ok(
                  "Quitamos delta.example. Los 10 correos existentes siguen administrados.",
                )
              : "";
    let main =
      hero(
        "Configuración",
        read
          ? "Grupo Delta"
          : k === "empty"
            ? "Grupo Delta · Sin dominios"
            : k === "verified"
              ? "Grupo Delta · 2 dominios verificados"
              : k === "removed"
                ? "Grupo Delta · 1 dominio pendiente"
                : k === "domerr"
                  ? "Grupo Delta · Preferencias"
                  : "Grupo Delta · 1 dominio verificado · 1 pendiente",
        ghost("Settings2"),
        read ? badge("Solo lectura") : "",
      ) +
      msg +
      box("Datos de la organización", "Building2", fields) +
      box(
        "Dominio de correo",
        "Globe",
        domains,
        read ? "" : btn("add", "Agregar dominio"),
      );
    let over = "";
    if (n === 1) {
      let input =
        k === "missing"
          ? ""
          : k === "invalid"
            ? "persona@delta.example"
            : k === "duplicate"
              ? "delta.example"
              : "sur.delta.example";
      over = modal(
        "Agregar dominio",
        field(
          "Dominio *",
          inp(input, "empresa.example") +
            ({
              missing: warn("Escribí el dominio."),
              invalid: warn("Escribí solo el dominio, sin @."),
              duplicate: warn("Este dominio ya está registrado."),
            }[k] || ""),
        ) +
          strip(
            "Después vas a verificarlo con un registro TXT en el DNS. Hasta entonces, los correos siguen sin administrar.",
          ),
        "prefs",
        actions("prefs", "Siguiente", "register"),
      );
    }
    if (n === 2 && k !== "verified") {
      let busy = k === "checking";
      over = modal(
        "Verificar dominio",
        line("Globe", "sur.delta.example", badge("Pendiente", "amber")) +
          '<p>Cargá este registro TXT en el DNS de tu dominio. Puede tardar un rato en aparecer.</p><div class="txtval"><code>verificacion=ejemplo-delta-7234</code>' +
          go("copy", k === "copied" ? "Copiado" : "Copiar", "mini") +
          "</div>" +
          (["txt", "dns"].includes(k)
            ? strip(
                k === "txt"
                  ? "El registro todavía no aparece. Revisá el valor y volvé a comprobar."
                  : "No pudimos consultar el DNS. Probá de nuevo más tarde.",
                true,
              )
            : strip(
                "Al verificar, Grupo Delta administrará los correos actuales y futuros de este dominio.",
              )),
        "prefs",
        busy
          ? '<div class="actions"><button class="btn" disabled>Comprobando…</button></div>'
          : actions("prefs", "Comprobar", "verified"),
      );
    }
    if (n === 3 && k !== "removed") {
      let pen = k === "rmpending",
        domain = pen ? "sur.delta.example" : dom;
      over = modal(
        "¿Quitar " + domain + "?",
        k === "stale"
          ? strip(
              "El dominio cambió. Revisá la lista antes de volver a quitarlo.",
              true,
            )
          : pen
            ? "<p>Se cancela la verificación pendiente. No se van a administrar correos de este dominio.</p>"
            : "<p>Los correos nuevos de " +
              domain +
              " ya no quedan administrados por Grupo Delta.</p>" +
              (count
                ? strip(
                    count === 1
                      ? "El correo que ya está administrado sigue igual."
                      : "Los " +
                          count +
                          " correos que ya están administrados siguen igual.",
                    true,
                  )
                : ""),
        "prefs",
        k === "stale"
          ? backbtn("prefs")
          : actions(
              "prefs",
              "Quitar",
              k === "remove" ? "removed" : "done",
              true,
            ),
      );
    }
    return [main, over, read ? "" : tools("prefs", "saveprefs", dirty)];
  }
  const mark =
    '<span class="delta"><svg width="40" height="33" viewBox="0 0 44 35" aria-hidden="true"><path d="M1 34L21 1L27 11L13 34Z" fill="#065d60"/><path d="M17 34L29 14L42 34Z" fill="#df7838"/></svg></span>';
  const descr = "Equipamiento y soluciones para comercios de todo el país.";
  function site(k, n) {
    let live = (n >= 6 || k === "visit") && k !== "offline",
      blocker = ["blocked", "whyblocked", "noReason"].includes(k),
      no = ["initial", "noaddr", "whyaddr"].includes(k),
      dirty = [
        "changed",
        "siteerror",
        "pageconflict",
        "taken",
        "reserved",
        "free",
        "badmail",
      ].includes(k),
      simple = ["initial", "simple", "nologo"].includes(k);
    let slug = no
      ? ""
      : k === "reserved"
        ? "admin"
        : k === "taken"
          ? "norte"
          : dirty
            ? "deltasur"
            : "delta";
    let status = blocker
      ? "Despublicada por Plataforma"
      : live
        ? "Publicada"
        : "Borrador";
    let label = no ? "Sin dirección guardada" : "delta.portal.example";
    let labelAct = live ? "Ver página" : "Vista previa",
      state = blocker || no;
    let titleC = hero(
      "Página pública",
      "Grupo Delta · " + status,
      ghost("PanelTop"),
      go(
        live ? "visit" : "preview",
        ix(live ? "ArrowUpRight" : "Eye", 16) + labelAct,
        "btn",
      ),
    );
    let msg =
      k === "changed"
        ? strip(
            "La página sigue visible en delta.portal.example hasta que guardes la nueva dirección.",
          )
        : k === "publishing"
          ? ok("Publicando la versión guardada…")
          : k === "ready"
            ? ok("Publicamos la página en delta.portal.example.")
            : k === "offline"
              ? ok("La página ya no está visible.")
              : k === "failed"
                ? strip(
                    "No pudimos despublicar la página. Sigue visible. Intentá de nuevo.",
                    true,
                  )
                : k === "siteerror"
                  ? strip(
                      "No pudimos guardar. Tus cambios siguen en edición.",
                      true,
                    )
                  : k === "pageconflict"
                    ? strip(
                        "Otra persona guardó una versión más reciente. " +
                          go("live", "Revisar versión", "mini"),
                        true,
                      )
                    : "";
    let pub =
      '<section class="box pub">' +
      line(
        "Globe",
        label,
        blocker
          ? "Publicación bloqueada · 14/12/2026"
          : no
            ? "Guardá una dirección para publicar."
            : live
              ? "Visible para todos"
              : "Al publicar se usa la versión guardada.",
        state
          ? ic(blocker ? "whyblocked" : "whyaddr", "Info", "Ver qué hacer")
          : go(
              live ? "unpublish" : "ready",
              "<i></i>",
              "sw " + (live ? "yes" : ""),
              live ? "Despublicar" : "Publicar",
            ).replace(
              "<button",
              '<button role="switch" aria-checked="' +
                live +
                '" ' +
                (k === "publishing" ? "disabled" : ""),
            ),
      ) +
      "</section>";
    let saved = k === "initial" ? "" : "Grupo Delta";
    let edit =
      '<div class="logoedit">' +
      (simple ? ghost("Image") : mark) +
      "<div><b>Logo</b><small>PNG, JPEG o WebP · Hasta 512 KiB</small></div>" +
      go("demoLogo", "Subir imagen", "mini") +
      (simple ? "" : ic("nologo", "Trash2", "Quitar imagen")) +
      "</div>" +
      (k === "badlogo"
        ? warn("Elegí una imagen PNG, JPEG o WebP de hasta 512 KiB.")
        : "");
    let slugInfo =
      k === "reserved"
        ? warn("Esa dirección está reservada.")
        : k === "taken"
          ? warn("Esa dirección ya está en uso.")
          : k === "free"
            ? '<small class="valid">La dirección está disponible.</small>'
            : "";
    edit +=
      '<div class="fieldsC">' +
      field(
        "Dirección de la página",
        '<div class="host">' +
          inp(slug, "tu-nombre") +
          "<span>.portal.example</span></div>" +
          slugInfo,
      ) +
      field("Nombre de la página *", inp(saved)) +
      field(
        "Descripción",
        '<textarea rows="2">' + (saved ? descr : "") + "</textarea>",
      ) +
      "</div>";
    let contacts =
      '<div class="fieldsC">' +
      [
        [
          "Correo de contacto",
          k === "badmail" ? "ventas@" : "ventas@delta.example",
        ],
        ["Teléfono", "+54 11 5550 0123"],
        ["Dirección", "Av. del Puerto 120, Rosario"],
        ["Sitio web", "https://delta.example"],
      ]
        .map(([l, v], j) =>
          field(
            l,
            inp(saved ? v : "") +
              (j === 0 && k === "badmail"
                ? warn("Revisá el formato del correo.")
                : ""),
          ),
        )
        .join("") +
      "</div>";
    let main =
      titleC +
      msg +
      pub +
      '<div class="sitecols">' +
      box("Página", "PanelTop", edit) +
      box("Contacto", "Mail", contacts) +
      "</div>";
    let over = "",
      back = live ? "live" : "draft";
    if (n === 5)
      over = modal(
        k === "visit" ? "Página publicada" : "Vista previa",
        '<div class="public"><div class="cover"></div>' +
          (simple ? "" : mark) +
          "<h2>Grupo Delta</h2><p>" +
          descr +
          "</p>" +
          (simple
            ? ""
            : line("Mail", "ventas@delta.example", "Contacto") +
              line("Phone", "+54 11 5550 0123", "Teléfono") +
              line("MapPin", "Av. del Puerto 120, Rosario", "Dirección") +
              line("Globe", "delta.example", "Sitio web")) +
          "</div>",
        back,
        backbtn(back),
      );
    if (["unpublish", "unpublishing"].includes(k))
      over = modal(
        "¿Despublicar la página?",
        "<p>Deja de verse en <b>delta.portal.example</b>. La podés volver a publicar cuando quieras.</p>",
        "live",
        k === "unpublishing"
          ? '<div class="actions"><button class="btn" disabled>Despublicando…</button></div>'
          : actions("live", "Despublicar", "offline", true),
      );
    if (["whyblocked", "noReason", "whyaddr"].includes(k)) {
      let dest = no ? "noaddr" : "blocked";
      over = modal(
        no ? "Página sin dirección" : "Página despublicada",
        strip(
          no
            ? "La página necesita una dirección para publicarse."
            : k === "noReason"
              ? "La plataforma la revisó."
              : "El sitio de contacto no corresponde a la organización.",
          true,
        ) +
          "<ol><li>" +
          (no
            ? "Elegí la dirección de la página.</li><li>Guardá los cambios."
            : "Corregí los datos de la página.</li><li>Pedí a Plataforma que la habilite.") +
          "</li></ol>",
        dest,
        backbtn(dest),
      );
    }
    return [main, over, tools(blocker ? "blocked" : back, "savesite", dirty)];
  }
  const entries = [
    [
      "change",
      "Cambió los roles de Tomás Acosta",
      "Delta S.A.",
      "Lucía Fernández",
      "Roles",
      "10:42",
      "Users",
      "Roles en la empresa",
      "Solo lectura",
      "Administrador",
    ],
    [
      "invite",
      "Invitó a m•••@d•••.example",
      "Delta S.A.",
      "Lucía Fernández",
      "Usuarios",
      "09:38",
      "Mail",
      "Roles en la empresa",
      "",
      "Solo lectura",
    ],
    [
      "api",
      "Actualizó los datos de la empresa",
      "Delta Sur S.R.L.",
      "Integración",
      "Empresas",
      "09:14",
      "Building2",
      "Nombre",
      "Delta Sur",
      "Delta Sur S.R.L.",
    ],
    [
      "revoked",
      "Revocó una invitación",
      "Grupo Delta",
      "Lucía Fernández",
      "Usuarios",
      "08:23",
      "Mail",
      "Estado",
      "Invitación pendiente",
      "Invitación revocada",
    ],
    [
      "former",
      "Cambió la configuración",
      "Grupo Delta",
      "Javier Soto",
      "Configuración",
      "17:35",
      "Settings2",
      "Moneda",
      "USD",
      "ARS",
    ],
    [
      "system",
      "Venció una invitación",
      "Grupo Delta",
      "Sistema",
      "Usuarios",
      "14:27",
      "Clock3",
      "Estado",
      "Invitación pendiente",
      "Invitación vencida",
    ],
    [
      "external",
      "Aprobó la organización",
      "Grupo Delta",
      "Plataforma",
      "Organización",
      "11:30",
      "ShieldCheck",
      "Estado",
      "Espera aprobación",
      "Activa",
    ],
  ];
  const security = [
    [
      "login",
      "Ingresó con Google",
      "Clara Pérez",
      "Clara Pérez",
      "Ingresos",
      "11:43",
      "LogIn",
      "",
      "Persona",
    ],
    [
      "ipv6",
      "Suspendió una organización",
      "Omega S.A.",
      "Martín Sosa",
      "Organizaciones",
      "10:36",
      "Building2",
      "Pedido del responsable",
      "Operador",
      "2001:db8:1234:…",
    ],
    [
      "factor",
      "Confirmó su identidad",
      "Martín Sosa",
      "Martín Sosa",
      "Ingresos",
      "10:09",
      "ShieldCheck",
      "Segundo factor",
      "Operador",
    ],
    [
      "auto",
      "Cerró una cuenta",
      "Cuenta eliminada",
      "Sistema",
      "Cuentas",
      "09:44",
      "UserRound",
      "Fin del plazo de baja",
      "Automático",
    ],
    [
      "notgiven",
      "Modificó la configuración",
      "Plataforma",
      "Julia Álvarez",
      "Configuración",
      "19:02",
      "Settings2",
      "",
      "Operador",
      "192.0.2.•••",
    ],
    [
      "badlogin",
      "Falló el ingreso",
      "Sin dato",
      "Sin dato",
      "Ingresos",
      "12:03",
      "ShieldAlert",
      "Método no disponible",
      "Persona",
    ],
    [
      "event",
      "Aprobó la organización",
      "Grupo Delta",
      "Martín Sosa",
      "Organizaciones",
      "11:30",
      "ShieldCheck",
      "Datos comerciales revisados",
      "Operador",
      "192.0.2.•••",
    ],
    [
      "wapp",
      "Ingresó por WhatsApp",
      "Clara Pérez",
      "Clara Pérez",
      "Ingresos",
      "09:10",
      "LogIn",
      "",
      "Persona",
    ],
  ];
  const statuses = {
    aload: "Cargando movimientos…",
    pload: "Cargando eventos…",
    pno: "No hay eventos para mostrar",
    ano: "No hay movimientos para mostrar",
    anone: "Nada coincide con los filtros",
    pnone: "Nada coincide con los filtros",
    perr: "No pudimos leer los eventos",
    aerr: "No pudimos leer los movimientos",
    limit: "Esperá 30 segundos para volver a consultar",
    denied: "Ya no tenés acceso a la auditoría",
    pdenied: "Ya no tenés acceso a la auditoría",
    noorg: "Organización no disponible",
  };
  function audit(k, n) {
    let p = n >= 12,
      base = p ? "security" : "audit",
      filter = p ? "pfilter" : "filter",
      label = p ? "Plataforma" : "Grupo Delta",
      list = p ? security : entries,
      old = k.endsWith("older"),
      item = list.find((a) => a[0] === k);
    let selected = ["byorg", "bylogin", "byplat", "byrole"].includes(k);
    let hdr = hero(
      "Auditoría",
      p
        ? "Seguridad e ingresos · Hora del operador"
        : "Actividad de Grupo Delta · Hora de la organización",
      ghost("ClipboardList"),
      p ? go("help", ix("Info", 15) + " Ingresos", "btn") : "",
    );
    let srch =
      '<div class="auditSearch">' +
      ix("Search", 18) +
      '<input aria-label="Buscar en la auditoría" placeholder="Buscar en la auditoría" value="' +
      (k.endsWith("none") ? "Sin coincidencias" : "") +
      '"></div>';
    let sels = [
      ["Período", ["Todo", "Hoy", "Últimos 7 días", "Últimos 30 días"]],
      [
        p ? "Tipo" : "Tema",
        p
          ? [
              "Todos los tipos",
              "Ingresos",
              "Organizaciones",
              "Cuentas",
              "Operadores",
              "Configuración",
            ]
          : [
              "Todos los temas",
              "Usuarios",
              "Roles",
              "Empresas",
              "Configuración",
              "Organización",
            ],
      ],
      [
        p ? "Organización" : "Quién",
        p
          ? ["Todas las organizaciones", "Grupo Delta", "Omega S.A."]
          : [
              "Todas las personas",
              "Lucía Fernández",
              "Javier Soto",
              "Sistema",
              "Plataforma",
              "Integración",
            ],
      ],
    ];
    let defs = [
      0,
      k === "bylogin" ? 1 : k === "byrole" ? 2 : 0,
      k === "byplat" ? 4 : k === "byorg" ? 1 : 0,
    ];
    let controls = sels
      .map(([l, v], i) => field(l, opts(l, v, defs[i])))
      .join("");
    let filters =
      '<div class="box auditFilters">' +
      srch +
      go(
        filter,
        ix("SlidersHorizontal", 16) + (selected ? "Filtros · 1" : "Filtros"),
        "btn",
      ) +
      go(base, "Limpiar", "mini clearQ") +
      "</div>";
    const when = (j) =>
      ["16/12", "16/12", "16/12", "16/12", "15/12", "14/12", "13/12", "12/12"][
        j
      ] + "/2026";
    let rows = list
      .map(
        ([key, what, where, who, cat, time, icon, whatelse], j) =>
          '<button class="movement" data-day="' +
          when(j) +
          '" data-cat="' +
          cat +
          '" data-actor="' +
          (p ? where : who) +
          '" data-go="' +
          key +
          '"><span class="stamp">' +
          when(j) +
          "<small>" +
          time +
          '</small></span><span class="moveTitle">' +
          ghost(icon) +
          "<span><b>" +
          what +
          "</b><small>" +
          cat +
          '</small></span></span><span class="where">' +
          where +
          '</span><span class="actor">' +
          who +
          "</span>" +
          (p
            ? '<span class="reason ' +
              (whatelse ? "" : "vacant") +
              '">' +
              (whatelse || "—") +
              "</span>"
            : "") +
          ix("ChevronRight", 15) +
          "</button>",
      )
      .join("");
    let notice = (key) =>
      '<div class="notice">' +
      ghost(
        key.endsWith("err")
          ? "TriangleAlert"
          : key.endsWith("denied")
            ? "ShieldAlert"
            : key === "limit"
              ? "Clock3"
              : "Search",
      ) +
      "<h2>" +
      statuses[key] +
      "</h2>" +
      (key.endsWith("load")
        ? '<div class="skeleton"></div>'
        : key.endsWith("none")
          ? go(base, "Limpiar filtros", "btn primary clearQ")
          : key.endsWith("err")
            ? go(base, "Reintentar", "btn primary")
            : "") +
      "</div>";
    if (["denied", "noorg", "pdenied"].includes(k)) return [notice(k), "", ""];
    let col =
      '<div class="movement colHead"><b>Fecha y hora</b><b>Qué pasó</b><b>' +
      (p ? "Sobre" : "Dónde") +
      "</b><b>Quién</b>" +
      (p ? "<b>Motivo</b>" : "") +
      "<i></i></div>";
    let body =
      hdr +
      filters +
      '<section class="box movements ' +
      (p ? "private" : "") +
      '">' +
      (statuses[k]
        ? notice(k)
        : col +
          rows +
          '<div class="zeroC" hidden>' +
          notice("anone") +
          '</div><div class="cursor">' +
          go(base, ix("ChevronLeft", 15) + " Más recientes", "mini recent") +
          go(
            p ? "polder" : "older",
            "Anteriores " + ix("ChevronRight", 15),
            "mini older",
          ) +
          "</div>") +
      "</section>";
    let over = "";
    if (k === filter || ["orgs", "people"].includes(k))
      over = modal(
        p ? "Filtrar eventos" : "Filtrar movimientos",
        '<div class="filterForm">' +
          controls +
          "</div>" +
          (k === filter
            ? go(
                p ? "orgs" : "people",
                p ? "Buscar una organización" : "Buscar una persona",
                "mini",
              )
            : '<div class="pick">' +
              inp("", "Buscar") +
              sels[2][1]
                .slice(1)
                .map((t, j) =>
                  go(
                    "pick",
                    t + (!p && !j ? "<small>lucia@delta.example</small>" : ""),
                    "mini",
                  ),
                )
                .join("") +
              "</div>"),
        base,
        '<div class="actions">' +
          go(base, "Limpiar", "btn clearQ") +
          go("apply", "Aplicar filtros", "btn primary") +
          "</div>",
      );
    if (item) {
      let [id, what, where, who, cat, time, icon, a, b, c] = item;
      let head = line(icon, cat, when(list.indexOf(item)) + " · " + time);
      let data =
        '<div class="infoC">' +
        txt(p ? "Sobre" : "Dónde", where) +
        txt("Quién", who + (p ? " · " + b : "")) +
        (p
          ? txt("Motivo", a || "Sin dato") +
            txt("Dirección IP", c || "Sin dato")
          : "") +
        "</div>";
      let delta =
        '<div class="deltaC"><b>' +
        a +
        "</b><div>" +
        (b ? "<del>" + b + "</del>" + ix("ArrowRight", 16) : "") +
        "<strong>" +
        c +
        "</strong></div></div>";
      over = modal(what, head + data + (p ? "" : delta), base, backbtn(base));
    }
    return [body, over, p ? pfoot : footer];
  }
  const prototypes = {};
  for (let [, n, k] of stateMeta) {
    const p = n >= 12,
      [body, over, end] = (n < 4 ? settings : n < 8 ? site : audit)(k, n),
      title = n < 4 ? "Configuración" : n < 8 ? "Página pública" : "Auditoría";
    let h = p
      ? nav(true)
          .split('<aside class="menu">')[0]
          .replace(
            side("Layers", "Gestión", true, true),
            side("Layers", "Gestión", false, true),
          )
          .replace(
            side("ShieldCheck", "Administración", false, true),
            side("ShieldCheck", "Administración", true, true),
          ) +
        '<aside class="menu"><strong>Administración</strong>' +
        side("ClipboardList", "Auditoría", true) +
        side("Files", "Legales") +
        side("Settings2", "Configuración") +
        "</aside>"
      : frame
          .replace(
            side("LayoutGrid", "Módulos", true),
            side("LayoutGrid", "Módulos"),
          )
          .replace(
            /<div class="navitem[^>]*>[^<]*<svg[\s\S]*?<\/div>/g,
            (x) => {
              const t = x.replace(/<[^>]+>/g, ""),
                id = {
                  Configuración: "prefs",
                  "Página pública": "draft",
                  Auditoría: "audit",
                }[t];
              return id
                ? x
                    .replace(
                      '<div class="navitem',
                      '<button data-go="' +
                        id +
                        '" class="navitem' +
                        (t === title ? " navOn" : ""),
                    )
                    .replace("</div>", "</button>")
                : x;
            },
          );
    let top = head
      .replace(
        "<span>Inicio</span>",
        "<span>" + (p ? "Plataforma" : "Administración") + "</span>",
      )
      .replace(account, p ? operator : account)
      .replaceAll("Módulos", title)
      .replace(
        "Grupo Delta</small></div></div></div>",
        (p ? "Plataforma" : "Grupo Delta") + "</small></div></div></div>",
      )
      .replace(ix("ChevronLeft", 23), "");
    prototypes[k] =
      '<div class="app ' +
      (p ? "pl" : "bu") +
      '" data-key="' +
      k +
      '">' +
      h +
      "<main>" +
      top +
      '<div class="flow">' +
      body +
      "</div>" +
      end +
      "</main>" +
      over +
      "</div>";
  }

  const states = prototypes,
    meta = stateMeta;
  const $ = (s) => document.querySelector(s),
    $$ = (s) => Array.from(document.querySelectorAll(s));
  let key = "prefs",
    current = 0,
    cache = {},
    last;
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9@]/g, "");

  let queries = [
      ["", 0, 0, 0],
      ["", 0, 0, 0],
    ],
    page = [0, 0],
    index = 0;
  function refresh(r) {
    let q = queries[index],
      j = 0,
      n = 0,
      rows = Array.from(r.querySelectorAll("button.movement"));
    if (!rows.length) return;
    let f = r.querySelector(".auditSearch input");
    f.value = q[0];
    let pick = Array.from(r.querySelectorAll(".filterForm select"));
    pick.forEach((x, i) => (x.selectedIndex = q[i + 1]));
    let count = q.slice(1).filter(Boolean).length;
    r.querySelector(".auditFilters .btn").lastChild.textContent =
      "Filtros" + (count ? " · " + count : "");
    r.querySelector(".clearQ").hidden = !count && !q[0];
    let cats = index
      ? [
          "",
          "Ingresos",
          "Organizaciones",
          "Cuentas",
          "Operadores",
          "Configuración",
        ]
      : ["", "Usuarios", "Roles", "Empresas", "Configuración", "Organización"];
    let whom = index
      ? ["", "Grupo Delta", "Omega S.A."]
      : [
          "",
          "Lucía Fernández",
          "Javier Soto",
          "Sistema",
          "Plataforma",
          "Integración",
        ];
    let match = rows.filter(
      (x) =>
        (q[1] !== 1 || x.dataset.day === "16/12/2026") &&
        (!q[2] || x.dataset.cat === cats[q[2]]) &&
        (!q[3] || x.dataset.actor === whom[q[3]]) &&
        norm(x.textContent).includes(norm(q[0])),
    );
    if (match.length <= 5) page[index] = 0;
    for (let x of rows)
      x.hidden = !match.slice(5 * page[index], 5 * page[index] + 5).includes(x);
    r.querySelector(".zeroC").hidden = !!match.length;
    r.querySelector(".recent").hidden = !page[index];
    r.querySelector(".older").hidden = !!page[index] || match.length <= 5;
  }
  function show(id) {
    if (!states[id]) return;
    key = id;
    const entry = meta.find((x) => x[2] === id);
    current = entry[1];
    [mount].forEach((view) => {
      view.innerHTML = states[id];
      const r = view.firstElementChild,
        dialog = r.querySelector(".veil");
      if (dialog)
        for (let child of r.children) if (child !== dialog) child.inert = true;

      index = current >= 12 ? 1 : 0;
      refresh(r);
      if (
        [
          "contact",
          "badmail",
          "verify",
          "verified",
          "pending",
          "removed",
          "domerr",
        ].includes(id)
      )
        r.querySelector(".flow").scrollTop = 9999;
    });
  }
  function choose(id) {
    let n = meta.find((x) => x[2] === id)?.[1] || 0;
    index = n >= 12 ? 1 : 0;
    queries[index] = [
      "",
      0,
      id === "byrole" ? 2 : id === "bylogin" ? 1 : 0,
      id === "byplat" ? 4 : id === "byorg" ? 1 : 0,
    ];
    page[index] = id.endsWith("older") ? 1 : 0;
    show(id);
  }
  function pop(r, title, text, links = []) {
    r.querySelector(".floating")?.remove();
    const x = document.createElement("div");
    x.className = "floating";
    x.innerHTML =
      '<div class="pop" role="dialog"><strong></strong><p></p>' +
      links
        .map(([k, l]) => '<button data-go="' + k + '">' + l + "</button>")
        .join("") +
      '<button class="btn" data-go="hide">Cerrar</button></div>';
    x.querySelector("strong").textContent = title;
    x.querySelector("p").textContent = text;
    r.append(x);
    x.querySelector("button").focus();
  }

  document.addEventListener("input", (e) => {
    let r = e.target.closest(".app");
    if (!r) return;
    if (e.target.closest(".auditSearch")) {
      queries[index][0] = e.target.value;
      page[index] = 0;
      refresh(r);
    }
    if (e.target.closest(".pick"))
      r.querySelectorAll(".pick button").forEach(
        (b) => (b.hidden = !norm(b.textContent).includes(norm(e.target.value))),
      );
    if (e.target.closest(".fieldsC")) {
      r.querySelector(".sv").disabled = false;
      e.target.closest("label")?.querySelector(".warn")?.remove();
    }
  });
  document.addEventListener("click", (e) => {
    let r = e.target.closest(".app"),
      b = e.target.closest("[data-go]");
    if (!b || !r) return;
    let k = b.dataset.go;
    if (k === "hide") {
      b.closest(".floating").remove();
      last?.focus();
      return;
    }
    last = b;
    if (b.matches(".clearQ")) return choose(k);
    if (k === "pick") {
      let el = r.querySelectorAll(".filterForm select")[2];
      el.value = b.firstChild.textContent;
      return;
    }
    if (k === "apply") {
      queries[index] = [
        queries[index][0],
        ...Array.from(
          r.querySelectorAll(".filterForm select"),
          (x) => x.selectedIndex,
        ),
      ];
      page[index] = 0;
      return show(index ? "security" : "audit");
    }
    if (k === "help")
      return pop(
        r,
        "Conservación de ingresos",
        "Ejemplo con 6 meses de conservación. Se conserva el último ingreso de cada cuenta.",
      );
    if (b.matches(".older,.recent")) {
      page[index] = b.matches(".older") ? 1 : 0;
      return show(index ? "security" : "audit");
    }
    if (k === "copy") {
      b.textContent = "Copiado";
      return;
    }
    if (k === "register") {
      let d = r.querySelector(".inside input").value.trim();
      if (
        d &&
        d !== "delta.example" &&
        d !== "sur.delta.example" &&
        d.includes(".") &&
        !d.includes("@")
      )
        return pop(
          r,
          "Dominio de ejemplo",
          "Para probar la verificación usá sur.delta.example. No se registró ningún dominio.",
        );
      return show(
        !d
          ? "missing"
          : d.includes("@") || !d.includes(".")
            ? "invalid"
            : d === "delta.example"
              ? "duplicate"
              : "verify",
      );
    }
    if (k === "demoLogo")
      return pop(
        r,
        "Imagen de ejemplo",
        "Elegí cómo se vería el resultado. No se suben archivos.",
        [
          ["draft", "Logo admitido"],
          ["badlogo", "Imagen no admitida"],
        ],
      );
    if (k === "rmverified" || k === "done")
      return pop(r, "Demostración", "La maqueta no modifica dominios.");
    if (k === "saveprefs" || k === "savesite") {
      let el = Array.from(r.querySelectorAll(".fieldsC .field")).find((x) =>
        x.querySelector("b").textContent.endsWith("*"),
      );
      if (!el.querySelector("input").value.trim()) {
        el.querySelector("input").focus();
        if (!el.querySelector(".warn"))
          el.insertAdjacentHTML(
            "beforeend",
            '<small class="warn">Completá este campo.</small>',
          );
        return;
      }
      return pop(
        r,
        "Fin de la demostración",
        "No se guardaron datos ni se publicó contenido. Podés consultar los resultados de ejemplo en Situaciones adicionales.",
      );
    }
    if (k === "ready" && !r.querySelector(".sv")?.disabled)
      return pop(
        r,
        "Versión guardada",
        "La publicación usa los datos guardados. Tus cambios locales no se envían en esta muestra.",
      );
    const device = mount;
    show(k);
    let target =
      device.querySelector(".dialog header button") ||
      device.querySelector('[data-go="' + key + '"]') ||
      device.querySelector(".flow");
    if (target) {
      if (!target.matches("button")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  });
  document.addEventListener("keydown", (e) => {
    let r = e.target.closest(".app");
    if (!r) return;
    let dialog = r.querySelector(".floating,.dialog");
    if (!dialog) return;
    if (e.key === "Escape") {
      dialog.querySelector('button[data-go="hide"],header button')?.click();
      return;
    }
    if (e.key === "Tab") {
      let all = Array.from(
        dialog.querySelectorAll("button:not(:disabled),input,select,textarea"),
      ).filter((x) => !x.hidden);
      if (e.target === (e.shiftKey ? all[0] : all.at(-1))) {
        e.preventDefault();
        (e.shiftKey ? all.at(-1) : all[0]).focus();
      }
    }
  });

  choose(mount.dataset.initial);
}
abrirConfiguracion();
