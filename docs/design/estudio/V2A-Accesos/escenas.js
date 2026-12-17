// Maqueta local V2A. Solo se simulan acciones con datos ficticios.
function abrirAccesos() {
  const mount = document.querySelector("#dc-root .viewport");
  if (!mount || mount.dataset.initial.includes("{")) return requestAnimationFrame(abrirAccesos);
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
    "UsersRound-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-users-round lucide-users-2" aria-hidden="true"><path d="M18 21a8 8 0 0 0-16 0"></path><circle cx="10" cy="8" r="5"></circle><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"></path></svg>',
    "Plus-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus" aria-hidden="true"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>',
    "Users-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-users" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><path d="M16 3.128a4 4 0 0 1 0 7.744"></path><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><circle cx="9" cy="7" r="4"></circle></svg>',
    "Search-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>',
    "ArrowUpDown-12":
      '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-up-down" aria-hidden="true"><path d="m21 16-4 4-4-4"></path><path d="M17 20V4"></path><path d="m3 8 4-4 4 4"></path><path d="M7 4v16"></path></svg>',
    "EllipsisVertical-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-ellipsis-vertical lucide-more-vertical" aria-hidden="true"><circle cx="12" cy="12" r="1"></circle><circle cx="12" cy="5" r="1"></circle><circle cx="12" cy="19" r="1"></circle></svg>',
    "SearchX-25":
      '<svg xmlns="http://www.w3.org/2000/svg" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search-x" aria-hidden="true"><path d="m13.5 8.5-5 5"></path><path d="m8.5 8.5 5 5"></path><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>',
    "ChevronLeft-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
    "ChevronRight-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    "ContactRound-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-contact-round lucide-contact-2" aria-hidden="true"><path d="M16 2v2"></path><path d="M17.915 21a6 6 0 10-12 0"></path><path d="M8 2v2"></path><circle cx="12" cy="11" r="4"></circle><rect x="3" y="3" width="18" height="18" rx="2"></rect></svg>',
    "Building2-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-building-complex lucide-building-2" aria-hidden="true"><path d="M10 12h4"></path><path d="M10 8h4"></path><path d="M14 21v-3a2 2 0 0 0-4 0v3"></path><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"></path><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"></path></svg>',
    "Building2-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-building-complex lucide-building-2" aria-hidden="true"><path d="M10 12h4"></path><path d="M10 8h4"></path><path d="M14 21v-3a2 2 0 0 0-4 0v3"></path><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"></path><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"></path></svg>',
    "ChevronLeft-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
    "ShieldCheck-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    "Shield-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path></svg>',
    "ShieldCheck-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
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
    "ContactRound-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-contact-round lucide-contact-2" aria-hidden="true"><path d="M16 2v2"></path><path d="M17.915 21a6 6 0 10-12 0"></path><path d="M8 2v2"></path><circle cx="12" cy="11" r="4"></circle><rect x="3" y="3" width="18" height="18" rx="2"></rect></svg>',
    "X-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>',
    "TriangleAlert-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-triangle-alert lucide-alert-triangle" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>',
    "Mail-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-mail" aria-hidden="true"><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"></path><rect x="2" y="4" width="20" height="16" rx="2"></rect></svg>',
    "Send-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-send" aria-hidden="true"><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"></path><path d="m21.854 2.147-10.94 10.939"></path></svg>',
    "Info-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "History-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-rotate-ccw-clock lucide-history" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M12 7v5l4 2"></path></svg>',
    "ShieldAlert-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-alert" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="M12 8v4"></path><path d="M12 16h.01"></path></svg>',
    "LoaderCircle-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader-circle lucide-loader-2" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>',
    "SearchX-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search-x" aria-hidden="true"><path d="m13.5 8.5-5 5"></path><path d="m8.5 8.5 5 5"></path><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>',
    "WifiOff-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-wifi-off" aria-hidden="true"><path d="M12 20h.01"></path><path d="M8.5 16.429a5 5 0 0 1 7 0"></path><path d="M5 12.859a10 10 0 0 1 5.17-2.69"></path><path d="M19 12.859a10 10 0 0 0-2.007-1.523"></path><path d="M2 8.82a15 15 0 0 1 4.177-2.643"></path><path d="M22 8.82a15 15 0 0 0-11.288-3.764"></path><path d="m2 2 20 20"></path></svg>',
    "Clock3-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clock-3" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6h4"></path></svg>',
    "CircleUserRound-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-user-round lucide-user-circle-2" aria-hidden="true"><path d="M17.925 20.056a6 6 0 0 0-11.851.001"></path><circle cx="12" cy="11" r="4"></circle><circle cx="12" cy="12" r="10"></circle></svg>',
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
  const section = (id, html) => '<div class="scene s-' + id + '">' + html + "</div>";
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
        "<b>" + (org ? "Grupo Delta" : "Suscripciones") + "</b><small>Plataforma</small>",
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
    ["Usuarios", "Usuarios", "Buscá a Tomás Acosta o filtrá por estado y empresa. Abrí su ficha."],
    [
      "Acceso del usuario",
      "Tomás Acosta",
      "Revisá el estado, el rol general y las empresas. Probá cambiar el rol de Delta S.A.",
    ],
    [
      "Roles y permisos",
      "Roles y permisos",
      "Compará alcance, usuarios y permisos. Abrí Recursos humanos o el rol de sistema Dueño.",
    ],
    [
      "Editar rol",
      "Recursos humanos",
      "Probá Administrar usuarios, los permisos incluidos y el alcance de solo lectura.",
    ],
    ["Cuentas", "Cuentas", "Distinguí los perfiles personales de los operadores. Filtrá por tipo de cuenta."],
    [
      "Operadores",
      "Cuentas",
      "La lista comparte la ruta de Cuentas. Abrí a Laura Díaz para revisar sus permisos.",
    ],
    [
      "Ficha del operador",
      "Laura Díaz",
      "Revisá los permisos individuales. En celular abrí el menú de tres puntos para cambiarlos.",
    ],
    [
      "Cambiar permisos",
      "Laura Díaz",
      "Marcá un permiso, revisá los incluidos y completá el motivo. La demostración termina antes de confirmar identidad.",
    ],
  ];
  const U = [
    ["Tomás Acosta", "tomas.acosta", "—", "Delta S.A.", "Activo"],
    ["Lucía Fernández", "lucia.fernandez", "Dueño", "Delta S.A.", "Activo"],
    ["Julieta Sosa", "julieta.sosa", "Auditor", "—", "Activo"],
    ["Diego Ríos", "diego.rios", "—", "Delta S.A.", "Por borrar"],
    ["Paula Méndez", "paula.mendez", "—", "Delta S.A. y 1 más", "Activo"],
    ["Martín Paz", "martin.paz", "Auditor", "—", "Activo"],
    [
      "Sofía Núñez",
      "sofia.nunez",
      "—",
      "Delta Sur S.R.L.",
      "Invitación pendiente",
      "Sin confirmar",
      "20/12/2026",
    ],
    ["Marcos Peña", "marcos.pena", "—", "Delta S.A.", "De baja"],
    ["Carolina Vega", "carolina.vega", "—", "Delta Sur S.R.L.", "Activo"],
    ["Nicolás Rey", "nicolas.rey", "—", "Delta Norte S.A.", "Invitación vencida", "Fallida", "12/12/2026"],
  ];
  const R = [
    ["Recursos humanos", "Personalizado", "Toda la organización", 0, 3],
    ["Dueño", "De sistema", "Toda la organización", 1, 32],
    ["Auditor", "Personalizado", "Toda la organización", 2, 2],
    ["Administrador", "De sistema", "Cada empresa", 2, 2],
    ["Solo lectura", "Personalizado", "Delta S.A.", 4, 1],
    ["Solo lectura", "Personalizado", "Delta Sur S.R.L.", 1, 1],
    ["Solo lectura", "Personalizado", "Delta Norte S.A.", 0, 1],
  ];
  const A = [
    ["Laura Díaz", "laura.diaz", "Operador", "15/12/2026 · 15:30", "Activa"],
    ["Lucía Fernández", "lucia.fernandez", "Personal + 2 org.", "15/12/2026 · 09:50", "Activa"],
    ["Martín Sosa", "martin.sosa", "Operador", "14/12/2026 · 10:05", "Activa"],
    ["Beto Ramírez", "beto.ramirez", "Personal + 1 org.", "13/12/2026 · 18:20", "Activa"],
    ["Ana Gómez", "ana.gomez", "Personal", "12/12/2026 · 11:20", "Suspendida"],
    ["Mariana López", "mariana.lopez", "Personal", "12/12/2026 · 02:45", "Activa"],
    ["Pablo Ortiz", "pablo.ortiz", "Personal", "10/12/2026 · 16:00", "Necesita recuperación"],
    ["Diego Ríos", "diego.rios", "Personal + 1 org.", "09/12/2026 · 08:15", "Por borrar"],
    ["Julieta Molina", "julieta.molina", "Operador", "—", "Invitación pendiente", "En cola"],
    ["Pedro Muñoz", "pedro.munoz", "Operador", "07/12/2026 · 13:19", "Suspendida"],
  ];
  const alt = [
    ["Invitar usuario", 0, "invite"],
    ["Invitación sin confirmar", 0, "pending"],
    ["Cambiar roles de empresa", 1, "company"],
    ["Agregar empresa", 1, "add"],
    ["Último dueño", 1, "last"],
    ["Crear rol", 2, "create"],
    ["Rol de sistema", 2, "owner"],
    ["Rol de empresa", 2, "scope"],
    ["Rol en uso", 2, "used"],
    ["Cambio simultáneo", 3, "conflict"],
    ["Invitar operador", 4, "inviteOp"],
    ["Cuenta personal", 4, "person"],
    ["Invitación de operador", 5, "pendingOp"],
    ["Operador actual", 6, "self"],
    ["Historial de seguridad", 6, "audit"],
    ["Quitar operador", 6, "remove"],
    ["Último administrador", 6, "admin"],
    ["Confirmar identidad", 7, "verify"],
    ["Falta el motivo", 7, "reason"],
    ["Permiso retirado", 7, "denied"],
    ["Primera carga", 0, "load"],
    ["Sin usuarios de empresa", 0, "empty"],
    ["Sin resultados", 0, "none"],
    ["Error de lectura", 4, "error"],
    ["Límite de solicitudes", 0, "rate"],
    ["Organización no disponible", 1, "orgoff"],
    ["Solo lectura", 1, "readonly"],
    ["Cambios sin guardar", 3, "leave"],
    ["Cuenta borrada", 4, "deleted"],
    ["Versión del operador", 7, "changed"],
    ["Permisos no delegables", 7, "grant"],
    ["Quitar de la organización", 1, "unjoin"],
    ["Confirmar baja de rol", 2, "drop"],
    ["Quitar de la empresa", 1, "detach"],
  ];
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
    '<div class="bar">' + ix(icn, 18) + "<h3>" + l + "</h3>" + action + "</div>";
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
    items.map((k, j) => "<option " + (i === j ? "selected" : "") + ">" + k + "</option>").join("") +
    "</select>";
  const field = (label, el) => '<label class="field"><b>' + label + "</b>" + el + "</label>";
  const inp = (val = "", hint = "") => '<input class="in" value="' + val + '" placeholder="' + hint + '">';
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
    go(id, label, "btn primary " + (danger ? "danger" : "") + (ignore ? "" : " save")) +
    "</div>";
  const ghost = (ico) => '<span class="symbol">' + ix(ico, 23) + "</span>";
  const home = ["users", "detail", "roles", "role", "accounts", "operators", "operator", "edit"];
  const stateMeta = [...screens.map(([l], i) => [l, i, home[i]]), ...alt];
  const filters = (n, p, r) =>
    '<div class="filters"><label class="search">' +
    ix("Search", 17) +
    '<input aria-label="Buscar" placeholder="Buscar por ' +
    (r ? "nombre o descripción" : p ? "nombre, correo o teléfono" : "nombre o correo") +
    '"></label>' +
    (r
      ? opts(
          "Vale en",
          [
            "Todos los alcances",
            "Toda la organización",
            "Cada empresa",
            "Delta S.A.",
            "Delta Sur S.R.L.",
            "Delta Norte S.A.",
          ],
          0,
          "scope",
        )
      : (p ? opts("Tipo", ["Todos los tipos", "Operadores", "Personas"], n === 5 ? 1 : 0, "kind") : "") +
        opts("Estado", ["Todos los estados", ...new Set((p ? A : U).map((x) => x[4]))], 0, "statusF") +
        (p
          ? ""
          : opts(
              "Empresa",
              ["Todas las empresas", "Delta S.A.", "Delta Sur S.R.L.", "Delta Norte S.A.", "Sin empresa"],
              0,
              "companyF",
            ))) +
    "</div>";
  function list(n, k) {
    const r = n === 2,
      p = n >= 4,
      rows = r ? R : p ? A : U,
      l = r ? "Roles y permisos" : p ? "Cuentas" : "Usuarios";
    const cta = r
      ? btn("create", "Crear rol")
      : p
        ? btn("inviteOp", "Invitar operador")
        : btn("invite", "Invitar usuario");
    const columns = r
      ? ["Rol", "Tipo", "Vale en", "Usuarios", "Permisos"]
      : p
        ? ["Cuenta", "Correo o teléfono", "Perfiles", "Último ingreso", "Estado", "Entrega"]
        : ["Usuario", "Correo", "Rol en la organización", "Empresa", "Estado", "Entrega", "Vence"];
    const lead = hero(
      l,
      k === "empty"
        ? "0 roles"
        : r
          ? "7 roles · 3 de la organización · 4 de empresas"
          : p
            ? "10 cuentas · 2 suspendidas"
            : "10 usuarios · 6 activos · 2 invitaciones",
      ghost(r ? "ShieldCheck" : p ? "ContactRound" : "Users"),
      cta,
    );
    const tab =
      '<section class="box data ' +
      (r ? "rt" : p ? "pt" : "ut") +
      '">' +
      filters(n, p, r) +
      '<div class="thead tr">' +
      columns
        .map((c, j) =>
          r || ![2, 3].slice(0, p ? 1 : 2).includes(j)
            ? '<button data-sort="' + j + '">' + c + ix("ArrowUpDown", 12) + "</button>"
            : "<span>" + c + "</span>",
        )
        .join("") +
      '<i></i></div><div class="rows">' +
      rows
        .map(([name, b, c, d, e, f, g], j) => {
          let target = r
            ? ["role", "owner", "auditor", "manager", "scope", "sur", "norte"][j]
            : p
              ? [
                  "operator",
                  "person",
                  "self",
                  "beto",
                  "ana",
                  "mariana",
                  "pablo",
                  "diegoP",
                  "pendingOp",
                  "pedro",
                ][j]
              : ["detail", "lucia", "juli", "diego", "paula", "martin", "pending", "marcos", "caro", "nico"][
                  j
                ];
          let contact = r ? b : email(b, p && c === "Operador").replace("@", "<wbr>@");
          return (
            '<div class="tr" data-row="' +
            j +
            '" data-target="' +
            target +
            '"><button class="person" data-go="' +
            target +
            '">' +
            (r
              ? '<span class="shield ' +
                (b === "De sistema" ? "sys" : "") +
                '">' +
                ix(b === "De sistema" ? "ShieldCheck" : "Shield", 17) +
                "</span>"
              : av(name, j)) +
            "<b>" +
            name +
            '</b></button><span class="contact">' +
            contact +
            '</span><span class="place">' +
            c +
            '</span><span class="num">' +
            d +
            (r ? "<small>" + (d === 1 ? " usuario" : " usuarios") + "</small>" : "") +
            '</span><span class="value">' +
            (r ? e + "<small>" + (e === 1 ? " permiso" : " permisos") + "</small>" : chip(e)) +
            "</span>" +
            (!r
              ? '<span class="delivery">' +
                (f || "—") +
                "</span>" +
                (!p ? '<span class="expiry">' + (g || "—") + "</span>" : "")
              : "") +
            ic("menu-" + target, "EllipsisVertical", "Acciones de " + name) +
            "</div>"
          );
        })
        .join("") +
      '</div><div class="zero" hidden>' +
      ix("SearchX", 25) +
      "Ningún resultado" +
      go("clear", "Limpiar filtros") +
      '</div><div class="pages"><span></span><i class="fill"></i>10 por página　 ·　 Página 1 de 1　' +
      ix("ChevronLeft", 15) +
      ix("ChevronRight", 15) +
      "</div></section>";
    return lead + tab;
  }
  const idsU = ["detail", "lucia", "juli", "diego", "paula", "martin", "pending", "marcos", "caro", "nico"],
    idsR = ["role", "owner", "auditor", "manager", "scope", "sur", "norte"],
    idsA = ["operator", "person", "self", "beto", "ana", "mariana", "pablo", "diegoP", "pendingOp", "pedro"];
  const orgPerm = [
    ["Usuarios", 1, 0, "Invitar usuarios", 1],
    ["Roles", 1, 0, "Asignar roles", 0],
    ["Empresas", 0, 0],
    ["Configuración", 0, 0],
    ["Auditoría", 0, null],
    ["Página pública", null, 0],
    ["Integraciones", null, 0],
    ["Asistente", null, null, "Usar el asistente|Configurar el asistente", 0],
    ["WhatsApp", null, 0, "Atender clientes|Mensajes internos|Difusiones", 0],
    ["Formularios", 0, 0, "Publicar formularios", 0],
    ["Respuestas", 0, null, "Crear respuestas|Exportar respuestas|Corregir respuestas", 0],
    ["Catálogos", 0, 0],
    ["Datos personales", null, 0],
    ["Reglas", null, 0],
    ["Sugerencias", null, 0],
    ["Aprobaciones", null, null, "Decidir aprobaciones", 0],
  ];
  const platPerm = [
    ["Organizaciones", 1, 0],
    ["Cuentas", 0, 0],
    ["Recuperaciones", null, 1],
    ["Documentos legales", null, 0],
    ["Operadores", null, 0],
    ["Auditoría", 0, null],
    ["Configuración", 0, 0],
    ["Integraciones", 0, 0],
    ["WhatsApp", null, 0, "Atender consultas", 0],
    ["Asistente", 0, null, "Usar el asistente|Configurar el asistente", 0],
    ["Plantillas de formularios", null, 0],
  ];
  const companyPerm = [["Miembros", 1, 0]];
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
              : '<input type="checkbox" class="all" aria-label="Todos los permisos de ' + l + '">') +
            "<b>" +
            l +
            "</b>" +
            go("help", ix("Info", 15), "info", "Qué permite " + l) +
            "</div>" +
            box(v, "Ver " + l.toLowerCase(), 1, !ro && (m || (o && l !== "WhatsApp"))) +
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
    block("Permisos", "KeyRound", matrix(rows, ro), '<span class="counter"></span>');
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
  const detail = (k) => {
    let j = Math.max(0, idsU.indexOf(k)),
      [name, mail, role, co, status, delivery, date] = U[j],
      ro = k === "readonly" || status === "Por borrar",
      inv = !!date;
    let out = hero(
      name,
      email(mail, false),
      av(name, j),
      ro ? "" : ic("menu-" + idsU[j], "EllipsisVertical", "Acciones de " + name),
      chip(status),
    );
    if (inv)
      return (
        out +
        block(
          "Invitación",
          "Mail",
          strip(
            k === "pending"
              ? "El servidor de correo no confirmó la entrega. Consultá con Sofía antes de reenviarla."
              : "El servidor de correo rechazó el envío. Revisá la dirección.",
            true,
          ) +
            facts([
              ["Entrega", delivery],
              ["Canal", "Correo"],
              ["Vence", date],
              ["Empresa", co],
            ]),
        ) +
        '<div class="actions">' +
        go("revoke", "Revocar invitación") +
        btn("resend", "Reenviar", "Send") +
        "</div>"
      );
    if (k === "readonly") out += strip("Tenés permiso para consultar este acceso.");
    if (status === "Por borrar")
      out += strip(
        "Esta persona pidió borrar su cuenta. La eliminación está prevista para el 28/12/2026.",
        true,
      );
    let companies = co === "—" ? [] : co.includes("más") ? ["Delta S.A.", "Delta Sur S.R.L."] : [co];
    return (
      out +
      block(
        "Acceso a la organización",
        "ContactRound",
        '<div class="fields">' +
          field(
            "Estado",
            ro
              ? '<span class="read">' + status + "</span>"
              : opts("Estado", ["Activo", "De baja"], status === "De baja" ? 1 : 0),
          ) +
          field("Roles de la organización", checks(["Dueño", "Auditor", "Recursos humanos"], [role], ro)) +
          "</div>",
      ) +
      block(
        "Empresas",
        "Building2",
        companies
          .map(
            (s, i) =>
              '<div class="company" data-company="' +
              s +
              '">' +
              ghost("Building2") +
              "<b>" +
              s +
              "</b><span>" +
              (j === 1 ? "Administrador" : "Solo lectura") +
              "</span>" +
              (!ro ? ic("companyMenu", "EllipsisVertical", "Cambiar roles en " + s) : "") +
              "</div>",
          )
          .join("") + (companies.length ? "" : '<div class="company">Sin empresas asignadas</div>'),
        ro ? "" : go("add", ix("Plus", 16) + "Agregar empresa", "link"),
      ) +
      (ro ? go("users", "Volver a Usuarios") : actions("users", "Guardar cambios"))
    );
  };
  function rolePage(k) {
    const j = Math.max(0, idsR.indexOf(k)),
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
    if (create)
      rows = rows.map(([l, v, m, t]) => [
        l,
        v === null ? null : 0,
        m === null ? null : 0,
        t,
        t ? 0 : undefined,
      ]);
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
        create ? "Grupo Delta" : scope + " · " + n + (n === 1 ? " usuario" : " usuarios"),
        ghost("ShieldCheck"),
        "",
        ro ? chip("De sistema") : "",
      ) +
      (ro ? strip("Este rol de sistema se consulta sin modificar sus permisos.") : "") +
      block(
        "Datos del rol",
        "FileText",
        '<div class="fields">' +
          field(
            "Nombre" + (ro ? "" : " *"),
            ro ? '<span class="read">' + name + "</span>" : inp(create ? "" : name, "Nombre del rol"),
          ) +
          field(
            "Vale en",
            create
              ? opts("Vale en", ["Toda la organización", "Delta S.A.", "Delta Sur S.R.L."], 0, "newscope")
              : '<span class="read">' + ix("LockKeyhole", 14) + scope + "</span>",
          ) +
          field(
            "Descripción",
            ro
              ? "<span>" + (co ? "Administra los miembros de cada empresa." : desc) + "</span>"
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
  const facts = (items) =>
    '<div class="facts">' +
    items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") +
    "</div>";
  const operatorPage = (k) => {
    const j = k === "orgs" ? 1 : Math.max(0, idsA.indexOf(k)),
      [name, emailName, prof, last, state, delivery] = A[j],
      op = prof === "Operador",
      inv = k === "pendingOp",
      self = k === "self",
      audit = k === "audit",
      editable = op && !self && !inv && j === 0;
    let tab = op ? "Permisos" : "Métodos de ingreso";
    const head = hero(
      name,
      prof + " · " + (inv ? "Invitación por correo" : "Último ingreso " + last),
      av(name, j),
      '<div class="opbtn">' +
        (editable ? go("edit", "Cambiar permisos", "btn primary desktop") : "") +
        (!self ? ic("menu-" + idsA[j], "EllipsisVertical", "Acciones de la cuenta") : "") +
        "</div>",
      chip(state),
    );
    const tabs =
      '<div class="tabs">' +
      go(idsA[j], tab, "tab " + (!audit && k !== "orgs" ? "on" : "")) +
      (!op && j === 1 ? go("orgs", "Organizaciones", "tab " + (k === "orgs" ? "on" : "")) : "") +
      (!inv && j === 0 ? go("audit", "Historial de seguridad", "tab " + (audit ? "on" : "")) : "") +
      "</div>";
    return (
      head +
      (self ? strip("Estás viendo tu cuenta de operador. No podés modificar tus propios permisos.") : "") +
      (inv
        ? block(
            "Invitación",
            "Mail",
            facts([
              ["Correo", email(emailName, true)],
              ["Entrega", delivery],
              ["Vence", "22/12/2026"],
            ]),
          )
        : "") +
      tabs +
      (audit
        ? block(
            "Historial de seguridad",
            "History",
            facts([
              ["15/12/2026 · 15:30", "Ingreso correcto"],
              ["14/12/2026 · 18:24", "Cierre de sesión"],
            ]),
          )
        : op
          ? perms(
              platPerm.map(([l, v, m, t, o], i) => [
                l,
                self && v != null ? 1 : v,
                self && m != null ? 1 : m,
                t,
                self && t ? 1 : o,
              ]),
              true,
            )
          : k === "orgs"
            ? block(
                "Organizaciones",
                "Building2",
                facts([
                  ["Grupo Delta", "Dueño"],
                  ["Andes S.A.", "Miembro"],
                ]),
              )
            : block(
                "Métodos de ingreso",
                "KeyRound",
                facts([
                  ["Correo", emailName.slice(0, 2) + "•••@delta.example"],
                  ["Verificado", "12/09/2026"],
                  ["Estado", "Sirve para ingresar"],
                ]),
              ))
    );
  };
  const orgInvite = () =>
    field("Correo *", inp("", "nombre@empresa.com")) +
    field("Roles de la organización", checks(["Dueño", "Auditor", "Recursos humanos"])) +
    field(
      "Empresa",
      opts("Empresa", ["Ninguna", "Delta S.A.", "Delta Sur S.R.L.", "Delta Norte S.A."], 0, "inviteCo"),
    ) +
    field(
      "Roles en la empresa",
      '<span class="read chooseFirst">Elegí una empresa primero</span><div class="coRoles" hidden>' +
        checks(["Administrador", "Solo lectura"]) +
        "</div>",
    );
  function modal(t, body, back, foot = "", wide = false) {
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
  }
  function opForm(k) {
    const inv = k === "inviteOp",
      rows = platPerm.map(([l, v, m, t, o], i) => [
        l,
        v == null ? null : inv ? 0 : v === 1 || i === 1 ? 1 : 0,
        m == null ? null : inv ? 0 : m,
        t,
        o,
      ]);
    return modal(
      inv ? "Invitar operador" : "Cambiar permisos de Laura Díaz",
      (inv ? field("Correo *", inp("", "nombre@equipo.example")) : "") +
        (k === "grant"
          ? strip(
              "No podés conceder ni quitar permisos que no tenés. Las opciones restringidas están deshabilitadas.",
              true,
            )
          : "") +
        '<div class="bar"><h3>Permisos de plataforma</h3><span class="counter"></span></div>' +
        matrix(rows) +
        (inv
          ? ""
          : field(
              "Motivo *",
              '<textarea rows="2" placeholder="Explicá por qué cambiás sus permisos">' +
                (k === "reason" ? "" : "Laura se suma a la revisión de cuentas.") +
                "</textarea>",
            )) +
        (k === "reason" ? '<p class="formerr">Escribí el motivo del cambio.</p>' : ""),
      inv ? "accounts" : "operator",
      actions(
        inv ? "accounts" : "operator",
        inv ? "Invitar" : "Guardar cambios",
        inv ? "saved" : "verify",
        false,
        !inv,
      ),
      true,
    );
  }
  const messages = {
    unjoin: [
      "¿Quitar a Tomás de Grupo Delta?",
      "Tomás pierde el acceso a la organización y a sus empresas. Su cuenta personal se conserva.",
      "detail",
    ],
    drop: [
      "¿Dar de baja el rol Recursos humanos?",
      "Nadie tiene este rol. Dejará de estar disponible para asignarlo.",
      "roles",
    ],
    detach: [
      "¿Quitar a Tomás de Delta S.A.?",
      "Se elimina el acceso a esta empresa. Conserva su membresía en Grupo Delta.",
      "detail",
    ],
    last: [
      "La organización necesita un dueño activo",
      "Lucía es la última persona activa con el rol Dueño. Asignale ese rol a otra persona antes de quitarlo.",
      "lucia",
    ],
    used: [
      "El rol sigue en uso",
      "Dos usuarios tienen el rol Auditor. Quitales esa asignación antes de darlo de baja.",
      "roles",
    ],
    conflict: [
      "Otra persona cambió el rol",
      "Revisá la versión actual de Recursos humanos antes de volver a guardar.",
      "role",
    ],
    admin: [
      "Tiene que quedar un administrador",
      "No se puede quitar el permiso si no queda otro operador activo que pueda administrar operadores.",
      "operators",
    ],
    verify: [
      "Confirmá que sos vos",
      "Para guardar los permisos de Laura Díaz, confirmá tu identidad con el autenticador.",
      "edit",
    ],
    changed: [
      "Los permisos cambiaron",
      "Otra persona actualizó los permisos de Laura Díaz. Revisá la versión vigente antes de guardar.",
      "operator",
    ],
    remove: [
      "¿Quitar a Laura Díaz como operador?",
      "Deja de entrar a Plataforma. Se cierran sus sesiones y se eliminan sus códigos de recuperación.",
      "operator",
    ],
    resend: [
      "¿Reenviar la invitación?",
      "Antes de volver a enviar el correo, comprobá si la persona recibió el anterior.",
      "pending",
    ],
    revoke: ["¿Revocar la invitación?", "El enlace de la invitación deja de servir.", "pending"],
    leave: [
      "¿Descartar los cambios?",
      "Se perderán los cambios sin guardar en el rol Recursos humanos.",
      "role",
    ],
  };
  const neutral = {
    denied: [
      "ShieldAlert",
      "Ya no tenés permiso para ver esta cuenta",
      "Volvé a Cuentas para consultar los accesos disponibles.",
      "accounts",
    ],
    orgoff: [
      "Building2",
      "Organización no disponible",
      "No se puede acceder a Grupo Delta en este momento.",
      "users",
    ],
    empty: ["Users", "Esta empresa todavía no tiene usuarios", "Delta Centro S.A.", "users"],
    load: ["LoaderCircle", "Cargando usuarios…", "", "users"],
    none: ["SearchX", "Ningún usuario coincide con los filtros", "Probá con otro nombre o correo.", "users"],
    error: [
      "WifiOff",
      "No pudimos cargar las cuentas",
      "Comprobá tu conexión y volvé a intentar.",
      "accounts",
    ],
    rate: ["Clock3", "Demasiadas solicitudes", "Esperá 30 segundos para volver a intentarlo.", "users"],
    deleted: [
      "CircleUserRound",
      "Cuenta borrada",
      "Los datos personales ya no están disponibles.",
      "accounts",
    ],
  };
  const prototypes = {};
  function assemble(k, n) {
    let p = n >= 4,
      accountlist = n === 4 || n === 5,
      listView = [0, 2, 4, 5].includes(n),
      r = n === 2 || n === 3,
      part = stateMeta.find((a) => a[2] === k);
    let path = p ? "Cuentas" : r ? "Roles y permisos" : "Usuarios";
    let root = p ? "Plataforma" : "Grupo Delta";
    let h = (
      !p
        ? frame.split('<aside class="menu">')[0] +
          '<aside class="menu"><strong>Administración</strong>' +
          side("Users", "Gestión de usuarios", false, true) +
          '<div class="nest">' +
          side("UsersRound", "Usuarios", !r) +
          side("ShieldCheck", "Roles y permisos", r) +
          "</div>" +
          side("Building2", "Empresas") +
          side("Settings2", "Configuración") +
          side("LayoutGrid", "Módulos") +
          side("PanelTop", "Página pública") +
          side("ClipboardList", "Auditoría") +
          "</aside>"
        : nav(true)
            .replace(side("Building2", "Organizaciones", true), side("Building2", "Organizaciones"))
            .replace(side("Users", "Cuentas"), side("Users", "Cuentas", true))
    ).replace(/<div class="navitem[^>]*>[^<]*<svg[\s\S]*?<\/div>/g, (x) => {
      const t = x.replace(/<[^>]+>/g, "");
      return ["Usuarios", "Roles y permisos", "Cuentas"].includes(t)
        ? x
            .replace(
              "<div",
              '<button data-go="' +
                { Usuarios: "users", "Roles y permisos": "roles", Cuentas: "accounts" }[t] +
                '"',
            )
            .replace("</div>", "</button>")
        : x;
    });
    let content,
      over = "",
      back = p ? "accounts" : r ? "roles" : "users";
    if (k === "orgs") content = operatorPage("orgs");
    else if (neutral[k]) {
      let [i, l, t, b] = neutral[k];
      content =
        '<div class="notice">' +
        ghost(i) +
        "<h2>" +
        l +
        "</h2>" +
        t +
        (k === "load"
          ? '<div class="skeleton"></div>'
          : go(
              b,
              k === "error" ? "Reintentar" : k === "none" ? "Limpiar filtros" : "Volver",
              "btn primary",
            )) +
        "</div>";
    } else if (["users", "accounts", "roles", "operators", "invite", "inviteOp", "used", "drop"].includes(k))
      content = list(n, k);
    else if (
      idsU.includes(k) ||
      ["company", "add", "unjoin", "detach", "last", "readonly", "revoke", "resend"].includes(k)
    )
      content = detail(k === "last" ? "lucia" : ["revoke", "resend"].includes(k) ? "pending" : k);
    else if (idsR.includes(k) || ["create", "conflict", "leave"].includes(k)) content = rolePage(k);
    else content = operatorPage(k === "admin" ? "self" : k);
    if (k === "invite") over = modal("Invitar usuario", orgInvite(), "users", actions("users", "Invitar"));
    if (["edit", "reason", "inviteOp", "grant"].includes(k)) over = opForm(k);
    if (k === "grant")
      over = over
        .replaceAll('data-x="2"', 'data-x="2" disabled')
        .replaceAll('class="all"', 'class="all" disabled')
        .replace('class="btn primary "', 'class="btn primary " disabled');
    if (k === "company" || k === "add")
      over = modal(
        k === "company" ? "Roles en Delta S.A." : "Agregar empresa",
        (k === "add" ? field("Empresa", opts("Empresa", ["Delta Sur S.R.L.", "Delta Norte S.A."])) : "") +
          field(
            "Roles en la empresa",
            checks(["Administrador", "Solo lectura"], k === "company" ? ["Solo lectura"] : []),
          ),
        "detail",
        actions("detail", k === "add" ? "Agregar" : "Guardar cambios", "assign"),
      );
    if (messages[k]) {
      let [l, t, b] = messages[k],
        des = ["remove", "leave", "revoke", "drop", "unjoin", "detach"].includes(k);
      over = modal(
        l,
        "<p>" +
          t +
          "</p>" +
          (k === "verify"
            ? field("Código del autenticador", '<div class="code">•　•　•　•　•　•</div>') +
              strip("Demostración sin códigos reales.")
            : k === "remove"
              ? field("Motivo *", '<textarea rows="2"></textarea>')
              : ""),
        b,
        des || k === "resend"
          ? actions(
              b,
              {
                drop: "Dar de baja",
                unjoin: "Quitar",
                detach: "Quitar",
                remove: "Quitar",
                leave: "Descartar",
                revoke: "Revocar",
                resend: "Reenviar",
              }[k],
              k === "leave" ? "roles" : "saved",
              des,
              true,
            )
          : '<div class="actions">' +
              go(
                b,
                ["changed", "conflict"].includes(k) ? "Revisar versión actual" : "Volver",
                "btn primary",
              ) +
              "</div>",
      );
    }
    let person = content.match(/<h1>([^<]+)<\/h1>/)?.[1] || path;
    let top = head
      .replace("<span>Inicio</span>", "<span>" + (p ? "Plataforma" : "Administración") + "</span>")
      .replace(account, p ? operator : account)
      .replace(
        "<b>Módulos</b>",
        (!listView ? go(back, path, "crumb") + ix("ChevronRight", 13) : "") + "<b>" + person + "</b>",
      )
      .replace("Módulos", person)
      .replace("Grupo Delta</small></div></div></div>", root + "</small></div></div></div>")
      .replace(ix("ChevronLeft", 23), listView ? "" : ic(back, "ChevronLeft", "Volver"));
    return (
      '<div class="app" data-key="' +
      k +
      '">' +
      h +
      "<main>" +
      top +
      '<div class="flow">' +
      content +
      "</div>" +
      (listView ? (p ? pfoot : footer) : "") +
      "</main>" +
      over +
      "</div>"
    );
  }

  for (const [i, arr] of [
    [1, idsU],
    [3, idsR],
    [6, idsA],
    [6, ["orgs"]],
    [1, ["revoke", "resend"]],
  ])
    for (let id of arr)
      if (!prototypes[id]) {
        stateMeta.push([id, i, id]);
      }

  const meta = stateMeta;
  const $ = (s) => document.querySelector(s),
    $$ = (s) => Array.from(document.querySelectorAll(s));
  let key = "users",
    draft = false,
    historyL = {},
    current = 0,
    topic = 0;
  const normalized = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  function show(id) {
    if (!meta.some((x) => x[2] === id)) return;
    let prev = key;
    key = id;
    draft = false;
    const entry = meta.find((x) => x[2] === id);
    current = entry[1];
    const view = mount;
    {
      view.innerHTML = assemble(id, current);
      const root = view.firstElementChild;
      const modal = root.querySelector(".veil");
      if (modal) for (let child of root.children) if (child !== modal) child.inert = true;
      for (let el of root.querySelectorAll(".tr span"))
        if (el.textContent === "—") el.classList.add("hideMob");
      for (let el of root.querySelectorAll(".tr .expiry"))
        if (el.textContent.includes("12/12")) el.classList.add("expired");
      let f = root.querySelector(".filters");
      if (f) {
        let cache = historyL[id];
        if (cache) {
          [...f.querySelectorAll("select,input")].forEach((x, i) => (x.value = cache[i]));
        }
        filter(root);
      }
      if (id === "reason") root.querySelector(".inside").scrollTop = 1500;
      if (id === "admin") {
        root.querySelector(".veil").style.background = "#18223578";
      }
      if (id === "grant") root.querySelector(".dialog .primary").disabled = true;
      if (["role", "detail", "scope", "sur", "norte", "auditor"].includes(id)) {
        let x = root.querySelector(".actions .btn");
        if (x) x.textContent = "Descartar cambios";
      }
      if (["operator", "pendingOp", "self", "pedro"].includes(id) && prev === "operators")
        root
          .querySelectorAll('[data-go="accounts"].crumb,.pnav [data-go="accounts"]')
          .forEach((a) => (a.dataset.go = "operators"));
      if (id === "role" && root.querySelector(".matrix"))
        root.querySelector(".matrix").setAttribute("aria-label", "Permisos de Recursos humanos");

      if (id === "orgs") {
        root.querySelector(".hero").outerHTML = new DOMParser()
          .parseFromString(assemble("person", 6), "text/html")
          .querySelector(".hero").outerHTML;
      }
      update(root);
    }
  }
  function update(root) {
    root.querySelectorAll(".matrix").forEach((mat) => {
      const ro = mat.classList.contains("ro");
      mat.querySelectorAll(".mt:not(.caprow)").forEach((line) => {
        const read = line.querySelector('[data-x="1"]'),
          kids = [...line.querySelectorAll("[data-x]")],
          all = line.querySelector(".all");
        if (read && !ro) {
          const locked = kids.some(
            (x) =>
              x !== read &&
              x.checked &&
              !/^(Usar el asistente|Crear respuestas)/.test(x.getAttribute("aria-label")),
          );
          read.disabled = locked;
          if (locked) read.checked = true;
          read.parentElement.title = locked ? "Incluido automáticamente" : "";
        }
        if (all) {
          all.checked = kids.every((x) => x.checked);
          all.indeterminate = !all.checked && kids.some((x) => x.checked);
        }
      });
      let counter = mat.parentElement.querySelector(".counter");
      if (counter)
        counter.textContent =
          mat.querySelectorAll("[data-x]:checked").length +
          (mat.querySelectorAll("[data-x]:checked").length === 1 ? " permiso" : " permisos");
    });
    root.querySelectorAll(".save").forEach((b) => {
      b.disabled = !draft && !["invite", "inviteOp", "create", "add", "company"].includes(key);
      b.title = b.disabled ? "Todavía no hay cambios" : "";
    });
  }
  function filter(root) {
    let f = root.querySelector(".filters"),
      get = (s) => f.querySelector(s),
      q = normalized(get("input").value),
      i = (s) => get(s)?.selectedIndex || 0,
      t = (s) => get(s)?.value;
    let n = 0;
    root.querySelectorAll("[data-row]").forEach((row) => {
      let text = (c) => row.querySelector(c).textContent.trim(),
        co = text(".num"),
        scope = text(".place"),
        op = scope === "Operador";
      let yes =
        normalized(text(".person") + " " + text(".contact")).includes(q) &&
        (!i(".statusF") || t(".statusF") === text(".value")) &&
        (!i(".companyF") ||
          (i(".companyF") === 4
            ? co === "—"
            : co.includes(t(".companyF")) || (i(".companyF") === 2 && row.dataset.target === "paula"))) &&
        (!i(".scope") || scope === t(".scope") || (i(".scope") > 2 && scope === "Cada empresa")) &&
        (!i(".kind") || op === (i(".kind") === 1));
      row.hidden = !yes;
      if (yes) n++;
    });
    root.querySelector(".pages span").textContent = n === 1 ? "1 resultado" : n + " resultados";
    root.querySelector(".zero").hidden = !!n;
    root.querySelector(".pages").hidden = !n;
    historyL[key] = [...f.querySelectorAll("input,select")].map((x) => x.value);
  }
  function pop(root, title, txt, links = []) {
    root.querySelector(".floating")?.remove();
    let el = document.createElement("div");
    el.className = "floating";
    el.innerHTML =
      '<div class="pop" role="dialog"><strong></strong><p></p>' +
      links.map(([k, s]) => '<button data-go="' + k + '">' + s + "</button>").join("") +
      '<button class="btn" data-go="close">Cerrar</button></div>';
    el.querySelector("strong").textContent = title;
    el.querySelector("p").textContent = txt;
    root.append(el);
    el.querySelector("button").focus();
  }
  function sync(e) {
    let el = e.target,
      r = el.closest(".app");
    if (!r) return;
    let field = el.closest(".filters");
    if (field) {
      filter(r);
      return;
    }
    if (el.matches(".all"))
      el.closest(".mt")
        .querySelectorAll("[data-x]")
        .forEach((i) => {
          if (!i.hasAttribute("disabled") || i.dataset.x === "1") i.checked = el.checked;
        });
    if (el.matches(".inviteCo")) {
      r.querySelector(".chooseFirst").hidden = !!el.selectedIndex;
      r.querySelector(".coRoles").hidden = !el.selectedIndex;
      r.querySelectorAll(".coRoles input").forEach((i) => (i.checked = false));
    }
    if (el.matches(".newscope")) {
      let mat = r.querySelector(".matrix");
      if (!el.selectedIndex) {
        mat.outerHTML = new DOMParser()
          .parseFromString(assemble("create", 3), "text/html")
          .querySelector(".matrix").outerHTML;
      } else {
        mat.outerHTML = new DOMParser()
          .parseFromString(assemble("scope", 3), "text/html")
          .querySelector(".matrix").outerHTML;
        r.querySelectorAll(".matrix input").forEach((i) => (i.checked = false));
      }
    }
    draft = true;
    update(r);
  }
  document.addEventListener("input", sync);
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"),
      r = ev.target.closest(".app");
    if (!r) return;
    if (!b) {
      if (ev.target.closest("[data-target]")) show(ev.target.closest("[data-target]").dataset.target);
      return;
    }
    if (b.dataset.sort != null) {
      let rows = r.querySelector(".rows"),
        ix = +b.dataset.sort,
        sign = b.dataset.desc ? -1 : 1;
      const val = (row) => row.children[ix].textContent.trim();
      Array.from(rows.children)
        .sort((a, b) => val(a).localeCompare(val(b), "es", { numeric: true }) * sign)
        .forEach((x) => rows.append(x));
      b.dataset.desc = sign === 1 ? "1" : "";
      return;
    }
    let k = b.dataset.go;
    if (!k) return;
    if (k === "close") {
      b.closest(".floating").remove();
      return;
    }
    if (key === "nico" && ["resend", "revoke"].includes(k))
      return pop(
        r,
        "Invitación vencida",
        "La revisión del reenvío y la revocación está disponible en el caso de Sofía Núñez.",
        [["pending", "Ver la invitación"]],
      );
    if (k === "clear") {
      delete historyL[key];
      show(key);
      return;
    }
    if ((k === "companyMenu" || k === "add") && !["detail", "company", "add"].includes(key))
      return pop(
        r,
        "Ejemplo de empresas",
        "Abrí la ficha de Tomás Acosta para probar el cambio de empresa.",
        [["detail", "Ver a Tomás Acosta"]],
      );
    if (k === "companyMenu")
      return pop(r, "Delta S.A.", "Roles en la empresa", [
        ["company", "Cambiar roles"],
        ["detach", "Quitar de la empresa"],
      ]);
    if (k === "help") {
      const row = b.closest(".mt");
      return pop(
        r,
        row.querySelector("b").textContent,
        [...row.querySelectorAll(".tick span")].map((x) => x.textContent).join(" · ") +
          ". Los permisos incluidos por otra selección se mantienen marcados.",
      );
    }
    if (k.startsWith("menu-")) {
      let target = k.slice(5),
        links = [[target, "Ver detalle"]];
      if (target === "detail") links.push(["unjoin", "Quitar de la organización"]);
      if (target === "operator") links.push(["edit", "Cambiar permisos"], ["remove", "Quitar operador"]);
      if (target === "pending")
        links.push(["resend", "Reenviar invitación"], ["revoke", "Revocar invitación"]);
      if (target === "auditor") links.push(["used", "Dar de baja"]);
      if (target === "role")
        links = [
          [target, "Editar rol"],
          ["drop", "Dar de baja"],
        ];
      return pop(r, b.getAttribute("aria-label"), "Acciones del ejemplo", links);
    }
    if (k === "saved" || k === "verify" || k === "assign") {
      const form = r.querySelector(".dialog") || r;
      if (form.querySelector("input.in") && !form.querySelector("input.in").value.trim())
        return pop(
          r,
          "Completá los datos",
          key === "create" ? "Escribí el nombre del rol." : "Escribí el correo.",
        );
      if (["invite", "inviteOp"].includes(key) && !form.querySelector("input.in").value.includes("@"))
        return pop(r, "Revisá el correo", "Usá una dirección ficticia válida.");
      if (["edit", "reason", "inviteOp"].includes(key) && !form.querySelector(".matrix [data-x]:checked"))
        return pop(r, "Faltan permisos", "Elegí al menos un permiso de plataforma.");
      if (["edit", "reason", "remove"].includes(key) && !form.querySelector("textarea").value.trim())
        return pop(r, "Falta el motivo", "Explicá el motivo del cambio.");
      if (
        key === "lucia" &&
        (!r.querySelector(".choices input").checked || r.querySelector("select").selectedIndex)
      )
        return show("last");
      if (k === "verify") return show(k);
      return pop(
        r,
        "Fin de la simulación",
        "Los datos de esta maqueta se descartan. No se guardó ni envió nada.",
        [[home[current], "Volver al ejemplo"]],
      );
    }
    if (k === "roles" && key === "role" && b.closest(".actions") && !draft) return show("roles");
    if (draft && key === "role" && k === "roles") return show("leave");
    show(k);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      let x = $(".floating");
      if (x) x.remove();
      else if ($(".dialog")) show($(".dialog header button").dataset.go);
    }
  });

  show(mount.dataset.initial);
}
abrirAccesos();
