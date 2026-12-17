// Maqueta local V2D. Solo se simulan acciones con datos ficticios.
function abrirPlataforma() {
  const mount = document.querySelector("#dc-root .viewport");
  if (!mount || mount.dataset.initial.includes("{"))
    return requestAnimationFrame(abrirPlataforma);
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
    "Settings2-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-settings-2" aria-hidden="true"><path d="M14 17H5"></path><path d="M19 7h-9"></path><circle cx="17" cy="17" r="3"></circle><circle cx="7" cy="7" r="3"></circle></svg>',
    "ChevronLeft-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
    "ChevronRight-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    "UserRoundPlus-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-round-plus lucide-user-plus-2" aria-hidden="true"><path d="M2 21a8 8 0 0 1 13.292-6"></path><circle cx="10" cy="8" r="5"></circle><path d="M19 16v6"></path><path d="M22 19h-6"></path></svg>',
    "Info-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "Layers-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-layers lucide-layers-3" aria-hidden="true"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"></path><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"></path><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"></path></svg>',
    "RefreshCcw-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-refresh-ccw" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"></path><path d="M16 16h5v5"></path></svg>',
    "LogIn-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-log-in" aria-hidden="true"><path d="m10 17 5-5-5-5"></path><path d="M15 12H3"></path><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path></svg>',
    "UserRoundPlus-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-round-plus lucide-user-plus-2" aria-hidden="true"><path d="M2 21a8 8 0 0 1 13.292-6"></path><circle cx="10" cy="8" r="5"></circle><path d="M19 16v6"></path><path d="M22 19h-6"></path></svg>',
    "Mail-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-mail" aria-hidden="true"><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"></path><rect x="2" y="4" width="20" height="16" rx="2"></rect></svg>',
    "Layers-21":
      '<svg xmlns="http://www.w3.org/2000/svg" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-layers lucide-layers-3" aria-hidden="true"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"></path><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"></path><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"></path></svg>',
    "LockKeyhole-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lock-keyhole" aria-hidden="true"><circle cx="12" cy="16" r="1"></circle><rect x="3" y="10" width="18" height="12" rx="2"></rect><path d="M7 10V7a5 5 0 0 1 10 0v3"></path></svg>',
    "Eye-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-eye" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"></path><circle cx="12" cy="12" r="3"></circle></svg>',
    "Send-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-send" aria-hidden="true"><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"></path><path d="m21.854 2.147-10.94 10.939"></path></svg>',
    "X-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>',
    "Info-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "ShieldCheck-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    "Clock3-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clock-3" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6h4"></path></svg>',
    "Globe-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-globe" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>',
    "MessageCircle-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-message-circle" aria-hidden="true"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"></path></svg>',
    "TriangleAlert-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-triangle-alert lucide-alert-triangle" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>',
    "Gauge-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-gauge" aria-hidden="true"><path d="m12 14 4-4"></path><path d="M3.34 19a10 10 0 1 1 17.32 0"></path></svg>',
    "Bot-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bot" aria-hidden="true"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg>',
    "Plug-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plug" aria-hidden="true"><path d="M12 22v-5"></path><path d="M15 8V2"></path><path d="M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z"></path><path d="M9 8V2"></path></svg>',
    "ShieldCheck-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    "LockKeyhole-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lock-keyhole" aria-hidden="true"><circle cx="12" cy="16" r="1"></circle><rect x="3" y="10" width="18" height="12" rx="2"></rect><path d="M7 10V7a5 5 0 0 1 10 0v3"></path></svg>',
    "KeyRound-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-key-round" aria-hidden="true"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"></path><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"></circle></svg>',
    "Search-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>',
    "SlidersHorizontal-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sliders-horizontal" aria-hidden="true"><path d="M10 5H3"></path><path d="M12 19H3"></path><path d="M14 3v4"></path><path d="M16 17v4"></path><path d="M21 12h-9"></path><path d="M21 19h-5"></path><path d="M21 5h-7"></path><path d="M8 10v4"></path><path d="M8 12H3"></path></svg>',
    "ArrowUpDown-13":
      '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-up-down" aria-hidden="true"><path d="m21 16-4 4-4-4"></path><path d="M17 20V4"></path><path d="m3 8 4-4 4 4"></path><path d="M7 4v16"></path></svg>',
    "ChevronRight-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    "UserRoundX-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-round-x lucide-user-x-2" aria-hidden="true"><path d="m16.5 16.5 5 5"></path><path d="M2 21a8 8 0 0 1 11.531-7.18"></path><path d="m21.5 16.5-5 5"></path><circle cx="10" cy="8" r="5"></circle></svg>',
    "Search-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>',
    "ChevronLeft-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
    "ChevronRight-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    "Calendar-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar" aria-hidden="true"><path d="M8 2v3"></path><path d="M16 2v3"></path><rect x="3" y="3" width="18" height="18" rx="2"></rect><path d="M3 9h18"></path></svg>',
    "ArrowDown-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-down" aria-hidden="true"><path d="M12 5v14"></path><path d="m19 12-7 7-7-7"></path></svg>',
    "ScrollText-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-scroll-text" aria-hidden="true"><path d="M15 12h-5"></path><path d="M15 8h-5"></path><path d="M19 17V5a2 2 0 0 0-2-2H4"></path><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"></path></svg>',
    "ArrowUpDown-12":
      '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-up-down" aria-hidden="true"><path d="m21 16-4 4-4-4"></path><path d="M17 20V4"></path><path d="m3 8 4-4 4 4"></path><path d="M7 4v16"></path></svg>',
    "FileText-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg>',
    "EllipsisVertical-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-ellipsis-vertical lucide-more-vertical" aria-hidden="true"><circle cx="12" cy="12" r="1"></circle><circle cx="12" cy="5" r="1"></circle><circle cx="12" cy="19" r="1"></circle></svg>',
    "CalendarClock-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar-clock" aria-hidden="true"><path d="M16 14v2.2l1.6 1"></path><path d="M16 2v3"></path><path d="M21 7.338V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h2.338"></path><path d="M3 9h5.859"></path><path d="M8 2v3"></path><circle cx="16" cy="16" r="6"></circle></svg>',
    "FilePlus2-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-plus-corner lucide-file-plus-2" aria-hidden="true"><path d="M11.35 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v5.35"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M14 19h6"></path><path d="M17 16v6"></path></svg>',
    "Calendar-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar" aria-hidden="true"><path d="M8 2v3"></path><path d="M16 2v3"></path><rect x="3" y="3" width="18" height="18" rx="2"></rect><path d="M3 9h18"></path></svg>',
    "Languages-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-languages" aria-hidden="true"><path d="m5 8 6 6"></path><path d="m4 14 6-6 2-3"></path><path d="M2 5h12"></path><path d="M7 2h1"></path><path d="m22 22-5-10-5 10"></path><path d="M14 18h6"></path></svg>',
    "Loader-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader" aria-hidden="true"><path d="M12 2v4"></path><path d="m16.2 7.8 2.9-2.9"></path><path d="M18 12h4"></path><path d="m16.2 16.2 2.9 2.9"></path><path d="M12 18v4"></path><path d="m4.9 19.1 2.9-2.9"></path><path d="M2 12h4"></path><path d="m4.9 4.9 2.9 2.9"></path></svg>',
    "TriangleAlert-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-triangle-alert lucide-alert-triangle" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>',
    "ShieldAlert-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-alert" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="M12 8v4"></path><path d="M12 16h.01"></path></svg>',
    "Clock3-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clock-3" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6h4"></path></svg>',
    "Mail-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-mail" aria-hidden="true"><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"></path><rect x="2" y="4" width="20" height="16" rx="2"></rect></svg>',
    "LogIn-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-log-in" aria-hidden="true"><path d="m10 17 5-5-5-5"></path><path d="M15 12H3"></path><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path></svg>',
    "CircleCheck-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-check lucide-check-circle-2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m16 9-5.5 5.5L8 12"></path></svg>',
    "Inbox-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-inbox" aria-hidden="true"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"></polyline><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"></path></svg>',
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
        "Registro y altas",
        "signup",
        "Compará el ingreso de personas con el alta de organizaciones. La política elegida no modifica las cuentas existentes.",
        0,
      ],
      [
        "Contacto",
        "contact",
        "Revisá qué correos se muestran en Ingreso y Registro. Ventas y soporte son obligatorios al guardar.",
        1,
      ],
      [
        "Nombre y correos",
        "mail",
        "Separá el nombre de la aplicación, el remitente visible y la dirección de envío de solo lectura.",
        2,
      ],
      [
        "Vista del correo",
        "preview",
        "Verificá cómo queda el nombre y el remitente en un mensaje de ejemplo, sin enviar un correo ni usar un código real.",
        2,
      ],
      [
        "Privacidad y retención",
        "privacy",
        "Distinguí días y meses, el plazo de comentarios MCP y la retención del Asistente si está disponible.",
        3,
      ],
      [
        "Cola de salida",
        "outbox",
        "Revisá cinco plazos y sus unidades. Los cambios aplican a nuevos envíos y respetan los vencimientos especiales.",
        1,
      ],
      [
        "WhatsApp de Plataforma",
        "wa",
        "Revisá países, mensajes de Plataforma, máximo por organización y plazo máximo para responder formularios.",
        4,
      ],
      [
        "Países y costo",
        "countries",
        "Elegí un país y revisá el aviso de costo antes de guardar. El ejemplo no contacta a Meta.",
        5,
      ],
      [
        "Límites del servicio",
        "service",
        "Compará pedidos y ventana por IP, páginas públicas, cuenta y organización. Abrí también los cuatro límites de ingreso.",
        0,
      ],
      [
        "Límites de módulos",
        "modules",
        "Revisá los perfiles de Asistente, WhatsApp e integraciones MCP. No confundir la cuota con un permiso.",
        6,
      ],
      [
        "Guardar configuración",
        "reason",
        "Identificá los cambios globales antes de escribir el motivo. Las partes de módulos guardan su propia versión.",
        7,
      ],
      [
        "Confirmar identidad",
        "check",
        "Si la sesión necesita una prueba reciente, comprobá para qué acción se pide. Este ejemplo no recibe secretos.",
        8,
      ],
      [
        "Recuperaciones",
        "requests",
        "Contrastá el total y los pendientes. Buscá por cuenta, correo o teléfono y abrí un pedido.",
        10,
      ],
      [
        "Filtrar pedidos",
        "filter",
        "Elegí un estado y comprobá que el filtro se mantiene al volver del detalle.",
        10,
      ],
      [
        "Revisar solicitud",
        "review",
        "Compará el método anterior y el nuevo verificado. La decisión requiere motivo y conserva los otros métodos.",
        11,
      ],
      [
        "Pedido sin cuenta",
        "orphan",
        "La falta de cuenta inhabilita la aprobación. Solo se puede rechazar con motivo.",
        11,
      ],
      [
        "Confirmar aprobación",
        "approve",
        "Comprobá el pedido y el destino. Si la prueba está vigente no hace falta renovarla.",
        13,
      ],
      [
        "Confirmar rechazo",
        "reject",
        "Verificá qué decisión se va a confirmar. Un rechazo mantiene los métodos de ingreso.",
        13,
      ],
      [
        "Pedido aprobado",
        "approved",
        "Revisá responsable, momento y motivo interno. El nuevo método pasa a principal, sin crear sesión.",
        11,
      ],
      [
        "Pedido rechazado",
        "rejected",
        "El pedido se consulta sin acciones de decisión. El aviso al destino no incluye el motivo interno.",
        11,
      ],
      [
        "Documentos legales",
        "legal",
        "Compará la versión vigente y la próxima por tipo. La fecha futura no obliga hoy.",
        14,
      ],
      [
        "Nueva versión",
        "editor",
        "Elegí documento, fecha civil y contenido por idioma habilitado. Los textos son ficticios y no tienen validez legal.",
        15,
      ],
      [
        "Confirmar publicación",
        "confirm",
        "Contrastá tipo, número y vigencia antes de publicar. La versión será inmutable y no requiere motivo.",
        15,
      ],
      [
        "Identidad para publicar",
        "publish",
        "Cuando se necesita prueba reciente, la acción debe identificar el documento y la versión. No ingreses códigos reales.",
        16,
      ],
    ],
    alt = [
      [
        "Operador de consulta",
        0,
        "readonly",
        "Se ven valores sin controles de guardado. Los aportes de módulos dependen de su disponibilidad y autorización.",
      ],
      [
        "Alta inmediata",
        0,
        "opened",
        "Las organizaciones nuevas quedan activas al crearlas.",
      ],
      [
        "Registro cerrado",
        0,
        "closed",
        "Solo se admiten personas invitadas y solo Plataforma crea organizaciones.",
      ],
      [
        "Tope fuera de rango",
        0,
        "cap",
        "El tope de organizaciones propias admite de 1 a 50.",
      ],
      [
        "Cambios pendientes",
        0,
        "changed",
        "Descartá la modificación y volvé a los valores originales.",
      ],
      [
        "Configuración modificada",
        0,
        "conflict",
        "Un conflicto no guarda ni registra el intento como un cambio efectivo.",
      ],
      [
        "Cargando configuración",
        0,
        "sload",
        "No se muestran valores por defecto como si ya fueran los guardados.",
      ],
      ["Lectura fallida", 0, "serr", "Recuperá los datos antes de editar."],
      [
        "Acceso retirado",
        0,
        "sdeny",
        "La configuración privada sale de pantalla.",
      ],
      [
        "Contacto sin completar",
        1,
        "first",
        "La carga inicial puede no tener correos. Ambos son necesarios para guardar.",
      ],
      [
        "Correo de ventas incorrecto",
        1,
        "sales",
        "El error queda junto al campo y conserva el contacto de soporte.",
      ],
      [
        "Soporte obligatorio",
        1,
        "support",
        "No reemplaces el dato faltante con el remitente del servicio.",
      ],
      [
        "Dirección extensa",
        1,
        "long",
        "Revisá la edición en celular de un contacto con nombre largo.",
      ],
      [
        "Nombre modificado",
        2,
        "rename",
        "La muestra del correo refleja el nombre en edición.",
      ],
      ["Nombre faltante", 2, "noname", "Pedí el nombre antes de continuar."],
      [
        "Remitente faltante",
        2,
        "nosender",
        "Diferenciá el nombre editable de la dirección de envío.",
      ],
      [
        "Logo con URL inválida",
        2,
        "badlogo",
        "La dirección del logo debe comenzar con HTTPS.",
      ],
      [
        "Retirar el logo",
        2,
        "clearlogo",
        "Un valor vacío quita el logo al guardar. No cambia la marca del panel.",
      ],
      [
        "Correo sin logo",
        3,
        "plain",
        "La identidad sigue siendo legible sin imagen.",
      ],
      [
        "Correo con nombre nuevo",
        3,
        "branded",
        "Verificá asunto y cuerpo con el nombre modificado.",
      ],
      [
        "Ayuda de retención",
        4,
        "policy",
        "Los plazos comunicados en Privacidad deben ser coherentes con los valores del servicio.",
      ],
      [
        "Plazo fuera de rango",
        4,
        "badret",
        "Las invitaciones cerradas requieren al menos siete días.",
      ],
      [
        "Sin aporte del Asistente",
        4,
        "noai",
        "Ocultá la retención de conversaciones si falta la capacidad de configuración.",
      ],
      [
        "Asistente no disponible",
        4,
        "aifail",
        "Una falla de lectura no sustituye el plazo del módulo por cero.",
      ],
      [
        "Comentarios de MCP",
        4,
        "mcp",
        "El plazo de los comentarios de agentes externos se configura en días.",
      ],
      [
        "Excepciones de vigencia",
        5,
        "expiry",
        "Diferenciá códigos, invitaciones, formularios, difusión programada y ventana de chat.",
      ],
      [
        "Respuesta automática inválida",
        5,
        "badbot",
        "La respuesta del bot usa minutos, entre 1 y 60.",
      ],
      [
        "Aviso obligatorio inválido",
        5,
        "badnotice",
        "El aviso obligatorio admite de 24 a 168 horas.",
      ],
      [
        "Versión anterior del servicio",
        5,
        "outold",
        "La lectura no incluye vigencias. No se reemplazan por valores inventados.",
      ],
      [
        "Conflicto en vigencias",
        5,
        "outconf",
        "Volvé a leer la configuración sin repetir automáticamente la escritura.",
      ],
      [
        "Motivo de cambio de plazo",
        5,
        "outreason",
        "El plazo afecta nuevos envíos. La confirmación agrupa las cinco vigencias.",
      ],
      [
        "Módulo ausente",
        6,
        "nowa",
        "La configuración del núcleo sigue disponible sin la sección de WhatsApp.",
      ],
      [
        "No se pudo leer WhatsApp",
        6,
        "waerr",
        "Se distingue un error de carga de una lista de países vacía.",
      ],
      [
        "Ayuda de formularios",
        6,
        "flow",
        "Reducir el máximo cambia formularios enviados después del ajuste.",
      ],
      [
        "Máximo fuera de rango",
        6,
        "badflow",
        "La vigencia máxima de respuesta admite de 1 a 168 horas.",
      ],
      [
        "Límite de chats inválido",
        6,
        "walimit",
        "El máximo por organización se expresa en días.",
      ],
      [
        "Elegir países",
        7,
        "pick",
        "Buscá en los ejemplos y elegí varios países desde el catálogo.",
      ],
      [
        "Sin países",
        7,
        "none",
        "La lista vacía no equivale a todos los países.",
      ],
      [
        "País agregado",
        7,
        "cost",
        "Queda visible el aviso de tarifa del país incorporado.",
      ],
      [
        "Límites de ingreso",
        8,
        "access",
        "Compará pedir y escribir códigos con abrir y aceptar invitaciones.",
      ],
      [
        "Cantidad inválida",
        8,
        "badcount",
        "Cada perfil necesita un entero positivo dentro de los límites.",
      ],
      [
        "Ventana inválida",
        8,
        "badtime",
        "Un período no puede superar las 24 horas.",
      ],
      [
        "Ventana en segundos",
        8,
        "seconds",
        "Un intervalo de 90 segundos no se redondea en minutos.",
      ],
      [
        "Consultas del Asistente",
        9,
        "quotaai",
        "Diferenciá consultas fijas, conversaciones y prueba de clave nueva.",
      ],
      [
        "Pedidos por credencial MCP",
        9,
        "quotamcp",
        "El límite se refiere a llamadas, independientemente del permiso para usar herramientas.",
      ],
      [
        "Avisos de Meta",
        9,
        "quotawa",
        "El perfil de avisos de Meta es independiente de los envíos salientes.",
      ],
      [
        "Motivo faltante",
        10,
        "noreason",
        "El núcleo exige una explicación antes de continuar.",
      ],
      [
        "Guardando",
        10,
        "saving",
        "Se evita una segunda confirmación mientras se espera respuesta.",
      ],
      [
        "Configuración guardada",
        10,
        "saved",
        "Se informa que la operación terminó. El ejemplo no persiste datos.",
      ],
      [
        "Solo cambió WhatsApp",
        10,
        "part",
        "Se guarda la parte modificada sin pedir motivo del núcleo.",
      ],
      [
        "Guardado parcial",
        10,
        "partial",
        "La configuración general ya se guardó. Revisá la parte pendiente sin repetir lo confirmado.",
      ],
      [
        "Salir con cambios",
        10,
        "leave",
        "Distinguí seguir editando de descartar.",
      ],
      [
        "Identidad vigente",
        11,
        "fresh",
        "El ejemplo continúa al resultado sin otro desafío.",
      ],
      [
        "Código inválido",
        11,
        "wrong",
        "La acción no se completa. No se expone el código.",
      ],
      [
        "Código de recuperación",
        11,
        "backup",
        "La muestra permite reconocer la alternativa sin ingresar una clave.",
      ],
      [
        "Espera por intentos",
        11,
        "timeout",
        "La interfaz informa la espera del servidor sin insistir.",
      ],
      [
        "Cargando pedidos",
        12,
        "rload",
        "La bandeja no informa un total hasta tener la lectura.",
      ],
      [
        "Sin pedidos",
        12,
        "empty",
        "La lista vacía se distingue de una búsqueda sin resultados.",
      ],
      [
        "Error de lectura",
        12,
        "rerr",
        "El operador puede reintentar la consulta.",
      ],
      [
        "Permiso de recuperación retirado",
        12,
        "rdeny",
        "No se vuelve a mostrar la lista ni el detalle.",
      ],
      [
        "Límite temporal",
        12,
        "rate",
        "Respetá la espera indicada antes del reintento.",
      ],
      [
        "Solo pendientes",
        13,
        "pend",
        "El resumen de todos los pedidos se distingue del conjunto filtrado.",
      ],
      [
        "Solo aprobados",
        13,
        "appfilter",
        "Los resultados ya resueltos se abren en modo de consulta.",
      ],
      [
        "Solo rechazados",
        13,
        "rejfilter",
        "La decisión no se vuelve a ofrecer.",
      ],
      [
        "Sin coincidencias",
        13,
        "nomatch",
        "Limpiá los filtros y recuperá el listado.",
      ],
      [
        "Nuevo teléfono verificado",
        14,
        "mobile",
        "Compará un teléfono nuevo con un correo de ingreso anterior.",
      ],
      [
        "Falta el motivo",
        14,
        "rblank",
        "El motivo es obligatorio para cualquiera de las dos decisiones.",
      ],
      [
        "Método ya utilizado",
        14,
        "taken",
        "No se revela la identidad de la otra cuenta. El caso sigue pendiente.",
      ],
      [
        "Método ya asociado",
        14,
        "same",
        "No se duplica el método en la misma cuenta.",
      ],
      [
        "Cuenta de operador",
        14,
        "operator",
        "No se permite recuperar una cuenta exclusiva de Plataforma por esta vía.",
      ],
      [
        "Otra persona resolvió el pedido",
        14,
        "resolved",
        "Hay que actualizar la lista antes de decidir de nuevo.",
      ],
      [
        "Versión distinta",
        14,
        "rconflict",
        "La decisión no se reaplica sobre datos diferentes.",
      ],
      [
        "Pedido no encontrado",
        14,
        "gone",
        "No se conserva la información del pedido ausente.",
      ],
      [
        "Rechazo sin motivo",
        15,
        "orphreason",
        "La ausencia de cuenta no exime de escribir un motivo.",
      ],
      [
        "Rechazar sin cuenta",
        15,
        "orphproof",
        "El propósito de confirmación no inventa una identidad.",
      ],
      [
        "Aprobación en curso",
        16,
        "approving",
        "Se evita confirmar dos veces el mismo pedido.",
      ],
      [
        "Prueba de aprobación fallida",
        16,
        "approvalerror",
        "No se indica que el método cambió.",
      ],
      [
        "Aprobación con prueba vigente",
        16,
        "already",
        "El nuevo destino pasa a ser el método principal sin otro desafío.",
      ],
      [
        "Rechazo en curso",
        17,
        "rejecting",
        "La decisión espera la respuesta antes de comunicar el resultado.",
      ],
      [
        "Prueba de rechazo fallida",
        17,
        "rejecterror",
        "No se muestra una decisión final.",
      ],
      [
        "Aprobación completada",
        18,
        "appdone",
        "El destino nuevo recibe la aprobación. Los demás métodos reciben aviso del cambio.",
      ],
      [
        "Rechazo completado",
        19,
        "rejdone",
        "Se avisa al destino nuevo y se conservan los métodos actuales.",
      ],
      [
        "Cargando documentos",
        20,
        "lload",
        "Evitá deducir que no hay una versión vigente.",
      ],
      ["Error de documentos", 20, "lerr", "La lectura se puede reintentar."],
      [
        "Acceso a legales retirado",
        20,
        "ldeny",
        "Los borradores y la opción de publicar dejan de verse.",
      ],
      [
        "Sin versión programada",
        20,
        "noscheduled",
        "La versión vigente se conserva sin inventar otra fecha.",
      ],
      [
        "Acciones de Privacidad",
        20,
        "menu",
        "Se ofrece publicar una nueva versión. Las ya publicadas no se editan.",
      ],
      [
        "Nueva política de privacidad",
        21,
        "privacynew",
        "El número se calcula por tipo de documento.",
      ],
      [
        "Fecha obligatoria",
        21,
        "blankdate",
        "La vigencia se expresa como fecha civil en la zona del operador.",
      ],
      [
        "Vigencia anterior",
        21,
        "past",
        "No se admite publicar con una fecha anterior a hoy.",
      ],
      [
        "Fecha inexistente",
        21,
        "baddate",
        "Se muestra el formato local y se conserva el contenido.",
      ],
      [
        "Falta contenido en español",
        21,
        "missinges",
        "Indicá el idioma faltante junto a su campo.",
      ],
      [
        "Falta contenido en inglés",
        21,
        "missingen",
        "Conservá el texto de las otras culturas.",
      ],
      [
        "Otra cultura habilitada",
        21,
        "locale",
        "El formulario se adapta a las culturas recibidas. La tercera es ilustrativa.",
      ],
      [
        "Salir del editor",
        21,
        "lback",
        "El operador puede volver a la edición sin publicar.",
      ],
      [
        "Vigencia desde hoy",
        22,
        "today",
        "Al entrar en vigencia alcanza a las cuentas de operadores.",
      ],
      [
        "Confirmación de Privacidad",
        22,
        "privacyconfirm",
        "Comprobá documento, número y fecha. No se solicita motivo.",
      ],
      [
        "Publicando",
        22,
        "publishing",
        "La acción queda pendiente sin habilitar otro envío.",
      ],
      [
        "Error de publicación",
        22,
        "lfail",
        "No se anuncia una versión creada sin la confirmación del servicio.",
      ],
      [
        "Identidad sin confirmar",
        23,
        "proofbad",
        "El error mantiene el propósito de la acción y no publica.",
      ],
      [
        "Método alternativo",
        23,
        "lbackup",
        "Solo se ilustra el estado de la verificación alternativa.",
      ],
      [
        "Publicación programada",
        23,
        "future",
        "La versión futura no obliga hasta la fecha indicada.",
      ],
      [
        "Versión vigente",
        23,
        "now",
        "La aceptación se exigirá también a los operadores.",
      ],
      [
        "Privacidad programada",
        23,
        "privacydone",
        "El listado muestra la nueva versión programada para Privacidad.",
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

  const wrap = (body) => '<div class="fieldsC">' + body + "</div>";
  const row = (name, val, unit, hint = "", error = "") =>
    '<label class="unitrow"><span><b>' +
    name +
    "</b>" +
    (hint ? "<small>" + hint + "</small>" : "") +
    '</span><span class="unitfield"><input inputmode="numeric" value="' +
    val +
    '" aria-label="' +
    name +
    '"><span>' +
    unit +
    "</span></span>" +
    (error ? warn(error) : "") +
    "</label>";
  const msg = (s, ico = "Info") =>
    '<div class="expl">' + ix(ico, 17) + "<span>" + s + "</span></div>";
  const busy = (s) =>
    '<div class="actions"><button class="btn" disabled>' +
    s +
    "…</button></div>";
  const notice = (ico, title, sub = "", id = "", action = "Reintentar") =>
    '<section class="box notice">' +
    ghost(ico) +
    "<h2>" +
    title +
    "</h2><p>" +
    sub +
    "</p>" +
    (id ? go(id, action, "btn primary") : "") +
    "</section>";
  const form = (l, v, err = "", hint = "") =>
    field(l, inp(v, hint) + (err ? warn(err) : ""));
  const purpose = (k, desc, back, next) => {
    let backup = ["backup", "lbackup"].includes(k),
      wrong = ["wrong", "proofbad", "approvalerror", "rejecterror"].includes(k),
      wait = k === "timeout";
    return modal(
      "Confirmá que sos vos",
      '<div class="proof">' +
        ghost("ShieldCheck") +
        "<div><small>Martín Sosa · Plataforma</small><b>" +
        desc +
        "</b></div></div>" +
        (wait
          ? strip("Esperá 30 segundos antes de volver a intentar.", true)
          : '<div class="factor"><b>' +
            (backup ? "Código de recuperación" : "Código del autenticador") +
            '</b><div aria-label="Código simulado">' +
            Array(backup ? 8 : 6)
              .fill("<i>•</i>")
              .join("") +
            "</div>" +
            (wrong
              ? warn("No pudimos confirmar tu identidad. Revisá el código.")
              : "") +
            "</div>") +
        msg("Demostración local. No ingreses códigos reales.", "LockKeyhole") +
        (!wait
          ? go(
              "switchproof",
              backup
                ? "Usar el autenticador"
                : "Usar un código de recuperación",
              "mini",
            )
          : ""),
      back,
      wait ? backbtn(back) : actions(back, "Continuar", next),
    );
  };
  const optsGroup = (l, items, i) =>
    '<div class="switchset"><b>' +
    l +
    "</b><div>" +
    items
      .map(
        ([t, help], j) =>
          '<button class="' +
          (i === j ? "selected" : "") +
          '" aria-pressed="' +
          (i === j) +
          '" data-tip="' +
          help +
          '">' +
          t +
          "</button>",
      )
      .join("") +
    "</div><small>" +
    items[i][1] +
    "</small></div>";
  const example = (name, sender, plain) =>
    '<div class="letter"><div class="envelope">' +
    txt(
      "De",
      '<span class="emailname">' + sender + "</span> · avisos@portal.example",
    ) +
    txt(
      "Asunto",
      '•••••• es tu código de acceso a <span class="appname">' +
        name +
        "</span>",
    ) +
    '</div><div class="paper">' +
    (plain ? "" : '<span class="samplelogo">' + ix("Layers", 21) + "</span>") +
    '<b class="appname">' +
    name +
    '</b><h3>Tu código de acceso</h3><p>Usá este código para ingresar a <span class="appname">' +
    name +
    '</span>.</p><div class="passcode">••••••</div><small>Vence en 10 minutos. Si no lo pediste, ignorá este correo.</small></div></div>';
  const configs = [
    ["signup", "Registro"],
    ["contact", "Contacto"],
    ["mail", "Correos"],
    ["privacy", "Retención"],
    ["outbox", "Cola de salida"],
    ["wa", "WhatsApp"],
    ["service", "Límites"],
  ];
  const amounts = [
    ["Por dirección IP", 300],
    ["Páginas públicas por IP", 60],
    ["Por cuenta", 120],
    ["Por organización", 600],
    ["Pedir un código", 20, 15],
    ["Escribir un código", 30, 15],
    ["Abrir una invitación", 60, 15],
    ["Aceptar una invitación", 10, 15],
    ["Consultas fijas", 20],
    ["Conversaciones", 10],
    ["Probar una clave nueva", 3, 15],
    ["Avisos de Meta", 120],
    ["Pedidos por credencial MCP", 120],
  ];
  function rate(k, a, b) {
    return amounts
      .slice(a, b)
      .map(([l, n, m = 1], j) => {
        let bad = !a && !j,
          secs = bad && k === "seconds",
          time = bad && k === "badtime",
          count = bad && k === "badcount";
        return (
          '<div class="qrow"><b>' +
          l +
          '</b><div><input aria-label="Pedidos · ' +
          l +
          '" inputmode="numeric" value="' +
          (count ? 0 : n) +
          '"><span>cada</span><input aria-label="Cada · ' +
          l +
          '" inputmode="numeric" value="' +
          (secs ? 90 : time ? 25 : m) +
          '">' +
          opts(
            "Unidad · " + l,
            ["segundos", m === 1 ? "minuto" : "minutos", "horas"],
            secs ? 0 : time ? 2 : 1,
          ) +
          "</div>" +
          (time || count
            ? warn(
                time
                  ? "Usá un tiempo de 1 segundo a 24 horas."
                  : "Usá entre 1 y 1.000.000 de pedidos.",
              )
            : "") +
          "</div>"
        );
      })
      .join("");
  }
  const quota = (title, icon, k, a, b) => box(title, icon, rate(k, a, b));
  function settings(k, n) {
    let tab = [0, 1, 2, 2, 3, 4, 5, 5, 6, 6, 0, 0][n],
      ro = k === "readonly",
      dirty =
        [
          "changed",
          "cap",
          "badcount",
          "rename",
          "sales",
          "support",
          "clearlogo",
          "badlogo",
          "badbot",
          "badnotice",
          "badret",
          "badflow",
          "walimit",
          "conflict",
          "cost",
          "none",
          "part",
          "partial",
          "outconf",
          "badtime",
          "seconds",
          "first",
          "noname",
          "nosender",
        ].includes(k) || n >= 10;
    if (k === "nowa") tab = 3;
    if (k === "outreason") tab = 4;
    if (["part", "partial"].includes(k)) tab = 5;
    let c = "",
      over = "",
      banner = "",
      list = configs.filter(([id]) => !(id === "wa" && (ro || k === "nowa")));
    let head = hero(
      "Configuración",
      "Plataforma · Todo el servicio",
      ghost("Settings2"),
      ro
        ? badge("Solo lectura")
        : dirty && !["fresh", "saved"].includes(k)
          ? badge("Sin guardar")
          : "",
    );
    let navC =
      '<div class="tabsD">' +
      list
        .map(([id, name]) =>
          go(id, name, "tabD " + (id === configs[tab][0] ? "current" : "")),
        )
        .join("") +
      "</div>";
    let a = list.findIndex(([id]) => id === configs[tab][0]);
    navC +=
      '<div class="mobileTabs">' +
      ic(
        list[(a + list.length - 1) % list.length][0],
        "ChevronLeft",
        "Sección anterior",
      ) +
      "<label><small>Sección " +
      (a + 1) +
      " de " +
      list.length +
      '</small><select class="which" aria-label="Sección de configuración">' +
      list
        .map(
          ([id, l], j) =>
            '<option value="' +
            id +
            '" ' +
            (a === j ? "selected" : "") +
            ">" +
            l +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      ic(list[(a + 1) % list.length][0], "ChevronRight", "Sección siguiente") +
      "</div>";
    if (tab === 0) {
      let closed = k === "closed";
      c =
        box(
          "Registro y altas",
          "UserRoundPlus",
          optsGroup(
            "Registro de personas",
            [
              ["Abierto", "Cualquier persona puede crear su cuenta."],
              [
                "Cerrado",
                "Solo ingresan las personas invitadas a una organización.",
              ],
            ],
            closed ? 1 : 0,
          ) +
            optsGroup(
              "Alta de organizaciones",
              [
                ["Abierta", "Queda activa al crearla."],
                [
                  "Con aprobación",
                  "Un operador debe aprobar cada organización nueva.",
                ],
                ["Cerrada", "Solo Plataforma puede crear organizaciones."],
              ],
              closed ? 2 : k === "opened" ? 0 : 1,
            ) +
            row(
              "Organizaciones propias por persona",
              k === "cap" ? 51 : dirty ? 5 : 3,
              "máx.",
              "Entre 1 y 50.",
              k === "cap" ? "Usá un número de 1 a 50." : "",
            ),
        ) +
        msg(
          "Las reglas de registro se aplican a las altas nuevas. Las cuentas existentes conservan su acceso.",
        );
    }
    if (tab === 1)
      c =
        box(
          "Contacto",
          "Mail",
          wrap(
            form(
              "Correo de ventas *",
              k === "first"
                ? ""
                : k === "sales"
                  ? "ventas@"
                  : k === "long"
                    ? "atencion.comercial.organizaciones@portal.example"
                    : "ventas@portal.example",
              k === "sales" || k === "first" ? "Ingresá un correo válido." : "",
            ) +
              form(
                "Correo de soporte *",
                ["first", "support"].includes(k)
                  ? ""
                  : "soporte@portal.example",
                ["first", "support"].includes(k)
                  ? "Ingresá un correo válido."
                  : "",
              ),
          ) +
            '<div class="contactPreview"><b>Visibles sin iniciar sesión</b>' +
            line("LogIn", "Ingreso", "Ayuda para acceder al servicio") +
            line(
              "UserRoundPlus",
              "Registro",
              "Consultas antes de crear una cuenta",
            ) +
            "</div>",
        ) +
        msg(
          "Las personas pueden consultar estos contactos desde las pantallas públicas de ingreso y registro.",
        );
    if (tab === 2) {
      let name =
          k === "noname"
            ? ""
            : ["rename", "branded"].includes(k)
              ? "Portal Central"
              : "Portal",
        sender = k === "nosender" ? "" : "Equipo de Portal",
        plain = ["plain", "clearlogo"].includes(k);
      let card = example(name, sender, plain);
      c =
        '<div class="splitD">' +
        box(
          "Nombre y correos",
          "Send",
          form(
            "Nombre de la aplicación *",
            name,
            name ? "" : "Escribí el nombre de la aplicación.",
          ) +
            form(
              "Nombre del remitente *",
              sender,
              sender ? "" : "Escribí el nombre del remitente.",
            ) +
            form(
              "Logo de los correos",
              plain
                ? ""
                : k === "badlogo"
                  ? "http://portal.example/logo.png"
                  : "https://portal.example/logo.png",
              k === "badlogo"
                ? "Usá una dirección que empiece con https://."
                : "",
            ) +
            line(
              "LockKeyhole",
              "avisos@portal.example",
              "Dirección de envío · Solo lectura",
            ) +
            go("preview", ix("Eye", 16) + " Ver ejemplo", "btn showExample"),
        ) +
        box("Así llega", "Mail", card, go("preview", "Ampliar", "mini")) +
        "</div>";
      if (n === 3)
        over = modal("Así llega el correo", card, "mail", backbtn("mail"));
    }
    if (tab === 3) {
      c =
        box(
          "Privacidad y retención",
          "ShieldCheck",
          row(
            "Datos de los ingresos",
            12,
            "meses",
            "Plazo para eliminar la IP y el navegador del ingreso.",
          ) +
            row("Códigos y enlaces", 30, "días") +
            row(
              "Invitaciones cerradas",
              k === "badret" ? 3 : 30,
              "días",
              "Aceptadas, revocadas o vencidas.",
              k === "badret" ? "Usá entre 7 y 3.650 días." : "",
            ) +
            row(
              "Comentarios de integraciones MCP",
              90,
              "días",
              "Comentarios enviados por agentes externos.",
            ) +
            (k === "noai"
              ? ""
              : k === "aifail"
                ? fail("No pudimos leer la retención del Asistente.", "privacy")
                : row(
                    "Conversaciones del Inicio",
                    30,
                    "días",
                    "Historial del Asistente.",
                  )),
          ic("policy", "Info", "Ayuda de privacidad"),
        ) + msg("La política de privacidad tiene que reflejar estos plazos.");
      if (k === "policy")
        over = modal(
          "Privacidad y retención",
          "<p>Revisá los plazos antes de modificar la política de privacidad. Los datos de ingreso se expresan en meses y los demás plazos, en días.</p>" +
            txt("Invitaciones cerradas", "De 7 a 3.650 días") +
            txt("Conversaciones del Asistente", "De 1 a 30 días"),
          "privacy",
          backbtn("privacy"),
        );
    }
    if (tab === 4) {
      c =
        box(
          "Vigencia máxima de la cola de salida",
          "Clock3",
          k === "outold"
            ? strip(
                "Volvé a abrir Configuración para actualizar estas vigencias.",
                true,
              )
            : row(
                "Respuestas automáticas del bot",
                k === "badbot" ? 90 : 15,
                "minutos",
                "De 1 a 60 minutos.",
                k === "badbot" ? "El máximo es de 60 minutos." : "",
              ) +
                row(
                  "Mensajes de chat y plantillas",
                  24,
                  "horas",
                  "Si la ventana de Meta cierra antes, rige ese vencimiento.",
                ) +
                row(
                  "Difusiones",
                  k === "outreason" ? 48 : 24,
                  "horas",
                  "Desde la salida programada.",
                ) +
                row(
                  "Avisos de cuenta y alertas",
                  24,
                  "horas",
                  "Correo y WhatsApp.",
                ) +
                row(
                  "Avisos obligatorios de baja o cierre",
                  k === "badnotice" ? 12 : 72,
                  "horas",
                  "De 24 a 168 horas.",
                  k === "badnotice" ? "El mínimo es de 24 horas." : "",
                ),
          ic("expiry", "Info", "Excepciones de vigencia"),
        ) +
        msg(
          "Cuando vence el plazo, el envío queda como no enviado. El ajuste se aplica a los envíos nuevos.",
        );
      if (k === "expiry")
        over = modal(
          "Cuándo vence cada envío",
          line(
            "Clock3",
            "Chat y plantillas",
            "Vence antes si cierra la ventana de Meta.",
          ) +
            line(
              "Calendar",
              "Difusiones",
              "Se cuentan desde la hora de salida programada.",
            ) +
            line(
              "Mail",
              "Códigos, invitaciones y formularios por WhatsApp",
              "Conservan sus propios vencimientos.",
            ),
          "outbox",
          backbtn("outbox"),
        );
    }
    if (tab === 5) {
      let pick =
        k === "none"
          ? "Sin países"
          : k === "cost"
            ? "Argentina y Uruguay"
            : "Argentina";
      c =
        box(
          "WhatsApp",
          "MessageCircle",
          k === "waerr"
            ? fail("No pudimos cargar la configuración de WhatsApp.", "wa")
            : line(
                "Globe",
                "Países que reciben códigos",
                pick,
                go("countries", "Elegir", "btn"),
              ) +
                (k === "cost"
                  ? strip(
                      "Los códigos a números de Uruguay se pagan con la tarifa de Meta de ese país.",
                      true,
                    )
                  : "") +
                row(
                  "Mensajes de los chats",
                  ["part", "partial"].includes(k) ? 120 : 90,
                  "días",
                  "Número de Plataforma.",
                ) +
                row(
                  "Máximo para las organizaciones",
                  k === "walimit" ? 4000 : 3650,
                  "días",
                  "Retención de mensajes de cada organización.",
                  k === "walimit" ? "El máximo es de 3.650 días." : "",
                ) +
                row(
                  "Plazo máximo para responder formularios",
                  k === "badflow" ? 200 : 168,
                  "horas",
                  "Para los formularios enviados después del cambio.",
                  k === "badflow" ? "Usá entre 1 y 168 horas." : "",
                ),
          ic("flow", "Info", "Ayuda de formularios"),
        ) +
        msg(
          "El país del número determina la tarifa de los códigos de ingreso por WhatsApp.",
        );
      if (k === "flow")
        over = modal(
          "Plazo para responder",
          "<p>El máximo es de 168 horas. Si lo reducís, cambia el plazo de los formularios que se envíen después. Los ya enviados mantienen su vencimiento.</p>",
          "wa",
          backbtn("wa"),
        );
      if (["countries", "pick"].includes(k))
        over = modal(
          "Países que reciben códigos",
          '<div class="pick">' +
            inp("", "Buscar país") +
            ["Argentina · +54", "Chile · +56", "México · +52", "Uruguay · +598"]
              .map(
                (x, j) =>
                  '<label class="country"><input type="checkbox" ' +
                  (!j || (j === 3 && k === "countries") ? "checked" : "") +
                  ">" +
                  x +
                  "</label>",
              )
              .join("") +
            '</div><div class="tariff" ' +
            (k === "pick" ? "hidden" : "") +
            ">" +
            strip(
              "Los códigos a números de Uruguay se pagan con la tarifa de Meta de ese país.",
              true,
            ) +
            "</div>",
          "wa",
          actions("wa", "Listo", "setCountries"),
        );
    }
    if (tab === 6) {
      let g = k === "access" ? 1 : n === 9 ? 2 : 0;
      c =
        '<div class="subD">' +
        ["Servicio", "Ingreso", "Módulos"]
          .map((t, j) =>
            go(
              ["service", "access", "modules"][j],
              t,
              "segD " + (j === g ? "active" : ""),
            ),
          )
          .join("") +
        "</div>" +
        (g === 0
          ? quota("Pedidos de todo el servicio", "Gauge", k, 0, 4)
          : g === 1
            ? quota("Ingreso e invitaciones", "LogIn", k, 4, 8)
            : quota("Asistente", "Bot", k, 8, 11) +
              quota("WhatsApp", "MessageCircle", k, 11, 12) +
              quota("Integraciones", "Plug", k, 12, 13)) +
        msg(
          g === 2
            ? "La cuota por credencial MCP no concede permisos para usar herramientas."
            : "Cada fila indica la cantidad de pedidos admitidos dentro del período elegido.",
        );
    }
    if (["reason", "noreason", "outreason", "saving"].includes(k))
      over = modal(
        "¿Guardar la configuración?",
        line(
          "Settings2",
          "Todo el servicio",
          k === "outreason"
            ? "Difusiones · de 24 a 48 horas"
            : "Organizaciones propias por persona · de 3 a 5",
        ) +
          strip(
            k === "outreason"
              ? "Los envíos ya encolados mantienen su vencimiento."
              : "Este cambio afecta las altas futuras. No modifica organizaciones existentes.",
          ) +
          field(
            "Motivo *",
            '<textarea rows="2" placeholder="Explicá por qué necesitás el cambio">' +
              (k === "noreason"
                ? ""
                : k === "outreason"
                  ? "Ampliamos el plazo de las difusiones."
                  : "Ampliamos el límite para nuevas altas.") +
              "</textarea>" +
              (k === "noreason"
                ? warn("Escribí un motivo para continuar.")
                : ""),
          ),
        "changed",
        k === "saving"
          ? busy("Guardando")
          : actions("changed", "Guardar", "check"),
      );
    if (["check", "wrong", "backup", "timeout"].includes(k))
      over = purpose(k, "Para guardar la configuración", "reason", "saved");
    if (["saved", "fresh"].includes(k))
      banner = ok("Guardamos la configuración.");
    if (["conflict", "outconf"].includes(k))
      banner = strip(
        "Otra persona modificó la configuración. Revisá la versión actual antes de guardar. " +
          go(k === "outconf" ? "outbox" : "signup", "Revisar", "mini"),
        true,
      );
    if (k === "part")
      banner = msg(
        "Solo hay cambios de WhatsApp. Se guarda esta sección con su propia versión.",
      );
    if (k === "partial")
      banner = strip(
        "Guardamos los datos generales. WhatsApp quedó pendiente. Revisá esa sección antes de reintentar.",
        true,
      );
    if (k === "leave") over = leave("changed", "signup");
    if (ro) c = '<fieldset disabled class="readD">' + c + "</fieldset>";
    return [
      head + navC + banner + c,
      over,
      ro
        ? ""
        : tools(
            configs[tab][0],
            "save",
            dirty && !["saved", "fresh"].includes(k),
          ),
    ];
  }
  const leave = (back, dest) =>
    modal(
      "¿Descartar los cambios?",
      "<p>Si salís ahora, vas a perder lo que escribiste.</p>",
      back,
      '<div class="actions">' +
        go(back, "Seguir editando") +
        go(dest, "Descartar", "btn primary danger") +
        "</div>",
    );

  const records = [
    [
      "review",
      "Clara Pérez",
      "16/12/2026",
      "11:20",
      "clara@delta.example",
      "cp@correo.example",
      "Pendiente",
    ],
    [
      "mobile",
      "Tomás Acosta",
      "16/12/2026",
      "10:54",
      "tomas@sur.example",
      "+54 11 5550 0132",
      "Pendiente",
    ],
    [
      "orphan",
      "Sin cuenta",
      "15/12/2026",
      "18:02",
      "ana@oeste.example",
      "ana@correo.example",
      "Pendiente",
    ],
    [
      "approved",
      "Clara Pérez",
      "14/12/2026",
      "14:08",
      "+54 11 5550 0117",
      "clara@delta.example",
      "Aprobado",
    ],
    [
      "rejected",
      "Lucas Ríos",
      "13/12/2026",
      "09:17",
      "lucas@sur.example",
      "lr@correo.example",
      "Rechazado",
    ],
  ];
  const statusOf = (s) =>
    badge(s, s === "Pendiente" ? "amber" : s === "Aprobado" ? "green" : "pink");
  const statesR = ["Todos", "Pendientes", "Aprobados", "Rechazados"];
  function recover(k, n) {
    let fil = ["pend", "appfilter", "rejfilter"].indexOf(k) + 1;
    let header = hero(
      "Recuperaciones",
      k === "empty" ? "Sin pedidos" : "5 pedidos · 3 pendientes",
      ghost("KeyRound"),
    );
    let list =
      '<div class="box auditFilters"><div class="auditSearch">' +
      ix("Search", 18) +
      '<input placeholder="Buscar cuenta, correo o teléfono" aria-label="Buscar pedidos" value="' +
      (k === "nomatch" ? "Nadia" : "") +
      '"></div>' +
      go(
        "filter",
        ix("SlidersHorizontal", 16) + (fil ? statesR[fil] : "Filtros"),
        "btn",
      ) +
      go("requests", "Limpiar", "mini clearQ") +
      "</div>";
    let body =
      '<section class="box tableD"><div class="recRow headD">' +
      ["Cuenta", "Fecha y hora", "Método anterior", "Método nuevo", "Estado"]
        .map((x, i) =>
          [2, 3].includes(i)
            ? "<span>" + x + "</span>"
            : '<button data-sort="' +
              i +
              '">' +
              x +
              ix("ArrowUpDown", 13) +
              "</button>",
        )
        .join("") +
      "</div>" +
      records
        .map(
          ([key, name, date, time, prev, now, s], i) =>
            '<button data-status="' +
            s +
            '" data-go="' +
            key +
            '" class="recRow"><span class="nameD">' +
            (i === 2 ? ghost("UserRoundX") : av(name, i)) +
            "<b>" +
            name +
            '</b></span><span class="day">' +
            date +
            " <small>" +
            time +
            '</small></span><span class="prev">' +
            prev +
            '</span><span class="nextM">' +
            now +
            "</span><span>" +
            statusOf(s) +
            "</span>" +
            ix("ChevronRight", 16) +
            "</button>",
        )
        .join("") +
      '<div class="emptyD" hidden>' +
      notice(
        "Search",
        "Ningún pedido coincide",
        "Probá con otro estado o limpiá la búsqueda.",
        "requests",
        "Limpiar filtros",
      ) +
      '</div><div class="bottomD"><span>1–5 de 5</span><div>' +
      ix("ChevronLeft", 15) +
      " 1 " +
      ix("ChevronRight", 15) +
      "</div></div></section>";
    let no = ["orphan", "orphreason", "orphproof"].includes(k),
      record =
        records[no ? 2 : k === "mobile" ? 1 : n === 18 ? 3 : n === 19 ? 4 : 0];
    let [dest, name, date, time, prev, now, status] = record,
      over = "",
      banner = "";
    if (k === "empty")
      body = notice(
        "Inbox",
        "No hay pedidos de recuperación",
        "Los nuevos pedidos aparecerán acá.",
      );
    if (k === "filter")
      over = modal(
        "Filtrar pedidos",
        '<div class="choices">' +
          statesR
            .map(
              (s, i) =>
                '<label><input type="radio" value="' +
                i +
                '" name="status" ' +
                (i === 1 ? "checked" : "") +
                ">" +
                s +
                "</label>",
            )
            .join("") +
          "</div>",
        "requests",
        actions("requests", "Aplicar", "filterR"),
      );
    if (["appdone", "already"].includes(k))
      banner = ok(
        "Aprobamos el pedido. Avisamos el cambio de método principal.",
      );
    if (k === "rejdone")
      banner = ok("Rechazamos el pedido y avisamos al destino nuevo.");
    let errors = {
      taken: "El método nuevo ya es de otra cuenta.",
      same: "Ese método ya está asociado a esta cuenta.",
      operator: "Las cuentas de operadores no se recuperan desde acá.",
      resolved: "Otra persona ya resolvió este pedido.",
      rconflict: "El pedido cambió. Actualizá la lista antes de decidir.",
    };
    if (n >= 14 && k !== "filter") {
      let decided = n >= 18,
        islocked = !!errors[k],
        empty = ["rblank", "orphreason"].includes(k);
      let summary =
        line(
          "Calendar",
          "Pedido del " + date + " · " + time,
          statusOf(status),
        ) +
        '<div class="methods">' +
        txt("Entraba con", prev) +
        ix("ArrowDown", 15) +
        txt("Método nuevo · Verificado", now) +
        "</div>" +
        txt("Cuenta encontrada", no ? "Ninguna" : name);
      let outcome = decided
        ? '<div class="infoC">' +
          txt("Resolvió", "Martín Sosa") +
          txt("Fecha y hora", date + " · " + (n === 18 ? "15:01" : "10:15")) +
          txt(
            "Motivo interno",
            n === 18
              ? "Revisión de titularidad completada."
              : "Los datos no permiten confirmar la titularidad.",
          ) +
          "</div>"
        : islocked
          ? strip(errors[k], true)
          : strip(
              no
                ? "No encontramos una cuenta con el método anterior. Solo podés rechazar el pedido."
                : "Al aprobar, el método nuevo pasa a ser el principal. Los otros se conservan. Se notifica el cambio.",
              no,
            ) +
            field(
              "Motivo interno *",
              '<textarea rows="2" placeholder="Explicá la decisión">' +
                (empty
                  ? ""
                  : no
                    ? "No se encontró la cuenta original."
                    : "Revisión de titularidad completada.") +
                "</textarea>" +
                (empty ? warn("Escribí el motivo de la decisión.") : ""),
            );
      let foot =
        decided || islocked
          ? backbtn("requests")
          : '<div class="actions multiD">' +
            go("requests", "Cancelar") +
            go(no ? "orphproof" : "reject", "Rechazar", "btn rejectD") +
            go("approve", "Aprobar", "btn primary").replace(
              "<button",
              "<button " + (no ? "disabled" : ""),
            ) +
            "</div>";
      over = modal(
        (decided
          ? "Pedido de "
          : no
            ? "Revisar pedido · "
            : "Revisar pedido de ") + name,
        summary + outcome,
        "requests",
        foot,
      );
      if (n === 16 || n === 17 || k === "orphproof") {
        let pos = n === 16;
        over = purpose(
          k,
          "Para " +
            (pos ? "aprobar" : "rechazar") +
            (no ? " el pedido sin cuenta" : " el pedido de " + name),
          no ? "orphan" : "review",
          pos ? "appdone" : no ? "orphdone" : "rejdone",
        );
        if (k === "approving" || k === "rejecting")
          over = modal(
            "Revisar pedido de " + name,
            summary,
            "requests",
            busy(pos ? "Aprobando" : "Rechazando"),
          );
      }
    }
    return [header + banner + list + body, over, pfoot];
  }
  const terms = "Términos y condiciones",
    privacy = "Política de privacidad";
  function legal(k, n) {
    let priv = ["privacynew", "privacyconfirm", "privacydone"].includes(k),
      type = priv ? privacy : terms,
      num = priv ? 4 : 6,
      now = ["today", "now"].includes(k),
      date = now
        ? "16/12/2026"
        : k === "past"
          ? "15/12/2026"
          : k === "baddate"
            ? "31/02/2027"
            : k === "blankdate"
              ? ""
              : "15/01/2027";
    let done = ["future", "now", "privacydone"].includes(k),
      t = now ? 6 : 5,
      next = k === "future" ? 6 : 0,
      pr = k === "privacydone" ? 4 : k === "noscheduled" ? 0 : 3;
    let main = "",
      over = "",
      end = pfoot;
    if (n === 20 || done) {
      let group = (title, ic, version, when, future, at, id) =>
        '<div class="docrow"><div class="nameD">' +
        ghost(ic) +
        "<b>" +
        title +
        "</b></div><span>" +
        badge("Versión " + version, "green") +
        "</span><span>" +
        when +
        "</span><span>" +
        (future ? badge("Versión " + future, "amber") : "—") +
        "</span><span>" +
        (future ? at : "—") +
        "</span>" +
        icbtn(id, title) +
        "</div>";
      let icbtn = (id, title) =>
        ic(id, "EllipsisVertical", "Acciones de " + title);
      main =
        hero(
          "Documentos legales",
          "2 documentos · " +
            (t + 2 + (next ? 1 : 0) + (pr ? 1 : 0) + (pr === 4 ? 1 : 0)) +
            " versiones publicadas",
          ghost("ScrollText"),
        ) +
        (done
          ? ok(
              "Publicamos la versión " +
                num +
                " de " +
                type +
                ". " +
                (now ? "Vigente desde hoy." : "Vigente desde el " + date + "."),
            )
          : "") +
        '<section class="box docsD"><div class="docrow headD">' +
        ["Documento", "Vigente", "Desde", "Programada", "Desde"]
          .map(
            (l, j) =>
              '<button data-sort="' +
              j +
              '">' +
              l +
              ix("ArrowUpDown", 12) +
              "</button>",
          )
          .join("") +
        "</div>" +
        group(
          terms,
          "FileText",
          t,
          now ? "16/12/2026" : "01/11/2026",
          next,
          "15/01/2027",
          "termsmenu",
        ) +
        group(
          privacy,
          "ShieldCheck",
          2,
          "01/09/2026",
          pr,
          pr === 4 ? "15/01/2027" : "01/01/2027",
          "menu",
        ) +
        "</section>" +
        msg(
          "Una versión programada exige aceptación recién cuando entra en vigencia. Las versiones publicadas no se pueden editar.",
          "CalendarClock",
        );
      if (k === "menu")
        over = modal(
          privacy,
          line(
            "ShieldCheck",
            "Versión 2 vigente",
            "Versión 3 programada · 01/01/2027",
          ),
          "legal",
          actions("legal", "Publicar versión nueva", "privacynew"),
        );
      return [main, over, end];
    }
    const problem = {
      blankdate: "Escribí la fecha de vigencia.",
      baddate: "Escribí una fecha válida en formato dd/mm/aaaa.",
      past: "Elegí hoy o una fecha posterior.",
    };
    const contents = priv
      ? [
          "Explicamos qué datos usamos para prestar el servicio y cómo podés consultarlos.",
          "We explain how we use your data to provide the service and how you can review it.",
        ]
      : [
          "Estas condiciones describen cómo podés usar el portal y administrar los accesos de tu equipo.",
          "These terms describe how you can use the portal and manage access for your team.",
        ];
    const goBack = priv ? "privacynew" : "editor";
    let languages = ["español", "inglés"];
    if (k === "locale") {
      languages.push("portugués");
      contents.push(
        "Estas condições descrevem como usar o portal e gerenciar os acessos da sua equipe.",
      );
    }
    let content = languages
      .map((l, i) => {
        let blank =
          (i === 0 && k === "missinges") || (i === 1 && k === "missingen");
        return field(
          "En " + l + " *",
          '<textarea rows="6" lang="' +
            ["es", "en", "pt"][i] +
            '">' +
            (blank ? "" : contents[i]) +
            "</textarea>" +
            (blank ? warn("Escribí el contenido en " + l + ".") : ""),
        );
      })
      .join("");
    main =
      hero(
        "Publicar versión nueva",
        type + " · Versión " + num,
        ghost("FilePlus2"),
      ) +
      (k === "lfail"
        ? strip(
            "No pudimos publicar la versión. Revisá el listado antes de volver a intentarlo.",
            true,
          )
        : "") +
      box(
        "Versión",
        "Calendar",
        wrap(
          field(
            "Documento *",
            opts("Documento", [terms, privacy], priv ? 1 : 0, "docPick"),
          ) + form("Vigente desde *", date, problem[k], "dd/mm/aaaa"),
        ),
      ) +
      box("Contenido", "Languages", wrap(content)) +
      msg(
        "Desde la vigencia, todas las cuentas deben aceptar la nueva versión, incluidas las de operadores. Una vez publicada no se puede editar.",
        "LockKeyhole",
      );
    end =
      '<div class="decision">' +
      go("lback", "Volver") +
      go(priv ? "privacyconfirm" : "confirm", "Publicar", "btn primary") +
      "</div>";
    if (n === 22 && k !== "lfail")
      over = modal(
        "¿Publicar la versión " + num + "?",
        line("FileText", type, "Vigente desde el " + date) +
          strip(
            "Desde esa fecha todas las cuentas, incluidos los operadores, deberán aceptarla para continuar. Después no podrás editarla.",
            true,
          ),
        goBack,
        k === "publishing"
          ? busy("Publicando")
          : actions(
              goBack,
              "Publicar",
              priv ? "privacyproof" : now ? "todayproof" : "publish",
            ),
      );
    if (n === 23)
      over = purpose(
        k,
        "Para publicar la versión " + num + " de " + type,
        "confirm",
        "future",
      );
    if (k === "lback") over = leave("editor", "legal");
    return [main, over, end];
  }
  const exceptions = {
    sload: "Cargando configuración…",
    rload: "Cargando pedidos…",
    lload: "Cargando documentos…",
    serr: "No pudimos leer la configuración",
    rerr: "No pudimos leer los pedidos",
    lerr: "No pudimos leer los documentos",
    sdeny: "Ya no tenés acceso a Configuración",
    rdeny: "Ya no tenés acceso a Recuperaciones",
    ldeny: "Ya no tenés acceso a Documentos legales",
    gone: "No encontramos el pedido",
    rate: "Esperá 30 segundos para volver a consultar",
  };
  const prototypes = {};
  function makeD(k, n) {
    const settingsView = n < 12,
      rec = n >= 12 && n < 20,
      list = n === 20 || ["now", "future", "privacydone"].includes(k),
      title = settingsView
        ? "Configuración"
        : rec
          ? "Recuperaciones"
          : list
            ? "Documentos legales"
            : "Publicar versión nueva";
    let [body, overlay, foot] = exceptions[k]
      ? [
          notice(
            k.endsWith("deny")
              ? "ShieldAlert"
              : k === "rate"
                ? "Clock3"
                : k.endsWith("load")
                  ? "Loader"
                  : "TriangleAlert",
            exceptions[k],
            k.endsWith("deny") ? "Volvé a las secciones autorizadas." : "",
            k.endsWith("err") || k === "gone"
              ? settingsView
                ? "signup"
                : rec
                  ? "requests"
                  : "legal"
              : "",
          ),
          "",
          "",
        ]
      : (settingsView ? settings : rec ? recover : legal)(k, n);
    let menu = rec
      ? nav(true)
          .replace(
            side("Building2", "Organizaciones", true),
            side("Building2", "Organizaciones"),
          )
          .replace(
            side("RefreshCcw", "Recuperaciones"),
            side("RefreshCcw", "Recuperaciones", true),
          )
      : nav(true)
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
        side("ClipboardList", "Auditoría") +
        side("Files", "Documentos legales", !settingsView) +
        side("Settings2", "Configuración", settingsView) +
        "</aside>";
    let header = head
      .replace("<span>Inicio</span>", "<span>Plataforma</span>")
      .replace(account, operator)
      .replaceAll("Módulos", title)
      .replace(
        "Grupo Delta</small></div></div></div>",
        "Plataforma</small></div></div></div>",
      )
      .replace(
        ix("ChevronLeft", 23),
        !rec && !settingsView && !list
          ? ic("lback", "ChevronLeft", "Volver")
          : "",
      );
    return (
      '<div class="app pl" data-key="' +
      k +
      '">' +
      menu +
      "<main>" +
      header +
      '<div class="flow">' +
      body +
      "</div>" +
      foot +
      "</main>" +
      overlay +
      "</div>"
    );
  }
  for (let [, n, k] of stateMeta) prototypes[k] = makeD(k, n);
  for (let [id, from, changes] of [
    [
      "approvemobile",
      "approve",
      [
        [
          "Para aprobar el pedido de Clara Pérez",
          "Para aprobar el pedido de Tomás Acosta",
        ],
        ['data-go="review"', 'data-go="mobile"'],
        ['data-go="appdone"', 'data-go="mobdone"'],
      ],
    ],
    [
      "rejectmobile",
      "reject",
      [
        [
          "Para rechazar el pedido de Clara Pérez",
          "Para rechazar el pedido de Tomás Acosta",
        ],
        ['data-go="review"', 'data-go="mobile"'],
        ['data-go="rejdone"', 'data-go="mobreject"'],
      ],
    ],
    [
      "termsmenu",
      "menu",
      [
        [
          'role="dialog" aria-modal="true" aria-label="' + privacy + '"',
          'role="dialog" aria-modal="true" aria-label="' + terms + '"',
        ],
        ["<h2>" + privacy + "</h2>", "<h2>" + terms + "</h2>"],
        ["Versión 2 vigente", "Versión 5 vigente"],
        ["Versión 3 programada · 01/01/2027", "Sin versión programada"],
        ["privacynew", "editor"],
      ],
    ],
    [
      "todayproof",
      "publish",
      [
        ['data-go="future"', 'data-go="now"'],
        ['data-go="confirm"', 'data-go="today"'],
      ],
    ],
    [
      "privacyproof",
      "publish",
      [
        [terms, privacy],
        ["versión 6", "versión 4"],
        ["Versión 6", "Versión 4"],
        ['data-go="future"', 'data-go="privacydone"'],
        ['data-go="confirm"', 'data-go="privacyconfirm"'],
      ],
    ],
    [
      "orphdone",
      "rejdone",
      [
        ["Lucas Ríos", "Sin cuenta"],
        ["lucas@sur.example", "ana@oeste.example"],
        ["lr@correo.example", "ana@correo.example"],
        [
          "Los datos no permiten confirmar la titularidad.",
          "No se encontró la cuenta original.",
        ],
      ],
    ],
  ]) {
    let [l, n] = stateMeta.find((x) => x[2] === from);
    stateMeta.push([l, n, id]);
    let h = prototypes[from].replace(
      'data-key="' + from + '"',
      'data-key="' + id + '"',
    );
    for (let [a, b] of changes) h = h.replaceAll(a, b);
    if (id === "termsmenu")
      h =
        prototypes.legal.split("</main>")[0] +
        "</main>" +
        modal(
          terms,
          line("FileText", "Versión 5 vigente", "Sin versión programada"),
          "legal",
          actions("legal", "Publicar versión nueva", "editor"),
        ) +
        "</div>";
    if (id === "privacyproof")
      h =
        prototypes.privacynew.split("</main>")[0] +
        "</main>" +
        purpose(
          "privacyproof",
          "Para publicar la versión 4 de " + privacy,
          "privacyconfirm",
          "privacydone",
        ) +
        "</div>";
    if (id === "todayproof") h = h.replaceAll("15/01/2027", "16/12/2026");
    prototypes[id] = h
      .replace('data-key="legal"', 'data-key="' + id + '"')
      .replace('data-key="privacynew"', 'data-key="' + id + '"');
  }

  for (let [id, source, pos] of [
    ["appdone", "review", true],
    ["already", "review", true],
    ["mobdone", "mobile", true],
    ["mobreject", "mobile", false],
    ["rejdone", "review", false],
    ["orphdone", "orphan", false],
  ]) {
    let [l, n] = stateMeta.find((x) => x[2] === source);
    if (!stateMeta.some((x) => x[2] === id)) stateMeta.push([l, n, id]);
    let rec = records.find((x) => x[0] === source),
      result = pos ? "Aprobado" : "Rechazado";
    let h = prototypes[source]
      .replace('data-key="' + source + '"', 'data-key="' + id + '"')
      .replace("3 pendientes", "2 pendientes")
      .replace(
        'data-status="Pendiente" data-go="' + source + '"',
        'data-status="' + result + '" data-go="' + id + '"',
      );
    let parts = h.split('<div class="veil">');
    let i = parts[0].indexOf('data-go="' + id + '"');
    parts[0] =
      parts[0].slice(0, i) +
      parts[0].slice(i).replace(statusOf("Pendiente"), statusOf(result));
    parts[1] =
      parts[1]
        .replaceAll("Revisar pedido de ", "Pedido de ")
        .replaceAll("Revisar pedido · ", "Pedido · ")
        .replace(statusOf("Pendiente"), statusOf(result))
        .split('<div class="note')[0] +
      '<div class="infoC">' +
      txt("Resolvió", "Martín Sosa") +
      txt("Fecha y hora", "16/12/2026 · 12:05") +
      txt(
        "Motivo interno",
        source === "orphan"
          ? "No se encontró la cuenta original."
          : "Revisión de titularidad completada.",
      ) +
      "</div></div>" +
      backbtn("requests") +
      "</section></div></div>";
    prototypes[id] = parts
      .join('<div class="veil">')
      .replace(
        '<div class="box auditFilters">',
        ok(
          pos
            ? "Aprobamos el pedido. Avisamos el cambio de método principal."
            : "Rechazamos el pedido y avisamos al destino nuevo.",
        ) + '<div class="box auditFilters">',
      );
  }

  for (let [id, title, hint] of [
    [
      "mcp",
      "Comentarios de integraciones MCP",
      "El plazo corresponde a los comentarios de agentes externos. Después de ese plazo se borran los comentarios.",
    ],
    [
      "quotaai",
      "Consultas fijas",
      "El Asistente separa consultas fijas, conversaciones y prueba de una clave. Cada perfil tiene su propia ventana.",
    ],
    [
      "quotamcp",
      "Pedidos por credencial MCP",
      "La cuota se aplica a cada credencial. No modifica los permisos de las herramientas.",
    ],
    [
      "quotawa",
      "Avisos de Meta",
      "Esta cuota corresponde a los avisos entrantes de Meta. No limita el envío de mensajes o difusiones.",
    ],
  ]) {
    let html = prototypes[id],
      pos = html.indexOf("<b>" + title + "</b>"),
      start = html.lastIndexOf('class="', pos);
    prototypes[id] =
      html.slice(0, start) +
      html.slice(start).replace('class="', 'class="attention ');
    prototypes[id] = prototypes[id]
      .replace('<div class="flow">', '<div class="flow">')
      .replace(/<div class="expl">[\s\S]*?<\/div>/, msg(hint));
  }
  prototypes.fresh = prototypes.fresh.replace(
    "Guardamos la configuración.",
    "Identidad vigente. Guardamos la configuración sin pedir otro código.",
  );
  prototypes.already = prototypes.already
    .replace(
      "Aprobamos el pedido. Avisamos el cambio de método principal.",
      "Identidad vigente. El nuevo método ya es el principal.",
    )
    .replace("Método nuevo · Verificado", "Método principal · Verificado");

  const states = prototypes,
    meta = stateMeta;
  const $ = (s) => document.querySelector(s),
    $$ = (s) => Array.from(document.querySelectorAll(s));
  let key = "signup",
    current = 0,
    cache = {},
    last;
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9@]/g, "");

  let readOnly = false,
    sansWA = false,
    stageCountries = null;
  let term = "",
    status = 0,
    edits = {},
    pending = false,
    from = "signup",
    intent = "",
    currentRec = "review",
    version = "editor";
  const filter = (r) => {
    let fld = r.querySelector(".auditSearch input");
    if (!fld) return;
    if (key === "nomatch") term = "Nadia";
    fld.value = term;
    let rows = [...r.querySelectorAll("[data-status]")],
      count = 0;
    let labels = ["Filtros", "Pendientes", "Aprobados", "Rechazados"];
    for (let x of rows) {
      x.hidden = !!(
        (status && x.dataset.status !== labels[status].slice(0, -1)) ||
        !norm(x.textContent).includes(norm(term))
      );
      if (!x.hidden) count++;
    }
    let clear = r.querySelector(".clearQ");
    clear.hidden = !term && !status;
    let mode = r.querySelector(".auditFilters button");
    mode.lastChild.textContent = labels[status];
    if (!rows.length) return;
    r.querySelector(".emptyD").hidden = count !== 0;
    r.querySelector(".bottomD span").textContent = count
      ? "1–" + count + " de " + count
      : "0 pedidos";
  };
  function show(id) {
    if (!states[id]) return;
    key = id;
    const entry = meta.find((x) => x[2] === id);
    current = entry[1];
    [mount].forEach((view) => {
      let m = 0;
      view.innerHTML = states[id];
      const r = view.firstElementChild,
        dialog = r.querySelector(".veil");
      if (dialog)
        for (let child of r.children) if (child !== dialog) child.inert = true;

      let nav = r.querySelector(".tabsD"),
        active = nav?.querySelector(".current");
      if (active)
        nav.scrollLeft =
          active.offsetLeft -
          nav.offsetLeft -
          (nav.clientWidth - active.offsetWidth) / 2;
      if ((readOnly || sansWA) && nav) {
        r.querySelectorAll(
          '.tabsD [data-go="wa"],.which option[value="wa"]',
        ).forEach((x) => x.remove());
        let which = r.querySelector(".which");
        if (which)
          r.querySelector(".mobileTabs small").textContent =
            "Sección " +
            (which.selectedIndex + 1) +
            " de " +
            which.options.length;
        if (readOnly) {
          r.querySelector(".decision")?.remove();
          r.querySelectorAll(
            ".flow .box input,.flow .box select,.flow .box textarea,.switchset button",
          ).forEach((b) => (b.disabled = true));
          if (!r.querySelector(".hero .badge"))
            r.querySelector(".hero").insertAdjacentHTML(
              "beforeend",
              '<span class="badge">Solo lectura</span>',
            );
        }
      }
      if (id === "wa" && stageCountries) {
        r.querySelector(".dx small").textContent =
          stageCountries.join(", ") || "Sin países";
      }
      if (id === "countries" && stageCountries) {
        r.querySelectorAll(".country").forEach(
          (x) =>
            (x.querySelector("input").checked = stageCountries.includes(
              x.textContent.split(" · ")[0],
            )),
        );
        r.querySelector(".tariff").hidden = true;
      }
      if (pending && nav && !r.querySelector(".hero .badge"))
        r.querySelector(".hero").insertAdjacentHTML(
          "beforeend",
          '<span class="badge">Sin guardar</span>',
        );
      if (current < 10 && r.querySelector(".sv") && pending)
        r.querySelector(".sv").disabled = false;
      let fields = Array.from(
        r.querySelectorAll(
          ".flow input,.flow select:not(.which),.flow textarea",
        ),
      );
      if (edits[id])
        fields.forEach((x, i) => {
          if (edits[id][i] != null) x.value = edits[id][i];
        });
      for (let [i, b] of Array.from(r.querySelectorAll(".switchset")).entries())
        if (edits["opt" + i] != null && id === "signup")
          setOpt(b, edits["opt" + i]);
      filter(r);
      if (id === "filter") {
        let buttons = r.querySelectorAll(".choices input");
        buttons.forEach((x) => (x.name = "choice" + m));
        buttons[status || 1].checked = true;
      }
      if (current === 3 && edits.mail) {
        r.querySelectorAll(".appname").forEach(
          (x) => (x.textContent = edits.mail[0]),
        );
        r.querySelectorAll(".emailname").forEach(
          (x) => (x.textContent = edits.mail[1]),
        );
      }
      if (id === "reason" && pending) {
        r.querySelector(".dialog .dx small").textContent =
          "Se aplicarán los cambios generales en edición.";
      }
    });
  }
  function setOpt(s, i) {
    let a = [...s.querySelectorAll("button")];
    a.forEach((x, j) => {
      x.classList.toggle("selected", i === j);
      x.setAttribute("aria-pressed", String(i === j));
    });
    s.querySelector("small").textContent = a[i].dataset.tip;
  }
  function choose(id) {
    readOnly = id === "readonly";
    sansWA = id === "nowa";
    stageCountries = null;
    term = "";
    status = ["pend", "appfilter", "rejfilter"].indexOf(id) + 1;
    edits = {};
    pending = false;
    intent = "";
    currentRec = "review";
    version = "editor";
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
    let f = e.target,
      r = f.closest(".app");
    if (!r) return;
    if (f.classList.contains("which")) {
      move(f.value, mount);
      return;
    }
    if (f.closest(".auditSearch")) {
      term = f.value;
      filter(r);
      return;
    }
    if (f.closest(".pick")) {
      let choice = [...r.querySelectorAll(".country")];
      if (f.type === "checkbox") {
        let item = choice.find(
          (x) => x !== choice[0] && x.querySelector("input").checked,
        );
        let hint = r.querySelector(".tariff");
        hint.hidden = !item;
        if (item)
          hint.querySelector("span").textContent =
            "Los códigos a números de " +
            item.textContent.split(" · ")[0] +
            " se pagan con la tarifa de Meta de ese país.";
      } else
        choice.forEach(
          (x) => (x.hidden = !norm(x.textContent).includes(norm(f.value))),
        );
      return;
    }
    f.closest("label")?.querySelector(".warn")?.remove();
    if (f.classList.contains("docPick")) {
      show(f.selectedIndex ? "privacynew" : "editor");
      return;
    }
    if (!f.closest(".flow")) return;
    edits[key] = Array.from(
      r.querySelectorAll(".flow input,.flow select:not(.which),.flow textarea"),
      (x) => x.value,
    );
    if (current < 10) {
      pending = true;
      let sv = r.querySelector(".sv");
      if (sv) sv.disabled = false;
    }
    if (current === 2) {
      r.querySelectorAll(".appname").forEach(
        (x) => (x.textContent = edits[key][0]),
      );
      r.querySelectorAll(".emailname").forEach(
        (x) => (x.textContent = edits[key][1]),
      );
    }
  });
  function move(k, device) {
    show(k);
    let target =
      device.querySelector(".dialog header button") ||
      device.querySelector(".flow");
    if (target) {
      if (!target.matches("button")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }
  document.addEventListener("click", (e) => {
    let r = e.target.closest(".app"),
      b = e.target.closest("button");
    if (!r || !b) return;
    let device = mount,
      k = b.dataset.go;
    if (b.closest(".switchset")) {
      let s = b.closest(".switchset"),
        i = Array.from(s.querySelectorAll("button")).indexOf(b);
      edits["opt" + Array.from(r.querySelectorAll(".switchset")).indexOf(s)] =
        i;
      setOpt(s, i);
      r.querySelector(".sv").disabled = false;
      pending = true;
      return;
    }
    if (b.dataset.sort !== undefined) {
      let container = b.closest("section"),
        i = Number(b.dataset.sort),
        sgn = b.dataset.rev ? -1 : 1;
      let a = Array.from(
          container.querySelectorAll(".recRow:not(.headD),.docrow:not(.headD)"),
        ),
        val = (x) =>
          x.children[i].textContent.replace(
            /(\d\d)\/(\d\d)\/(\d{4})/,
            "$3$2$1",
          );
      a.sort(
        (x, y) => sgn * val(x).localeCompare(val(y), "es", { numeric: true }),
      ).forEach((x) =>
        container.querySelector(".emptyD")
          ? container.insertBefore(x, container.querySelector(".emptyD"))
          : container.append(x),
      );
      b.dataset.rev = sgn === 1 ? "1" : "";
      return;
    }
    if (!k) return;
    if (k === "wa" && (readOnly || sansWA))
      k = key === "service" ? "outbox" : "service";
    if (k === "hide") {
      b.closest(".floating").remove();
      last?.focus();
      return;
    }
    last = b;
    if (b.closest(".decision") && current < 10 && k !== "save") {
      choose(k);
      return;
    }
    if (k === "save") {
      if (
        ["cost", "part", "partial", "wa", "none"].includes(key) &&
        !Object.keys(edits).some((x) => !["wa", "cost", "none"].includes(x))
      )
        return pop(
          r,
          "Cambios de WhatsApp",
          "La parte de WhatsApp se guarda por separado, sin pedir motivo del núcleo.",
          [["saved", "Ver resultado simulado"]],
        );
      if (key === "signup") {
        let v = Number(r.querySelector(".unitfield input")?.value);
        if (!Number.isInteger(v) || v < 1 || v > 50) return move("cap", device);
      }
      if (r.querySelector(".warn"))
        return pop(
          r,
          "Revisá los campos",
          "Corregí los datos marcados antes de continuar.",
        );
      from = key;
      k = current === 5 ? "outreason" : "reason";
    }
    if (b.closest(".dialog") && k === "changed" && key === "reason" && pending)
      k = from;
    if (k === "setCountries") {
      let t = [...r.querySelectorAll(".country")]
        .filter((x) => x.querySelector("input").checked)
        .map((x) => x.textContent.split(" · ")[0]);
      stageCountries = t;
      pending = true;
      move(
        !t.length ? "none" : t.some((v) => v !== "Argentina") ? "cost" : "wa",
        device,
      );
      for (let x of document.querySelectorAll(".app")) {
        x.querySelector(".dx small").textContent = t.join(", ") || "Sin países";
        let h = x.querySelector(".note span");
        if (h)
          h.textContent =
            "Los códigos enviados a números de los países agregados usan la tarifa de Meta de cada país.";
        x.querySelector(".sv").disabled = false;
      }
      return;
    }
    if (k === "filterR") {
      status = +r.querySelector(".choices input:checked").value;
      k = "requests";
    }
    if (b.closest(".emptyD") || b.classList.contains("clearQ")) {
      term = "";
      status = 0;
    }
    if (["check", "reject", "approve", "orphproof"].includes(k)) {
      let a = r.querySelector("textarea");
      if (a && !a.value.trim()) {
        if (!r.querySelector(".dialog .warn"))
          a.insertAdjacentHTML(
            "afterend",
            '<span class="warn">Escribí el motivo.</span>',
          );
        a.focus();
        return;
      }
    }
    if (k === "reject" || k === "approve") {
      currentRec = key;
      if (key === "mobile")
        k = k === "reject" ? "rejectmobile" : "approvemobile";
    }
    if (k === "switchproof") {
      let alt = r.querySelector(".factor b"),
        backup = alt.textContent === "Código de recuperación";
      alt.textContent = backup
        ? "Código del autenticador"
        : "Código de recuperación";
      b.textContent = backup
        ? "Usar un código de recuperación"
        : "Usar el autenticador";
      r.querySelector(".factor>div").innerHTML = Array(backup ? 6 : 8)
        .fill("<i>•</i>")
        .join("");
      return;
    }
    if (k === "confirm" || k === "privacyconfirm") {
      let date = r.querySelector(".flow input");
      if (date) {
        let a = date.value.split("/").map(Number),
          ts = Date.UTC(a[2], a[1] - 1, a[0]),
          d = new Date(ts);
        if (!date.value) return move("blankdate", device);
        if (
          !/^\d\d\/\d\d\/\d{4}$/.test(date.value) ||
          d.getUTCDate() !== a[0] ||
          d.getUTCMonth() !== a[1] - 1
        )
          return move("baddate", device);
        if (ts < Date.UTC(2026, 11, 16)) return move("past", device);
        let missing = [...r.querySelectorAll(".flow textarea")].find(
          (x) => !x.value.trim(),
        );
        if (missing) {
          if (!missing.closest("label").querySelector(".warn"))
            missing.insertAdjacentHTML(
              "afterend",
              '<span class="warn">Completá el contenido.</span>',
            );
          missing.focus();
          return;
        }
        if (date.value === "16/12/2026" && k === "confirm") k = "today";
        else if (date.value !== "15/01/2027")
          return pop(
            r,
            "Fecha de ejemplo",
            "La publicación simulada usa el 15/01/2027. El caso de vigencia inmediata está en Situaciones adicionales.",
          );
      }
    }
    if (k === "saved") {
      edits = {};
      pending = false;
      stageCountries = null;
    }
    move(k, device);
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
abrirPlataforma();
