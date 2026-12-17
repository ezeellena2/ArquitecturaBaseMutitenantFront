// Maqueta local V2B. Solo se simulan acciones con datos ficticios.
function abrirEmpresas() {
  const mount = document.querySelector("#dc-root .viewport");
  if (!mount || mount.dataset.initial.includes("{"))
    return requestAnimationFrame(abrirEmpresas);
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
    "Building2-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-building-complex lucide-building-2" aria-hidden="true"><path d="M10 12h4"></path><path d="M10 8h4"></path><path d="M14 21v-3a2 2 0 0 0-4 0v3"></path><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"></path><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"></path></svg>',
    "Plus-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus" aria-hidden="true"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>',
    "Search-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>',
    "ArrowUpDown-12":
      '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-up-down" aria-hidden="true"><path d="m21 16-4 4-4-4"></path><path d="M17 20V4"></path><path d="m3 8 4-4 4 4"></path><path d="M7 4v16"></path></svg>',
    "EllipsisVertical-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-ellipsis-vertical lucide-more-vertical" aria-hidden="true"><circle cx="12" cy="12" r="1"></circle><circle cx="12" cy="5" r="1"></circle><circle cx="12" cy="19" r="1"></circle></svg>',
    "SearchX-22":
      '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search-x" aria-hidden="true"><path d="m13.5 8.5-5 5"></path><path d="m8.5 8.5 5 5"></path><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>',
    "ChevronLeft-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
    "ChevronRight-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    "X-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>',
    "Users-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-users" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><path d="M16 3.128a4 4 0 0 1 0 7.744"></path><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><circle cx="9" cy="7" r="4"></circle></svg>',
    "ChevronLeft-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
    "Shield-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path></svg>',
    "ShieldCheck-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    "ShieldCheck-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    "LockKeyhole-14":
      '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lock-keyhole" aria-hidden="true"><circle cx="12" cy="16" r="1"></circle><rect x="3" y="10" width="18" height="12" rx="2"></rect><path d="M7 10V7a5 5 0 0 1 10 0v3"></path></svg>',
    "FileText-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg>',
    "Info-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "KeyRound-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-key-round" aria-hidden="true"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"></path><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"></circle></svg>',
    "Layers-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-layers lucide-layers-3" aria-hidden="true"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"></path><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"></path><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"></path></svg>',
    "RefreshCcw-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-refresh-ccw" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"></path><path d="M16 16h5v5"></path></svg>',
    "History-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-rotate-ccw-clock lucide-history" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M12 7v5l4 2"></path></svg>',
    "UserRound-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-round lucide-user-2" aria-hidden="true"><circle cx="12" cy="8" r="5"></circle><path d="M20 21a8 8 0 0 0-16 0"></path></svg>',
    "BadgeCheck-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-badge-check lucide-verified" aria-hidden="true"><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"></path><path d="m16 9-5.5 5.5L8 12"></path></svg>',
    "Globe-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-globe" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>',
    "Cable-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-cable" aria-hidden="true"><path d="M17 19a1 1 0 0 1-1-1v-2a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a1 1 0 0 1-1 1z"></path><path d="M17 21v-2"></path><path d="M19 14V6.5a1 1 0 0 0-7 0v11a1 1 0 0 1-7 0V10"></path><path d="M21 21v-2"></path><path d="M3 5V3"></path><path d="M4 10a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2a2 2 0 0 1-2 2z"></path><path d="M7 5V3"></path></svg>',
    "CircleCheck-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-check lucide-check-circle-2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m16 9-5.5 5.5L8 12"></path></svg>',
    "PauseCircle-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-pause lucide-pause-circle" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="10" x2="10" y1="15" y2="9"></line><line x1="14" x2="14" y1="15" y2="9"></line></svg>',
    "BadgeCheck-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-badge-check lucide-verified" aria-hidden="true"><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"></path><path d="m16 9-5.5 5.5L8 12"></path></svg>',
    "History-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-rotate-ccw-clock lucide-history" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M12 7v5l4 2"></path></svg>',
    "UserRound-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-round lucide-user-2" aria-hidden="true"><circle cx="12" cy="8" r="5"></circle><path d="M20 21a8 8 0 0 0-16 0"></path></svg>',
    "Files-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-files" aria-hidden="true"><path d="M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"></path><path d="M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z"></path><path d="M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1"></path></svg>',
    "MessageCircle-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-message-circle" aria-hidden="true"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"></path></svg>',
    "Sparkles-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sparkles lucide-stars" aria-hidden="true"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"></path><path d="M20 2v4"></path><path d="M22 4h-4"></path><circle cx="4" cy="20" r="2"></circle></svg>',
    "Cable-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-cable" aria-hidden="true"><path d="M17 19a1 1 0 0 1-1-1v-2a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a1 1 0 0 1-1 1z"></path><path d="M17 21v-2"></path><path d="M19 14V6.5a1 1 0 0 0-7 0v11a1 1 0 0 1-7 0V10"></path><path d="M21 21v-2"></path><path d="M3 5V3"></path><path d="M4 10a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2a2 2 0 0 1-2 2z"></path><path d="M7 5V3"></path></svg>',
    "LayoutGrid-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg>',
    "Globe-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-globe" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>',
    "BadgeCheck-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-badge-check lucide-verified" aria-hidden="true"><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"></path><path d="m16 9-5.5 5.5L8 12"></path></svg>',
    "PanelTop-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-panel-top" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path></svg>',
    "Globe-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-globe" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>',
    "ChartColumn-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chart-column lucide-bar-chart-3" aria-hidden="true"><path d="M3 3v16a2 2 0 0 0 2 2h16"></path><path d="M18 17V9"></path><path d="M13 17V5"></path><path d="M8 17v-3"></path></svg>',
    "Cable-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-cable" aria-hidden="true"><path d="M17 19a1 1 0 0 1-1-1v-2a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2a1 1 0 0 1-1 1z"></path><path d="M17 21v-2"></path><path d="M19 14V6.5a1 1 0 0 0-7 0v11a1 1 0 0 1-7 0V10"></path><path d="M21 21v-2"></path><path d="M3 5V3"></path><path d="M4 10a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2a2 2 0 0 1-2 2z"></path><path d="M7 5V3"></path></svg>',
    "Info-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "TriangleAlert-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-triangle-alert lucide-alert-triangle" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>',
    "ListFilter-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-list-filter" aria-hidden="true"><path d="M2 5h20"></path><path d="M6 12h12"></path><path d="M9 19h6"></path></svg>',
    "History-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-rotate-ccw-clock lucide-history" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M12 7v5l4 2"></path></svg>',
    "Info-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "LoaderCircle-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader-circle lucide-loader-2" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>',
    "WifiOff-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-wifi-off" aria-hidden="true"><path d="M12 20h.01"></path><path d="M8.5 16.429a5 5 0 0 1 7 0"></path><path d="M5 12.859a10 10 0 0 1 5.17-2.69"></path><path d="M19 12.859a10 10 0 0 0-2.007-1.523"></path><path d="M2 8.82a15 15 0 0 1 4.177-2.643"></path><path d="M22 8.82a15 15 0 0 0-11.288-3.764"></path><path d="m2 2 20 20"></path></svg>',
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
        "Empresas",
        "companies",
        "Filtrá por estado o CUIT y abrí Delta S.A. La organización puede agrupar varias empresas.",
        0,
      ],
      [
        "Crear empresa",
        "newco",
        "El nombre es obligatorio. La zona vacía hereda la de Grupo Delta. Quien crea queda como administrador.",
        11,
      ],
      [
        "Editar empresa",
        "editco",
        "Revisá los datos fiscales y la zona de negocio sin tocar las asignaciones de miembros.",
        12,
      ],
      [
        "Miembros",
        "members",
        "Buscá a Tomás y abrí sus acciones. Identificá el estado de la membresía y las invitaciones.",
        1,
      ],
      [
        "Agregar miembro",
        "add",
        "Elegí una persona activa de la organización que todavía no pertenezca a esta empresa.",
        1,
      ],
      [
        "Cambiar roles",
        "assign",
        "Revisá el alcance de cada rol de Tomás Acosta. Solo se cambia su acceso a Delta S.A.",
        1,
      ],
      [
        "Roles de la empresa",
        "roles",
        "Revisá los roles propios de Delta S.A. y compará el número de usuarios y permisos.",
        2,
      ],
      [
        "Editar rol de empresa",
        "scope",
        "Reutilizá el editor de V2A con la empresa fija. Administrar miembros incluye Ver miembros.",
        2,
      ],
      [
        "Organizaciones",
        "orgs",
        "Buscá por nombre, subdominio o contacto del dueño. Compará estados y origen de la solicitud.",
        3,
      ],
      [
        "Crear organización",
        "neworg",
        "Revisá la primera empresa, el correo de la persona invitada como dueña, la cultura y la zona.",
        3,
      ],
      [
        "Historial",
        "history",
        "Seguí los cambios de estado del más reciente al primero. El motivo se conserva dentro de Plataforma.",
        4,
      ],
      [
        "Dueños",
        "owners",
        "Contrastá el acceso activo con el de una organización cuyo primer dueño todavía no aceptó.",
        5,
      ],
      [
        "Módulos",
        "modules",
        "Revisá el origen y la vigencia. La acción de Plataforma no cambia contratos comerciales.",
        6,
      ],
      [
        "Dominio verificado",
        "domains",
        "Diferenciá el dominio verificado del pendiente. Un registro TXT de ejemplo nunca se consulta en DNS.",
        7,
      ],
      [
        "Página pública",
        "site",
        "Revisá cuándo corresponde despublicar, permitir otra publicación o mantener el borrador.",
        8,
      ],
      [
        "Integraciones",
        "integrations",
        "La pestaña depende del módulo y de los permisos de Plataforma. Una credencial se administra a pedido.",
        4,
      ],
    ],
    alt = [
      [
        "Asistente activo",
        12,
        "assistant",
        "El origen de la habilitación y la política de clave se muestran por separado.",
      ],
      [
        "Permitir clave propia",
        12,
        "ownkey",
        "Habilitar la opción no configura una clave ni cambia el proveedor del cliente.",
      ],
      [
        "Solo clave de Plataforma",
        12,
        "platformkey",
        "Si la organización usa su propia clave, tiene que volver a elegir la de Plataforma para continuar.",
      ],
      [
        "Administrador de otra empresa",
        5,
        "otheradmin",
        "La persona administradora solo puede delegar los permisos que tiene en la empresa elegida.",
      ],
      [
        "CUIT repetido",
        1,
        "tax",
        "El CUIT ya está en uso dentro de Grupo Delta. El formulario conserva el resto de los datos.",
      ],
      [
        "Nombre obligatorio",
        1,
        "missing",
        "El mensaje queda junto al nombre. Revisá también la zona heredada.",
      ],
      [
        "Empresa sin CUIT",
        2,
        "notax",
        "Un dato fiscal ausente no se representa como cero. La zona de negocio puede heredarse.",
      ],
      [
        "Empresa modificada",
        2,
        "stale",
        "Una versión anterior no debe sobrescribir los datos de una edición más reciente.",
      ],
      [
        "Dar de baja la empresa",
        3,
        "disable",
        "Se conservan miembros y datos. La empresa deja de admitir el ingreso.",
      ],
      [
        "Empresa de baja",
        3,
        "inactive",
        "Reactivá antes de modificar miembros. La organización conserva las demás empresas.",
      ],
      [
        "Empresa del administrador",
        3,
        "local",
        "La administración limitada a una empresa no habilita editarla ni consultar todas las empresas.",
      ],
      [
        "Solo datos de empresa",
        3,
        "basic",
        "Ver los datos de la empresa no concede la lista de miembros.",
      ],
      [
        "Solo lectura de miembros",
        3,
        "read",
        "El permiso de lectura no habilita altas, bajas ni cambios de roles.",
      ],
      [
        "Sin candidatos",
        4,
        "nocandidates",
        "La búsqueda solo devuelve personas activas de la organización que todavía pueden incorporarse.",
      ],
      [
        "Miembro duplicado",
        4,
        "duplicate",
        "Otra sesión ya agregó a esta persona. Actualizá la lista antes de repetir.",
      ],
      [
        "Persona inactiva",
        4,
        "offperson",
        "El estado cambió durante la selección. Una persona inactiva no puede incorporarse.",
      ],
      [
        "Último administrador",
        5,
        "last",
        "Delta S.A. necesita al menos un administrador activo. La restricción se comprueba al guardar.",
      ],
      [
        "Delegación limitada",
        5,
        "limited",
        "Los permisos de la organización también cuentan para determinar si se puede delegar un rol.",
      ],
      [
        "Baja de miembro",
        5,
        "drop",
        "Dar de baja a Tomás solo afecta a Delta S.A. Pierde sus roles en esta empresa.",
      ],
      [
        "Miembro de baja",
        3,
        "restore",
        "El acceso de Marcos a otras empresas se conserva. Reactivar no repone automáticamente los roles perdidos.",
      ],
      [
        "Invitación vencida",
        3,
        "expired",
        "El filtro de vencidas depende del plazo del servidor. La membresía sigue siendo una invitación.",
      ],
      [
        "Reenviar invitación",
        3,
        "resend",
        "La entrega no confirmada merece revisión antes de repetir el envío.",
      ],
      [
        "Revocar invitación",
        3,
        "revoke",
        "Solo se puede resolver una invitación dentro del alcance autorizado. El enlace deja de funcionar.",
      ],
      [
        "Rol para Delta S.A.",
        6,
        "newrole",
        "El alta parte de la empresa elegida y reutiliza el editor de Roles.",
      ],
      [
        "Sin roles propios",
        6,
        "noroles",
        "El listado de roles propios no incluye Administrador, que vale en cada empresa.",
      ],
      [
        "Solicitud de alta",
        10,
        "approval",
        "Plataforma puede aprobar o rechazar la solicitud. El aviso al dueño omite el motivo interno.",
      ],
      [
        "Aprobar solicitud",
        10,
        "approve",
        "Comprobá la organización y la versión antes de aprobar. La aprobación habilita el acceso.",
      ],
      [
        "Rechazar solicitud",
        10,
        "reject",
        "La organización queda cerrada. El motivo de la decisión es interno.",
      ],
      [
        "Falló el alta",
        10,
        "failed",
        "La recuperación reintenta el alta existente. El sistema fija el motivo de esta acción.",
      ],
      [
        "Falta un responsable",
        10,
        "retryfail",
        "Si no se identifica un responsable, el reintento no activa la organización.",
      ],
      [
        "Suspender organización",
        10,
        "suspend",
        "Se corta el acceso a esta organización. Las cuentas personales conservan sus otros accesos.",
      ],
      [
        "Organización suspendida",
        10,
        "suspended",
        "Revisá el último cambio y su motivo antes de reactivar o cerrar.",
      ],
      [
        "Reactivar organización",
        10,
        "reactivate",
        "La reactivación requiere motivo y versión vigente.",
      ],
      [
        "Cerrar organización",
        10,
        "close",
        "No hay cierre directo desde Activa. La ficha cerrada queda de solo lectura.",
      ],
      [
        "Organización cerrada",
        10,
        "closed",
        "Se puede consultar el historial sin ofrecer nuevas acciones de modificación.",
      ],
      [
        "Dueño pendiente",
        11,
        "invited",
        "La organización creada por Plataforma conserva el correo invitado hasta resolver el alta.",
      ],
      [
        "Dueño suspendido",
        11,
        "locked",
        "La membresía y el estado de la identidad se distinguen. No se presupone un destinatario activo.",
      ],
      [
        "Sin dueños",
        11,
        "noowner",
        "Un dato ausente no se reemplaza por un contacto de otra organización.",
      ],
      [
        "Prender módulo",
        12,
        "enable",
        "Se habilita el módulo por asignación manual sin fecha de fin.",
      ],
      [
        "Extender prueba",
        12,
        "extend",
        "La fecha de fin se interpreta en la zona de la organización, hasta el final de ese día.",
      ],
      [
        "Apagar módulo",
        12,
        "disablemod",
        "Se retira el acceso concedido por Plataforma. Se conservan los datos.",
      ],
      [
        "Sin módulos disponibles",
        10,
        "nomod",
        "Si no hay módulos compatibles se omite la pestaña. La ficha conserva las demás secciones.",
      ],
      [
        "Dominio pendiente",
        13,
        "pending",
        "El desafío TXT es una muestra ficticia. La verificación requiere una respuesta válida.",
      ],
      [
        "TXT no encontrado",
        13,
        "txt",
        "Diferenciá la ausencia del registro de una caída del servicio DNS.",
      ],
      [
        "DNS no disponible",
        13,
        "dns",
        "El error temporal no convierte al dominio en verificado.",
      ],
      [
        "Quitar dominio",
        13,
        "removedomain",
        "Se detienen las vinculaciones futuras. Los métodos ya vinculados siguen administrados.",
      ],
      [
        "Sin dominio",
        13,
        "nodomain",
        "La ausencia de dominios se representa sin inventar un desafío o habilitar acciones.",
      ],
      [
        "Despublicar página",
        14,
        "unpublish",
        "La página deja de verse y la organización no puede volver a publicarla hasta recibir autorización.",
      ],
      [
        "Publicación bloqueada",
        14,
        "blocked",
        "Revisá el motivo de moderación y el estado del borrador.",
      ],
      [
        "Permitir publicar",
        14,
        "allow",
        "Quitar el bloqueo no publica automáticamente el borrador.",
      ],
      [
        "Borrador",
        14,
        "draft",
        "Una página que nunca se publicó no tiene fecha de publicación.",
      ],
      [
        "Crear integración a pedido",
        15,
        "createkey",
        "Mostrá el alcance, vencimiento y motivo. Nunca se puede delegar Dueño.",
      ],
      [
        "Entrega de credencial",
        15,
        "secret",
        "La demostración omite la credencial. El alta real exige un canal de entrega seguro.",
      ],
      [
        "Rotar credencial",
        15,
        "rotate",
        "La renovación requiere revisar el impacto y registrar un motivo. No se muestra ningún secreto.",
      ],
      [
        "Baja de integración",
        15,
        "revokeKey",
        "La baja retira el acceso de la integración y requiere motivo.",
      ],
      [
        "Integraciones apagado",
        15,
        "offline",
        "El módulo apagado impide autenticar, crear, rotar y dar de baja credenciales.",
      ],
      [
        "Operador de consulta",
        10,
        "reader",
        "La consulta general no concede administración de dominios, moderación ni acceso a integraciones.",
      ],
      [
        "Acceso retirado",
        10,
        "denied",
        "Se retiran los datos privados y se vuelve a una ruta autorizada.",
      ],
      [
        "Versión de organización",
        10,
        "conflict",
        "Actualizá la ficha al detectar otro cambio de estado. No repetir una operación a ciegas.",
      ],
      [
        "Carga inicial",
        0,
        "loading",
        "No confundir una consulta pendiente con una colección vacía.",
      ],
      [
        "Sin coincidencias",
        8,
        "none",
        "Limpiar los filtros permite recuperar el listado.",
      ],
      [
        "Error de lectura",
        8,
        "error",
        "El reintento corresponde a una consulta sin efectos de escritura.",
      ],
      [
        "Espera por cuota",
        0,
        "quota",
        "La aplicación usará la espera indicada por el servidor. El plazo de ejemplo es ficticio.",
      ],
      [
        "Empresa no encontrada",
        3,
        "notfound",
        "Un identificador inexistente o de otra organización no revela datos.",
      ],
      [
        "Integración de solo lectura",
        15,
        "viewkeys",
        "La consulta autorizada no habilita creación, rotación ni baja.",
      ],
      [
        "Organización no disponible",
        3,
        "unavailable",
        "No se conserva una ficha privada en pantalla al perder el contexto de la organización.",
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

  const R = [
    [],
    [],
    [],
    [],
    ["Solo lectura", "Personalizado", "Delta S.A.", 4, 1],
  ];
  const idsR = ["", "", "", "", "scope"],
    companyPerm = [["Miembros", 1, 0]];
  function matrix(rows, ro = false) {
    const box = (v, t, x, lock = false) =>
      v == null
        ? '<span class="blank">—</span>'
        : '<label class="tick ' +
          (x === 3 ? "other" : "") +
          '"><input type="checkbox" data-x="' +
          x +
          '" aria-label="' +
          t +
          '" ' +
          (v ? "checked " : "") +
          (ro || lock ? "disabled " : "") +
          "><span>" +
          t +
          "</span></label>";
    return (
      '<div class="matrix ' +
      (ro ? "ro" : "") +
      '"><div class="mt caprow"><b>Área</b><b>Ver</b><b>Administrar</b><b>Otros permisos</b></div>' +
      rows
        .map(
          ([l, v, m, t, o]) =>
            '<div class="mt"><div class="area">' +
            (ro
              ? ix("ShieldCheck", 16)
              : '<input type="checkbox" class="all" aria-label="Todos los permisos de ' +
                l +
                '">') +
            "<b>" +
            l +
            "</b>" +
            go("help", ix("Info", 15), "info", "Qué permite " + l) +
            "</div>" +
            box(
              v,
              "Ver " + l.toLowerCase(),
              1,
              !ro && (m || (o && l !== "WhatsApp")),
            ) +
            box(m, "Administrar " + l.toLowerCase(), 2) +
            (t
              ? '<div class="mx">' +
                t
                  .split("|")
                  .map((name) => box(o, name, 3))
                  .join("") +
                "</div>"
              : '<span class="blank">—</span>') +
            "</div>",
        )
        .join("") +
      "</div>"
    );
  }
  const perms = (rows, ro = false) =>
    block(
      "Permisos",
      "KeyRound",
      matrix(rows, ro),
      '<span class="counter"></span>',
    );
  const checks = (list, chosen = [], ro = false) =>
    '<div class="choices">' +
    list
      .map(
        (s, i) =>
          '<label><input type="checkbox" ' +
          (chosen.includes(s) ? "checked " : "") +
          (ro ? "disabled" : "") +
          ">" +
          s +
          "</label>",
      )
      .join("") +
    "</div>";

  function rolePage(k) {
    const j = 4,
      [name, type, scope, n, count] = R[j],
      ro = j === 1 || j === 3,
      create = k === "create",
      co = j >= 3;
    let rows = co ? companyPerm : orgPerm;
    if (j === 2)
      rows = orgPerm.map(([l, v, m, t, o], i) => [
        l,
        v == null ? null : +(i === 0 || i === 4),
        m == null ? null : 0,
        t,
        t ? 0 : undefined,
      ]);
    if (ro)
      rows = rows.map(([l, v, m, t]) => [
        l,
        v === null ? null : 1,
        m === null ? null : 1,
        t,
        t ? 1 : undefined,
      ]);
    if (create) rows = [["Miembros", 0, 0]];
    const desc = co
      ? "Ve los miembros de la empresa."
      : j === 2
        ? "Consulta usuarios y auditoría."
        : ro
          ? "Todos los permisos de la organización."
          : "Consulta los usuarios y roles de la organización y puede invitar personas.";
    return (
      hero(
        create ? "Crear un rol" : name,
        create
          ? "Delta S.A."
          : scope + " · " + n + (n === 1 ? " usuario" : " usuarios"),
        ghost("ShieldCheck"),
        "",
        ro ? chip("De sistema") : "",
      ) +
      (ro
        ? strip("Este rol de sistema se consulta sin modificar sus permisos.")
        : "") +
      block(
        "Datos del rol",
        "FileText",
        '<div class="fields">' +
          field(
            "Nombre" + (ro ? "" : " *"),
            ro
              ? '<span class="read">' + name + "</span>"
              : inp(create ? "" : name, "Nombre del rol"),
          ) +
          field(
            "Vale en",
            create
              ? opts("Vale en", ["Delta S.A."], 0, "newscope")
              : '<span class="read">' +
                  ix("LockKeyhole", 14) +
                  scope +
                  "</span>",
          ) +
          field(
            "Descripción",
            ro
              ? "<span>" +
                  (co ? "Administra los miembros de cada empresa." : desc) +
                  "</span>"
              : '<textarea rows="2">' + (create ? "" : desc) + "</textarea>",
          ) +
          "</div>",
      ) +
      perms(rows, ro) +
      (ro
        ? go("roles", "Volver a Roles y permisos")
        : actions("roles", create ? "Crear rol" : "Guardar cambios"))
    );
  }

  const companies = [
    [
      "Delta S.A.",
      "30-71234567-1",
      "Buenos Aires (GMT−3)",
      7,
      "Activa",
      "members",
    ],
    [
      "Delta Sur S.R.L.",
      "30-71555444-1",
      "Córdoba (GMT−3)",
      4,
      "Activa",
      "south",
    ],
    ["Delta Norte S.A.", "—", "Buenos Aires (GMT−3)", 2, "Activa", "north"],
    [
      "Delta Centro S.A.",
      "—",
      "Buenos Aires (GMT−3)",
      1,
      "De baja",
      "inactive",
    ],
  ];
  const people = [
    [
      "Lucía Fernández",
      "lucia.fernandez",
      "Administrador",
      "Activo",
      "—",
      "—",
      "last",
    ],
    [
      "Tomás Acosta",
      "tomas.acosta",
      "Solo lectura",
      "Activo",
      "—",
      "—",
      "assign",
    ],
    [
      "Diego Ríos",
      "diego.rios",
      "Solo lectura",
      "Por borrar",
      "—",
      "—",
      "person",
    ],
    [
      "Paula Méndez",
      "paula.mendez",
      "Solo lectura",
      "Activo",
      "—",
      "—",
      "other",
    ],
    ["Martín Paz", "martin.paz", "Solo lectura", "Activo", "—", "—", "other"],
    [
      "Sofía Herrera",
      "sofia.herrera",
      "—",
      "Invitación pendiente",
      "Sin confirmar",
      "20/12/2026",
      "resend",
    ],
    ["Marcos Giménez", "marcos.gimenez", "—", "De baja", "—", "—", "restore"],
  ];
  const orgs = [
    [
      "Grupo Delta",
      "12/09/2026",
      "Lucía Fernández",
      4,
      11,
      "Activa",
      "Autoservicio",
      "history",
      "lucia.fernandez@delta.example",
    ],
    [
      "Gamma S.A.",
      "15/12/2026",
      "Julio Pérez",
      1,
      1,
      "Espera aprobación",
      "Autoservicio",
      "approval",
      "julio@gamma.example",
    ],
    [
      "Epsilon S.R.L.",
      "14/12/2026",
      "Morena Paz",
      1,
      1,
      "Espera aprobación",
      "Autoservicio",
      "epsilon",
      "morena@epsilon.example",
    ],
    [
      "Omega S.A.",
      "02/12/2026",
      "gerencia@omega.example",
      1,
      1,
      "Activa",
      "Plataforma",
      "invited",
      "gerencia@omega.example",
    ],
    [
      "Beta S.R.L.",
      "15/10/2026",
      "Beto Ramírez",
      1,
      6,
      "Suspendida",
      "Autoservicio",
      "suspended",
      "beto@beta.example",
    ],
    [
      "Sigma S.A.",
      "15/12/2026",
      "Rosa Luna",
      0,
      0,
      "Falló el alta",
      "Autoservicio",
      "failed",
      "rosa@sigma.example",
    ],
    [
      "Kappa S.R.L.",
      "27/08/2026",
      "Pablo Ortiz",
      2,
      4,
      "Cerrada",
      "Plataforma",
      "closed",
      "pablo@kappa.example",
    ],
  ];
  const badge = (s) =>
    '<span class="pill ' +
    ([
      "Activo",
      "Activa",
      "Verificado",
      "Publicada",
      "Prendido",
      "Vigente",
    ].includes(s)
      ? "good"
      : /Falló|Suspendida|Bloqueada|Vencida/.test(s)
        ? "bad"
        : /pendiente|Espera|borrar|Prueba|Pendiente/.test(s)
          ? "warn"
          : "") +
    '">' +
    s +
    "</span>";
  const pack = (id, label, icon = "Plus") => btn(id, label, icon);
  const test = (k) => alt.find((x) => x[2] === k)?.[3] || "";
  const zero = (h, s, icon = "ListFilter") =>
    '<div class="blankB">' +
    ghost(icon) +
    "<b>" +
    h +
    "</b><p>" +
    s +
    "</p></div>";
  const fieldErr = (s) => '<small class="formerr">' + s + "</small>";
  const filter = (hint, params) =>
    '<div class="filters"><label class="search">' +
    ix("Search", 17) +
    '<input aria-label="Buscar" placeholder="' +
    hint +
    '"></label>' +
    params.map(([key, arr, n]) => opts(key, arr, n || 0, "gFilter")).join("") +
    "</div>";
  const tabs = (items, active) =>
    '<div class="tabs subtabs">' +
    items
      .map(([id, t, icon]) =>
        go(id, ix(icon, 16) + t, "tab " + (id === active ? "on" : "")),
      )
      .join("") +
    "</div>";
  const table = (kind, labels, rows, top = "", sort = true) =>
    '<section class="box collection ' +
    kind +
    '">' +
    top +
    '<div class="gridB labelB">' +
    labels
      .map((l, j) =>
        sort && l !== "Roles en la empresa"
          ? '<button data-col="' +
            j +
            '">' +
            l +
            ix("ArrowUpDown", 12) +
            "</button>"
          : "<span>" + l + "</span>",
      )
      .join("") +
    '<span></span></div><div class="rows">' +
    rows
      .map(
        ([id, n, icon, items, terms, op], i) =>
          '<div class="gridB item" data-id="' +
          id +
          '" data-terms="' +
          (terms || "") +
          '">' +
          (id
            ? go(
                id,
                (icon === "av" ? av(n, i) : ghost(icon)) + "<b>" + n + "</b>",
                "entity",
              )
            : '<div class="entity">' +
              (icon === "av" ? av(n, i) : ghost(icon)) +
              "<b>" +
              n +
              "</b></div>") +
          items
            .map(
              (v, j) =>
                '<div class="val v' +
                j +
                (v === "—" ? " null" : "") +
                '" data-label="' +
                labels[j + 1] +
                '">' +
                v +
                "</div>",
            )
            .join("") +
          (op
            ? ic(op, "EllipsisVertical", "Acciones de " + n)
            : id
              ? ic(id, "ChevronRight", "Ver " + n)
              : "<span></span>") +
          "</div>",
      )
      .join("") +
    '</div><div class="zero" hidden>' +
    ix("SearchX", 22) +
    "Sin coincidencias" +
    go("reset", "Limpiar filtros") +
    "</div>" +
    (top
      ? '<div class="pages"><b>' +
        rows.length +
        ' resultados</b><i class="fill"></i>10 por página　·　Página 1 de 1　' +
        ix("ChevronLeft", 16) +
        ix("ChevronRight", 16) +
        "</div>"
      : "") +
    "</section>";
  function directory(p) {
    if (p)
      return (
        hero(
          "Organizaciones",
          "7 organizaciones · 2 esperan aprobación",
          ghost("Building2"),
          pack("neworg", "Crear organización"),
        ) +
        table(
          "tenants",
          ["Organización", "Alta", "Dueño", "Empresas", "Miembros", "Estado"],
          orgs.map(([name, date, owner, c, m, s, origin, id, mail]) => [
            id,
            name,
            "Building2",
            [date, owner, c, m, badge(s)],
            [s, origin, name, mail].join("|"),
            "menu-" + id,
          ]),
          filter("Buscar por nombre o correo", [
            [
              "Estado",
              [
                "Todos los estados",
                "Activa",
                "Espera aprobación",
                "Suspendida",
                "Cerrada",
                "Falló el alta",
              ],
            ],
            ["Origen", ["Todos los orígenes", "Autoservicio", "Plataforma"]],
          ]),
        )
      );
    return (
      hero(
        "Empresas",
        "4 empresas · 3 activas",
        ghost("Building2"),
        pack("newco", "Crear empresa"),
      ) +
      table(
        "companies",
        ["Empresa", "CUIT", "Zona horaria", "Miembros", "Estado"],
        companies.map(([name, tax, zone, m, s, id]) => [
          id,
          name,
          "Building2",
          [tax, zone, m, badge(s)],
          [s, name, tax].join("|"),
          "menu-" + id,
        ]),
        filter("Buscar por nombre o CUIT", [
          ["Estado", ["Todos los estados", "Activa", "De baja"]],
        ]),
      )
    );
  }
  function company(k) {
    if (["scope", "newrole"].includes(k))
      return rolePage(k === "scope" ? k : "create");
    const idx = ["members", "south", "north", "inactive"].indexOf(
        k === "notax" ? "north" : k,
      ),
      [name, tax, zone, num, s] = companies[Math.max(idx, 0)],
      local = k === "local",
      ro = k === "read",
      roles = ["roles", "noroles"].includes(k),
      off = k === "inactive",
      basic = k === "basic",
      selected = k === "expired",
      locked = ro || basic || off;
    let items = (
      idx === 1
        ? [people[0], people[1], people[3], people[4]]
        : idx === 2
          ? [people[0], people[3]]
          : off
            ? [people[0]]
            : people
    ).map((x) => [...x]);
    if (local)
      items[0] = [
        "Clara Pérez",
        "clara.perez",
        "Administrador",
        "Activo",
        "—",
        "—",
        "last",
      ];
    if (selected) items[5][5] = "10/12/2026";
    const more =
      local || (locked && !off)
        ? ""
        : ic("menub", "EllipsisVertical", "Acciones de la empresa");
    let out = hero(
      name,
      (tax === "—" ? "Sin CUIT" : "CUIT " + tax) + " · " + zone,
      ghost("Building2"),
      more,
      badge(s),
    );
    if (basic)
      return (
        out +
        strip("No tenés permiso para consultar los miembros de esta empresa.")
      );
    if (off)
      out += strip(
        "Reactivá la empresa para administrar sus miembros. Los datos se conservan.",
        true,
      );
    if (local)
      out += strip("Tu acceso de administración se limita a Delta S.A.");
    if (idx <= 0 && !local)
      out += tabs(
        [
          ["members", "Miembros · " + num, "Users"],
          ["roles", "Roles · " + (k === "noroles" ? 0 : 1), "ShieldCheck"],
        ],
        roles ? "roles" : "members",
      );
    if (roles)
      return (
        out +
        block(
          "Roles propios",
          "ShieldCheck",
          k === "noroles"
            ? zero(
                "Sin roles propios",
                "Todavía no hay roles para esta empresa.",
              )
            : table(
                "rolesb",
                ["Rol", "Usuarios", "Permisos"],
                [["scope", "Solo lectura", "Shield", [4, 1], "", "menu-scope"]],
              ),
          pack("newrole", "Crear rol"),
        )
      );
    const cta =
      locked || idx > 0
        ? ""
        : pack(local ? "otheradmin" : "add", "Agregar miembro");
    const members = table(
      "members",
      [
        "Miembro",
        "Correo",
        "Roles en la empresa",
        "Estado",
        "Entrega",
        "Vence",
      ],
      items.map(([n, e, r, state, send, d, id], j) => [
        locked || local || idx > 0 || ["person", "other"].includes(id)
          ? ""
          : id,
        n,
        "av",
        [e + "@delta.example", r, badge(state), send, d],
        [
          state,
          r,
          n,
          e + "@delta.example",
          selected && j === 5 ? "Vencidas" : "",
        ].join("|"),
        locked || idx > 0 || ["person", "other"].includes(id)
          ? ""
          : "menu-" + id,
      ]),
      filter("Buscar por nombre o correo", [
        [
          "Rol",
          ["Todos los roles", "Administrador", "Solo lectura", "Sin roles"],
        ],
        [
          "Estado",
          [
            "Todos los estados",
            "Activo",
            "Invitación pendiente",
            "Vencidas",
            "Por borrar",
            "De baja",
          ],
          selected ? 3 : 0,
        ],
      ]),
    );
    return out + block("Miembros", "Users", members, cta);
  }
  const orgMap = {
    approve: 1,
    reject: 1,
    approval: 1,
    epsilon: 2,
    invited: 3,
    suspended: 4,
    reactivate: 4,
    close: 4,
    failed: 5,
    retryfail: 5,
    closed: 6,
  };
  const sections = [
    ["history", "Historial", "History"],
    ["owners", "Dueños", "UserRound"],
    ["modules", "Módulos", "LayoutGrid"],
    ["domains", "Dominio verificado", "BadgeCheck"],
    ["site", "Página pública", "Globe"],
    ["integrations", "Integraciones", "Cable"],
  ];
  const tabBy = (k) =>
    ({
      assistant: "modules",
      ownkey: "modules",
      platformkey: "modules",
      approve: "history",
      reject: "history",
      locked: "owners",
      noowner: "owners",
      invited: "owners",
      enable: "modules",
      extend: "modules",
      disablemod: "modules",
      pending: "domains",
      txt: "domains",
      dns: "domains",
      removedomain: "domains",
      nodomain: "domains",
      unpublish: "site",
      allow: "site",
      blocked: "site",
      draft: "site",
      createkey: "integrations",
      secret: "integrations",
      rotate: "integrations",
      revokeKey: "integrations",
      offline: "integrations",
      viewkeys: "integrations",
    })[k] || (sections.some(([id]) => id === k) ? k : "history");
  function org(k) {
    let z = orgMap[k] || 0,
      [name, date, owner, c, m, s, source, id, mail] = orgs[z],
      tab = tabBy(k),
      reader = k === "reader",
      pending = z === 1 || z === 2;
    let act =
      reader || z === 6
        ? ""
        : pending
          ? '<div class="opbtn">' +
            go(z === 1 ? "reject" : "rejectE", "Rechazar", "btn reject") +
            go(z === 1 ? "approve" : "approveE", "Aprobar", "btn primary") +
            "</div>"
          : z === 5
            ? go("retryfail", "Reintentar el alta", "btn primary")
            : ic(
                "menu-" + id,
                "EllipsisVertical",
                "Acciones de la organización",
              );
    let summary =
      (pending || z === 5 ? "Solicitud del " : "Alta el ") +
      date +
      " · " +
      source +
      " · " +
      c +
      (c === 1 ? " empresa" : " empresas") +
      " · " +
      m +
      (m === 1 ? " miembro" : " miembros");
    let out = hero(name, summary, ghost("Building2"), act, badge(s));
    if (z === 4 || z === 6)
      out += strip(
        z === 4
          ? "Suspendida el 14/12/2026 · Revisión de acceso solicitada."
          : "Cerrada el 10/12/2026 · Cese de actividad. Solo lectura.",
        z === 4,
      );
    if (k === "reader")
      out += strip(
        "Tu permiso permite consultar el historial, los dueños y los módulos.",
      );
    if (k === "retryfail")
      out += strip(
        "No encontramos un responsable activo para completar el alta. La organización sigue sin acceso.",
        true,
      );
    if (z === 0)
      out += tabs(
        sections.filter(
          ([t]) =>
            !(reader && ["domains", "site", "integrations"].includes(t)) &&
            !(k === "nomod" && ["modules", "integrations"].includes(t)),
        ),
        tab,
      );
    else
      out +=
        '<div class="tabs">' +
        go(id, tab === "owners" ? "Dueños" : "Historial", "tab on") +
        "</div>";
    if (tab === "history") {
      const events =
        z === 0
          ? [
              [
                "Reactivó la organización",
                "15/12/2026 · 11:12",
                "Martín Sosa",
                "Acceso regularizado",
                "CircleCheck",
              ],
              [
                "Suspendió la organización",
                "14/12/2026 · 16:45",
                "Martín Sosa",
                "Revisión de acceso solicitada",
                "PauseCircle",
              ],
              [
                "Aprobó la organización",
                "12/09/2026 · 09:03",
                "Laura Díaz",
                "Datos verificados",
                "BadgeCheck",
              ],
              [
                "Pidió crear la organización",
                "12/09/2026 · 08:40",
                "Lucía Fernández",
                "—",
                "Building2",
              ],
            ]
          : [
              [
                z === 4
                  ? "Suspendió la organización"
                  : z === 6
                    ? "Cerró la organización"
                    : z === 5
                      ? "Falló el alta"
                      : "Pidió crear la organización",
                (z === 4 ? "14/12/2026" : z === 6 ? "10/12/2026" : date) +
                  " · 10:45",
                z === 4 || z === 6 ? "Martín Sosa" : owner,
                z === 4
                  ? "Revisión de acceso solicitada"
                  : z === 6
                    ? "Cese de actividad"
                    : "—",
                "History",
              ],
            ];
      return (
        out +
        block(
          "Historial",
          "History",
          '<div class="events">' +
            events
              .map(
                ([l, d, o, r, icn]) =>
                  '<div class="event">' +
                  ghost(icn) +
                  "<div><h4>" +
                  l +
                  "</h4><span>" +
                  o +
                  "</span>" +
                  (r === "—" ? "" : "<p>" + r + "</p>") +
                  "</div><time>" +
                  d +
                  "</time></div>",
              )
              .join("") +
            "</div>",
        )
      );
    }
    if (tab === "owners")
      return (
        out +
        block(
          "Dueños",
          "UserRound",
          k === "noowner"
            ? zero("Todavía no hay dueños", "")
            : table(
                "owners",
                ["Dueño", "Correo", "Último ingreso", "Estado"],
                [
                  [
                    "",
                    z === 3 ? "Invitación pendiente" : owner,
                    "av",
                    [
                      mail,
                      z === 3 ? "—" : "15/12/2026 · 09:50",
                      badge(
                        z === 3
                          ? "Invitación pendiente"
                          : k === "locked"
                            ? "Suspendida"
                            : "Activa",
                      ),
                    ],
                  ],
                ],
              ),
        )
      );
    if (tab === "modules")
      return (
        out +
        block(
          "Módulos",
          "LayoutGrid",
          table(
            "modules",
            ["Módulo", "Detalle", "Estado", "Origen"],
            [
              [
                "",
                "Formularios",
                "Files",
                ["—", badge("Prendido"), "Manual"],
                "",
                "menu-forms",
              ],
              [
                "",
                "WhatsApp",
                "MessageCircle",
                ["—", badge("Prueba hasta el 28/12/2026"), "Prueba"],
                "",
                "menu-wa",
              ],
              [
                "",
                "Asistente",
                "Sparkles",
                ["assistant", "ownkey", "platformkey"].includes(k)
                  ? [
                      k === "platformkey"
                        ? "Puede usar su clave"
                        : "Con la clave de la plataforma",
                      badge("Prendido"),
                      "Manual",
                    ]
                  : ["—", badge("Apagado"), "—"],
                "",
                k === "platformkey"
                  ? "menu-platformkey"
                  : ["assistant", "ownkey"].includes(k)
                    ? "menu-ownkey"
                    : "menu-ai",
              ],
              [
                "",
                "Integraciones",
                "Cable",
                ["—", badge("Prendido"), "Manual"],
                "",
                "menu-mcp",
              ],
            ],
            "",
            false,
          ),
        )
      );
    if (tab === "domains") {
      let pend = ["pending", "txt", "dns"].includes(k);
      return (
        out +
        (k === "txt" || k === "dns"
          ? strip(
              k === "txt"
                ? "No encontramos el registro TXT. Revisá el valor publicado y esperá la propagación."
                : "No se pudo consultar el DNS. Volvé a intentarlo más tarde.",
              true,
            )
          : "") +
        block(
          "Dominio verificado",
          "BadgeCheck",
          k === "nodomain"
            ? zero("Sin dominio de correo", "", "Globe")
            : table(
                "domains",
                ["Dominio", "Estado", "Registro TXT"],
                [
                  [
                    "",
                    pend ? "sur.delta.example" : "delta.example",
                    "Globe",
                    [
                      badge(pend ? "Pendiente" : "Verificado"),
                      pend
                        ? "<code>verificacion=ejemplo-delta-2026</code>"
                        : "—",
                    ],
                    "",
                    pend ? "menu-pending" : "menu-domain",
                  ],
                ],
              ),
        )
      );
    }
    if (tab === "site") {
      let blocked = ["blocked", "allow"].includes(k),
        draft = k === "draft";
      return (
        out +
        block(
          "Página pública",
          "Globe",
          table(
            "site",
            ["Dirección", "Publicada el", "Estado", "Motivo"],
            [
              [
                "",
                "delta.example",
                "PanelTop",
                [
                  blocked || draft ? "—" : "10/10/2026",
                  badge(
                    blocked ? "Bloqueada" : draft ? "Borrador" : "Publicada",
                  ),
                  blocked ? "Contenido en revisión" : "—",
                ],
                "",
                blocked ? "menu-blocked" : draft ? "" : "menu-public",
              ],
            ],
            "",
            false,
          ),
        )
      );
    }
    let view = k === "viewkeys",
      off = k === "offline";
    return (
      out +
      block(
        "Integraciones",
        "Cable",
        off
          ? strip(
              "El módulo Integraciones está apagado en Grupo Delta. Las credenciales no autentican. Prendelo en Módulos para administrarlas.",
              true,
            )
          : table(
              "connections",
              ["Nombre", "Roles", "Secreto", "Estado", "Vence", "Último uso"],
              [
                [
                  "",
                  "ERP central",
                  "Cable",
                  [
                    "Auditor",
                    "•••• 73K2",
                    badge("Vigente"),
                    "31/03/2027",
                    "15/12/2026",
                  ],
                  "",
                  view ? "" : "menu-erp",
                ],
                [
                  "",
                  "Reportes",
                  "ChartColumn",
                  [
                    "Solo lectura",
                    "•••• 45M9",
                    badge("Vigente"),
                    "28/02/2027",
                    "12/12/2026",
                  ],
                  "",
                  view ? "" : "menu-reports",
                ],
              ],
              "",
              false,
            ),
        view
          ? ""
          : off
            ? '<button disabled class="btn" title="Módulo apagado">Crear a pedido</button>'
            : pack("createkey", "Crear a pedido"),
      )
    );
  }
  const reason = () =>
    field(
      "Motivo *",
      '<textarea rows="2" placeholder="Escribí el motivo"></textarea>',
    );
  const dialogMap = {
    ownkey: [
      "¿Permitir que Grupo Delta use su propia clave?",
      "La organización podrá elegir su clave en la configuración del Asistente.",
      "assistant",
      "Permitir",
      1,
    ],
    platformkey: [
      "¿Usar solo la clave de Plataforma?",
      "Si Grupo Delta usa su propia clave, tiene que elegir la de Plataforma antes de volver a consultar al Asistente.",
      "assistant",
      "Solo la de Plataforma",
      1,
    ],
    disable: [
      "¿Dar de baja Delta S.A.?",
      "Nadie podrá entrar a esta empresa mientras esté de baja. Se conservan los miembros y sus datos.",
      "members",
      "Dar de baja",
    ],
    drop: [
      "¿Dar de baja a Tomás Acosta?",
      "Pierde sus roles en Delta S.A. Sigue en Grupo Delta y en sus otras empresas.",
      "members",
      "Dar de baja",
    ],
    resend: [
      "¿Reenviar la invitación?",
      "El correo de Sofía Herrera quedó sin confirmación de entrega. Consultá con ella antes de reenviarlo.",
      "members",
      "Reenviar",
    ],
    revoke: [
      "¿Revocar la invitación?",
      "El enlace enviado a Sofía Herrera deja de funcionar.",
      "members",
      "Revocar",
    ],
    approve: [
      "¿Aprobar Gamma S.A.?",
      "La organización quedará activa. Sus dueños recibirán el aviso sin el motivo interno.",
      "approval",
      "Aprobar",
      1,
    ],
    reject: [
      "¿Rechazar Gamma S.A.?",
      "La solicitud queda rechazada y la organización se cierra. El motivo no se comparte con sus dueños.",
      "approval",
      "Rechazar",
      1,
    ],
    suspend: [
      "¿Suspender Grupo Delta?",
      "Se cierran las sesiones de esta organización. Las cuentas conservan su acceso personal y sus otras organizaciones.",
      "history",
      "Suspender",
      1,
    ],
    reactivate: [
      "¿Reactivar Beta S.R.L.?",
      "Sus miembros podrán volver a entrar según los permisos que conserven.",
      "suspended",
      "Reactivar",
      1,
    ],
    close: [
      "¿Cerrar Beta S.R.L.?",
      "La organización queda cerrada y su ficha pasa a solo lectura.",
      "suspended",
      "Cerrar",
      1,
    ],
    enable: [
      "¿Prender Asistente?",
      "Grupo Delta tendrá acceso desde ahora, sin fecha de fin.",
      "modules",
      "Prender",
      1,
    ],
    extend: [
      "¿Extender la prueba de WhatsApp?",
      "La prueba actual vence el 28/12/2026. Se respeta el día completo en la zona de Grupo Delta.",
      "modules",
      "Extender prueba",
      1,
    ],
    disablemod: [
      "¿Apagar Formularios?",
      "Se retira la habilitación manual para Grupo Delta. Los datos del módulo se conservan.",
      "modules",
      "Apagar",
      1,
    ],
    removedomain: [
      "¿Quitar delta.example?",
      "No se vincularán nuevos métodos de ingreso. Los que ya están vinculados seguirán administrados por Grupo Delta.",
      "domains",
      "Quitar",
      1,
    ],
    unpublish: [
      "¿Despublicar delta.example?",
      "La página deja de verse y Grupo Delta no puede publicar hasta que lo permitas. Avisaremos a sus dueños.",
      "site",
      "Despublicar",
      1,
    ],
    allow: [
      "¿Permitir publicar delta.example?",
      "Se retira el bloqueo. Grupo Delta decide cuándo volver a publicar el borrador.",
      "blocked",
      "Permitir publicar",
      1,
    ],
    rotate: [
      "¿Rotar el secreto de ERP central?",
      "El secreto anterior dejará de funcionar de inmediato. El sistema externo tendrá que cargar el nuevo.",
      "integrations",
      "Rotar secreto",
      1,
    ],
    revokeKey: [
      "¿Dar de baja ERP central?",
      "Deja de funcionar de inmediato y no podrá reactivarse. Para reconectarlo se necesitará otra integración.",
      "integrations",
      "Dar de baja",
      1,
    ],
  };
  const editor = (t, body, back, l, action = "done", red = false) =>
    modal(t, body, back, actions(back, l, action, red, true));
  const warning = (t, desc, back) =>
    modal(
      t,
      strip(desc, true),
      back,
      '<div class="actions">' + go(back, "Volver", "btn primary") + "</div>",
    );
  function overlay(k) {
    if (dialogMap[k]) {
      let [t, s, back, cta, motive] = dialogMap[k];
      return editor(
        t,
        "<p>" +
          s +
          "</p>" +
          (k === "extend"
            ? field("Último día de prueba *", inp("14/01/2027"))
            : "") +
          (motive ? reason() : ""),
        back,
        cta,
        k === "rotate" ? "secret" : "done",
        ![
          "ownkey",
          "reactivate",
          "approve",
          "resend",
          "allow",
          "enable",
          "extend",
        ].includes(k),
      );
    }
    if (["newco", "editco", "missing", "tax", "notax"].includes(k)) {
      let edit = ["editco", "notax"].includes(k),
        fresh = k === "notax";
      return editor(
        edit ? "Editar empresa" : "Crear empresa",
        field(
          "Nombre *",
          inp(
            fresh
              ? "Delta Norte S.A."
              : edit
                ? "Delta S.A."
                : k === "missing"
                  ? ""
                  : "Delta Oeste S.A.",
            "Nombre de la empresa",
          ) +
            (k === "missing"
              ? fieldErr("Escribí el nombre de la empresa.")
              : ""),
        ) +
          field(
            "CUIT",
            inp(
              fresh || (!edit && k !== "tax") ? "" : "30-71234567-1",
              "Sin CUIT",
            ) +
              (k === "tax"
                ? fieldErr("Ya hay una empresa con este CUIT.")
                : ""),
          ) +
          field(
            "Zona de negocio",
            opts(
              "Zona de negocio",
              [
                "La de la organización",
                "Buenos Aires (GMT−3)",
                "Córdoba (GMT−3)",
              ],
              edit && !fresh ? 1 : 0,
            ),
          ),
        fresh ? "north" : edit ? "members" : "companies",
        edit ? "Guardar cambios" : "Crear empresa",
      );
    }
    if (k === "neworg")
      return editor(
        "Crear organización",
        field("Nombre de la organización *", inp("Grupo Horizonte")) +
          field("Primera empresa *", inp("Horizonte S.A.")) +
          field("Correo del dueño *", inp("direccion@horizonte.example")) +
          field(
            "Idioma y región",
            opts("Idioma y región", [
              "Español (Argentina)",
              "Inglés (Estados Unidos)",
            ]),
          ) +
          field(
            "Zona horaria",
            opts("Zona horaria", ["Buenos Aires (GMT−3)", "Córdoba (GMT−3)"]),
          ),
        "orgs",
        "Crear organización",
      );
    if (["add", "duplicate", "offperson", "nocandidates"].includes(k))
      return editor(
        "Agregar miembro",
        field(
          "Usuario *",
          k === "nocandidates"
            ? zero("Sin coincidencias", "Probá con otro nombre.")
            : opts("Usuario", [
                "Julieta Sosa · ju•••@delta.example",
                "Carolina Vega · ca•••@delta.example",
              ]),
        ) +
          field(
            "Roles en Delta S.A.",
            checks(["Administrador", "Solo lectura"], ["Solo lectura"]),
          ) +
          (k !== "add" && k !== "nocandidates" ? strip(test(k), true) : ""),
        "members",
        "Agregar miembro",
      ).replace(
        'data-go="done"',
        k === "add" ? 'data-go="done"' : 'data-go="done" disabled',
      );
    if (k === "otheradmin")
      return editor(
        "Agregar miembro",
        field(
          "Usuario *",
          opts("Usuario", ["Julieta Sosa · ju•••@delta.example"]),
        ) +
          field("Roles en Delta S.A.", checks(["Solo lectura"])) +
          strip(
            "Solo podés asignar los roles que estén dentro de tus permisos.",
          ),
        "local",
        "Agregar miembro",
      );
    if (k === "assign" || k === "limited")
      return editor(
        "Cambiar roles",
        facts([
          ["Miembro", "Tomás Acosta"],
          ["Empresa", "Delta S.A."],
        ]) +
          field(
            "Roles en la empresa",
            checks(
              ["Administrador", "Solo lectura"],
              ["Solo lectura"],
              k === "limited",
            ),
          ) +
          (k === "limited"
            ? strip(
                "No tenés los permisos necesarios para conceder este rol.",
                true,
              )
            : ""),
        "members",
        "Guardar cambios",
      ).replace(
        'data-go="done"',
        k === "limited" ? 'data-go="done" disabled' : 'data-go="done"',
      );
    if (k === "createkey")
      return editor(
        "Crear integración a pedido",
        field("Integración *", inp("Reporte de operaciones")) +
          field(
            "Vence en *",
            opts("Vencimiento", ["30 días", "60 días", "90 días"]),
          ) +
          field("Descripción", inp("Consulta de operaciones")) +
          field(
            "Roles de la organización",
            checks(["Auditor", "Recursos humanos"], ["Auditor"]),
          ) +
          field("Empresa", opts("Empresa", ["Delta S.A."])) +
          field(
            "Roles en la empresa",
            checks(["Solo lectura"], ["Solo lectura"]),
          ) +
          reason(),
        "integrations",
        "Crear integración",
        "secret",
      );
    if (k === "secret")
      return modal(
        "Secreto de la integración",
        strip(
          "En la aplicación se muestra una sola vez. Entregalo por un canal seguro.",
        ) + '<div class="code">•••• •••• •••• ••••</div>',
        "integrations",
        '<div class="actions">' +
          go("integrations", "Listo", "btn primary") +
          "</div>",
      );
    if (["stale", "last", "conflict"].includes(k))
      return warning(
        k === "last"
          ? "La empresa necesita un administrador"
          : "Otra persona hizo cambios",
        test(k),
        k === "conflict" ? "history" : "members",
      );
    return "";
  }
  const emptyStates = {
    notfound: ["No encontramos esta empresa", "companies"],
    unavailable: ["Organización no disponible", "companies"],
    denied: ["Ya no tenés acceso a la organización", "orgs"],
    none: ["Ninguna organización coincide con los filtros", "orgs"],
    error: ["No pudimos cargar las organizaciones", "orgs"],
    loading: ["Cargando empresas…", "companies"],
    quota: ["Demasiadas solicitudes", "companies"],
  };
  function assemble(k, n) {
    const p = n >= 8,
      listing = [0, 1, 8, 9].includes(n),
      path = p ? "Organizaciones" : "Empresas",
      back = p ? "orgs" : n === 7 ? "roles" : "companies";
    let h = p
      ? nav(true)
      : frame
          .replace(
            side("LayoutGrid", "Módulos", true),
            side("LayoutGrid", "Módulos"),
          )
          .replace(
            side("Building2", "Empresas"),
            side("Building2", "Empresas", true),
          );
    h = h.replace(
      side("Building2", path, true),
      go(back, ix("Building2", 16) + path, "navitem navOn"),
    );
    let content = listing
      ? directory(p)
      : p
        ? org(k)
        : company(k === "otheradmin" ? "local" : k);
    if (emptyStates[k]) {
      let [title, goBack] = emptyStates[k];
      content =
        '<div class="notice">' +
        ghost(
          k === "loading" ? "LoaderCircle" : k === "error" ? "WifiOff" : "Info",
        ) +
        "<h2>" +
        title +
        "</h2>" +
        (k === "loading"
          ? '<div class="skeleton"></div>'
          : k === "quota"
            ? "Esperá 30 segundos para volver a intentarlo."
            : "") +
        (k === "loading"
          ? ""
          : go(
              goBack,
              k === "error"
                ? "Reintentar"
                : k === "none"
                  ? "Limpiar filtros"
                  : "Volver",
              "btn primary",
            )) +
        "</div>";
    }
    const l = content.match(/<h1>([^<]+)<\/h1>/)?.[1] || path;
    let top = head
      .replace(
        "<span>Inicio</span>",
        "<span>" + (p ? "Plataforma" : "Administración") + "</span>",
      )
      .replace(account, p ? operator : account)
      .replace(
        "<b>Módulos</b>",
        (!listing && k !== "local"
          ? go(back, n === 7 ? "Roles" : path, "crumb") + ix("ChevronRight", 13)
          : "") +
          "<b>" +
          l +
          "</b>",
      )
      .replace("Módulos", l)
      .replace(
        "Grupo Delta</small></div></div></div>",
        (p ? "Plataforma" : "Grupo Delta") + "</small></div></div></div>",
      )
      .replace(
        ix("ChevronLeft", 23),
        listing || k === "local" ? "" : ic(back, "ChevronLeft", "Volver"),
      );
    if (["local", "otheradmin"].includes(k))
      h =
        '<aside class="side">' +
        logo +
        '<div class="tenant">Grupo Delta<small>Organización</small></div>' +
        side("House", "Inicio") +
        side("Building2", "Delta S.A.", true) +
        '<div class="fill"></div>' +
        account
          .replaceAll("Lucía Fernández", "Clara Pérez")
          .replace("LF", "CP") +
        "</aside>";
    return (
      '<div class="app ' +
      (p ? "pl" : "bu") +
      '" data-key="' +
      k +
      '">' +
      h +
      "<main>" +
      top
        .replaceAll(
          "Lucía Fernández",
          ["local", "otheradmin"].includes(k)
            ? "Clara Pérez"
            : "Lucía Fernández",
        )
        .replace("LF", ["local", "otheradmin"].includes(k) ? "CP" : "LF") +
      '<div class="flow">' +
      content +
      "</div>" +
      (listing ? (p ? pfoot : footer) : "") +
      "</main>" +
      overlay(k) +
      "</div>"
    );
  }
  const prototypes = {};
  for (let [l, n, id] of stateMeta) prototypes[id] = assemble(id, n);
  for (let [l, n, id] of [
    ["Delta Sur S.R.L.", 3, "south"],
    ["Delta Norte S.A.", 3, "north"],
    ["Epsilon S.R.L.", 10, "epsilon"],
  ]) {
    stateMeta.push([l, n, id]);
    prototypes[id] = assemble(id, n);
  }
  for (const [id, source, subs] of [
    [
      "rejectE",
      "reject",
      [
        ["Gamma S.A.", "Epsilon S.R.L."],
        ["reject", "rejectE"],
      ],
    ],
    [
      "approveE",
      "approve",
      [
        ["Gamma S.A.", "Epsilon S.R.L."],
        ["approve", "approveE"],
      ],
    ],
    ["rotateReport", "rotate", [["ERP central", "Reportes"]]],
    ["revokeReport", "revokeKey", [["ERP central", "Reportes"]]],
    [
      "southEdit",
      "editco",
      [
        ["Delta S.A.", "Delta Sur S.R.L."],
        ["30-71234567-1", "30-71555444-1"],
      ],
    ],
    ["omegaSuspend", "suspend", [["Grupo Delta", "Omega S.A."]]],
    ["waenable", "enable", [["Prender Asistente", "Prender WhatsApp"]]],
    [
      "waoff",
      "disablemod",
      [
        ["Apagar Formularios", "Apagar WhatsApp"],
        ["habilitación manual", "prueba"],
      ],
    ],
    ["mcpoff", "disablemod", [["Apagar Formularios", "Apagar Integraciones"]]],
    [
      "removepending",
      "removedomain",
      [["¿Quitar delta.example", "¿Quitar sur.delta.example"]],
    ],
  ]) {
    let [l, n] = stateMeta.find((x) => x[2] === source);
    stateMeta.push([l, n, id]);
    let html = prototypes[source];
    for (const [a, b] of subs) html = html.replaceAll(a, b);
    prototypes[id] = html;
  }

  const states = prototypes,
    meta = stateMeta;
  const $ = (s) => document.querySelector(s),
    $$ = (s) => Array.from(document.querySelectorAll(s));
  let key = "companies",
    current = 0,
    cache = {},
    last;
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9@]/g, "");
  const menus = {
    ownkey: [["ownkey", "Permitir su propia clave"]],
    platformkey: [["platformkey", "Solo con la clave de Plataforma"]],
    members: [
      ["members", "Ver ficha"],
      ["editco", "Editar empresa"],
      ["disable", "Dar de baja"],
    ],
    inactive: [
      ["inactive", "Ver ficha"],
      ["done", "Reactivar"],
    ],
    north: [
      ["north", "Ver ficha"],
      ["notax", "Editar empresa"],
    ],
    south: [["south", "Ver ficha"]],
    assign: [
      ["assign", "Cambiar roles"],
      ["drop", "Dar de baja"],
    ],
    last: [["last", "Cambiar roles"]],
    resend: [
      ["resend", "Reenviar invitación"],
      ["revoke", "Revocar invitación"],
    ],
    restore: [["done", "Reactivar"]],
    scope: [["scope", "Editar rol"]],
    history: [
      ["history", "Ver ficha"],
      ["suspend", "Suspender"],
    ],
    approval: [
      ["approval", "Ver ficha"],
      ["approve", "Aprobar"],
      ["reject", "Rechazar"],
    ],
    suspended: [
      ["suspended", "Ver ficha"],
      ["reactivate", "Reactivar"],
      ["close", "Cerrar"],
    ],
    failed: [
      ["failed", "Ver ficha"],
      ["retryfail", "Reintentar el alta"],
    ],
    forms: [["disablemod", "Apagar"]],
    wa: [
      ["extend", "Extender prueba"],
      ["waenable", "Prender"],
      ["waoff", "Apagar"],
    ],
    ai: [["enable", "Prender"]],
    mcp: [["mcpoff", "Apagar"]],
    domain: [["removedomain", "Quitar dominio"]],
    pending: [
      ["txt", "Verificar"],
      ["removepending", "Quitar dominio"],
    ],
    blocked: [["allow", "Permitir publicar"]],
    public: [["unpublish", "Despublicar"]],
    erp: [
      ["rotate", "Rotar el secreto a pedido"],
      ["revokeKey", "Dar de baja a pedido"],
    ],
    reports: [
      ["rotateReport", "Rotar el secreto a pedido"],
      ["revokeReport", "Dar de baja a pedido"],
    ],
  };
  function search(root, reset = false) {
    const filter = root.querySelector(".filters");
    if (!filter) return;
    const fields = [...filter.querySelectorAll("input,select")];
    if (reset && cache[key])
      fields.forEach((e, i) => (e.value = cache[key][i]));
    cache[key] = fields.map((e) => e.value);
    let n = 0;
    for (let row of root.querySelectorAll(".item")) {
      let str = row.dataset.terms.split("|"),
        ok = true;
      for (let field of fields) {
        if (field.tagName === "INPUT") {
          if (!str.some((s) => norm(s).includes(norm(field.value)))) ok = false;
        } else if (
          field.selectedIndex &&
          !str.includes(field.value === "Sin roles" ? "—" : field.value)
        )
          ok = false;
      }
      row.hidden = !ok;
      if (ok) n++;
    }
    root.querySelector(".pages b").textContent =
      n === 1 ? "1 resultado" : n + " resultados";
    root.querySelector(".pages").hidden = !n;
    root.querySelector(".zero").hidden = !!n;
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
      search(r, true);
      const counter = r.querySelector(".counter");
      if (counter) {
        updateM(r);
        if (id === "scope") r.querySelector(".save").disabled = true;
      }
      let active = r.querySelector(".subtabs .on");
      if (active) {
        let nav = active.parentElement;
        nav.scrollLeft =
          active.offsetLeft + active.clientWidth > nav.clientWidth - 8
            ? active.offsetLeft - 12
            : 0;
      }
    });
  }
  function updateM(r) {
    let all = r.querySelector(".all"),
      read = r.querySelector('[data-x="1"]'),
      write = r.querySelector('[data-x="2"]');
    if (write.checked) read.checked = true;
    read.disabled = write.checked;
    all.checked = write.checked;
    all.indeterminate = read.checked && !write.checked;
    const n = Number(read.checked) + Number(write.checked);
    r.querySelector(".counter").textContent =
      n + (n === 1 ? " permiso" : " permisos");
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
    if (e.target.closest(".filters")) {
      search(r);
      return;
    }
    if (e.target.matches(".all"))
      r.querySelectorAll("[data-x]").forEach(
        (b) => (b.checked = e.target.checked),
      );
    if (r.querySelector(".counter")) updateM(r);
    r.querySelectorAll(".save").forEach((b) => (b.disabled = false));
    e.target.closest(".field")?.querySelector(".formerr")?.remove();
  });
  document.addEventListener("click", (e) => {
    const r = e.target.closest(".app"),
      b = e.target.closest("button");
    if (!r) return;
    if (!b) return;
    if (b.dataset.col !== undefined) {
      const box = b.closest(".collection").querySelector(".rows"),
        j = Number(b.dataset.col),
        sign = b.dataset.rev ? -1 : 1;
      const val = (row) =>
        row.children[j].textContent
          .trim()
          .replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, "$3$2$1");
      Array.from(box.children)
        .sort(
          (x, y) =>
            val(x).localeCompare(val(y), "es", { numeric: true }) * sign,
        )
        .forEach((row) => box.append(row));
      b.dataset.rev = sign === 1 ? "1" : "";
      return;
    }
    const k = b.dataset.go;
    if (!k) return;
    if (k === "reset") {
      delete cache[key];
      show(key === "expired" ? "members" : key);
      return;
    }
    if (k === "hide") {
      b.closest(".floating").remove();
      last?.focus();
      return;
    }
    last = b;
    if (k === "help")
      return pop(
        r,
        "Permisos de miembros",
        "Administrar miembros incluye el permiso de lectura de la empresa elegida.",
      );
    if (k.startsWith("menu-") || k === "menub") {
      const id =
        k === "menub"
          ? key === "inactive"
            ? "inactive"
            : key === "north"
              ? "north"
              : key === "south"
                ? "south"
                : "members"
          : k.slice(5);
      const label =
        b.closest(".item")?.querySelector(".entity b").textContent ||
        r.querySelector("h1").textContent;
      let links = menus[id] || [[id, "Ver ficha"]];
      if (k === "menub") links = links.filter(([a]) => a !== id);
      if (id === "south" && !links.length)
        links = [["southEdit", "Editar empresa"]];
      if (id === "reset") return show("companies");
      if (key === "invited") links = [["omegaSuspend", "Suspender"]];
      return pop(r, label, "", links);
    }
    if (k === "done" || k === "saved" || k === "secret") {
      let form = r.querySelector(".dialog") || r;
      for (let f of form.querySelectorAll(".field"))
        if (f.querySelector("b")?.textContent.includes("*")) {
          let el = f.querySelector("input.in,textarea");
          if (el && !el.value.trim()) {
            if (!f.querySelector(".formerr"))
              f.insertAdjacentHTML(
                "beforeend",
                '<small class="formerr">Completá este campo.</small>',
              );
            el.focus();
            return;
          }
        }
      if (k === "secret") return show("secret");
      if (key === "tax")
        return pop(
          r,
          "Revisá el CUIT",
          "El caso de ejemplo tiene un CUIT repetido.",
        );
      return pop(
        r,
        "Fin de la demostración",
        "Se conserva la información de ejemplo. No se guardaron datos ni se contactó a nadie.",
      );
    }
    if (key === "none") delete cache.orgs;
    show(k);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      let x = $(".floating");
      if (x) {
        x.remove();
        last?.focus();
      } else if ($(".dialog")) show($(".dialog header button").dataset.go);
    }
  });

  show(mount.dataset.initial);
}
abrirEmpresas();
