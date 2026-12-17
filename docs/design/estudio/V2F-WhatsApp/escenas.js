// Maqueta local V2F. Solo se simulan acciones con datos ficticios.
function abrirWhatsapp() {
  const mount = document.querySelector("#dc-root .viewport");
  if (!mount || mount.dataset.initial.includes("{"))
    return requestAnimationFrame(abrirWhatsapp);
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
    "SlidersHorizontal-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sliders-horizontal" aria-hidden="true"><path d="M10 5H3"></path><path d="M12 19H3"></path><path d="M14 3v4"></path><path d="M16 17v4"></path><path d="M21 12h-9"></path><path d="M21 19h-5"></path><path d="M21 5h-7"></path><path d="M8 10v4"></path><path d="M8 12H3"></path></svg>',
    "Search-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>',
    "Search-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>',
    "EllipsisVertical-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-ellipsis-vertical lucide-more-vertical" aria-hidden="true"><circle cx="12" cy="12" r="1"></circle><circle cx="12" cy="5" r="1"></circle><circle cx="12" cy="19" r="1"></circle></svg>',
    "Send-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-send" aria-hidden="true"><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"></path><path d="m21.854 2.147-10.94 10.939"></path></svg>',
    "MessagesSquare-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-messages-square" aria-hidden="true"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"></path></svg>',
    "MessagesSquare-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-messages-square" aria-hidden="true"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"></path></svg>',
    "ChevronLeft-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
    "House-19":
      '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-house lucide-home" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"></path><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>',
    "MessagesSquare-19":
      '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-messages-square" aria-hidden="true"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"></path></svg>',
    "Ellipsis-19":
      '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-ellipsis lucide-more-horizontal" aria-hidden="true"><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle><circle cx="5" cy="12" r="1"></circle></svg>',
    "X-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>',
    "UserRound-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-round lucide-user-2" aria-hidden="true"><circle cx="12" cy="8" r="5"></circle><path d="M20 21a8 8 0 0 0-16 0"></path></svg>',
    "ArrowRightLeft-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right-left" aria-hidden="true"><path d="m16 3 4 4-4 4"></path><path d="M20 7H4"></path><path d="m8 21-4-4 4-4"></path><path d="M4 17h16"></path></svg>',
    "ChevronRight-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    "CircleUserRound-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-user-round lucide-user-circle-2" aria-hidden="true"><path d="M17.925 20.056a6 6 0 0 0-11.851.001"></path><circle cx="12" cy="11" r="4"></circle><circle cx="12" cy="12" r="10"></circle></svg>',
    "Users-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-users" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><path d="M16 3.128a4 4 0 0 1 0 7.744"></path><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><circle cx="9" cy="7" r="4"></circle></svg>',
    "Clock3-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clock-3" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6h4"></path></svg>',
    "FileText-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg>',
    "Info-14":
      '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "TriangleAlert-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-triangle-alert lucide-alert-triangle" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>',
    "Plus-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus" aria-hidden="true"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>',
    "Smartphone-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-smartphone" aria-hidden="true"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"></rect><path d="M12 18h.01"></path></svg>',
    "ChevronRight-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    "ShieldCheck-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    "Mail-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-mail" aria-hidden="true"><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"></path><rect x="2" y="4" width="20" height="16" rx="2"></rect></svg>',
    "Layers-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-layers lucide-layers-3" aria-hidden="true"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"></path><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"></path><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"></path></svg>',
    "MessagesSquare-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-messages-square" aria-hidden="true"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"></path></svg>',
    "ReceiptText-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-receipt-text" aria-hidden="true"><path d="M13 16H8"></path><path d="M14 8H8"></path><path d="M16 12H8"></path><path d="M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z"></path></svg>',
    "Info-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "ChartNoAxesColumn-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chart-no-axes-column lucide-bar-chart-2" aria-hidden="true"><path d="M5 21v-6"></path><path d="M12 21V3"></path><path d="M19 21V9"></path></svg>',
    "Radio-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-radio" aria-hidden="true"><path d="M16.247 7.761a6 6 0 0 1 0 8.478"></path><path d="M19.075 4.933a10 10 0 0 1 0 14.134"></path><path d="M4.925 19.067a10 10 0 0 1 0-14.134"></path><path d="M7.753 16.239a6 6 0 0 1 0-8.478"></path><circle cx="12" cy="12" r="2"></circle></svg>',
    "Phone-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-phone" aria-hidden="true"><path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"></path></svg>',
    "CircleCheck-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-check lucide-check-circle-2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m16 9-5.5 5.5L8 12"></path></svg>',
    "Smartphone-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-smartphone" aria-hidden="true"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"></rect><path d="M12 18h.01"></path></svg>',
    "RefreshCcw-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-refresh-ccw" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"></path><path d="M16 16h5v5"></path></svg>',
    "PanelsTopLeft-38":
      '<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-panels-top-left lucide-layout" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path><path d="M9 21V9"></path></svg>',
    "Phone-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-phone" aria-hidden="true"><path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"></path></svg>',
    "Bot-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bot" aria-hidden="true"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg>',
    "Sun-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sun" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>',
    "Moon-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-moon" aria-hidden="true"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"></path></svg>',
    "LockKeyhole-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lock-keyhole" aria-hidden="true"><circle cx="12" cy="16" r="1"></circle><rect x="3" y="10" width="18" height="12" rx="2"></rect><path d="M7 10V7a5 5 0 0 1 10 0v3"></path></svg>',
    "Users-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-users" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><path d="M16 3.128a4 4 0 0 1 0 7.744"></path><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><circle cx="9" cy="7" r="4"></circle></svg>',
    "MessageCircle-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-message-circle" aria-hidden="true"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"></path></svg>',
    "Plus-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus" aria-hidden="true"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>',
    "ListOrdered-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-list-ordered" aria-hidden="true"><path d="M11 5h10"></path><path d="M11 12h10"></path><path d="M11 19h10"></path><path d="M4 4h1v5"></path><path d="M4 9h2"></path><path d="M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02"></path></svg>',
    "Pencil-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-pencil" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"></path><path d="m15 5 4 4"></path></svg>',
    "CalendarDays-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar-days" aria-hidden="true"><path d="M8 2v3"></path><path d="M16 2v3"></path><rect x="3" y="3" width="18" height="18" rx="2"></rect><path d="M3 9h18"></path><path d="M8 13h.01"></path><path d="M12 13h.01"></path><path d="M16 13h.01"></path><path d="M8 17h.01"></path><path d="M12 17h.01"></path><path d="M16 17h.01"></path></svg>',
    "Moon-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-moon" aria-hidden="true"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"></path></svg>',
    "Check-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-check" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>',
    "MessageCircle-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-message-circle" aria-hidden="true"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"></path></svg>',
    "Bot-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bot" aria-hidden="true"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg>',
    "Route-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-route" aria-hidden="true"><circle cx="6" cy="19" r="3"></circle><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"></path><circle cx="18" cy="5" r="3"></circle></svg>',
    "Lock-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lock" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',
    "Clock-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clock" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6l4 2"></path></svg>',
    "Trash2-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-trash lucide-trash-2" aria-hidden="true"><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path><path d="M3 6h18"></path><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>',
    "Plus-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus" aria-hidden="true"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>',
    "Files-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-files" aria-hidden="true"><path d="M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"></path><path d="M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z"></path><path d="M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1"></path></svg>',
    "FileText-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg>',
    "FilePlus-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-plus" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M9 15h6"></path><path d="M12 18v-6"></path></svg>',
    "Pencil-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-pencil" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"></path><path d="m15 5 4 4"></path></svg>',
    "Eye-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-eye" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"></path><circle cx="12" cy="12" r="3"></circle></svg>',
    "FileX-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-x" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="m14.5 12.5-5 5"></path><path d="m9.5 12.5 5 5"></path></svg>',
    "Trash2-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-trash lucide-trash-2" aria-hidden="true"><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path><path d="M3 6h18"></path><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>',
    "LockKeyhole-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lock-keyhole" aria-hidden="true"><circle cx="12" cy="16" r="1"></circle><rect x="3" y="10" width="18" height="12" rx="2"></rect><path d="M7 10V7a5 5 0 0 1 10 0v3"></path></svg>',
    "LoaderCircle-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader-circle lucide-loader-2" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>',
    "Info-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "ShieldAlert-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-alert" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="M12 8v4"></path><path d="M12 16h.01"></path></svg>',
    "X-13":
      '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>',
    "LoaderCircle-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader-circle lucide-loader-2" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>',
    "Check-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-check" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>',
    "FileText-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-text" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg>',
    "CircleAlert-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-alert lucide-alert-circle" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" x2="12" y1="8" y2="12"></line><line x1="12" x2="12.01" y1="16" y2="16"></line></svg>',
    "CircleCheck-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-check lucide-check-circle-2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m16 9-5.5 5.5L8 12"></path></svg>',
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
        "Consultas",
        "inbox",
        "Buscá por nombre o número. En escritorio se ven lista y conversación. En celular se abre primero la lista.",
        0,
      ],
      [
        "Filtros de consultas",
        "filter",
        "Combiná equipo y estado. Al volver del chat se mantienen los filtros y el total de la bandeja.",
        0,
      ],
      [
        "Tomar una consulta",
        "take",
        "Una consulta sin tomar se puede tomar o responder. Si otra persona se adelanta, el mensaje propio no sale.",
        1,
      ],
      [
        "Responder y dejar notas",
        "reply",
        "Compará la respuesta a Lucía con la nota interna. La nota solo queda en el equipo.",
        1,
      ],
      [
        "Acciones del chat",
        "actions",
        "Ver la cuenta exige una cuenta vinculada y permiso de lectura. No hay bandejas de Organización ni acciones del Asistente.",
        2,
      ],
      [
        "Pasar una consulta",
        "transfer",
        "Enviar a un equipo la deja sin tomar. Pasarla a un operador activo y autorizado se la asigna.",
        2,
      ],
      [
        "Ventana cerrada",
        "closed",
        "Al pasar 24 horas se bloquea el texto libre. Continuá con una plantilla aprobada y revisá los datos.",
        1,
      ],
      [
        "Envío sin confirmar",
        "uncertain",
        "Revisá la entrega de un mensaje pendiente. Marcarlo como revisado no lo vuelve a enviar ni acredita entrega.",
        3,
      ],
      [
        "Número de Plataforma",
        "number",
        "Un único número para códigos, invitaciones y avisos. Conectar otro lo reemplaza. No hay acción de desconexión.",
        4,
      ],
      [
        "Atención de consultas",
        "toggle",
        "Compará la atención habilitada y deshabilitada. El ingreso y los avisos del sistema se mantienen.",
        5,
      ],
      [
        "Medio de pago y consumo",
        "payment",
        "Diferenciá los mensajes de servicio dentro del cupo de los códigos y avisos que requieren medio de pago.",
        6,
      ],
      [
        "Reconectar el número",
        "reconnect",
        "La reconexión del mismo número mantiene su identidad. Una restricción de Meta requiere otro tratamiento.",
        7,
      ],
      [
        "Primer número",
        "emptyNumber",
        "Verificá disponibilidad del alta integrada y la salida si la conexión no está configurada.",
        8,
      ],
      [
        "Conectar con Meta",
        "meta",
        "Ventana externa representada localmente. No ingreses credenciales. Compará cancelación, vencimiento y conectando.",
        9,
      ],
      [
        "Reemplazar el número",
        "replace",
        "Revisá qué número se reemplaza antes de continuar. La conexión anterior se conserva si se cancela.",
        4,
      ],
      [
        "Resultado de conexión",
        "connected",
        "Solo se cambia la ficha cuando hay resultado confirmado. Revisá errores y número o cuenta de Meta ya vinculados.",
        10,
      ],
      [
        "Bot de Plataforma",
        "bot",
        "La bienvenida y el mensaje fuera de horario siempre existen. El primer lugar del menú pertenece al ingreso.",
        12,
      ],
      [
        "Bienvenida y horarios",
        "hours",
        "Revisá zona, días, horarios de atención y mensaje alternativo. Abrí un día para editar su tramo.",
        12,
      ],
      [
        "Opciones del menú",
        "option",
        "Cada opción puede pasar a un equipo o responder un texto. La opción de ingreso es fija y ocupa un lugar.",
        12,
      ],
      [
        "Recorrido del bot",
        "journey",
        "Contrastá una cuenta activa, un operador y una persona sin registrar según el país y la política de registro.",
        13,
      ],
      [
        "Equipos",
        "teams",
        "Los equipos agrupan operadores y distribuyen consultas. No conceden permisos para leer la bandeja.",
        14,
      ],
      [
        "Crear equipo",
        "newTeam",
        "Elegí operadores activos y configurá el aviso por correo cuando nadie toma la consulta.",
        15,
      ],
      [
        "Editar equipo",
        "editTeam",
        "Validá nombre único, integrantes, aviso y concurrencia. Un equipo de Plataforma no usa roles de empresa.",
        16,
      ],
      [
        "Borrar equipo",
        "deleteTeam",
        "Confirmá el efecto sobre el bot y las conversaciones. Los chats quedan sin equipo y mantienen su historia.",
        14,
      ],
      [
        "Plantillas para consultas",
        "templates",
        "Separá las plantillas de Utilidad de las plantillas del sistema. Buscá por nombre y compará el estado en Meta.",
        17,
      ],
      [
        "Nueva plantilla",
        "create",
        "Escribí el nombre y el cuerpo en el idioma elegido. En Plataforma solo se crea una plantilla de Utilidad.",
        17,
      ],
      [
        "Variables y vista previa",
        "variables",
        "Cada variable requiere nombre y ejemplo. Compará el texto de origen con la vista previa antes de mandarlo.",
        17,
      ],
      [
        "Revisión de Meta",
        "submitted",
        "La recepción de una plantilla para revisión no implica aprobación. El listado muestra el último estado conocido.",
        17,
      ],
      [
        "Plantilla rechazada",
        "rejected",
        "Consultá el motivo, duplicá y corregí. Conservá la plantilla original hasta obtener una nueva decisión.",
        17,
      ],
      [
        "Eliminar plantilla",
        "deleteTemplate",
        "Revisá la plantilla elegida. Si el borrado no se confirma, conservar el estado pendiente sin repetirlo.",
        17,
      ],
      [
        "Plantillas del sistema",
        "system",
        "Inventario protegido de mensajes del núcleo. Navegación por páginas, idioma y estado. Sin altas ni borrado.",
        18,
      ],
      [
        "Detalle del sistema",
        "systemView",
        "Vista de consulta con ejemplo enmascarado. Sin acciones de edición, duplicación, envío ni borrado.",
        18,
      ],
    ],
    alt = [
      [
        "Cargando consultas",
        0,
        "loading",
        "Cargando consultas · Buscá por nombre o número. En escritorio se ven lista y conversación. En celular se abre primero la lista.",
      ],
      [
        "Sin consultas",
        0,
        "empty",
        "Sin consultas · Buscá por nombre o número. En escritorio se ven lista y conversación. En celular se abre primero la lista.",
      ],
      [
        "Error de lectura",
        0,
        "inErr",
        "Error de lectura · Buscá por nombre o número. En escritorio se ven lista y conversación. En celular se abre primero la lista.",
      ],
      [
        "Sin permiso de atención",
        0,
        "noAttend",
        "Retirar también el historial y los vínculos a conversaciones.",
      ],
      [
        "Límite de solicitudes",
        0,
        "quota",
        "Límite de solicitudes · Buscá por nombre o número. En escritorio se ven lista y conversación. En celular se abre primero la lista.",
      ],
      [
        "Nombre largo",
        0,
        "long",
        "Nombre largo · Buscá por nombre o número. En escritorio se ven lista y conversación. En celular se abre primero la lista.",
      ],
      [
        "Solo sin tomar",
        1,
        "filtered",
        "Solo sin tomar · Combiná equipo y estado. Al volver del chat se mantienen los filtros y el total de la bandeja.",
      ],
      [
        "Sin coincidencias",
        1,
        "noMatch",
        "Sin coincidencias · Combiná equipo y estado. Al volver del chat se mantienen los filtros y el total de la bandeja.",
      ],
      [
        "Equipo de soporte",
        1,
        "teamFilter",
        "Equipo de soporte · Combiná equipo y estado. Al volver del chat se mantienen los filtros y el total de la bandeja.",
      ],
      [
        "Sin leer",
        1,
        "unread",
        "El indicador de lectura no es un filtro adicional del servidor.",
      ],
      [
        "Tomando la consulta",
        2,
        "taking",
        "Tomando la consulta · Una consulta sin tomar se puede tomar o responder. Si otra persona se adelanta, el mensaje propio no sale.",
      ],
      [
        "Otra persona la tomó",
        2,
        "other",
        "Otra persona la tomó · Una consulta sin tomar se puede tomar o responder. Si otra persona se adelanta, el mensaje propio no sale.",
      ],
      [
        "Conversación no disponible",
        2,
        "gone",
        "Conversación no disponible · Una consulta sin tomar se puede tomar o responder. Si otra persona se adelanta, el mensaje propio no sale.",
      ],
      [
        "Error al cargar el historial",
        2,
        "chatError",
        "Error al cargar el historial · Una consulta sin tomar se puede tomar o responder. Si otra persona se adelanta, el mensaje propio no sale.",
      ],
      [
        "Nota interna",
        3,
        "note",
        "Nota interna · Compará la respuesta a Lucía con la nota interna. La nota solo queda en el equipo.",
      ],
      [
        "Nota guardada",
        3,
        "noted",
        "Nota guardada · Compará la respuesta a Lucía con la nota interna. La nota solo queda en el equipo.",
      ],
      [
        "Mensaje entregado",
        3,
        "sent",
        "Mensaje entregado · Compará la respuesta a Lucía con la nota interna. La nota solo queda en el equipo.",
      ],
      [
        "Mensaje vacío",
        3,
        "blank",
        "Mensaje vacío · Compará la respuesta a Lucía con la nota interna. La nota solo queda en el equipo.",
      ],
      [
        "Archivo recibido",
        3,
        "attachment",
        "Archivo recibido · Compará la respuesta a Lucía con la nota interna. La nota solo queda en el equipo.",
      ],
      [
        "Contenido vencido",
        3,
        "expired",
        "Conservar el hecho del mensaje sin revelar su contenido vencido.",
      ],
      [
        "Número desconectado",
        3,
        "readOnly",
        "Número desconectado · Compará la respuesta a Lucía con la nota interna. La nota solo queda en el equipo.",
      ],
      [
        "Sin vínculo de cuenta",
        4,
        "noLink",
        "Un teléfono sin cuenta vinculada no ofrece el acceso a Cuentas.",
      ],
      [
        "Sin lectura de cuentas",
        4,
        "noAccount",
        "La cuenta está vinculada pero el operador no puede consultar su ficha.",
      ],
      [
        "Acceso a la ficha",
        4,
        "acct",
        "Solo se enlaza a Cuentas cuando hay un vínculo vigente y lectura autorizada.",
      ],
      [
        "Permiso revocado",
        4,
        "lost",
        "Permiso revocado · Ver la cuenta exige una cuenta vinculada y permiso de lectura. No hay bandejas de Organización ni acciones del Asistente.",
      ],
      [
        "Operadores disponibles",
        5,
        "people",
        "Operadores disponibles · Enviar a un equipo la deja sin tomar. Pasarla a un operador activo y autorizado se la asigna.",
      ],
      [
        "Pasada a un equipo",
        5,
        "toTeam",
        "El equipo recibe la consulta sin tomar.",
      ],
      [
        "Pasada a una persona",
        5,
        "toPerson",
        "La conversación queda tomada por la operadora elegida.",
      ],
      [
        "Sin destinos",
        5,
        "noTarget",
        "Sin destinos · Enviar a un equipo la deja sin tomar. Pasarla a un operador activo y autorizado se la asigna.",
      ],
      [
        "Operador inactivo",
        5,
        "inactive",
        "No asignar a una persona que perdió el permiso después de abrir la lista.",
      ],
      [
        "Elegir plantilla",
        6,
        "choose",
        "Elegir plantilla · Al pasar 24 horas se bloquea el texto libre. Continuá con una plantilla aprobada y revisá los datos.",
      ],
      [
        "Vista previa y costo",
        6,
        "preview",
        "Vista previa y costo · Al pasar 24 horas se bloquea el texto libre. Continuá con una plantilla aprobada y revisá los datos.",
      ],
      [
        "Sin plantillas aprobadas",
        6,
        "noTemplate",
        "Sin plantillas aprobadas · Al pasar 24 horas se bloquea el texto libre. Continuá con una plantilla aprobada y revisá los datos.",
      ],
      [
        "Tarifa no disponible",
        6,
        "noRate",
        "Mostrar la ausencia de tarifa sin presentarla como costo cero.",
      ],
      [
        "Dato obligatorio",
        6,
        "badData",
        "Dato obligatorio · Al pasar 24 horas se bloquea el texto libre. Continuá con una plantilla aprobada y revisá los datos.",
      ],
      [
        "Envío solicitado",
        6,
        "paid",
        "Envío solicitado · Al pasar 24 horas se bloquea el texto libre. Continuá con una plantilla aprobada y revisá los datos.",
      ],
      [
        "Sin medio de pago",
        6,
        "noFunds",
        "Sin medio de pago · Al pasar 24 horas se bloquea el texto libre. Continuá con una plantilla aprobada y revisá los datos.",
      ],
      [
        "Por qué quedó sin confirmar",
        7,
        "why",
        "Por qué quedó sin confirmar · Revisá la entrega de un mensaje pendiente. Marcarlo como revisado no lo vuelve a enviar ni acredita entrega.",
      ],
      [
        "Revisado por el operador",
        7,
        "reviewed",
        "Registrar la revisión interna del mensaje sin presentarla como una entrega.",
      ],
      [
        "No permitido",
        7,
        "notAllowed",
        "No permitido · Revisá la entrega de un mensaje pendiente. Marcarlo como revisado no lo vuelve a enviar ni acredita entrega.",
      ],
      [
        "Ventana vencida",
        7,
        "window",
        "Ventana vencida · Revisá la entrega de un mensaje pendiente. Marcarlo como revisado no lo vuelve a enviar ni acredita entrega.",
      ],
      [
        "No entregado",
        7,
        "undelivered",
        "No entregado · Revisá la entrega de un mensaje pendiente. Marcarlo como revisado no lo vuelve a enviar ni acredita entrega.",
      ],
      [
        "Demasiados envíos",
        7,
        "rate",
        "No repetir el envío durante la espera.",
      ],
      [
        "Reconexión necesaria",
        7,
        "token",
        "Reconexión necesaria · Revisá la entrega de un mensaje pendiente. Marcarlo como revisado no lo vuelve a enviar ni acredita entrega.",
      ],
      [
        "Permiso de Meta",
        7,
        "permission",
        "Permiso de Meta · Revisá la entrega de un mensaje pendiente. Marcarlo como revisado no lo vuelve a enviar ni acredita entrega.",
      ],
      [
        "Proveedor no disponible",
        7,
        "unavailable",
        "Proveedor no disponible · Revisá la entrega de un mensaje pendiente. Marcarlo como revisado no lo vuelve a enviar ni acredita entrega.",
      ],
      [
        "Mensaje rechazado",
        7,
        "rejectMsg",
        "Mensaje rechazado · Revisá la entrega de un mensaje pendiente. Marcarlo como revisado no lo vuelve a enviar ni acredita entrega.",
      ],
      [
        "Menú del número",
        8,
        "nMenu",
        "Menú del número · Un único número para códigos, invitaciones y avisos. Conectar otro lo reemplaza. No hay acción de desconexión.",
      ],
      [
        "Cargando el número",
        8,
        "nLoading",
        "Cargando el número · Un único número para códigos, invitaciones y avisos. Conectar otro lo reemplaza. No hay acción de desconexión.",
      ],
      [
        "No se pudo consultar",
        8,
        "nErr",
        "No se pudo consultar · Un único número para códigos, invitaciones y avisos. Conectar otro lo reemplaza. No hay acción de desconexión.",
      ],
      [
        "Sin administración",
        8,
        "noManage",
        "No mostrar números ni opciones de alta sin permiso de administración.",
      ],
      [
        "Nombre comercial extenso",
        8,
        "nLong",
        "Nombre comercial extenso · Un único número para códigos, invitaciones y avisos. Conectar otro lo reemplaza. No hay acción de desconexión.",
      ],
      [
        "Consultas habilitadas",
        9,
        "on",
        "Consultas habilitadas · Compará la atención habilitada y deshabilitada. El ingreso y los avisos del sistema se mantienen.",
      ],
      [
        "Guardando la atención",
        9,
        "changing",
        "Guardando la atención · Compará la atención habilitada y deshabilitada. El ingreso y los avisos del sistema se mantienen.",
      ],
      [
        "Se modificó el número",
        9,
        "nConflict",
        "No aplicar la acción a un número distinto tras un cambio concurrente.",
      ],
      [
        "Espera antes de guardar",
        9,
        "nQuota",
        "Espera antes de guardar · Compará la atención habilitada y deshabilitada. El ingreso y los avisos del sistema se mantienen.",
      ],
      [
        "Cupo agotado",
        10,
        "limit",
        "Cupo agotado · Diferenciá los mensajes de servicio dentro del cupo de los códigos y avisos que requieren medio de pago.",
      ],
      [
        "Comprobando el pago",
        10,
        "check",
        "Comprobando el pago · Diferenciá los mensajes de servicio dentro del cupo de los códigos y avisos que requieren medio de pago.",
      ],
      [
        "Sigue faltando el pago",
        10,
        "missing",
        "Sigue faltando el pago · Diferenciá los mensajes de servicio dentro del cupo de los códigos y avisos que requieren medio de pago.",
      ],
      [
        "Pago verificado",
        10,
        "okPay",
        "Pago verificado · Diferenciá los mensajes de servicio dentro del cupo de los códigos y avisos que requieren medio de pago.",
      ],
      [
        "Número restringido",
        11,
        "restricted",
        "Número restringido · La reconexión del mismo número mantiene su identidad. Una restricción de Meta requiere otro tratamiento.",
      ],
      [
        "Acciones de reconexión",
        11,
        "reMenu",
        "Acciones de reconexión · La reconexión del mismo número mantiene su identidad. Una restricción de Meta requiere otro tratamiento.",
      ],
      [
        "Reconectando",
        11,
        "reconnecting",
        "Reconectando · La reconexión del mismo número mantiene su identidad. Una restricción de Meta requiere otro tratamiento.",
      ],
      [
        "Mismo número reconectado",
        11,
        "backOn",
        "Mismo número reconectado · La reconexión del mismo número mantiene su identidad. Una restricción de Meta requiere otro tratamiento.",
      ],
      [
        "No se pudo reconectar",
        11,
        "reFail",
        "No se pudo reconectar · La reconexión del mismo número mantiene su identidad. Una restricción de Meta requiere otro tratamiento.",
      ],
      [
        "Alta no configurada",
        12,
        "noSignup",
        "Alta no configurada · Verificá disponibilidad del alta integrada y la salida si la conexión no está configurada.",
      ],
      [
        "Preparar la conexión",
        12,
        "first",
        "Preparar la conexión · Verificá disponibilidad del alta integrada y la salida si la conexión no está configurada.",
      ],
      [
        "Cancelación en Meta",
        13,
        "cancel",
        "Cancelación en Meta · Ventana externa representada localmente. No ingreses credenciales. Compará cancelación, vencimiento y conectando.",
      ],
      [
        "Autorización vencida",
        13,
        "timeout",
        "Autorización vencida · Ventana externa representada localmente. No ingreses credenciales. Compará cancelación, vencimiento y conectando.",
      ],
      [
        "Error de Meta",
        13,
        "metaErr",
        "El error del proveedor no debe reemplazar la conexión vigente.",
      ],
      [
        "Conectando",
        13,
        "connecting",
        "Conectando · Ventana externa representada localmente. No ingreses credenciales. Compará cancelación, vencimiento y conectando.",
      ],
      [
        "Conservar el número",
        14,
        "retain",
        "Conservar el número · Revisá qué número se reemplaza antes de continuar. La conexión anterior se conserva si se cancela.",
      ],
      [
        "Autorizar otro número",
        14,
        "otherMeta",
        "Autorizar otro número · Revisá qué número se reemplaza antes de continuar. La conexión anterior se conserva si se cancela.",
      ],
      [
        "Número ocupado",
        15,
        "already",
        "Número ocupado · Solo se cambia la ficha cuando hay resultado confirmado. Revisá errores y número o cuenta de Meta ya vinculados.",
      ],
      [
        "Cuenta de Meta ocupada",
        15,
        "waba",
        "Cuenta de Meta ocupada · Solo se cambia la ficha cuando hay resultado confirmado. Revisá errores y número o cuenta de Meta ya vinculados.",
      ],
      [
        "Alta sin respuesta",
        15,
        "unknown",
        "Recuperá la información del canal antes de iniciar otra alta.",
      ],
      [
        "Conexión comprobada",
        15,
        "refreshed",
        "Conexión comprobada · Solo se cambia la ficha cuando hay resultado confirmado. Revisá errores y número o cuenta de Meta ya vinculados.",
      ],
      [
        "Editar bienvenida",
        16,
        "welcome",
        "Editar bienvenida · La bienvenida y el mensaje fuera de horario siempre existen. El primer lugar del menú pertenece al ingreso.",
      ],
      [
        "Cargando el bot",
        16,
        "botLoading",
        "Cargando el bot · La bienvenida y el mensaje fuera de horario siempre existen. El primer lugar del menú pertenece al ingreso.",
      ],
      [
        "Falló la carga",
        16,
        "botError",
        "Falló la carga · La bienvenida y el mensaje fuera de horario siempre existen. El primer lugar del menú pertenece al ingreso.",
      ],
      [
        "Sin acceso al bot",
        16,
        "botDeny",
        "Sin acceso al bot · La bienvenida y el mensaje fuera de horario siempre existen. El primer lugar del menú pertenece al ingreso.",
      ],
      [
        "Bot guardado",
        16,
        "botSaved",
        "Bot guardado · La bienvenida y el mensaje fuera de horario siempre existen. El primer lugar del menú pertenece al ingreso.",
      ],
      [
        "Editar un día",
        17,
        "day",
        "Confirmá el inicio y el fin en la zona elegida.",
      ],
      [
        "Día cerrado",
        17,
        "holiday",
        "Día cerrado · Revisá zona, días, horarios de atención y mensaje alternativo. Abrí un día para editar su tramo.",
      ],
      [
        "Intervalo inválido",
        17,
        "badTime",
        "Intervalo inválido · Revisá zona, días, horarios de atención y mensaje alternativo. Abrí un día para editar su tramo.",
      ],
      [
        "Texto obligatorio",
        17,
        "badText",
        "Texto obligatorio · Revisá zona, días, horarios de atención y mensaje alternativo. Abrí un día para editar su tramo.",
      ],
      [
        "Conflicto de horarios",
        17,
        "schedule",
        "Conflicto de horarios · Revisá zona, días, horarios de atención y mensaje alternativo. Abrí un día para editar su tramo.",
      ],
      [
        "Responder un texto",
        18,
        "text",
        "Responder un texto · Cada opción puede pasar a un equipo o responder un texto. La opción de ingreso es fija y ocupa un lugar.",
      ],
      [
        "Editar opción",
        18,
        "editOption",
        "Editar opción · Cada opción puede pasar a un equipo o responder un texto. La opción de ingreso es fija y ocupa un lugar.",
      ],
      [
        "Quitar opción",
        18,
        "remove",
        "Quitar opción · Cada opción puede pasar a un equipo o responder un texto. La opción de ingreso es fija y ocupa un lugar.",
      ],
      [
        "Cambiar de acción",
        18,
        "changeAction",
        "Cambiar de acción · Cada opción puede pasar a un equipo o responder un texto. La opción de ingreso es fija y ocupa un lugar.",
      ],
      [
        "Sin equipos",
        18,
        "noTeams",
        "La opción de texto sigue disponible si no existen equipos.",
      ],
      [
        "Menú completo",
        18,
        "full",
        "Una opción de ingreso y nueve propias completan los diez lugares.",
      ],
      [
        "Versión anterior",
        18,
        "botConflict",
        "Versión anterior · Cada opción puede pasar a un equipo o responder un texto. La opción de ingreso es fija y ocupa un lugar.",
      ],
      [
        "Operador de Plataforma",
        19,
        "operator",
        "Al operador se le muestra una respuesta neutra sin acceso directo.",
      ],
      [
        "Registro abierto",
        19,
        "signup",
        "Registro abierto · Contrastá una cuenta activa, un operador y una persona sin registrar según el país y la política de registro.",
      ],
      [
        "Registro cerrado",
        19,
        "blocked",
        "Con registro cerrado se ofrecen las opciones de ingreso y recuperación.",
      ],
      [
        "País sin alta",
        19,
        "country",
        "Con el país fuera de la lista, mostrar ingreso y recuperación en lugar de alta.",
      ],
      [
        "Fuera de horario",
        19,
        "outside",
        "Fuera de horario · Contrastá una cuenta activa, un operador y una persona sin registrar según el país y la política de registro.",
      ],
      [
        "Consultas apagadas",
        19,
        "onlyLogin",
        "Con la atención desactivada se conserva la respuesta de ingreso.",
      ],
      [
        "Sin equipos creados",
        20,
        "teamsEmpty",
        "Sin equipos creados · Los equipos agrupan operadores y distribuyen consultas. No conceden permisos para leer la bandeja.",
      ],
      [
        "Cargando equipos",
        20,
        "teamLoading",
        "Cargando equipos · Los equipos agrupan operadores y distribuyen consultas. No conceden permisos para leer la bandeja.",
      ],
      [
        "Error de lectura",
        20,
        "teamError",
        "Error de lectura · Los equipos agrupan operadores y distribuyen consultas. No conceden permisos para leer la bandeja.",
      ],
      [
        "Sin acceso a equipos",
        20,
        "teamsDeny",
        "Sin acceso a equipos · Los equipos agrupan operadores y distribuyen consultas. No conceden permisos para leer la bandeja.",
      ],
      [
        "Nombre extenso",
        20,
        "teamLong",
        "Nombre extenso · Los equipos agrupan operadores y distribuyen consultas. No conceden permisos para leer la bandeja.",
      ],
      [
        "Elegir operadores",
        21,
        "members",
        "Elegir operadores · Elegí operadores activos y configurá el aviso por correo cuando nadie toma la consulta.",
      ],
      [
        "Sin operadores disponibles",
        21,
        "noOperators",
        "No guardar un equipo vacío.",
      ],
      [
        "Nombre obligatorio",
        21,
        "noName",
        "Nombre obligatorio · Elegí operadores activos y configurá el aviso por correo cuando nadie toma la consulta.",
      ],
      [
        "Equipo creado",
        21,
        "created",
        "Equipo creado · Elegí operadores activos y configurá el aviso por correo cuando nadie toma la consulta.",
      ],
      [
        "Nombre ocupado",
        22,
        "duplicate",
        "Nombre ocupado · Validá nombre único, integrantes, aviso y concurrencia. Un equipo de Plataforma no usa roles de empresa.",
      ],
      [
        "Sin integrantes",
        22,
        "noMembers",
        "Sin integrantes · Validá nombre único, integrantes, aviso y concurrencia. Un equipo de Plataforma no usa roles de empresa.",
      ],
      [
        "Aviso desactivado",
        22,
        "mailOff",
        "Aviso desactivado · Validá nombre único, integrantes, aviso y concurrencia. Un equipo de Plataforma no usa roles de empresa.",
      ],
      [
        "Edición simultánea",
        22,
        "concurrent",
        "Edición simultánea · Validá nombre único, integrantes, aviso y concurrencia. Un equipo de Plataforma no usa roles de empresa.",
      ],
      [
        "Equipo actualizado",
        22,
        "updated",
        "Equipo actualizado · Validá nombre único, integrantes, aviso y concurrencia. Un equipo de Plataforma no usa roles de empresa.",
      ],
      [
        "Borrando el equipo",
        23,
        "deleting",
        "Borrando el equipo · Confirmá el efecto sobre el bot y las conversaciones. Los chats quedan sin equipo y mantienen su historia.",
      ],
      [
        "Equipo borrado",
        23,
        "deleted",
        "Equipo borrado · Confirmá el efecto sobre el bot y las conversaciones. Los chats quedan sin equipo y mantienen su historia.",
      ],
      [
        "No se pudo borrar",
        23,
        "cannotDelete",
        "No se pudo borrar · Confirmá el efecto sobre el bot y las conversaciones. Los chats quedan sin equipo y mantienen su historia.",
      ],
      [
        "Sin plantillas",
        24,
        "tplEmpty",
        "Sin plantillas · Separá las plantillas de Utilidad de las plantillas del sistema. Buscá por nombre y compará el estado en Meta.",
      ],
      [
        "Búsqueda sin resultados",
        24,
        "tplNoMatch",
        "Búsqueda sin resultados · Separá las plantillas de Utilidad de las plantillas del sistema. Buscá por nombre y compará el estado en Meta.",
      ],
      [
        "Cargando plantillas",
        24,
        "tplLoading",
        "Cargando plantillas · Separá las plantillas de Utilidad de las plantillas del sistema. Buscá por nombre y compará el estado en Meta.",
      ],
      [
        "Error al leer plantillas",
        24,
        "tplError",
        "Error al leer plantillas · Separá las plantillas de Utilidad de las plantillas del sistema. Buscá por nombre y compará el estado en Meta.",
      ],
      [
        "Sin acceso a plantillas",
        24,
        "tplDeny",
        "Sin acceso a plantillas · Separá las plantillas de Utilidad de las plantillas del sistema. Buscá por nombre y compará el estado en Meta.",
      ],
      [
        "Vista de una plantilla",
        24,
        "view",
        "Vista de una plantilla · Separá las plantillas de Utilidad de las plantillas del sistema. Buscá por nombre y compará el estado en Meta.",
      ],
      [
        "Falta conectar un número",
        25,
        "needNumber",
        "Falta conectar un número · Escribí el nombre y el cuerpo en el idioma elegido. En Plataforma solo se crea una plantilla de Utilidad.",
      ],
      [
        "Campos obligatorios",
        25,
        "tplRequired",
        "Campos obligatorios · Escribí el nombre y el cuerpo en el idioma elegido. En Plataforma solo se crea una plantilla de Utilidad.",
      ],
      [
        "Nombre ya usado",
        25,
        "tplDuplicate",
        "Nombre ya usado · Escribí el nombre y el cuerpo en el idioma elegido. En Plataforma solo se crea una plantilla de Utilidad.",
      ],
      [
        "Duplicar y corregir",
        25,
        "copy",
        "Una copia requiere un nombre propio. La plantilla original se conserva.",
      ],
      [
        "Falta el nombre",
        26,
        "varMissing",
        "Falta el nombre · Cada variable requiere nombre y ejemplo. Compará el texto de origen con la vista previa antes de mandarlo.",
      ],
      [
        "Falta el ejemplo",
        26,
        "exampleMissing",
        "Falta el ejemplo · Cada variable requiere nombre y ejemplo. Compará el texto de origen con la vista previa antes de mandarlo.",
      ],
      [
        "Así llega",
        26,
        "tplPreview",
        "Así llega · Cada variable requiere nombre y ejemplo. Compará el texto de origen con la vista previa antes de mandarlo.",
      ],
      [
        "Enviando a revisión",
        27,
        "submitting",
        "Enviando a revisión · La recepción de una plantilla para revisión no implica aprobación. El listado muestra el último estado conocido.",
      ],
      [
        "Meta no recibió el pedido",
        27,
        "submitError",
        "Meta no recibió el pedido · La recepción de una plantilla para revisión no implica aprobación. El listado muestra el último estado conocido.",
      ],
      [
        "Aprobada",
        27,
        "approved",
        "Aprobada · La recepción de una plantilla para revisión no implica aprobación. El listado muestra el último estado conocido.",
      ],
      [
        "Pausada",
        27,
        "paused",
        "Pausada · La recepción de una plantilla para revisión no implica aprobación. El listado muestra el último estado conocido.",
      ],
      [
        "Límite de solicitudes",
        27,
        "templateQuota",
        "Límite de solicitudes · La recepción de una plantilla para revisión no implica aprobación. El listado muestra el último estado conocido.",
      ],
      [
        "Rechazo sin motivo",
        28,
        "noReason",
        "Rechazo sin motivo · Consultá el motivo, duplicá y corregí. Conservá la plantilla original hasta obtener una nueva decisión.",
      ],
      [
        "Texto corregido",
        28,
        "corrected",
        "Texto corregido · Consultá el motivo, duplicá y corregí. Conservá la plantilla original hasta obtener una nueva decisión.",
      ],
      [
        "Borrado pendiente",
        29,
        "pendingDelete",
        "Esperar la confirmación sin ordenar otra eliminación.",
      ],
      [
        "Borrado confirmado",
        29,
        "tplDeleted",
        "Borrado confirmado · Revisá la plantilla elegida. Si el borrado no se confirma, conservar el estado pendiente sin repetirlo.",
      ],
      [
        "Error al borrar",
        29,
        "deleteError",
        "Error al borrar · Revisá la plantilla elegida. Si el borrado no se confirma, conservar el estado pendiente sin repetirlo.",
      ],
      [
        "Segunda página",
        30,
        "second",
        "Segunda página · Inventario protegido de mensajes del núcleo. Navegación por páginas, idioma y estado. Sin altas ni borrado.",
      ],
      [
        "Sin coincidencias del sistema",
        30,
        "sysNoMatch",
        "Sin coincidencias del sistema · Inventario protegido de mensajes del núcleo. Navegación por páginas, idioma y estado. Sin altas ni borrado.",
      ],
      [
        "Cargando el inventario",
        30,
        "sysLoading",
        "Cargando el inventario · Inventario protegido de mensajes del núcleo. Navegación por páginas, idioma y estado. Sin altas ni borrado.",
      ],
      [
        "Texto en inglés",
        31,
        "english",
        "Texto en inglés · Vista de consulta con ejemplo enmascarado. Sin acciones de edición, duplicación, envío ni borrado.",
      ],
      [
        "Aviso de método",
        31,
        "noticeView",
        "Aviso de método · Vista de consulta con ejemplo enmascarado. Sin acciones de edición, duplicación, envío ni borrado.",
      ],
      [
        "Invitación de organización",
        31,
        "invitation",
        "Invitación de organización · Vista de consulta con ejemplo enmascarado. Sin acciones de edición, duplicación, envío ni borrado.",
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

  const prototypes = {};
  const card = (k, i, l, h, mark = "") =>
    go(
      k,
      ghost(i) +
        '<span class="copy"><strong>' +
        l +
        "</strong><small>" +
        h +
        "</small></span>" +
        mark +
        ix("ChevronRight", 16),
      "erow",
    );
  const statusE = (t, c = "") =>
    '<span class="tagE ' + c + '">' + t + "</span>";
  const intro = (a, b, i, act = "") => hero(a, b, ghost(i), act);
  const info = (i, t, h, link, label) => notice(i, t, h, link, label);
  const grid = (main, aside) =>
    '<div class="colE"><div>' + main + "</div><div>" + aside + "</div></div>";
  const group = (l, i, body, more) => block(l, i, body, more);
  const only = (d, m) =>
    '<div class="deskE">' + d + '</div><div class="mobE">' + m + "</div>";
  const heading = (name, sub, icon) => intro(name, sub, icon);
  const empty = () =>
    info(
      "CircleCheck",
      "Estás al día",
      "Cuando haya algo para resolver, lo vas a ver acá.",
    );

  const tag = statusE,
    ww = (l, txt, hint = "") =>
      field(l, '<textarea rows="3" class="in">' + txt + "</textarea>" + hint);
  const phone = "+54 9 11 5555 0100";
  const noticeF = (txt, err = false) =>
    '<div class="msgF ' +
    (err ? "err" : "") +
    '">' +
    ix(err ? "TriangleAlert" : "CircleCheck", 17) +
    "<span>" +
    txt +
    "</span></div>";
  const stand = (i, t, d, back = "") =>
    notice(i, t, d, back, back ? "Reintentar" : "");
  const busyF = (txt) =>
    '<span class="busyF">' + ix("LoaderCircle", 16) + txt + "…</span>";
  const next = (k, l, icon) =>
    go(k, (icon ? ix(icon, 15) : "") + l, "btn primary");
  const optF = (id, l, sub, icon, on = false) =>
    go(
      id,
      ix(icon, 18) +
        '<span class="copy"><strong>' +
        l +
        "</strong><small>" +
        sub +
        "</small></span>" +
        ix(on ? "CircleCheck" : "ChevronRight", 17),
      "optF " + (on ? "selectedF" : ""),
    );
  const tabsF = (items) =>
    '<div class="etabs">' +
    items.map(([k, l, on]) => go(k, l, on ? "sel" : "")).join("") +
    "</div>";
  const searchF = (l, val = "", more = "") =>
    '<div class="searchF"><label>' +
    ix("Search", 16) +
    inp(val, l).replace("<input", '<input aria-label="' + l + '"') +
    "</label>" +
    more +
    "</div>";
  const stepF = (label, val, icon) =>
    '<div class="stepF">' +
    ix(icon, 18) +
    '<span class="copy"><small>' +
    label +
    "</small><strong>" +
    val +
    "</strong></span></div>";
  const bubble = (t, time, cls = "") =>
    '<div class="bubbleF ' +
    cls +
    '">' +
    t +
    "<small>" +
    time +
    "</small></div>";
  const incoming = "¿Cómo actualizo mi correo de ingreso?",
    outgoing =
      "Entrá a Mi cuenta y elegí Métodos de ingreso. Podés agregar el nuevo correo desde ahí.";
  const waPreview = (t, when = "10:46") =>
    '<div class="bgF">' + bubble(t, when) + "</div>";
  const errorMessages = {
    notAllowed: "No se permite enviar este mensaje.",
    window: "La ventana se cerró. Usá una plantilla aprobada.",
    undelivered: "WhatsApp no pudo entregar el mensaje.",
    rate: "Hay demasiados envíos. Esperá para volver a intentar.",
    token: "El número necesita reconectarse.",
    permission: "Falta un permiso de Meta para enviar mensajes.",
    unavailable: "El servicio no está disponible. Intentá más tarde.",
    rejectMsg: "WhatsApp rechazó el mensaje.",
  };
  const seq = [
    "Lucía Fernández",
    "Bruno Silva",
    "María Rossi",
    "Clara Molina",
    "Pedro López",
    "Andrea Vidal",
  ];
  const cols = ["Soporte", "Altas", "Soporte", "Altas", "Soporte", "Soporte"];
  const tray = (k, open) => {
    let filter = [
        "filtered",
        "teamFilter",
        "unread",
        "noMatch",
        "mine",
        "altTeam",
      ].includes(k),
      mode = {
        altTeam: "Altas",
        filtered: "Sin tomar",
        teamFilter: "Soporte",
        mine: "Mis consultas",
        unread: "Sin tomar",
        noMatch: "Sin resultados",
      }[k];
    let rows = seq
      .map((name, j) => {
        let free =
            [0, 1, 3].includes(j) &&
            (!open ||
              j !== 0 ||
              k.startsWith("contact") ||
              ["take", "taking", "toTeam"].includes(k)),
          pick =
            k === "altTeam"
              ? cols[j] === "Altas"
              : k === "teamFilter"
                ? cols[j] === "Soporte"
                : k === "filtered" || k === "unread"
                  ? free
                  : k === "mine"
                    ? !free
                    : true;
        if (!pick) return "";
        let title =
          j === 0 && k === "long"
            ? "Lucía Fernández de la Torre Montenegro"
            : name;
        return go(
          j === 0 ? "take" : "contact" + j,
          av(title, j) +
            '<span class="copy" data-num="549115555011' +
            j +
            '"><strong>' +
            title +
            "</strong><small>" +
            [
              incoming,
              "No puedo terminar el registro.",
              "Gracias, pude entrar.",
              "¿Cómo verifico mi teléfono?",
              "Ya resolví el problema.",
              "Necesito cambiar el método.",
            ][j] +
            "</small><span>" +
            cols[j] +
            (free
              ? " · Sin tomar"
              : !j && ["other", "toPerson"].includes(k)
                ? " · Ana"
                : " · Martín") +
            '</span></span><span class="timeF">' +
            ["10:42", "10:31", "10:16", "09:55", "09:35", "09:14"][j] +
            (free ? '<i aria-label="Sin leer"></i>' : "") +
            "</span>",
          "entryF " +
            ((k === "contact" + j || (!j && !k.startsWith("contact"))) && open
              ? "selF"
              : ""),
        );
      })
      .join("");
    return (
      '<div class="listF"><div class="fTop"><h2>Consultas</h2>' +
      tag(
        open &&
          !k.startsWith("contact") &&
          !["take", "taking", "toTeam"].includes(k)
          ? "2 sin tomar"
          : "3 sin tomar",
        "gold",
      ) +
      "</div>" +
      searchF(
        "Buscar por nombre o número",
        k === "noMatch" ? "Julián" : "",
        ic("filter", "SlidersHorizontal", "Filtros"),
      ) +
      (filter ? go("inbox", mode + " " + ix("X", 13), "pfilter") : "") +
      '<div class="flist">' +
      rows +
      '</div><div class="noneF" hidden>' +
      info(
        "Search",
        "Sin coincidencias",
        "Probá con otro nombre o número.",
        "inbox",
        "Limpiar filtros",
      ) +
      "</div></div>"
    );
  };
  function conversations(k, n) {
    let sel = n >= 2 || k.startsWith("contact"),
      j = k.startsWith("contact") ? Number(k.slice(-1)) : 0,
      who = seq[j],
      mine =
        (n > 2 && k !== "other" && k !== "toTeam") || [2, 4, 5].includes(j);
    let list = tray(k, sel),
      owner = ["other", "toPerson"].includes(k)
        ? "Ana Torres"
        : k === "toTeam"
          ? "Sin tomar"
          : mine
            ? "Martín Sosa"
            : "Sin tomar";
    let header =
      '<div class="fChatHead">' +
      av(who, j) +
      '<span class="copy"><strong>' +
      who +
      "</strong><small>" +
      (k === "toTeam" ? "Altas" : cols[j]) +
      " · " +
      owner +
      "</small></span>" +
      (!mine && owner === "Sin tomar"
        ? k === "taking"
          ? busyF("Tomando")
          : next("reply", "Tomar")
        : "") +
      ic("actions", "EllipsisVertical", "Acciones del chat") +
      "</div>";
    let bubbles =
      '<div class="fDate">Hoy · 16/12/2026</div>' +
      bubble("Hola, necesito ayuda para ingresar.", "10:39") +
      bubble(
        "¡Hola! Elegí una opción del menú para continuar.",
        "Bot · 10:39",
        "outF",
      ) +
      '<div class="fDate">La consulta pasó a ' +
      cols[j] +
      "</div>" +
      bubble(
        [
          incoming,
          "No puedo terminar el registro.",
          "Gracias, pude entrar.",
          "¿Cómo verifico mi teléfono?",
          "Ya resolví el problema.",
          "Necesito cambiar el método.",
        ][j],
        "10:42",
      );
    if (k === "expired")
      bubbles =
        '<div class="fDate">14/10/2026 · Contenido vencido</div>' +
        bubble("El contenido ya no está disponible.", "09:15");
    if (k === "attachment")
      bubbles += bubble(
        go(
          "@Comprobante",
          "Comprobante.pdf · 182 KB " + ix("FileText", 18),
          "mini",
        ),
        "10:43",
      );
    if (k === "noted")
      bubbles += bubble(
        "<strong>Nota interna · Martín</strong><br>Confirmar que conserve un método de ingreso.",
        "10:44",
        "internalF",
      );
    if (k === "sent" || n === 7)
      bubbles += bubble(
        outgoing,
        k === "sent"
          ? "10:44 · Entregado ✓✓"
          : k === "reviewed"
            ? "10:44 · Revisado por Martín"
            : errorMessages[k]
              ? "10:44 · No se pudo mandar"
              : go(
                  "why",
                  "10:44 · Sin confirmar " + ix("Info", 14),
                  "uncertainF",
                ),
        "outF",
      );
    if (n === 6) bubbles = bubbles.replace("Hoy · 16/12/2026", "14/12/2026");
    let note = k === "note",
      locked =
        n === 6 || ["readOnly", "other", "toTeam", "toPerson"].includes(k);
    let panel = locked
      ? '<div class="fComposer">' +
        (n === 6
          ? msg(
              "Pasaron 24 horas desde el último mensaje de la persona.",
              "Clock3",
            ) + next("choose", "Elegir plantilla", "FileText")
          : msg(
              k === "readOnly"
                ? "Número desconectado."
                : k === "toTeam"
                  ? "La consulta quedó sin tomar en Altas."
                  : "La atiende Ana Torres.",
            )) +
        "</div>"
      : '<div class="fComposer ' +
        (note ? "internalF" : "") +
        '">' +
        tabsF([
          ["reply", "Mensaje", !note],
          ["note", "Nota interna", note],
        ]) +
        '<div class="sendF">' +
        inp(
          note
            ? "Confirmar que conserve un método de ingreso."
            : k === "reply"
              ? outgoing
              : "",
          note ? "Nota para el equipo" : "Escribí un mensaje",
        ).replace("<input", '<input aria-label="Texto"') +
        go(
          note ? "noted" : "sent",
          ix(note ? "Check" : "Send", 18),
          "btn primary",
          note ? "Guardar nota" : "Enviar",
        ) +
        "</div>" +
        (note
          ? "<small>Solo la ve el equipo.</small>"
          : k === "blank"
            ? warn("Escribí algo para mandar.")
            : "") +
        "</div>";
    if (errorMessages[k]) panel = noticeF(errorMessages[k], true);
    if (k === "other")
      panel = noticeF(
        "Ana Torres tomó esta consulta. Tu mensaje no salió.",
        true,
      );
    if (k === "paid")
      panel = noticeF("Solicitud recibida. La entrega sigue pendiente.");
    if (k === "uncertain" || k === "why")
      panel =
        noticeF(
          "No hay confirmación de envío. Revisá el mensaje antes de repetirlo.",
          true,
        ) + go("why", "Revisar envío", "btn");
    let chat =
      '<div class="chatF">' +
      header +
      '<div class="threadF">' +
      bubbles +
      "</div>" +
      panel +
      "</div>";
    let o = "",
      body =
        '<div class="workspaceF ' +
        (sel ? "openF" : "") +
        '">' +
        list +
        (sel
          ? chat
          : '<div class="startF">' +
            ghost("MessagesSquare") +
            "<h2>Elegí una consulta</h2><p>Hay 3 conversaciones sin tomar.</p>" +
            go("take", "Abrir la más reciente", "btn") +
            "</div>") +
        "</div>";
    if (k === "filter")
      o = modal(
        "Filtros de consultas",
        field("Equipo", opts("Equipo", ["Todos", "Soporte", "Altas"])) +
          field(
            "Estado",
            opts("Estado", ["Todos", "Sin tomar", "Mis consultas"], 1),
          ),
        "inbox",
        actions("inbox", "Aplicar", "filtered"),
      );
    if (["actions", "noLink", "noAccount"].includes(k))
      o = modal(
        "Acciones del chat",
        stepF(
          who,
          k === "noLink" ? "Sin cuenta vinculada" : "Vinculada a su cuenta",
          "UserRound",
        ) +
          optF(
            "transfer",
            "Pasar",
            "A un equipo o a un operador",
            "ArrowRightLeft",
          ) +
          (k === "actions"
            ? optF(
                "acct",
                "Ver la cuenta",
                "Abrir la ficha en Cuentas",
                "CircleUserRound",
              )
            : ""),
        "reply",
        backbtn("reply"),
      );
    if (k === "acct")
      o = modal(
        "Ver la cuenta",
        stepF(
          "Destino de Plataforma",
          "Cuentas · Lucía Fernández",
          "CircleUserRound",
        ) + msg("La demostración termina en el acceso a la ficha."),
        "actions",
        backbtn("actions"),
      );
    if (
      k === "transfer" ||
      k === "people" ||
      k === "inactive" ||
      k === "noTarget"
    )
      o = modal(
        "Pasar a",
        tabsF([
          ["transfer", "Equipos", k === "transfer"],
          ["people", "Operadores", k !== "transfer"],
        ]) +
          (k === "noTarget"
            ? msg("No hay a quién pasarlo.")
            : k === "transfer"
              ? optF(
                  "toTeam",
                  "Altas",
                  "2 operadores · Queda sin tomar",
                  "Users",
                ) + optF("@Equipo Soporte", "Soporte", "3 operadores", "Users")
              : (k === "inactive"
                  ? warn("Este operador ya no puede atender la consulta.")
                  : "") +
                optF(
                  "toPerson",
                  "Ana Torres",
                  "Soporte · 2 chats tomados",
                  "UserRound",
                ) +
                optF(
                  "@Bruno Pérez",
                  "Bruno Pérez",
                  "Altas · 1 chat tomado",
                  "UserRound",
                )),
        "reply",
        backbtn("reply"),
      );
    if (k === "why")
      o = modal(
        "Envío sin confirmar",
        msg(
          "WhatsApp no confirmó si el mensaje salió. Revisá el chat en el teléfono. Marcarlo como revisado no lo reenvía.",
        ),
        "uncertain",
        actions("uncertain", "Marcar como revisado", "reviewed"),
      );
    if (
      [
        "choose",
        "preview",
        "noTemplate",
        "noRate",
        "badData",
        "noFunds",
      ].includes(k)
    )
      o = modal(
        "Mandar plantilla",
        stepF("Destinataria", who, "UserRound") +
          (k === "choose"
            ? optF(
                "preview",
                "Seguimiento de consulta",
                "Utilidad · Español",
                "FileText",
              )
            : k === "noTemplate"
              ? msg("No hay plantillas aprobadas disponibles.")
              : k === "noFunds"
                ? strip(
                    "El número no tiene medio de pago. No podemos mandar plantillas.",
                    true,
                  )
                : form(
                    "Consulta",
                    k === "badData" ? "" : "Actualización de correo",
                    k === "badData" ? "Completá este dato." : "",
                  ) +
                  waPreview(
                    "Hola, Lucía. Tenemos novedades sobre tu consulta" +
                      (k === "badData" ? "." : " de actualización de correo."),
                  ) +
                  msg(
                    k === "noRate"
                      ? "Sin tarifa disponible."
                      : "Costo estimado · USD 0,03",
                  )),
        "closed",
        k === "preview" || k === "noRate" || k === "badData"
          ? actions("closed", "Mandar", "paid")
          : backbtn("closed"),
      );
    return [body, o];
  }
  function numbersF(k, n) {
    let no = n === 12 || ["meta", "connecting"].includes(k),
      off = k === "toggle" || k === "changing",
      pay = n === 10 && k !== "okPay",
      re = n === 11 && k !== "backOn",
      restrict = k === "restricted",
      newNum = k === "connected" || k === "refreshed",
      num = newNum ? "+54 9 11 5555 0180" : phone;
    let status = restrict
        ? "Restringido"
        : re
          ? "Para reconectar"
          : pay
            ? "Sin medio de pago"
            : "Conectado",
      why = restrict
        ? "restricted"
        : re
          ? "reconnect"
          : pay
            ? "payment"
            : "nMenu";
    let main = intro(
      "Número de Plataforma",
      "WhatsApp · Un único número para el servicio",
      "Smartphone",
      !no ? go("replace", "Conectar otro " + ix("Plus", 16), "btn") : "",
    );
    let state = card(
      why,
      "Smartphone",
      num,
      k === "nLong"
        ? "Centro de consultas y asistencia para todas las organizaciones"
        : "Atención de Plataforma",
      tag(status, re || pay ? "gold" : "green"),
    );
    let roles = group(
      "Servicios",
      "Layers",
      line(
        "ShieldCheck",
        "Códigos de ingreso",
        re || pay ? "Solo por correo" : "WhatsApp y correo",
      ) +
        line(
          "Mail",
          "Invitaciones y avisos",
          re || pay ? "Solo por correo" : "WhatsApp y correo",
        ) +
        line(
          "MessagesSquare",
          "Atiende consultas",
          off ? "Apagado · Sigue el bot de ingreso" : "Activado",
          k === "changing"
            ? busyF("Guardando")
            : go(
                off ? "on" : "toggle",
                "<i></i>",
                "switchF " + (off ? "" : "activeF"),
                "Atiende consultas",
              ).replace(
                "<button",
                '<button role="switch" aria-checked="' + !off + '"',
              ),
        ),
    );
    let usage = box(
      "Actividad del mes",
      "ChartNoAxesColumn",
      stepF(
        "Mensajes de servicio",
        k === "limit" ? "1.000 de 1.000" : pay ? "720 de 1.000" : "720",
        "MessagesSquare",
      ) +
        (pay
          ? '<div class="meterF"><i style="width:' +
            (k === "limit" ? 100 : 72) +
            '%"></i></div>'
          : "") +
        stepF("Mensajes con cargo", pay ? "0" : "186", "ReceiptText") +
        msg("Diciembre de 2026 · UTC"),
    );
    let feedback = {
      on: "Activaste la atención de consultas.",
      backOn: "Reconectamos el mismo número.",
      connected: "Conectamos el nuevo número.",
      retained: "Se conserva el número anterior.",
      retain: "Cancelaste el reemplazo. Conservamos el número.",
      okPay: "Medio de pago confirmado.",
      refreshed: "Verificamos la conexión del nuevo número.",
      toggle: "Desactivaste la atención de consultas.",
    };
    let body =
        main +
        (feedback[k] ? noticeF(feedback[k]) : "") +
        group(
          "Conexión",
          "Radio",
          state,
          ic("nMenu", "EllipsisVertical", "Acciones del número"),
        ) +
        (k === "nConflict"
          ? strip(
              "Cambió el número. " +
                go("number", "Actualizar la ficha", "mini"),
              true,
            )
          : "") +
        grid(roles, usage),
      o = "";
    if (no)
      body =
        main +
        info(
          "Smartphone",
          "Todavía no hay un número conectado",
          k === "noSignup"
            ? "El alta de Meta no está configurada."
            : "Conectá el número que va a usar Plataforma.",
          k === "noSignup" ? "" : "first",
          "Conectar número",
        );
    if (k === "nMenu" || k === "reMenu")
      o = modal(
        "Acciones del número",
        stepF("Plataforma", num, "Phone") +
          (re
            ? optF(
                "reconnect",
                "Reconectar",
                "Recuperar el permiso de Meta",
                "RefreshCcw",
              )
            : optF(
                "replace",
                "Conectar otro número",
                "Reemplaza el actual",
                "ArrowRightLeft",
              )),
        "number",
        backbtn("number"),
      );
    if (pay)
      o = modal(
        "Falta el medio de pago",
        stepF("Número de Plataforma", num, "Smartphone") +
          strip(
            k === "limit"
              ? "Se agotó el cupo de servicio. Tampoco se pueden responder consultas."
              : "Los códigos y avisos salen solo por correo. Las consultas siguen hasta el tope mensual.",
            true,
          ) +
          msg("Agregá el medio de pago en Meta y comprobalo acá.") +
          (k === "missing"
            ? warn("Todavía no encontramos el medio de pago.")
            : ""),
        "@Cerrar aviso",
        k === "check"
          ? busy("Comprobando")
          : actions("payBase", "Comprobar", "okPay"),
      );
    if (re && !["reMenu", "restricted"].includes(k))
      o = modal(
        "Reconectar el número",
        stepF("Mismo número", num, "RefreshCcw") +
          msg(
            "Meta dejó de aceptar el permiso. Las consultas llegan pero no se pueden responder. Los códigos y avisos salen por correo.",
          ) +
          (k === "reFail"
            ? warn("No se pudo reconectar. Volvé a intentar.")
            : ""),
        "reMenu",
        k === "reconnecting"
          ? busy("Reconectando")
          : actions("reMenu", "Reconectar", "reMeta"),
      );
    if (restrict)
      o = modal(
        "Número restringido",
        strip(
          "Meta limitó el envío de mensajes. Revisá el estado del número en Meta.",
          true,
        ),
        "number",
        backbtn("number"),
      );
    if (k === "first" || k === "replace")
      o = modal(
        k === "first" ? "Conectar número" : "¿Reemplazar el número?",
        (k === "replace"
          ? stepF("Número actual", phone, "Phone") +
            strip(
              "Cuando Meta confirme el alta, los códigos, avisos y consultas usarán el nuevo número.",
              true,
            )
          : "") +
          msg(
            "Continuá en la ventana de Meta con la cuenta que administra el número.",
          ),
        k === "first" ? "emptyNumber" : "retain",
        actions(
          k === "first" ? "emptyNumber" : "retain",
          "Continuar",
          k === "first" ? "meta" : "otherMeta",
        ),
      );
    if (["meta", "otherMeta", "reMeta", "connecting"].includes(k))
      o = modal(
        "Conexión con Meta",
        '<div class="externalF">' +
          ix("PanelsTopLeft", 38) +
          "<b>" +
          (k === "connecting" ? "Conectando…" : "Ventana de Meta abierta") +
          "</b><p>Demostración local · Sin credenciales</p></div>" +
          msg(
            k === "reMeta"
              ? "Volvé a elegir el mismo número."
              : "Seleccioná la cuenta y el número en la ventana externa.",
          ),
        "cancel",
        k === "connecting"
          ? busy("Conectando")
          : actions(
              "cancel",
              "Simular regreso",
              k === "reMeta" ? "backOn" : "connected",
            ),
      );
    let faults = {
      cancel: "Cancelaste la conexión.",
      timeout: "El alta de Meta venció.",
      metaErr: "Meta no pudo completar la conexión.",
      already: "Ese número ya está conectado.",
      waba: "La cuenta de Meta ya está vinculada.",
      unknown: "No recibimos confirmación de la conexión.",
    };
    if (faults[k])
      body =
        main +
        info(
          "CircleAlert",
          faults[k],
          k === "unknown"
            ? "Consultá el estado antes de iniciar otra alta."
            : "La operación no cambió el número existente.",
          k === "unknown" ? "refreshed" : "number",
          k === "unknown" ? "Consultar estado" : "Volver a Número",
        );
    if (k === "payBase") o = "";
    return [body, o.replaceAll("@Cerrar aviso", "payBase")];
  }
  const dayNames = [
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
    "Domingo",
  ];
  function botF(k, n) {
    let welcome = "¡Hola! ¿En qué podemos ayudarte?",
      late = "Gracias por escribirnos. Te respondemos cuando volvamos.";
    let head = intro(
      "Bot de Plataforma",
      "Atención automática · " + phone,
      "Bot",
      go(
        n === 19 ? "bot" : "journey",
        n === 19 ? "Configurar" : "Recorrido",
        "btn",
      ),
    );
    let built = group(
      "Respuestas automáticas",
      "MessagesSquare",
      card("welcome", "Sun", "Bienvenida", welcome) +
        card(
          "hours",
          "Moon",
          "Fuera de horario",
          "Lunes a viernes · 09:00 a 18:00",
        ),
    );
    let menu = group(
      "Menú",
      "ListOrdered",
      line(
        "LockKeyhole",
        "1 · Entrar a mi cuenta",
        "Manda el botón para ir al ingreso",
        tag("Del sistema"),
      ) +
        [
          "Hablar con soporte",
          "Horarios de atención",
          ...(k === "full"
            ? [
                "Altas",
                "Acceso",
                "Ayuda",
                "Documentación",
                "Pagos",
                "Seguimiento",
                "Información",
              ]
            : []),
        ]
          .map((l, j) =>
            card(
              j === 0 ? "editOption" : j === 1 ? "text" : "@Opción " + (j + 2),
              j === 0 ? "Users" : "MessageCircle",
              j + 2 + " · " + l,
              j === 0 ? "Pasa a Soporte" : "Responde un texto",
            ),
          )
          .join(""),
      k === "full" ? tag("10 de 10") : ic("option", "Plus", "Agregar opción"),
    );
    let body =
        head +
        (k === "botSaved" ? noticeF("Guardamos los cambios del bot.") : "") +
        grid(menu, built),
      o = "";
    if (k === "welcome" || k === "badText")
      o = modal(
        "Bienvenida",
        ww(
          "Texto",
          k === "badText" ? "" : welcome,
          k === "badText" ? warn("Escribí una bienvenida.") : "",
        ) + waPreview(welcome),
        "bot",
        actions("bot", "Guardar cambios", "botSaved"),
      );
    if (n === 17 && k !== "badText") {
      body =
        head +
        (k === "schedule"
          ? strip(
              "El horario cambió. Revisá la versión vigente antes de guardar.",
              true,
            )
          : "") +
        grid(
          group(
            "Días y horarios",
            "CalendarDays",
            dayNames
              .map((l, i) =>
                go(
                  "day",
                  "<strong>" +
                    l +
                    "</strong><span>" +
                    (i < 5 ? "09:00 a 18:00" : "Cerrado") +
                    "</span>" +
                    ix("Pencil", 15),
                  "dayF",
                ),
              )
              .join(""),
          ),
          box(
            "Fuera de horario",
            "Moon",
            field(
              "Zona horaria",
              opts("Zona horaria", ["Buenos Aires", "Montevideo"]),
            ) +
              ww("Texto", late) +
              actions("bot", "Guardar cambios", "botSaved"),
          ),
        );
      if (["day", "badTime", "holiday"].includes(k))
        o = modal(
          "Atención del lunes",
          tabsF([
            ["day", "Abierto", k !== "holiday"],
            ["holiday", "Cerrado", k === "holiday"],
          ]) +
            (k === "holiday"
              ? msg("El lunes no hay atención.")
              : wrap(
                  form("Desde", "09:00") +
                    form("Hasta", k === "badTime" ? "08:00" : "18:00"),
                ) +
                (k === "badTime"
                  ? warn("La hora de fin debe ser posterior al inicio.")
                  : "")),
          "hours",
          actions("hours", "Aceptar", "hours"),
        );
    }
    if (n === 18 && k !== "full") {
      let text = k === "text",
        edited = k === "editOption";
      o = modal(
        edited ? "Editar opción 2" : "Agregar opción",
        form(
          "Texto de la opción",
          text
            ? "Horarios de atención"
            : edited
              ? "Hablar con soporte"
              : "Consultar un alta",
        ) +
          tabsF([
            [edited ? "editOption" : "option", "Pasar a equipo", !text],
            [edited ? "changeAction" : "text", "Responder texto", text],
          ]) +
          (text
            ? ww("Respuesta", "Atendemos de lunes a viernes de 9 a 18.")
            : k === "noTeams"
              ? msg("Todavía no hay equipos. Podés responder un texto.")
              : set(
                  "Equipo",
                  edited ? ["Soporte", "Altas"] : ["Altas", "Soporte"],
                )) +
          (edited ? go("remove", "Quitar opción", "mini warn") : "") +
          (k === "botConflict"
            ? warn(
                "El menú cambió mientras editabas. Revisá el contenido antes de guardar.",
              )
            : ""),
        "bot",
        k === "noTeams" || k === "botConflict"
          ? backbtn("bot")
          : actions("bot", "Guardar", "botSaved"),
      );
      if (k === "changeAction")
        o = modal(
          "¿Cambiar la acción?",
          msg("Al cambiar se pierde la selección de equipo."),
          "editOption",
          actions("editOption", "Cambiar", "text"),
        );
      if (k === "remove")
        o = modal(
          "¿Quitar la opción?",
          msg("Hablar con soporte dejará de aparecer en el menú."),
          "editOption",
          actions("editOption", "Quitar", "botSaved", true),
        );
    }
    if (n === 19) {
      let sys = k === "operator",
        newUser = k === "signup",
        closed = ["country", "blocked"].includes(k),
        login = k === "onlyLogin",
        v = sys
          ? "Para entrar, usá la web."
          : newUser
            ? "Crear mi cuenta"
            : closed
              ? "Entrar a mi cuenta · Recuperar mi cuenta"
              : login
                ? "Entrar a mi cuenta"
                : k === "outside"
                  ? late
                  : welcome;
      let cases = [
        ["journey", "Cuenta activa"],
        ["operator", "Operador"],
        ["signup", "Registro abierto"],
        ["blocked", "Registro cerrado"],
        ["country", "País sin alta"],
        ["outside", "Fuera de horario"],
        ["onlyLogin", "Consultas apagadas"],
      ];
      body =
        head +
        '<div class="pathF">' +
        cases
          .map(([id, l]) =>
            go(
              id,
              (id === k ? ix("Check", 15) : "") + l,
              "btn " + (id === k ? "primary" : ""),
            ),
          )
          .join("") +
        "</div>" +
        grid(
          group(
            "Recorrido",
            "Route",
            stepF("01 · Mensaje entrante", "Hola", "MessageCircle") +
              stepF(
                "02 · Contexto",
                cases.find((c) => c[0] === k)[1],
                "UserRound",
              ) +
              stepF(
                "03 · Respuesta",
                sys
                  ? "Texto neutro"
                  : newUser
                    ? "Alta de cuenta"
                    : closed
                      ? "Ingreso o recuperación"
                      : login
                        ? "Solo ingreso"
                        : "Saludo y menú",
                "Bot",
              ),
          ),
          box(
            "Así lo recibe",
            "Smartphone",
            waPreview(v) +
              (sys || closed || login || newUser
                ? ""
                : line("Lock", "Entrar a mi cuenta", "Del sistema") +
                  line("Users", "Hablar con soporte", "Pasa a Soporte") +
                  line("Clock", "Horarios de atención", "Recibe un texto")),
          ),
        );
    }
    return [body, o];
  }

  const gridRowF = (k, l, sub, mid, end, ic = "Users") =>
    go(
      k,
      ghost(ic) +
        '<span class="copy"><strong>' +
        l +
        "</strong><small>" +
        sub +
        "</small></span><span>" +
        mid +
        "</span><span>" +
        end +
        "</span>" +
        ix("ChevronRight", 16),
      "gridRowF",
    );
  const gridHeadF = (l, m, r) =>
    '<div class="gridHeadF"><span>' +
    l +
    "</span><span>" +
    m +
    "</span><span>" +
    r +
    "</span></div>";
  function teamsF(k, n) {
    let edited = n === 22,
      off = k === "mailOff",
      none = ["noMembers", "noOperators"].includes(k);
    let rows = [
      ["Soporte", "3 operadores", "A los 15 min"],
      ["Altas", "2 operadores", "A los 30 min"],
      ["Facturación", "4 operadores", "Sin aviso"],
      ["Accesos", "2 operadores", "A los 10 min"],
    ];
    if (k === "created")
      rows.push(["Ayuda técnica", "2 operadores", "A los 15 min"]);
    if (k === "updated") rows[0][2] = "A los 30 min";
    if (k === "deleted") rows.shift();
    let body =
        intro(
          "Equipos",
          rows.length + " equipos · Consultas de Plataforma",
          "Users",
          go("newTeam", ix("Plus", 16) + "Crear equipo", "btn"),
        ) +
        (["created", "updated", "deleted"].includes(k)
          ? noticeF(
              k === "deleted"
                ? "Borramos Soporte. Sus chats quedaron sin equipo."
                : k === "created"
                  ? "Creamos Ayuda técnica."
                  : "Guardamos los cambios en Soporte.",
            )
          : "") +
        '<section class="box">' +
        searchF("Buscar equipo") +
        gridHeadF("Equipo", "Integrantes", "Aviso por correo") +
        '<div class="flist">' +
        rows
          .map(([l, m, e], i) =>
            gridRowF(
              l === "Soporte" ? "editTeam" : "@Equipo " + l,
              k === "teamLong" && !i
                ? "Soporte de altas y recuperación de accesos internacionales"
                : l,
              "Consultas",
              m,
              e,
            ),
          )
          .join("") +
        '</div><div class="noneF" hidden>' +
        info(
          "Search",
          "Sin coincidencias",
          "Probá con otro nombre.",
          "teams",
          "Limpiar",
        ) +
        "</div></section>",
      o = "";
    if (n === 21 || n === 22) {
      let members = ["Martín Sosa", "Ana Torres", "Bruno Pérez", "Clara Molina"]
        .map(
          (name, i) =>
            '<label class="memberF">' +
            av(name, i) +
            "<span>" +
            name +
            '</span><input type="checkbox" ' +
            (!none && i < (edited ? 3 : 2) ? "checked" : "") +
            "></label>",
        )
        .join("");
      let controls =
        form(
          "Nombre",
          k === "noName"
            ? ""
            : k === "duplicate"
              ? "Altas"
              : edited
                ? "Soporte"
                : "Ayuda técnica",
          k === "noName"
            ? "Escribí el nombre del equipo."
            : k === "duplicate"
              ? "Ya existe un equipo con ese nombre."
              : "",
        ) +
        field(
          "Operadores",
          k === "noOperators"
            ? msg("No hay operadores disponibles.")
            : '<span class="membersF">' +
                members +
                "</span>" +
                (k === "noMembers" ? warn("Elegí al menos un operador.") : ""),
        )
          .replace('<label class="field">', '<div class="field">')
          .replace(/<\/label>$/, "</div>") +
        field(
          "Aviso por correo si nadie lo toma",
          opts(
            "Aviso por correo",
            ["No avisar", "A los 15 minutos", "A los 30 minutos"],
            off ? 0 : edited ? 2 : 1,
          ),
        );
      if (k === "concurrent")
        controls =
          strip(
            "Otra persona cambió el equipo. Revisá la versión vigente.",
            true,
          ) + controls;
      o = modal(
        edited ? "Editar equipo" : "Crear equipo",
        controls +
          (edited
            ? go("deleteTeam", ix("Trash2", 15) + " Borrar equipo", "mini warn")
            : ""),
        "teams",
        k === "noOperators" || k === "concurrent"
          ? backbtn("teams")
          : actions(
              "teams",
              edited ? "Guardar cambios" : "Crear equipo",
              edited ? "updated" : "created",
            ),
      );
      if (k === "members")
        o = modal(
          "Operadores activos",
          '<div class="membersF">' + members + "</div>",
          "newTeam",
          backbtn("newTeam"),
        );
      if (k === "updated" || k === "created") o = "";
    }
    if (n === 23 && k !== "deleted")
      o = modal(
        "¿Borrar Soporte?",
        stepF("Equipo", "Soporte · 3 operadores", "Users") +
          strip(
            "Se quita del bot y sus chats quedan sin equipo. Las conversaciones se conservan.",
            true,
          ) +
          (k === "cannotDelete"
            ? warn("No pudimos borrar el equipo. Revisá su estado.")
            : ""),
        "teams",
        k === "deleting"
          ? busy("Borrando")
          : actions("teams", "Borrar", "deleted", true),
      );
    return [body, o];
  }
  const systemSet = [
    ["Código de ingreso", "Autenticación", "systemView"],
    ["Invitación a la organización", "Marketing", "invitation"],
    ["Aviso de método de ingreso", "Utilidad", "noticeView"],
    ["Revisá tus métodos de ingreso", "Utilidad", "@Revisión de métodos"],
  ];
  const tplText = "Hola, {{1}}. Tenemos novedades sobre tu consulta de {{2}}.";
  const example =
    "Hola, Lucía. Tenemos novedades sobre tu consulta de actualización de correo.";
  function templatesF(k, n) {
    let sys = n >= 30,
      review = n === 27,
      newTpl = n === 25 || n === 26 || k === "corrected",
      bad = k === "tplRequired",
      del = k === "tplDeleted",
      pending = k === "pendingDelete";
    let list = sys
      ? k === "second"
        ? [
            ["Baja de cuenta solicitada", "Utilidad", "@Baja solicitada"],
            ["Baja de cuenta cancelada", "Utilidad", "@Baja cancelada"],
          ]
        : systemSet
      : [
          ["Seguimiento de consulta", "Aprobada", "view"],
          ["Solicitud de documentación", "En revisión", "submitted"],
          ["Estado del trámite", "Rechazada", "rejected"],
          ["Datos de contacto", "Pausada", "@Plantilla pausada"],
        ];
    if (k === "submitted" || k === "approved" || k === "paused")
      list.unshift([
        "Novedades del caso",
        k === "approved"
          ? "Aprobada"
          : k === "paused"
            ? "Pausada"
            : "En revisión",
        "@Novedades del caso",
      ]);
    if (del) list.shift();
    if (pending)
      list[0] = [
        "Seguimiento de consulta",
        "Borrado pendiente",
        "@Borrado en curso",
      ];
    let status = (s) =>
      tag(s, s === "Aprobada" ? "green" : s === "Rechazada" ? "red" : "gold");
    let body =
        intro(
          "Plantillas",
          sys ? "Del sistema · Solo lectura" : "Para consultas · Utilidad",
          "Files",
          sys
            ? tag("Solo lectura")
            : go("create", ix("Plus", 15) + "Nueva plantilla", "btn"),
        ) +
        tabsF([
          ["templates", "Para consultas", !sys],
          ["system", "Del sistema", sys],
        ]) +
        (k === "submitted"
          ? noticeF("Mandamos Novedades del caso a revisión.")
          : pending
            ? noticeF(
                "Falta la confirmación de Meta. No repitas el borrado.",
                true,
              )
            : del
              ? noticeF("Se borró Seguimiento de consulta.")
              : "") +
        '<section class="box">' +
        searchF(
          "Buscar plantilla",
          ["tplNoMatch", "sysNoMatch"].includes(k) ? "Compras" : "",
        ) +
        gridHeadF(
          "Plantilla",
          sys ? "Tipo" : "Modificación",
          "Estado en Meta",
        ) +
        '<div class="flist">' +
        list
          .map(([l, s, id], i) =>
            gridRowF(
              id,
              l,
              sys ? "Español e inglés" : "Utilidad · Español",
              sys ? s : 16 - i + "/12/2026",
              status(sys ? "Aprobada" : s),
              sys ? "LockKeyhole" : "FileText",
            ),
          )
          .join("") +
        '</div><div class="noneF" hidden>' +
        info(
          "Search",
          "Sin coincidencias",
          "Probá con otro nombre.",
          sys ? "system" : "templates",
          "Limpiar",
        ) +
        "</div>" +
        (sys
          ? '<div class="pagerF">' +
            (k === "second" ? "5–6" : "1–4") +
            " de 6 " +
            go(
              k === "second" ? "system" : "second",
              k === "second" ? "Anterior" : "Siguiente",
              "btn",
            ) +
            "</div>"
          : "") +
        "</section>",
      o = "";
    if (newTpl) {
      let vars = n === 26 || k === "corrected";
      body =
        intro(
          k === "copy" || k === "corrected"
            ? "Duplicar plantilla"
            : "Nueva plantilla",
          "Para consultas · Utilidad",
          "FilePlus",
          go("templates", "Volver", "btn"),
        ) +
        grid(
          box(
            "Contenido",
            "Pencil",
            form(
              "Nombre",
              bad
                ? ""
                : k === "copy"
                  ? "Estado del trámite · Copia"
                  : k === "tplDuplicate"
                    ? "Seguimiento de consulta"
                    : "Novedades del caso",
              bad
                ? "Escribí un nombre."
                : k === "tplDuplicate"
                  ? "Ya hay una plantilla con ese nombre."
                  : "",
            ) +
              ww(
                "Texto",
                bad
                  ? ""
                  : vars
                    ? tplText
                    : "Tenemos novedades sobre tu consulta.",
                bad ? warn("Escribí el texto de la plantilla.") : "",
              ) +
              '<div class="insertF">' +
              go("variables", "+ Nombre del contacto", "mini") +
              go("variables", "+ Otro dato", "mini") +
              "</div>" +
              (vars
                ? wrap(
                    form("Dato 1", "Nombre del contacto") +
                      form("Ejemplo 1", "Lucía") +
                      form(
                        "Dato 2",
                        k === "varMissing" ? "" : "Consulta",
                        k === "varMissing" ? "Escribí un nombre." : "",
                      ) +
                      form(
                        "Ejemplo 2",
                        k === "exampleMissing" ? "" : "Actualización de correo",
                        k === "exampleMissing" ? "Ingresá un ejemplo." : "",
                      ),
                  )
                : "") +
              actions("templates", "Mandar a Meta", "submitted"),
          ),
          box(
            "Así llega",
            "Smartphone",
            waPreview(
              vars
                ? example
                : bad
                  ? "…"
                  : "Tenemos novedades sobre tu consulta.",
            ) + msg("Vista previa con datos de ejemplo.", "Eye"),
          ),
        );
      if (k === "tplPreview")
        o = modal(
          "Así llega",
          waPreview(example),
          "variables",
          backbtn("variables"),
        );
      if (k === "needNumber")
        o = modal(
          "Falta conectar un número",
          msg(
            "Para mandar una plantilla a revisión necesitás el número de Plataforma.",
          ),
          "templates",
          actions("templates", "Ir a Número", "emptyNumber"),
        );
    }
    if (k === "view")
      o = modal(
        "Seguimiento de consulta",
        stepF("Utilidad · Español", "Aprobada", "CircleCheck") +
          waPreview(example) +
          go("deleteTemplate", "Borrar plantilla", "mini warn"),
        "templates",
        actions("templates", "Duplicar", "copy"),
      );
    if (k === "submitting" || k === "submitError")
      o = modal(
        "Mandar a Meta",
        k === "submitting"
          ? busyF("Mandando la plantilla")
          : warn("Meta no recibió la plantilla. Probá de nuevo en un rato."),
        "create",
        k === "submitting" ? "" : backbtn("create"),
      );
    if (n === 28 && k !== "corrected")
      o = modal(
        "Meta rechazó la plantilla",
        stepF("Estado del trámite", "Revisada el 14/12/2026", "FileX") +
          strip(
            k === "noReason"
              ? "Meta no informó el motivo."
              : "El texto incluye contenido promocional. Quitalo de la versión de Utilidad.",
            true,
          ) +
          msg("Duplicala y corregí el texto para mandarla de nuevo."),
        "templates",
        actions("templates", "Duplicar", "copy"),
      );
    if (n === 29 && !pending && !del)
      o = modal(
        "¿Borrar la plantilla?",
        stepF("Seguimiento de consulta", "Utilidad · Español", "Trash2") +
          strip("Dejará de estar disponible para responder consultas.", true) +
          (k === "deleteError" ? warn("No se pudo borrar la plantilla.") : ""),
        "templates",
        actions("templates", "Borrar", "pendingDelete", true),
      );
    if (n === 31) {
      let english = k === "english",
        invite = k === "invitation",
        method = k === "noticeView";
      o = modal(
        invite
          ? "Invitación a la organización"
          : method
            ? "Aviso de método de ingreso"
            : "Código de ingreso",
        stepF(
          "Del sistema · Solo lectura",
          invite
            ? "Marketing · Español"
            : method
              ? "Utilidad · Español"
              : "Autenticación",
          "LockKeyhole",
        ) +
          (invite || method
            ? ""
            : tabsF([
                ["systemView", "Español", !english],
                ["english", "Inglés", english],
              ])) +
          waPreview(
            invite
              ? "Lucía te invitó a Grupo Delta. La invitación vence el 20/12/2026."
              : method
                ? "Agregaste un correo de ingreso · l•••@ejemplo.test · 16/12/2026"
                : english
                  ? "Your verification code is ••••••."
                  : "Tu código de verificación es ••••••.",
          ) +
          msg("Ejemplo de contenido · Aprobada en Meta."),
        "system",
        backbtn("system"),
      );
    }
    return [body, o];
  }
  const scenarios = {
    loading: ["Cargando consultas"],
    empty: [
      "Todavía no hay consultas",
      "Las nuevas conversaciones van a aparecer acá.",
    ],
    inErr: [
      "No pudimos cargar Consultas",
      "Revisá la conexión e intentá otra vez.",
      "inbox",
    ],
    noAttend: ["No tenés permiso para atender consultas"],
    lost: ["Perdiste el acceso a Consultas"],
    quota: [
      "Esperá antes de volver a consultar",
      "Podés reintentar en 30 segundos.",
    ],
    gone: ["No encontramos la conversación", "Volvé a Consultas.", "inbox"],
    chatError: [
      "No se pudo cargar la conversación",
      "Conservamos la lista.",
      "take",
    ],
    nLoading: ["Cargando el número"],
    nErr: [
      "No pudimos consultar el número",
      "El canal no se modificó.",
      "number",
    ],
    noManage: ["No tenés acceso a la administración de WhatsApp"],
    nQuota: ["Esperá 30 segundos", "No se guardó el cambio."],
    botLoading: ["Cargando el bot"],
    botError: [
      "No pudimos cargar el bot",
      "La respuesta actual sigue vigente.",
      "bot",
    ],
    botDeny: ["No tenés acceso al bot"],
    teamsEmpty: [
      "Todavía no hay equipos",
      "Podés crear el primero para organizar las consultas.",
      "newTeam",
      "Crear equipo",
    ],
    teamLoading: ["Cargando equipos"],
    teamError: ["No pudimos leer los equipos", "Probá de nuevo.", "teams"],
    teamsDeny: ["No tenés permiso para administrar equipos"],
    tplEmpty: [
      "Todavía no hay plantillas",
      "Creá una plantilla de Utilidad para consultas.",
      "create",
      "Nueva plantilla",
    ],
    tplLoading: ["Cargando plantillas"],
    tplError: [
      "No pudimos consultar las plantillas",
      "Revisá tu conexión.",
      "templates",
    ],
    tplDeny: ["No tenés permiso para ver plantillas"],
    templateQuota: [
      "Esperá antes de mandar otra plantilla",
      "Probá de nuevo en 30 segundos.",
    ],
    sysLoading: ["Cargando plantillas del sistema"],
  };
  function makeF(k, n) {
    let exception = scenarios[k],
      chat = n < 8,
      denied = [
        "noManage",
        "teamsDeny",
        "botDeny",
        "tplDeny",
        "lost",
        "noAttend",
      ].includes(k);
    let [body, overlay = ""] = exception
      ? [
          info(
            denied
              ? "ShieldAlert"
              : exception[0].startsWith("Cargando")
                ? "LoaderCircle"
                : "Info",
            exception[0],
            exception[1] || "",
            exception[2],
            exception[3] || "Reintentar",
          ),
        ]
      : (chat
          ? conversations
          : n < 16
            ? numbersF
            : n < 20
              ? botF
              : n < 24
                ? teamsF
                : templatesF)(k, n);
    let label = chat
        ? "Consultas"
        : n < 16
          ? "Número"
          : n < 20
            ? "Bot"
            : n < 24
              ? "Equipos"
              : "Plantillas",
      back = chat
        ? "inbox"
        : n < 16
          ? "number"
          : n < 20
            ? "bot"
            : n < 24
              ? "teams"
              : "templates";
    let navF = (id, l, i, sel) =>
      go(id, ix(i, 16) + l, "navitem " + (sel ? "navOn" : ""));
    let menu =
      '<aside class="side">' +
      logo +
      '<div class="tenant">Plataforma<small>Administración del servicio</small></div>' +
      navF("@Inicio", "Inicio", "House") +
      (!denied && chat
        ? navF("inbox", "Consultas", "MessagesSquare", true)
        : "") +
      '<div class="fill"></div>' +
      (!denied && !chat
        ? navF("number", "Administración", "ShieldCheck", true)
        : "") +
      operator +
      "</aside>" +
      (!denied && !chat
        ? '<aside class="menu"><strong>Administración</strong>' +
          side("MessageCircle", "WhatsApp", false, true) +
          '<div class="nest">' +
          [
            ["number", "Número", "Phone"],
            ["bot", "Bot", "Bot"],
            ["teams", "Equipos", "Users"],
            ["templates", "Plantillas", "Files"],
          ]
            .map(([id, l, i]) => navF(id, l, i, l === label))
            .join("") +
          "</div></aside>"
        : "");
    let header = head
      .replace(
        "<span>Inicio</span>",
        "<span>Plataforma</span>" +
          ix("ChevronRight", 13) +
          "<span>WhatsApp</span>",
      )
      .replace(account, operator)
      .replaceAll("Módulos", label)
      .replaceAll("Grupo Delta", "Plataforma")
      .replace(
        "<b>Consultas</b><small>Plataforma</small>",
        n < 2 && !denied && !exception
          ? "<b>Consultas</b><small>Plataforma · 3 sin tomar</small>"
          : "<b>Consultas</b><small>Plataforma</small>",
      )
      .replace(
        ix("ChevronLeft", 23),
        ic(
          denied ? "@Inicio" : k === back ? "@Menú de Plataforma" : back,
          "ChevronLeft",
          "Volver",
        ),
      );
    let foot =
      chat && n >= 2 && !exception
        ? ""
        : "<footer>" +
          [
            ["@Inicio", "House", "Inicio"],
            ...(chat && !denied
              ? [["inbox", "MessagesSquare", "Consultas"]]
              : []),
            ["@Menú de Plataforma", "Ellipsis", "Más"],
          ]
            .map(([id, i, l]) =>
              go(
                id,
                ix(i, 19) + l,
                "efoot " + (l === (chat ? "Consultas" : "Más") ? "sel" : ""),
              ),
            )
            .join("") +
          "</footer>";
    return (
      '<div class="app pl vE vF" data-key="' +
      k +
      '">' +
      menu +
      "<main>" +
      header +
      '<div class="flow ' +
      (chat && !exception ? "flowChat" : "") +
      '">' +
      body +
      "</div>" +
      foot +
      "</main>" +
      overlay +
      "</div>"
    );
  }
  for (let [, n, k] of [
    ...stateMeta,
    ...[1, 2, 3, 4, 5].map((j) => ["Consulta", 2, "contact" + j]),
    ["Equipo", 1, "altTeam"],
    ["Operador", 1, "mine"],
    ["Alta", 13, "reMeta"],
    ["Consulta", 10, "payBase"],
  ])
    prototypes[k] = makeF(k, n);

  const states = prototypes,
    meta = stateMeta;
  const $ = (s) => document.querySelector(s),
    $$ = (s) => Array.from(document.querySelectorAll(s));
  let key = "inbox",
    current = 0,
    cache = {},
    last;
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9@]/g, "");

  function show(id) {
    if (!states[id]) return;
    key = id;
    const entry =
      meta.find((x) => x[2] === id) ||
      meta[
        id.startsWith("contact")
          ? 2
          : id === "mine" || id === "altTeam"
            ? 1
            : id === "reMeta"
              ? 13
              : 10
      ];
    current = entry[1];
    [mount].forEach((view) => {
      let m = 0;
      view.innerHTML = states[id];
      const r = view.firstElementChild,
        dialog = r.querySelector(".veil");
      if (dialog)
        for (let child of r.children) if (child !== dialog) child.inert = true;

      if (r.querySelector(".searchF")) search(r);
      if (
        r.querySelector(".entryF") &&
        filterKey &&
        (applied > 0 || current >= 2)
      ) {
        let total = 0;
        for (let [i, b] of [...r.querySelectorAll(".entryF")].entries()) {
          let hide =
            (applied === 1 && !b.textContent.includes("Soporte")) ||
            (applied === 2 && !b.textContent.includes("Altas")) ||
            (current >= 2 &&
              filterKey === "filtered" &&
              !b.textContent.includes("Sin tomar")) ||
            (current >= 2 &&
              filterKey === "mine" &&
              b.textContent.includes("Sin tomar"));
          if (hide) b.remove();
          else total++;
        }
        if (!total) r.querySelector(".noneF").hidden = false;
      }
      if (r.querySelector(".listF") && key === "filter" && applied)
        r.querySelector("select").selectedIndex = applied;
    });
  }
  function search(r) {
    let term = norm(r.querySelector(".searchF input").value),
      rows = [...r.querySelectorAll(".flist>button")];
    for (let row of rows)
      row.hidden = !norm(
        row.textContent + (row.querySelector("[data-num]")?.dataset.num || ""),
      ).includes(term);
    r.querySelector(".noneF").hidden = rows.some((x) => !x.hidden);
  }
  function choose(id) {
    filterKey = "";
    applied = 0;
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

  let filterKey = "",
    draft = "",
    applied = "";
  function move(k, m) {
    show(k);
    let dialog = m.querySelector(".dialog");
    if (dialog) dialog.querySelector("button")?.focus({ preventScroll: true });
  }
  document.addEventListener("input", (e) => {
    let r = e.target.closest(".app");
    if (e.target.closest(".searchF")) search(r);
  });
  document.addEventListener("click", (e) => {
    let b = e.target.closest("button[data-go]");
    if (!b) return;
    let k = b.dataset.go,
      r = b.closest(".app"),
      m = mount;
    if (k === "hide") {
      b.closest(".floating").remove();
      return;
    }
    if (k.startsWith("@"))
      return pop(
        r,
        k.slice(1),
        "Fin de esta demostración. No se abre ningún servicio externo.",
      );
    if (k === "filtered") {
      let [team, status] = r.querySelectorAll("select");
      filterKey =
        status.selectedIndex === 2
          ? "mine"
          : status.selectedIndex === 1
            ? "filtered"
            : team.selectedIndex === 1
              ? "teamFilter"
              : team.selectedIndex === 2
                ? "altTeam"
                : "inbox";
      applied = team.selectedIndex;
      k = filterKey;
    }
    if (k === "inbox" && current >= 2 && current <= 7 && filterKey)
      k = filterKey;
    else if (k === "inbox" && key !== "filter") {
      filterKey = "";
      applied = 0;
    }
    if (k === "filtered" || k === "teamFilter" || k === "mine") filterKey = k;
    if (/^contact/.test(key) && !["inbox", "filter"].includes(k))
      return pop(
        r,
        "Conversación de muestra",
        "Para recorrer la respuesta y la transferencia abrí la consulta de Lucía Fernández.",
      );
    if (k === "sent" || k === "noted") {
      draft = r.querySelector(".sendF input").value.trim();
      if (!draft) k = "blank";
    }
    if (k === "created" || k === "updated") {
      if (!r.querySelector(".dialog input").value.trim()) k = "noName";
      else if (!r.querySelector(".dialog input:checked")) k = "noMembers";
    }
    if (
      k === "submitted" &&
      [...r.querySelectorAll(".field input,.field textarea")].some(
        (x) => !x.value.trim(),
      )
    )
      k = "tplRequired";
    if (k === "paid" && !r.querySelector(".dialog input").value.trim())
      k = "badData";
    if (!states[k])
      return pop(
        r,
        "Acción de referencia",
        "Esta acción está fuera de la muestra.",
      );
    move(k, m);
    if (k === "sent" || k === "noted")
      for (let msg of $$(".threadF .bubbleF:last-child")) {
        if (k === "sent") msg.firstChild.textContent = draft;
        else msg.childNodes[2].textContent = draft;
        msg.closest(".threadF").scrollTop =
          msg.closest(".threadF").scrollHeight;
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
abrirWhatsapp();
