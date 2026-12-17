// Maqueta local V2E. Solo se simulan acciones con datos ficticios.
function abrirInicio() {
  const mount = document.querySelector("#dc-root .viewport");
  if (!mount || mount.dataset.initial.includes("{"))
    return requestAnimationFrame(abrirInicio);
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
    "Users-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-users" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><path d="M16 3.128a4 4 0 0 1 0 7.744"></path><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><circle cx="9" cy="7" r="4"></circle></svg>',
    "KeyRound-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-key-round" aria-hidden="true"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"></path><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"></circle></svg>',
    "Building2-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-building-complex lucide-building-2" aria-hidden="true"><path d="M10 12h4"></path><path d="M10 8h4"></path><path d="M14 21v-3a2 2 0 0 0-4 0v3"></path><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"></path><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"></path></svg>',
    "PanelsTopLeft-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-panels-top-left lucide-layout" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path><path d="M9 21V9"></path></svg>',
    "Globe-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-globe" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>',
    "ClipboardList-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clipboard-list" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="M12 11h4"></path><path d="M12 16h4"></path><path d="M8 11h.01"></path><path d="M8 16h.01"></path></svg>',
    "MessageCircle-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-message-circle" aria-hidden="true"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"></path></svg>',
    "UserRoundMinus-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-round-minus lucide-user-minus-2" aria-hidden="true"><path d="M2 21a8 8 0 0 1 13.292-6"></path><circle cx="10" cy="8" r="5"></circle><path d="M22 19h-6"></path></svg>',
    "ChevronRight-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>',
    "MailWarning-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-mail-warning" aria-hidden="true"><path d="M22 10.5V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h12.5"></path><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path><path d="M20 14v4"></path><path d="M20 22v.01"></path></svg>',
    "ListChecks-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-list-checks" aria-hidden="true"><path d="M13 5h8"></path><path d="M13 12h8"></path><path d="M13 19h8"></path><path d="m3 17 2 2 4-4"></path><path d="m3 7 2 2 4-4"></path></svg>',
    "ArrowUpRight-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-up-right" aria-hidden="true"><path d="M7 7h10v10"></path><path d="M7 17 17 7"></path></svg>',
    "Bot-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bot" aria-hidden="true"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg>',
    "ArrowRight-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>',
    "Sun-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-sun" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>',
    "House-19":
      '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-house lucide-home" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"></path><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>',
    "Bot-19":
      '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bot" aria-hidden="true"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg>',
    "MessagesSquare-19":
      '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-messages-square" aria-hidden="true"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"></path></svg>',
    "Contact-19":
      '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-contact" aria-hidden="true"><path d="M16 2v2"></path><path d="M7 21v-2a2 2 0 012-2h6a2 2 0 012 2v2"></path><path d="M8 2v2"></path><circle cx="12" cy="10" r="3"></circle><rect x="3" y="3" width="18" height="18" rx="2"></rect></svg>',
    "Ellipsis-19":
      '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-ellipsis lucide-more-horizontal" aria-hidden="true"><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle><circle cx="5" cy="12" r="1"></circle></svg>',
    "Mail-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-mail" aria-hidden="true"><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"></path><rect x="2" y="4" width="20" height="16" rx="2"></rect></svg>',
    "Mails-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-mails" aria-hidden="true"><path d="M17 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 1-1.732"></path><path d="m22 5.5-6.419 4.179a2 2 0 0 1-2.162 0L7 5.5"></path><rect x="7" y="3" width="15" height="12" rx="2"></rect></svg>',
    "Clock3-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clock-3" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6h4"></path></svg>',
    "ChevronLeft-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-left" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg>',
    "CreditCard-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-credit-card" aria-hidden="true"><rect width="20" height="14" x="2" y="5" rx="2"></rect><line x1="2" x2="22" y1="10" y2="10"></line><path d="M6 14h2"></path></svg>',
    "Megaphone-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-megaphone" aria-hidden="true"><path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"></path><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"></path><path d="M8 6v8"></path></svg>',
    "MessageCircle-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-message-circle" aria-hidden="true"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"></path></svg>',
    "ClipboardCheck-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clipboard-check" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="m9 14 2 2 4-4"></path></svg>',
    "FileCheck-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-check" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M14 2v5a1 1 0 0 0 1 1h5"></path><path d="m9 15 2 2 4-4"></path></svg>',
    "Files-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-files" aria-hidden="true"><path d="M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"></path><path d="M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z"></path><path d="M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1"></path></svg>',
    "LayoutGrid-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-layout-grid" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="3" rx="1"></rect><rect width="7" height="7" x="14" y="14" rx="1"></rect><rect width="7" height="7" x="3" y="14" rx="1"></rect></svg>',
    "Warehouse-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-warehouse" aria-hidden="true"><path d="M18 21V10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v11"></path><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 1.132-1.803l7.95-3.974a2 2 0 0 1 1.837 0l7.948 3.974A2 2 0 0 1 22 8z"></path><path d="M6 13h12"></path><path d="M6 17h12"></path></svg>',
    "Store-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-store" aria-hidden="true"><path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"></path><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"></path><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"></path></svg>',
    "Building2-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-building-complex lucide-building-2" aria-hidden="true"><path d="M10 12h4"></path><path d="M10 8h4"></path><path d="M14 21v-3a2 2 0 0 0-4 0v3"></path><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"></path><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"></path></svg>',
    "CircleCheck-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-check lucide-check-circle-2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m16 9-5.5 5.5L8 12"></path></svg>',
    "UserRound-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-user-round lucide-user-2" aria-hidden="true"><circle cx="12" cy="8" r="5"></circle><path d="M20 21a8 8 0 0 0-16 0"></path></svg>',
    "ArrowRightLeft-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right-left" aria-hidden="true"><path d="m16 3 4 4-4 4"></path><path d="M20 7H4"></path><path d="m8 21-4-4 4-4"></path><path d="M4 17h16"></path></svg>',
    "LogOut-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-log-out" aria-hidden="true"><path d="m16 17 5-5-5-5"></path><path d="M21 12H9"></path><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path></svg>',
    "CircleUserRound-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-user-round lucide-user-circle-2" aria-hidden="true"><path d="M17.925 20.056a6 6 0 0 0-11.851.001"></path><circle cx="12" cy="11" r="4"></circle><circle cx="12" cy="12" r="10"></circle></svg>',
    "Settings2-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-settings-2" aria-hidden="true"><path d="M14 17H5"></path><path d="M19 7h-9"></path><circle cx="17" cy="17" r="3"></circle><circle cx="7" cy="7" r="3"></circle></svg>',
    "PanelTop-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-panel-top" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path></svg>',
    "ShieldCheck-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    "Building-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-building" aria-hidden="true"><path d="M12 10h.01"></path><path d="M12 14h.01"></path><path d="M12 6h.01"></path><path d="M16 10h.01"></path><path d="M16 14h.01"></path><path d="M16 6h.01"></path><path d="M8 10h.01"></path><path d="M8 14h.01"></path><path d="M8 6h.01"></path><path d="M9 22v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"></path><rect x="4" y="2" width="16" height="20" rx="2"></rect></svg>',
    "X-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-x" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>',
    "Smartphone-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-smartphone" aria-hidden="true"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"></rect><path d="M12 18h.01"></path></svg>',
    "Layers-16":
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-layers lucide-layers-3" aria-hidden="true"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"></path><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"></path><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"></path></svg>',
    "Building2-19":
      '<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-building-complex lucide-building-2" aria-hidden="true"><path d="M10 12h4"></path><path d="M10 8h4"></path><path d="M14 21v-3a2 2 0 0 0-4 0v3"></path><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"></path><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"></path></svg>',
    "RefreshCcw-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-refresh-ccw" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"></path><path d="M16 16h5v5"></path></svg>',
    "CalendarClock-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar-clock" aria-hidden="true"><path d="M16 14v2.2l1.6 1"></path><path d="M16 2v3"></path><path d="M21 7.338V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h2.338"></path><path d="M3 9h5.859"></path><path d="M8 2v3"></path><circle cx="16" cy="16" r="6"></circle></svg>',
    "Files-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-files" aria-hidden="true"><path d="M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"></path><path d="M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z"></path><path d="M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1"></path></svg>',
    "Activity-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-activity" aria-hidden="true"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"></path></svg>',
    "ShieldAlert-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-alert" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="M12 8v4"></path><path d="M12 16h.01"></path></svg>',
    "FileQuestion-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-file-question-mark lucide-file-question" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"></path><path d="M12 17h.01"></path><path d="M9.1 9a3 3 0 0 1 5.82 1c0 2-3 3-3 3"></path></svg>',
    "TriangleAlert-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-triangle-alert lucide-alert-triangle" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>',
    "CircleCheck-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-check lucide-check-circle-2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m16 9-5.5 5.5L8 12"></path></svg>',
    "Info-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
    "Search-17":
      '<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>',
    "Search-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-search" aria-hidden="true"><path d="m21 21-4.34-4.34"></path><circle cx="11" cy="11" r="8"></circle></svg>',
    "Settings2-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-settings-2" aria-hidden="true"><path d="M14 17H5"></path><path d="M19 7h-9"></path><circle cx="17" cy="17" r="3"></circle><circle cx="7" cy="7" r="3"></circle></svg>',
    "Play-15":
      '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-play" aria-hidden="true"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"></path></svg>',
    "Activity-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-activity" aria-hidden="true"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"></path></svg>',
    "Clock3-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clock-3" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6h4"></path></svg>',
    "ClipboardList-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-clipboard-list" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="M12 11h4"></path><path d="M12 16h4"></path><path d="M8 11h.01"></path><path d="M8 16h.01"></path></svg>',
    "History-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-rotate-ccw-clock lucide-history" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M12 7v5l4 2"></path></svg>',
    "CircleAlert-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-alert lucide-alert-circle" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" x2="12" y1="8" y2="12"></line><line x1="12" x2="12.01" y1="16" y2="16"></line></svg>',
    "Loader-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-loader" aria-hidden="true"><path d="M12 2v4"></path><path d="m16.2 7.8 2.9-2.9"></path><path d="M18 12h4"></path><path d="m16.2 16.2 2.9 2.9"></path><path d="M12 18v4"></path><path d="m4.9 19.1 2.9-2.9"></path><path d="M2 12h4"></path><path d="m4.9 4.9 2.9 2.9"></path></svg>',
    "CloudOff-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-cloud-off" aria-hidden="true"><path d="M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057"></path><path d="M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78"></path><path d="m2 2 20 20"></path></svg>',
    "ListChecks-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-list-checks" aria-hidden="true"><path d="M13 5h8"></path><path d="M13 12h8"></path><path d="M13 19h8"></path><path d="m3 17 2 2 4-4"></path><path d="m3 7 2 2 4-4"></path></svg>',
    "Lock-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lock" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',
    "Bot-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bot" aria-hidden="true"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg>',
    "MessagesSquare-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-messages-square" aria-hidden="true"><path d="M16 10a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 14.286V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path><path d="M20 9a2 2 0 0 1 2 2v10.286a.71.71 0 0 1-1.212.502l-2.202-2.202A2 2 0 0 0 17.172 19H10a2 2 0 0 1-2-2v-1"></path></svg>',
    "ShieldCheck-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-check" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',
    "House-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-house lucide-home" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"></path><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>',
    "House-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-house lucide-home" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"></path><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>',
    "Filter-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-funnel lucide-filter" aria-hidden="true"><path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"></path></svg>',
    "Settings-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-settings" aria-hidden="true"><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"></path><circle cx="12" cy="12" r="3"></circle></svg>',
    "LockKeyhole-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-lock-keyhole" aria-hidden="true"><circle cx="12" cy="16" r="1"></circle><rect x="3" y="10" width="18" height="12" rx="2"></rect><path d="M7 10V7a5 5 0 0 1 10 0v3"></path></svg>',
    "Puzzle-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-puzzle" aria-hidden="true"><path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z"></path></svg>',
    "Link2Off-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-link-2-off" aria-hidden="true"><path d="M9 17H7A5 5 0 0 1 7 7"></path><path d="M15 7h2a5 5 0 0 1 4 8"></path><line x1="8" x2="12" y1="12" y2="12"></line><line x1="2" x2="22" y1="2" y2="22"></line></svg>',
    "Timer-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-timer" aria-hidden="true"><line x1="10" x2="14" y1="2" y2="2"></line><line x1="12" x2="15" y1="14" y2="11"></line><circle cx="12" cy="14" r="8"></circle></svg>',
    "CalendarOff-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar-off" aria-hidden="true"><path d="M16 2v3"></path><path d="m2 2 20 20"></path><path d="M21 9h-5.5"></path><path d="M3 9h6"></path><path d="M3.586 3.586A2 2 0 003 5v14a2 2 0 002 2h14a2 2 0 001.414-.586"></path><path d="M8.656 3H19a2 2 0 012 2v10.344"></path></svg>',
    "CalendarDays-18":
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar-days" aria-hidden="true"><path d="M8 2v3"></path><path d="M16 2v3"></path><rect x="3" y="3" width="18" height="18" rx="2"></rect><path d="M3 9h18"></path><path d="M8 13h.01"></path><path d="M12 13h.01"></path><path d="M16 13h.01"></path><path d="M8 17h.01"></path><path d="M12 17h.01"></path><path d="M16 17h.01"></path></svg>',
    "History-23":
      '<svg xmlns="http://www.w3.org/2000/svg" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-rotate-ccw-clock lucide-history" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path><path d="M12 7v5l4 2"></path></svg>',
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
        "Inicio de Organización",
        "org",
        "Contrastá los totales de escritorio con los pendientes en los atajos del celular. La página despublicada va primero.",
        0,
      ],
      [
        "Para resolver",
        "pending",
        "Doce invitaciones vencidas. Se anticipan diez y el enlace conserva el filtro de vencidas en Usuarios.",
        1,
      ],
      [
        "Pendientes de módulos",
        "modules",
        "Revisá avisos de WhatsApp y aprobaciones de Formularios. Cada destino exige módulo y permiso vigentes.",
        2,
      ],
      [
        "Tus empresas",
        "member",
        "Sin permiso asignado de Organización, cada empresa muestra su alcance. En Sur no se permite contar miembros.",
        3,
      ],
      [
        "Administrar una empresa",
        "manager",
        "La invitación vencida se resuelve en Norte. La otra empresa conserva el acceso limitado.",
        4,
      ],
      [
        "Administración y Más",
        "more",
        "Compará el menú lateral con Más en el celular. Los destinos llevan a los circuitos ya aprobados.",
        0,
      ],
      [
        "Cambiar de acceso",
        "switcher",
        "Elegí un contexto. No se combinan los datos de Organización con los personales.",
        3,
      ],
      [
        "Inicio con Asistente",
        "assistant",
        "El escritorio combina Inicio y Asistente cuando está habilitado. En celular se mantiene el inicio clásico con acceso separado.",
        5,
      ],
      [
        "Inicio de Plataforma",
        "platform",
        "Dos fuentes de trabajo independientes para un operador exclusivo. En celular también se accede a ellas desde Inicio.",
        6,
      ],
      [
        "Organizaciones pendientes",
        "tenants",
        "Diferenciá el enlace a una ficha del listado filtrado por estado de aprobación.",
        7,
      ],
      [
        "Recuperaciones pendientes",
        "recoveries",
        "Abrí los pedidos en V2E. No hay aprobación directa desde Inicio ni datos de los métodos de acceso.",
        6,
      ],
      [
        "Administración de Plataforma",
        "pmore",
        "Recorré Gestión y Administración. El operador tiene permisos individuales y no cambia a un perfil personal.",
        7,
      ],
      [
        "Acceso restringido",
        "denied",
        "Acceso denegado sin revelar datos del destino. La salida vuelve a una sección disponible.",
        8,
      ],
      [
        "Página no encontrada",
        "missing",
        "Un recurso ajeno y uno inexistente tienen la misma respuesta visual. Sin pista del propietario.",
        9,
      ],
      [
        "Cambio simultáneo",
        "conflict",
        "Conservá el borrador y revisá la versión actual antes de volver a editar. Sin sobreescritura automática.",
        10,
      ],
      [
        "Interrupciones y avisos",
        "offline",
        "Comprobá la salida al perder conexión. Diferenciá problemas de lectura y escrituras sin respuesta.",
        11,
      ],
      [
        "Tareas configurables",
        "jobs",
        "En Configuración de Plataforma se muestran solo las tareas registradas. El panel técnico sigue siendo de consulta.",
        12,
      ],
      [
        "Programación automática",
        "auto",
        "Revisá frecuencia, zona, última y próxima ejecución. Guardar la política no ejecuta la tarea.",
        13,
      ],
      [
        "Ejecución manual",
        "manual",
        "El modo manual no tiene próximo turno. Ejecutar ahora tiene su propio permiso y confirmación.",
        14,
      ],
      [
        "Tarea desactivada",
        "off",
        "Sin próximos turnos ni disparos manuales. Solo es posible en tareas que admiten este modo.",
        15,
      ],
      [
        "Confirmar ejecución",
        "execute",
        "Revisá tarea, solicitante y motivo antes de aceptar. La programación se conserva.",
        16,
      ],
      [
        "Solicitud aceptada",
        "accepted",
        "La ejecución 481 ya tiene identificador. Aceptada no equivale a completada.",
        17,
      ],
      [
        "Historial de ejecuciones",
        "history",
        "Seguí la ejecución 481 por origen, estado y hora. Compará detalle, paginación y primera ejecución.",
        18,
      ],
      [
        "Resultado incierto",
        "uncertain",
        "Consultá el estado de la misma ejecución antes de cualquier nueva acción. Sin repetir el efecto.",
        19,
      ],
    ],
    alt = [
      [
        "Al día",
        0,
        "clean",
        "Sin tareas pendientes. Las áreas permitidas se siguen mostrando.",
      ],
      [
        "Cargando el inicio",
        0,
        "homeLoading",
        "La carga no anticipa cifras, fichas ni enlaces hasta resolver el acceso.",
      ],
      [
        "Falló la lectura",
        0,
        "homeErr",
        "El reintento vuelve a leer Inicio. No se descarta ningún pendiente.",
      ],
      [
        "Solo consulta de usuarios",
        0,
        "limited",
        "La única tarjeta disponible es Usuarios. No hay acciones para invitar o administrar.",
      ],
      [
        "Sin módulos opcionales",
        0,
        "noMod",
        "El núcleo funciona sin los accesos a módulos opcionales.",
      ],
      [
        "Solo vencidas",
        1,
        "late",
        "Abrir Usuarios con el filtro de invitaciones vencidas.",
      ],
      [
        "Dos grupos con fechas",
        1,
        "two",
        "La baja del día 10 va antes de la invitación del día 12.",
      ],
      [
        "Sin fecha al final",
        1,
        "nodate",
        "La verificación sin fecha queda detrás de los pendientes fechados.",
      ],
      [
        "Se revocó el permiso",
        1,
        "lost",
        "Al releer permisos ya no debe aparecer el grupo retirado ni su contador.",
      ],
      [
        "Página en borrador",
        1,
        "draft",
        "El borrador admite continuar la edición. No tiene la urgencia de una despublicación.",
      ],
      [
        "Solo WhatsApp",
        2,
        "wa",
        "Solo aparecen los aportes autorizados de WhatsApp.",
      ],
      [
        "Solo Formularios",
        2,
        "forms",
        "Las aprobaciones se resuelven en Formularios dentro de la empresa correspondiente.",
      ],
      [
        "Falta el medio de pago",
        2,
        "noPay",
        "El aviso lleva a Números. Nunca se ingresan datos de pago en Inicio.",
      ],
      [
        "Difusión pendiente",
        2,
        "diff",
        "El vínculo lleva al circuito de Difusiones, sin enviar mensajes.",
      ],
      [
        "Sin empresas disponibles",
        3,
        "none",
        "Sin empresas visibles, no revelar otros nombres ni totales.",
      ],
      [
        "Permiso proyectado",
        3,
        "project",
        "El permiso proyectado no convierte a un miembro en administrador de Organización.",
      ],
      [
        "Nombre largo",
        3,
        "long",
        "Verificá el salto de línea del nombre de Norte en 320 px.",
      ],
      [
        "Sin permiso de miembros",
        3,
        "noCount",
        "Mostrar los roles sin dar a entender que hay cero miembros.",
      ],
      [
        "Norte y su equipo",
        4,
        "company",
        "Solo el equipo de Norte tiene gestión autorizada.",
      ],
      [
        "Invitación en Norte",
        4,
        "invite",
        "La invitación identifica empresa y persona. Continuar en Miembros de Norte.",
      ],
      [
        "Acceso retirado",
        4,
        "removed",
        "Ocultar el contenido al perder el acceso y volver a consultar.",
      ],
      [
        "Otra empresa",
        4,
        "south",
        "El acceso de ventas en Sur no permite gestionar su equipo.",
      ],
      [
        "Menú reducido",
        5,
        "reduced",
        "El menú se limita a consultas de usuarios y la cuenta propia.",
      ],
      [
        "Cuenta de Organización",
        5,
        "profile",
        "Confirmá identidad y acceso activo antes de cambiar de perfil.",
      ],
      [
        "Cerrar sesión",
        5,
        "logout",
        "La confirmación es ilustrativa. No se cierra tu sesión real.",
      ],
      [
        "Menú sin módulos",
        5,
        "without",
        "Comprobá que no aparezcan grupos vacíos ni atajos a módulos deshabilitados.",
      ],
      [
        "Acceso personal",
        6,
        "person",
        "Eliminar el contexto de empresa y conservar la posibilidad de volver.",
      ],
      [
        "Otra organización",
        6,
        "other",
        "Al cambiar la organización deben desaparecer los pendientes del contexto anterior.",
      ],
      [
        "Cambio cancelado",
        6,
        "cancelled",
        "La salida mantiene el contexto actual.",
      ],
      [
        "Organización no disponible",
        6,
        "revoked",
        "No reutilizar los datos previos cuando el perfil elegido ya no está disponible.",
      ],
      [
        "Sin Asistente",
        7,
        "absent",
        "Sin el módulo sigue disponible Inicio. No aparece una conversación vacía.",
      ],
      [
        "Abrir el Asistente",
        7,
        "chat",
        "Respuesta de ejemplo sobre pendientes propios, sin ejecutar acciones ni usar un proveedor.",
      ],
      [
        "Asistente no disponible",
        7,
        "chatErr",
        "El fallo del complemento no debe bloquear el resto del inicio.",
      ],
      [
        "Sin pendientes",
        8,
        "plClean",
        "Las dos fuentes se consultaron correctamente y no devolvieron pendientes.",
      ],
      [
        "Sin permisos para las fuentes",
        8,
        "plNone",
        "Sin acceso a las dos fuentes no debe deducirse que no hay trabajo.",
      ],
      [
        "Referencia móvil vigente",
        8,
        "plPhone",
        "En teléfono revisá el encabezado del fallback actual. El escritorio ilustra el caso sin módulo.",
      ],
      [
        "Cargando Plataforma",
        8,
        "plLoad",
        "No anticipar cifras ni mostrar una lista vacía durante la consulta.",
      ],
      [
        "Solo organizaciones",
        9,
        "onlyT",
        "Excluir recuperaciones, sus enlaces y su conteo.",
      ],
      [
        "Ficha de organización",
        9,
        "detail",
        "El operador abre la ficha de Plataforma. No ingresa como miembro.",
      ],
      [
        "Listado filtrado",
        9,
        "filter",
        "La lista mantiene el filtro de altas por aprobar.",
      ],
      [
        "Falló Organizaciones",
        9,
        "terr",
        "El error de organizaciones permite consultar la otra fuente.",
      ],
      [
        "Solo recuperaciones",
        10,
        "onlyR",
        "No mostrar nombres ni cantidades de organizaciones.",
      ],
      [
        "Pendientes de revisión",
        10,
        "rfilter",
        "Continuar en el listado de V2E con estado pendiente.",
      ],
      [
        "Falló Recuperaciones",
        10,
        "rerr",
        "Las organizaciones disponibles siguen visibles durante el error.",
      ],
      [
        "Operador limitado",
        11,
        "plLimited",
        "Solo consulta de Cuentas. Sin selector de acceso personal ni administración de tareas.",
      ],
      [
        "Panel técnico",
        11,
        "tech",
        "La salud del servicio es de consulta. Configurar se hace en otra superficie.",
      ],
      [
        "Cuenta de operador",
        11,
        "pprofile",
        "La cuenta corresponde exclusivamente a Plataforma.",
      ],
      [
        "Salir de Plataforma",
        11,
        "plExit",
        "No hay cambio a una organización al salir.",
      ],
      [
        "Acceso denegado en un panel",
        12,
        "sub",
        "Mantener el contexto del padre y retirar el contenido restringido.",
      ],
      ["Perdió edición", 12, "write", "Dejar los datos legibles sin guardado."],
      [
        "Perdió lectura",
        12,
        "read",
        "Retirar datos, formulario y acciones del recurso.",
      ],
      [
        "Módulo no disponible",
        12,
        "disabled",
        "Revisar el regreso a las demás áreas sin reactivar el módulo.",
      ],
      [
        "Volver al listado",
        13,
        "parent",
        "El regreso a Empresas no abre una ficha desconocida.",
      ],
      [
        "Enlace vencido",
        13,
        "broken",
        "El enlace no da pistas sobre la existencia de cuentas ni expone secretos.",
      ],
      [
        "Error del servicio",
        13,
        "server",
        "Distinguir indisponibilidad del servicio de una denegación.",
      ],
      [
        "Revisar versiones",
        14,
        "review",
        "Separar el borrador de la versión vigente.",
      ],
      [
        "Conservar edición",
        14,
        "keep",
        "No aplicar cambios al cerrar la comparación.",
      ],
      [
        "Descartar cambios",
        14,
        "leave",
        "Solo descartar la edición después de una confirmación explícita.",
      ],
      [
        "Guardado confirmado",
        14,
        "saved",
        "Mostrar éxito únicamente tras confirmación positiva.",
      ],
      [
        "Límite de solicitudes",
        15,
        "quota",
        "Respetar el tiempo de espera antes de reintentar.",
      ],
      [
        "Reconexión",
        15,
        "online",
        "Revisar los datos antes de guardar. No repetir automáticamente la escritura.",
      ],
      [
        "Guardado sin respuesta",
        15,
        "unknown",
        "Consultar el estado antes de decidir si corresponde reintentar.",
      ],
      [
        "Campo inválido",
        15,
        "validation",
        "Señalar el problema junto al campo y conservar los otros datos.",
      ],
      [
        "Guardando",
        15,
        "wait",
        "No habilitar un segundo envío mientras se procesa el primero.",
      ],
      [
        "Solo consulta",
        16,
        "jRead",
        "Consultar la política sin controles de edición o disparo.",
      ],
      [
        "Sin tareas configurables",
        16,
        "jEmpty",
        "Distinguir registro sin tareas configurables de búsqueda sin coincidencias.",
      ],
      ["Sin resultados", 16, "jNone", "Limpiar la búsqueda recupera la lista."],
      [
        "Datos largos",
        16,
        "jLong",
        "Verificá el título largo y la legibilidad del estado en celular.",
      ],
      [
        "Cargando tareas",
        16,
        "jLoad",
        "No anticipar una política vacía mientras se leen los datos.",
      ],
      [
        "Error recuperable",
        16,
        "jErr",
        "El error de consulta no cambia la política.",
      ],
      ["Sin permiso", 16, "jDeny", "No mostrar nombres de tareas sin permiso."],
      [
        "Límite de solicitudes",
        16,
        "jQuota",
        "No ofrecer un reintento inmediato durante la espera.",
      ],
      [
        "Frecuencia no permitida",
        17,
        "freq",
        "No se guarda una frecuencia que la tarea no admite.",
      ],
      [
        "Hora repetida",
        17,
        "repeat",
        "La hora repetida de Madrid produce un solo turno.",
      ],
      [
        "Hora inexistente",
        17,
        "gap",
        "Si las 02:30 no existen, tomar el primer instante válido posterior.",
      ],
      [
        "Horario diario",
        17,
        "daily",
        "La hora se interpreta en la zona seleccionada.",
      ],
      [
        "Permiso de administración",
        17,
        "edit",
        "Se puede programar sin permiso de ejecución.",
      ],
      [
        "Solo lectura",
        17,
        "readonly",
        "Se muestra la política sin editar ni solicitar ejecuciones.",
      ],
      [
        "Conflicto de versiones",
        17,
        "jConflict",
        "Un conflicto mantiene el borrador y obliga a revisar la versión vigente.",
      ],
      [
        "Revisar política",
        17,
        "jReview",
        "La programación propuesta y la efectiva se muestran separadas.",
      ],
      [
        "Política guardada",
        17,
        "jSaved",
        "El cambio actualiza el próximo vencimiento y no crea una ejecución.",
      ],
      [
        "Permiso de ejecución",
        18,
        "run",
        "Se puede solicitar una ejecución sin modificar la programación.",
      ],
      [
        "Motivo obligatorio",
        18,
        "reason",
        "No se guarda el cambio de modo sin explicar la causa.",
      ],
      ["Manual guardado", 18, "manualSaved", "Ya no hay turno automático."],
      [
        "Guardando política",
        18,
        "jBusy",
        "Bloquear una segunda confirmación durante el guardado.",
      ],
      [
        "Desactivación guardada",
        19,
        "offSaved",
        "Sin próximos turnos ni intervención manual. Lo ya aceptado continúa.",
      ],
      [
        "Tarea obligatoria",
        19,
        "protected",
        "Las obligaciones del sistema no se pueden desactivar.",
      ],
      [
        "Volver a automático",
        19,
        "restore",
        "Volver a programar requiere revisar la frecuencia permitida.",
      ],
      ["Sin motivo", 20, "runReason", "No enviar la solicitud sin motivo."],
      [
        "Enviando solicitud",
        20,
        "launch",
        "Evitar el doble envío incluso con pulsaciones consecutivas.",
      ],
      [
        "Sin ejecutar",
        20,
        "cancel",
        "Cancelar no genera identificador de ejecución.",
      ],
      [
        "Política desactualizada",
        20,
        "invalid",
        "Releer la política antes de autorizar otro disparo.",
      ],
      [
        "En curso",
        21,
        "running",
        "Conservar el mismo identificador hasta conocer el resultado.",
      ],
      [
        "Turno coincidente",
        21,
        "same",
        "Si el turno automático ya tomó el trabajo, reutilizar su ejecución.",
      ],
      [
        "Ejecución completada",
        21,
        "done",
        "La consulta confirma el fin del trabajo.",
      ],
      [
        "Ejecución fallida",
        21,
        "failed",
        "No confundir un fallo confirmado con un resultado desconocido.",
      ],
      [
        "Sin ejecuciones",
        22,
        "noHistory",
        "El historial vacío no representa una falla de lectura.",
      ],
      [
        "Página anterior",
        22,
        "nextPage",
        "Mantener orden por fecha e identificador al cambiar de página.",
      ],
      [
        "Detalle del turno",
        22,
        "log",
        "Revisar origen, hora, estado y motivo seguro de la ejecución 481.",
      ],
      [
        "Historial no disponible",
        22,
        "histErr",
        "Reintentar solo la lectura del historial.",
      ],
      [
        "Consultando estado",
        23,
        "checking",
        "Se consulta la referencia original sin solicitar un trabajo nuevo.",
      ],
      [
        "Solicitud sin respuesta",
        23,
        "unanswered",
        "Si la aceptación no llegó, recuperar la solicitud antes de volver a actuar.",
      ],
      [
        "Resultado recuperado",
        23,
        "resolved",
        "El resultado recuperado coincide con la ejecución 481 del historial.",
      ],
      [
        "Error al consultar",
        23,
        "checkErr",
        "Un error de consulta no habilita una repetición.",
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
  const general = {
    homeLoading: [
      "Loader",
      "Cargando tu inicio…",
      "Estamos consultando tus áreas.",
    ],
    homeErr: [
      "CloudOff",
      "No pudimos cargar tu inicio",
      "Revisá la conexión e intentá otra vez.",
      "org",
    ],
    none: [
      "Building2",
      "Todavía no tenés empresas",
      "Si necesitás acceso, hablá con quien administra tu organización.",
    ],
    removed: [
      "Lock",
      "Tu acceso cambió",
      "Volvé a consultar las empresas disponibles.",
      "member",
      "Ver mis empresas",
    ],
    revoked: [
      "Lock",
      "Ese acceso ya no está disponible",
      "Elegí otro perfil para continuar.",
      "switcher",
      "Elegir acceso",
    ],
    person: [
      "UserRound",
      "Lucía Fernández",
      "Estás en tu espacio personal.",
      "switcher",
      "Cambiar de acceso",
    ],
    other: [
      "Building",
      "Estudio Sur",
      "Ahora estás en otra organización.",
      "switcher",
      "Cambiar de acceso",
    ],
    plLoad: [
      "Loader",
      "Cargando pendientes…",
      "Estamos consultando las áreas disponibles.",
    ],
    plNone: [
      "ShieldCheck",
      "Inicio de Plataforma",
      "Entrá a las secciones disponibles desde tu menú.",
      "plLimited",
      "Ver menú",
    ],
    denied: [
      "ShieldAlert",
      "No tenés permiso para entrar",
      "Si necesitás acceso, hablá con quien administra la organización.",
      "org",
      "Volver al inicio",
    ],
    read: [
      "LockKeyhole",
      "Tu acceso cambió",
      "Ya no podés ver esta página.",
      "org",
      "Volver al inicio",
    ],
    missing: [
      "FileQuestion",
      "No encontramos la página",
      "Revisá la dirección o volvé al inicio.",
      "org",
      "Volver al inicio",
    ],
    broken: [
      "Link2Off",
      "Este enlace ya no está vigente",
      "Pedí un enlace nuevo o volvé al inicio.",
      "org",
      "Volver al inicio",
    ],
    disabled: [
      "Puzzle",
      "Este módulo no está disponible",
      "Podés seguir trabajando en las demás áreas.",
      "without",
      "Ver áreas",
    ],
    server: [
      "CloudOff",
      "No pudimos abrir la página",
      "Volvé a intentarlo en unos minutos.",
      "org",
    ],
    quota: [
      "Timer",
      "Hiciste varias solicitudes seguidas",
      "Esperá 30 segundos antes de intentar de nuevo.",
      "org",
      "Volver al inicio",
    ],
    jDeny: [
      "ShieldAlert",
      "No tenés acceso a Tareas",
      "Volvé a las secciones disponibles.",
      "plLimited",
      "Ver menú",
    ],
    jQuota: [
      "Clock3",
      "Esperá para volver a consultar",
      "Podés intentarlo de nuevo en 30 segundos.",
      "pmore",
      "Volver",
    ],
    jLoad: [
      "Loader",
      "Cargando tareas…",
      "Consultando el registro de Plataforma.",
    ],
    jErr: [
      "CloudOff",
      "No pudimos cargar las tareas",
      "La programación sigue vigente.",
      "jobs",
    ],
    jEmpty: [
      "CalendarOff",
      "No hay tareas configurables",
      "Solo aparecen las tareas habilitadas para esta sección.",
      "pmore",
      "Volver",
    ],
    protected: [
      "ShieldCheck",
      "Esta tarea es obligatoria",
      "La política de seguridad no se puede desactivar. El panel técnico permite consultar su estado.",
      "tech",
      "Ver estado",
    ],
    tech: [
      "Activity",
      "Estado del servicio",
      "Procesos disponibles · Última consulta a las 10:45. Solo lectura.",
      "pmore",
      "Volver a Administración",
    ],
  };
  function organization(k, n) {
    let restrict = ["limited", "reduced"].includes(k),
      mods = !["without", "absent", "noMod", "limited", "reduced"].includes(k);
    let tile = (ic, l, d, m, id) =>
      go(
        id,
        ghost(ic) +
          "<span>" +
          l +
          "</span>" +
          only("<b>" + d + "</b>", m ? statusE(m, "gold") : ""),
        "tileE",
      );
    let overdue = k === "pending",
      clear = ["clean", "limited", "lost"].includes(k),
      many = k === "two" || k === "nodate",
      app = k === "modules" || n === 2;
    let area =
      tile(
        "Users",
        "Usuarios",
        "28",
        clear ? "" : overdue ? "12" : "2",
        "@Usuarios",
      ) +
      (restrict
        ? ""
        : tile("KeyRound", "Roles", "6", "", "@Roles") +
          tile("Building2", "Empresas", "3", "", "@Empresas") +
          tile(
            "PanelsTopLeft",
            "Página pública",
            k === "draft" ? "Borrador" : clear ? "Publicada" : "Despublicada",
            clear ? "" : "1",
            "@Página pública",
          ) +
          tile(
            "Globe",
            "Dominio",
            clear ? "Verificado" : "Sin verificar",
            clear ? "" : "1",
            "@Dominios",
          ) +
          tile("ClipboardList", "Auditoría", "15 dic", "", "@Auditoría") +
          (mods
            ? tile("MessageCircle", "WhatsApp", "3 números", "", "modules")
            : ""));
    let user = card(
      "@Usuarios · baja solicitada",
      "UserRoundMinus",
      "Revisar la baja de Tomás Ruiz",
      "Usuarios · 10 dic",
    );
    let expired = card(
      "@Usuarios · invitaciones vencidas",
      "MailWarning",
      "Revisar invitación vencida",
      "Ana Torres · 12 dic",
    );
    let domain = card(
      "@Verificación de dominio",
      "Globe",
      "Verificar el dominio",
      "grupo-delta.example · Sin fecha",
    );
    let page = card(
      "@Página pública",
      "PanelsTopLeft",
      k === "draft" ? "Terminar el borrador" : "Revisar la página despublicada",
      "Página pública" + (k === "draft" ? "" : " · 15 dic"),
      k === "draft" ? "" : statusE("Urgente", "red"),
    );
    let pend = clear
      ? empty()
      : group(
          "Para resolver",
          "ListChecks",
          k === "draft"
            ? page
            : many
              ? user + expired + (k === "nodate" ? domain : "")
              : k === "late"
                ? expired
                : page + user + expired + domain,
        );
    let assist = group(
      "Asistente",
      "Bot",
      k === "chatErr"
        ? fail("No pudimos abrir el Asistente.", "assistant")
        : '<div class="askE"><strong>¿En qué te ayudo, Lucía?</strong><p>Consultá lo que tenés pendiente en Grupo Delta.</p>' +
            go(
              "chat",
              "¿Qué necesito resolver hoy? " + ix("ArrowUpRight", 15),
              "btn",
            ) +
            "</div>",
    );
    if (k === "chat")
      return [
        intro("Asistente", "Grupo Delta · Conversación de ejemplo", "Bot") +
          box(
            "¿Qué necesito resolver hoy?",
            "MessagesSquare",
            "<p>Revisá primero la página despublicada. También hay una baja, una invitación vencida y un dominio sin verificar.</p>" +
              go("org", "Ver pendientes", "mini"),
          ),
      ];
    if (n === 0 || n === 7) {
      let lead = intro(
        "Buen día, Lucía",
        clear
          ? "Grupo Delta · Sin pendientes"
          : "Grupo Delta · Miércoles 16 de diciembre",
        "Sun",
        go(
          restrict ? "reduced" : mods ? "more" : "without",
          "Ver menú " + ix("ArrowRight", 15),
          "btn",
        ),
      );
      let areas = '<div class="areasE">' + area + "</div>";
      return [
        lead +
          (k === "lost" ? strip("Actualizamos tus permisos.") : "") +
          areas +
          (n === 7 && mods ? only(grid(pend, assist), pend) : pend),
      ];
    }
    if (n === 1) {
      if (overdue) {
        let rows = [
          "Ana Torres",
          "Bruno Paz",
          "Clara Ríos",
          "Dante Álvarez",
          "Eva Soto",
          "Felipe León",
          "Gala Blanco",
          "Hugo Romero",
          "Inés Lara",
          "José Frías",
        ]
          .map((name, j) =>
            card(
              "@Usuarios · invitaciones vencidas",
              "Mail",
              name,
              "Venció el " + (j + 1) + " de diciembre",
            ),
          )
          .join("");
        return [
          intro(
            "Para resolver",
            "12 invitaciones vencidas · Se muestran las 10 más antiguas",
            "Mails",
          ) +
            group(
              "Invitaciones vencidas",
              "Clock3",
              rows,
              go("@Usuarios · invitaciones vencidas", "Ver las 12", "mini"),
            ),
        ];
      }
      return [
        intro(
          "Para resolver",
          "Grupo Delta · Pendientes de tu organización",
          "ListChecks",
        ) + pend,
      ];
    }
    if (app) {
      let wa = group(
        "WhatsApp",
        "MessageCircle",
        (k === "diff"
          ? ""
          : card(
              "@WhatsApp · Números",
              "CreditCard",
              "Agregar medio de pago",
              "Ventas · Meta",
              statusE("Urgente", "red"),
            )) +
          (k === "noPay"
            ? ""
            : card(
                "@WhatsApp · Difusiones",
                "Megaphone",
                "Revisar la difusión",
                "Novedades de diciembre · 12 dic",
              )),
      );
      let forms = group(
        "Formularios",
        "Files",
        card(
          "@Formularios · Aprobaciones",
          "ClipboardCheck",
          "Aprobar la solicitud de compra",
          "Norte · 13 dic",
        ) +
          card(
            "@Formularios · Aprobaciones",
            "FileCheck",
            "Revisar la rendición",
            "Norte · 14 dic",
          ),
      );
      return [
        intro(
          "Pendientes de módulos",
          "Grupo Delta · Acciones disponibles para vos",
          "LayoutGrid",
        ) + (k === "forms" ? forms : k === "modules" ? grid(wa, forms) : wa),
      ];
    }
    if (n === 3 || n === 4) {
      let admin = n === 4,
        co = group(
          "Tus empresas",
          "Building2",
          card(
            admin ? "company" : "@Empresa Norte",
            "Warehouse",
            k === "long"
              ? "Servicios Industriales y Logística Integral del Norte"
              : "Norte",
            admin
              ? "Administración · 8 miembros"
              : k === "noCount"
                ? "Compras"
                : "Compras · 8 miembros",
          ) + card("south", "Store", "Sur", "Ventas"),
        );
      let tasks = group(
        "Para resolver",
        "ListChecks",
        card(
          "invite",
          "MailWarning",
          "Invitación vencida",
          "Norte · Ana Torres · 12 dic",
        ),
      );
      if (k === "south")
        return [
          intro("Sur", "Grupo Delta · Ventas", "Store") +
            info(
              "Lock",
              "Acceso de ventas",
              "No tenés acceso al equipo de esta empresa.",
              "member",
              "Volver a tus empresas",
            ),
        ];
      if (k === "company" || k === "invite")
        return [
          intro("Norte", "Grupo Delta · Administración", "Warehouse") + tasks,
          k === "invite"
            ? modal(
                "Invitación vencida",
                facts([
                  ["Empresa", "Norte"],
                  ["Invitada", "Ana Torres"],
                  ["Venció", "12 dic"],
                ]) + msg("Revisá el envío en Miembros de Norte."),
                "company",
                actions("company", "Ver miembros", "@Miembros de Norte"),
              )
            : "",
        ];
      return [
        intro(
          "Buen día, Lucía",
          "Grupo Delta · Tus accesos por empresa",
          "Building2",
        ) + (admin ? grid(co, tasks) : co + empty()),
      ];
    }
    return menus(k, n, false);
  }
  function menus(k, n, p) {
    let person = p ? "Martín Sosa" : "Lucía Fernández",
      home = p ? "platform" : "org",
      back = p ? "pmore" : "more",
      end = p ? "plExit" : "logout",
      slim = ["plLimited", "reduced"].includes(k);
    let row = ([id, ic, l, h]) => card(id || "@" + l, ic, l, h);
    let account = group(
      "Mi cuenta",
      "CircleUserRound",
      row([
        p ? "pprofile" : "profile",
        "UserRound",
        person,
        p ? "Operador de Plataforma" : "Grupo Delta",
      ]) +
        (!p && !slim
          ? row([
              "switcher",
              "ArrowRightLeft",
              "Cambiar de acceso",
              "Personal y organizaciones",
            ])
          : "") +
        row([end, "LogOut", "Salir", "Cerrar esta sesión"]),
    );
    let links = slim
      ? [[null, "Users", p ? "Cuentas" : "Usuarios", "Solo consulta"]]
      : p
        ? [
            ["tenants", "Building2", "Organizaciones", "Gestión"],
            ["recoveries", "RefreshCcw", "Recuperaciones", "Gestión"],
            [null, "Users", "Cuentas", "Personas y operadores"],
            [null, "Settings2", "Configuración", "Administración global"],
            ["jobs", "CalendarClock", "Tareas", "Configuración de Plataforma"],
            [null, "Files", "Documentos legales", "Versiones y publicaciones"],
            [null, "ClipboardList", "Auditoría", "Seguridad"],
            ["tech", "Activity", "Estado del servicio", "Solo lectura"],
          ]
        : [
            [null, "Users", "Usuarios", "Personas e invitaciones"],
            [null, "KeyRound", "Roles", "Permisos de la organización"],
            [null, "Building2", "Empresas", "Equipos y miembros"],
            [null, "Settings2", "Configuración", "Datos y dominios"],
            [null, "LayoutGrid", "Módulos", "Suscripciones"],
            [null, "PanelTop", "Página pública", "Contenido y publicación"],
            [null, "ClipboardList", "Auditoría", "Cambios en la organización"],
          ];
    let main = group("Administración", "ShieldCheck", links.map(row).join(""));
    let body =
      intro(
        p ? "Plataforma" : "Grupo Delta",
        person + " · " + (p ? "Operador" : "Organización"),
        "PanelsTopLeft",
      ) + only(grid(main, account), account + main);
    let ov = "";
    if (k === "switcher")
      ov = modal(
        "Cambiar de acceso",
        card("person", "UserRound", "Personal", "Lucía Fernández") +
          card(
            "org",
            "Building2",
            "Grupo Delta",
            "Organización",
            statusE("Actual"),
          ) +
          card("other", "Building", "Estudio Sur", "Organización"),
        "more",
        backbtn("more"),
      );
    if (k === "profile" || k === "pprofile")
      ov = modal(
        "Mi cuenta",
        facts([
          ["Nombre", person],
          ["Acceso", p ? "Plataforma" : "Organización"],
        ]),
        back,
        backbtn(back),
      );
    if (k === end)
      ov = modal(
        "¿Cerrar sesión?",
        msg("Para volver a entrar vas a tener que identificarte."),
        back,
        actions(back, "Salir", "@Salir"),
      );
    if (k === "cancelled") body = ok("Seguís en Grupo Delta.") + body;
    return [body, ov];
  }
  function platformE(k, n) {
    if (n === 11) return menus(k, n, true);
    if (k === "plPhone")
      return [
        only(
          intro("Plataforma", "Ejemplo sin módulo de Inicio", "House"),
          box("Inicio", "House", "Plataforma"),
        ),
      ];
    let orgs = group(
      "Organizaciones",
      "Building2",
      card(
        "detail",
        "Building",
        "Cooperativa Horizonte",
        "Alta solicitada · 12 dic",
      ) +
        card(
          "@Mercado Central",
          "Store",
          "Mercado Central",
          "Alta solicitada · 14 dic",
        ),
      go("filter", "Ver todas", "mini"),
    );
    let rec = group(
      "Recuperaciones",
      "ShieldCheck",
      card("rfilter", "Mail", "Cambio de correo", "Pedido del 13 dic") +
        card(
          "rfilter",
          "Smartphone",
          "Cambio de teléfono",
          "Pedido del 15 dic",
        ),
      go("rfilter", "Ver todas", "mini"),
    );
    if (k === "terr")
      orgs = fail("No pudimos consultar las organizaciones.", "platform");
    if (k === "rerr")
      rec = fail("No pudimos consultar las recuperaciones.", "platform");
    let head = intro(
      n === 8
        ? "Buen día, Martín"
        : n === 9
          ? "Organizaciones pendientes"
          : "Recuperaciones pendientes",
      n === 8
        ? "Plataforma · Para resolver"
        : n === 9
          ? "Revisá la solicitud de alta en cada ficha."
          : "Revisá los pedidos sin cambiar los métodos desde acá.",
      "Sun",
      go(
        k === "onlyT" || k === "onlyR" ? "@Mi cuenta" : "pmore",
        "Ver menú " + ix("ArrowRight", 15),
        "btn",
      ),
    );
    if (k === "filter" || k === "rfilter")
      return [
        intro(
          k === "filter" ? "Organizaciones" : "Recuperaciones",
          "Filtro activo · Pendientes de aprobación",
          "Filter",
        ) +
          (k === "filter" ? orgs : rec)
            .replace(/<button[^>]*>Ver todas<\/button>/, "")
            .replaceAll('data-go="rfilter"', 'data-go="@Revisión de pedido"'),
      ];
    if (k === "detail")
      return [
        intro(
          "Cooperativa Horizonte",
          "Organización · Pendiente de aprobación",
          "Building2",
        ) +
          box(
            "Solicitud de alta",
            "ClipboardList",
            facts([
              ["Fecha", "12 dic"],
              ["Estado", "Pendiente"],
            ]) + go("@Organización · solicitud", "Abrir ficha", "mini"),
          ),
      ];
    let single = k === "onlyT" || k === "onlyR";
    return [
      head +
        (k === "plClean"
          ? empty()
          : single
            ? k === "onlyT"
              ? orgs
              : rec
            : n === 9 && k !== "terr"
              ? orgs
              : n === 10 && k !== "rerr"
                ? rec
                : grid(orgs, rec)),
    ];
  }
  function errors(k, n) {
    let o = "",
      read = k === "write",
      save = k === "saved",
      changed = n === 14,
      name = save ? "Grupo Delta Sur" : "Grupo Delta";
    let data = box(
      "Datos de la organización",
      "Building2",
      read
        ? txt("Nombre", name)
        : form(
            "Nombre",
            k === "validation" ? "" : name + " Sur".repeat(+!save),
            k === "validation" ? "Escribí un nombre." : "",
          ),
    );
    if (k === "parent")
      return [
        group(
          "Empresas",
          "Building2",
          card("@Empresas", "Warehouse", "Norte", "8 miembros"),
        ),
      ];
    if (k === "sub")
      return [
        intro("Grupo Delta", "Configuración", "Settings") +
          info(
            "Lock",
            "No podés ver esta sección",
            "El resto de tus accesos sigue disponible.",
            "more",
            "Ver otras áreas",
          ),
      ];
    let msgE =
      {
        offline: strip(
          "Estás sin conexión. Conservamos tus cambios en esta vista.",
          true,
        ),
        write: strip("Ahora solo tenés permiso de lectura.", true),
        saved: ok("Guardamos tus cambios."),
        online: ok("Volviste a conectarte. Revisá los datos antes de guardar."),
        unknown: strip(
          "No recibimos respuesta. Consultá la versión guardada antes de volver a enviar.",
          true,
        ),
        wait: strip("Guardando tus cambios…"),
        keep: strip(
          "Tu borrador sigue acá. Revisá la versión actual antes de guardar.",
        ),
      }[k] || "";
    if (k === "conflict")
      o = modal(
        "Alguien cambió estos datos",
        msg(
          "Conservamos tu borrador. Comparalo con lo que se guardó antes de continuar.",
        ),
        "keep",
        actions("keep", "Comparar", "review"),
      );
    if (k === "review")
      o = modal(
        "Revisá las dos versiones",
        facts([
          ["Tu borrador", "Grupo Delta Sur"],
          ["Versión actual", "Grupo Delta Norte"],
        ]) + msg("Volvé al borrador para decidir qué conservar."),
        "keep",
        backbtn("keep"),
      );
    if (k === "leave")
      o = modal(
        "¿Descartar tus cambios?",
        msg("Si salís, vas a perder esta edición."),
        "keep",
        actions("keep", "Descartar", "org", true),
      );
    let nav =
      k === "offline"
        ? go("online", "Reintentar conexión", "btn primary")
        : k === "unknown"
          ? go("review", "Consultar estado", "btn primary")
          : read || save
            ? go("org", "Volver al inicio", "btn")
            : k === "wait"
              ? busy("Guardando")
              : go("leave", "Cancelar") +
                go(
                  changed ? "review" : "saved",
                  changed ? "Comparar" : "Guardar",
                  "btn primary",
                );
    return [
      intro("Configuración", "Grupo Delta · Organización", "Settings2") +
        msgE +
        data +
        '<div class="actions">' +
        nav +
        "</div>",
      o,
    ];
  }
  function jobs(k, n) {
    let read = ["jRead", "readonly"].includes(k),
      manual = ["manual", "manualSaved", "reason"].includes(k),
      off = ["off", "offSaved"].includes(k),
      mode = manual ? "Manual" : off ? "Desactivado" : "Automático",
      job = "Actualizar tarifas";
    let top = intro(
      job,
      ["gap", "repeat"].includes(k)
        ? "Plataforma · Madrid"
        : "Plataforma · Buenos Aires",
      "CalendarClock",
      go("jobs", "Ver tareas", "btn"),
    );
    let tabs =
      '<div class="etabs">' +
      go("auto", "Programación", n < 22 ? "sel" : "") +
      go("history", "Historial", n >= 22 ? "sel" : "") +
      "</div>";
    if (n === 16) {
      let line = (id, l, d, m, c) =>
        card(read ? "readonly" : id, "CalendarClock", l, d, statusE(m, c));
      let rows =
        line(
          "auto",
          k === "jLong"
            ? "Actualización de tarifas de referencia para servicios de distribución internacional"
            : job,
          "Última 10:30 · Próxima 11:00",
          "Automático",
          "green",
        ) +
        line(
          "@Política de informes",
          "Preparar informes",
          "Última 09:15 · Sin próximo turno",
          "Manual",
          "",
        ) +
        line(
          "@Política de resúmenes",
          "Generar resúmenes",
          "Última 10 dic · Sin próximo turno",
          "Desactivado",
          "gray",
        );
      return [
        intro(
          "Tareas configurables",
          "Configuración de Plataforma · Buenos Aires",
          "CalendarClock",
        ) +
          (read ? strip("Tenés acceso de consulta.") : "") +
          group(
            "Tareas",
            "ListChecks",
            '<div class="searchE">' +
              ix("Search", 17) +
              inp(k === "jNone" ? "viajes" : "", "Buscar una tarea").replace(
                "<input",
                '<input aria-label="Buscar una tarea"',
              ) +
              go("jobs", "Limpiar", "mini") +
              '</div><div class="rowsE">' +
              rows +
              '</div><div class="zeroE" hidden>' +
              info(
                "Search",
                "Sin resultados",
                "Probá con otro nombre.",
                "jobs",
                "Limpiar búsqueda",
              ) +
              "</div>",
          ),
      ];
    }
    let sched = () =>
      box(
        "Actividad",
        "Activity",
        facts([
          ["Modo actual", mode],
          ["Última ejecución", "16 dic · 10:30"],
          ["Resultado", "Completada"],
          [
            "Próxima ejecución",
            manual || off
              ? "Sin turno"
              : k === "daily" || k === "jSaved"
                ? "17 dic · 09:00"
                : "16 dic · 11:00",
          ],
        ]),
      );
    if (n === 22) {
      let rows =
        k === "nextPage"
          ? [
              [478, "09:30", "Automático", "Completada"],
              [477, "09:00", "Automático", "Completada"],
            ]
          : [
              [481, "10:45", "Martín Sosa", "Completada"],
              [480, "10:30", "Automático", "Completada"],
              [479, "10:00", "Automático", "Fallida"],
            ];
      let body =
        k === "noHistory"
          ? info(
              "History",
              "Todavía no hay ejecuciones",
              "Cuando se ejecute la tarea, vas a ver el resultado acá.",
            )
          : k === "histErr"
            ? fail("No pudimos leer el historial.", "history")
            : group(
                "16 de diciembre",
                "History",
                rows
                  .map(([id, h, from, s]) =>
                    card(
                      id === 481 ? "log" : "@Ejecución " + id,
                      "Clock3",
                      "Ejecución " + id,
                      h + " · " + from,
                      statusE(s, s === "Fallida" ? "red" : "green"),
                    ),
                  )
                  .join("") +
                  '<div class="actions">' +
                  go(
                    k === "nextPage" ? "history" : "nextPage",
                    k === "nextPage" ? "Más recientes" : "Más antiguas",
                  ) +
                  "</div>",
              );
      return [
        top + tabs + body,
        k === "log"
          ? modal(
              "Ejecución 481",
              facts([
                ["Inicio", "16 dic · 10:45"],
                ["Solicitó", "Martín Sosa"],
                ["Estado", "Completada"],
                ["Motivo", "Revisar los valores del día"],
              ]),
              "history",
              backbtn("history"),
            )
          : "",
      ];
    }
    if (n === 21 || n === 23) {
      let [state, desc, link, label] = {
        accepted: [
          "Aceptada",
          "Recibimos el pedido. Todavía no terminó.",
          "running",
          "Consultar estado",
        ],
        running: [
          "En curso",
          "La tarea está en ejecución.",
          "done",
          "Consultar estado",
        ],
        same: [
          "Turno coincidente",
          "El turno automático ya inició la ejecución 481.",
          "history",
          "Ver historial",
        ],
        done: [
          "Completada",
          "Finalizó a las 10:46.",
          "history",
          "Ver historial",
        ],
        failed: [
          "Fallida",
          "No se pudo completar. Revisá el motivo antes de decidir.",
          "@Ejecución 481 · Fallida",
          "Ver detalle",
        ],
        uncertain: [
          "Resultado incierto",
          "La tarea pudo haber terminado. Consultá su estado sin volver a ejecutarla.",
          "resolved",
          "Consultar estado",
        ],
        unanswered: [
          "Sin respuesta",
          "Recuperá la solicitud original. No envíes otro pedido.",
          "resolved",
          "Recuperar solicitud",
        ],
        checking: ["Consultando…", "Buscando la ejecución original."],
        checkErr: [
          "Sin conexión",
          "No se pudo consultar el estado. Conservamos la referencia.",
          "uncertain",
          "Reintentar consulta",
        ],
        resolved: [
          "Resultado recuperado",
          "La ejecución 481 ya se completó.",
          "history",
          "Ver historial",
        ],
      }[k];
      let okk = ["done", "resolved"].includes(k),
        err = ["failed", "uncertain", "checkErr", "unanswered"].includes(k);
      return [
        top +
          grid(
            group(
              k === "unanswered" ? "Solicitud original" : "Ejecución 481",
              "Activity",
              info(
                okk ? "CircleCheck" : err ? "CircleAlert" : "Clock3",
                state,
                desc,
                link,
                label,
              ),
            ),
            box(
              "Solicitud",
              "ClipboardList",
              facts([
                ["Origen", k === "same" ? "Automático" : "Martín Sosa"],
                ["Hora", k === "same" ? "11:00" : "10:45"],
                ["Programación", "Sin cambios"],
                ["Zona", "Buenos Aires"],
              ]),
            ),
          ),
      ];
    }
    let exec = n === 20,
      lock = k === "run" || read,
      admin = k === "edit",
      busyE = k === "jBusy",
      madrid = ["repeat", "gap"].includes(k),
      daily = madrid || ["daily", "jSaved", "jReview", "jConflict"].includes(k);
    let current = lock
      ? box(
          "Programación",
          "CalendarDays",
          facts([
            ["Modo", "Automático"],
            ["Frecuencia", "Cada 30 minutos"],
            ["Zona", "Buenos Aires"],
            ["Acceso", read ? "Solo consulta" : "Consulta y ejecución"],
          ]),
        )
      : box(
          "Modo de ejecución",
          "Settings2",
          '<div class="etabs modes">' +
            [
              ["auto", "Automático"],
              ["manual", "Manual"],
              ["off", "Desactivado"],
            ]
              .map(([id, l]) => go(id, l, mode === l ? "sel" : ""))
              .join("") +
            "</div>" +
            (off
              ? strip(
                  "Se suspenden los próximos turnos y la ejecución manual. Lo ya aceptado sigue su curso.",
                  true,
                )
              : manual
                ? msg("Solo se ejecuta cuando lo pide una persona autorizada.")
                : wrap(
                    field(
                      "Frecuencia",
                      opts(
                        "Frecuencia",
                        k === "freq"
                          ? ["Cada minuto", "Diaria", "Cada 30 minutos"]
                          : ["Diaria", "Cada 30 minutos"],
                        k === "freq" ? 0 : daily ? 0 : 1,
                      ).replace("<select", "<select data-freq"),
                    ) +
                      field(
                        "Zona horaria",
                        opts(
                          "Zona",
                          ["Buenos Aires", "Madrid"],
                          +madrid,
                        ).replace("<select", "<select data-zone"),
                      ) +
                      (daily
                        ? form("Hora local", madrid ? "02:30" : "09:00")
                        : ""),
                  ) +
                  (k === "freq"
                    ? warn("La tarea no admite esa frecuencia.")
                    : madrid
                      ? strip(
                          k === "repeat"
                            ? "El 25 de octubre hay dos turnos a las 02:30. Se ejecuta una sola vez."
                            : "El 29 de marzo no existen las 02:30. Se ejecuta a las 03:00.",
                        )
                      : "")) +
            form(
              "Motivo *",
              k === "reason"
                ? ""
                : off
                  ? "Pausa por mantenimiento"
                  : manual
                    ? "Revisar antes de actualizar"
                    : "Ajuste de la frecuencia",
              k === "reason" ? "Ingresá el motivo del cambio." : "",
            ) +
            msg("Guardar modifica la programación sin ejecutar la tarea.") +
            '<div class="actions">' +
            go("jobs", "Cancelar") +
            go(
              off
                ? "offSaved"
                : manual
                  ? "manualSaved"
                  : daily
                    ? "jSaved"
                    : "samePolicy",
              busyE ? "Guardando…" : "Guardar",
              "btn primary saveE",
            ).replace(
              "<button",
              "<button " + (busyE || k === "freq" ? "disabled" : ""),
            ) +
            "</div>",
        );
    let saved = ["offSaved", "manualSaved", "jSaved"].includes(k);
    let act =
      read || admin || off || busyE
        ? ""
        : go("execute", ix("Play", 15) + "Ejecutar ahora", "btn runE");
    let note = saved
      ? ok("Guardamos la política. No iniciamos ninguna ejecución.")
      : k === "invalid"
        ? strip(
            "Cambió la política. Volvé a consultarla antes de ejecutar.",
            true,
          )
        : k === "cancel"
          ? strip("Cancelaste el pedido. No se ejecutó la tarea.")
          : "";
    let o = "";
    if (["execute", "launch", "runReason"].includes(k))
      o = modal(
        "¿Ejecutar ahora?",
        facts([
          ["Tarea", job],
          ["Solicita", "Martín Sosa"],
          ["Programación", "Sin cambios"],
        ]) +
          form(
            "Motivo *",
            k === "runReason" ? "" : "Revisar los valores del día",
            k === "runReason" ? "Ingresá el motivo de la ejecución." : "",
          ),
        "cancel",
        k === "launch"
          ? busy("Solicitando")
          : actions("cancel", "Ejecutar", "accepted"),
      );
    if (k === "jConflict" || k === "jReview")
      o = modal(
        k === "jConflict"
          ? "Cambió la programación"
          : "Revisá la nueva versión",
        facts([
          ["Tu borrador", "Diaria · 09:00"],
          ["Versión actual", "Cada 30 minutos"],
        ]) + msg("Conservamos tu borrador. La política vigente sigue activa."),
        "daily",
        k === "jConflict"
          ? actions("daily", "Comparar", "jReview")
          : backbtn("daily"),
      );
    return [top + tabs + note + grid(current, sched() + act), o];
  }
  function makeE(k, n) {
    let pl = n >= 16 || (n >= 8 && n <= 11),
      mem = n === 3 || n === 4,
      restricted =
        [
          "reduced",
          "limited",
          "without",
          "plLimited",
          "plNone",
          "onlyR",
          "onlyT",
          "plPhone",
          "noMod",
          "absent",
          "person",
          "other",
          "read",
          "removed",
          "revoked",
        ].includes(k) || mem;
    let home =
        {
          onlyT: "onlyT",
          onlyR: "onlyR",
          plNone: "plNone",
          limited: "limited",
          reduced: "limited",
          removed: "member",
          plLimited: "plNone",
          absent: "absent",
          without: "noMod",
          noMod: "noMod",
        }[k] || (pl ? "platform" : "org"),
      more = pl ? "pmore" : "more",
      t =
        n < 1 || (n === 7 && k !== "chat") || n === 8
          ? "Inicio"
          : n === 5 || n === 11
            ? "Más"
            : n >= 17
              ? "Actualizar tarifas"
              : n >= 12 && n < 16
                ? "Organización"
                : screens[n][0];
    let [body, overlay = ""] = general[k]
      ? [info(...general[k])]
      : n < 8
        ? organization(k, n)
        : n < 12
          ? platformE(k, n)
          : n < 16
            ? errors(k, n)
            : jobs(k, n);
    let who = pl ? operator : account;
    let navitem = (id, l, i, on = false) =>
      go(id, ix(i, 16) + l, "navitem " + (on ? "navOn" : ""));
    let menu =
      '<aside class="side">' +
      logo +
      '<div class="tenant">' +
      (pl
        ? "Plataforma<small>Administración del servicio"
        : "Grupo Delta<small>Organización") +
      "</small></div>" +
      navitem(
        mem ? "member" : home,
        "Inicio",
        "House",
        n === 0 || n === 7 || n === 8 || mem,
      ) +
      (!restricted
        ? (pl
            ? navitem("tenants", "Gestión", "Layers")
            : navitem("modules", "WhatsApp", "MessageCircle") +
              navitem("modules", "Formularios", "Files")) +
          navitem(pl ? "@Asistente" : "chat", "Asistente", "Bot")
        : "") +
      '<div class="fill"></div>' +
      (!restricted
        ? navitem(
            more,
            "Administración",
            "ShieldCheck",
            n >= 16 || n === 11 || n === 5,
          )
        : "") +
      who +
      "</aside>";
    let header = head
      .replace(
        "<span>Inicio</span>",
        "<span>" + (pl ? "Plataforma" : "Organización") + "</span>",
      )
      .replace(account, who)
      .replaceAll("Módulos", t)
      .replace(
        "Grupo Delta</small></div></div></div>",
        (pl ? "Plataforma" : "Grupo Delta") + "</small></div></div></div>",
      )
      .replace(
        ix("ChevronLeft", 23),
        t === "Inicio"
          ? ""
          : ic(
              n > 16 ? "jobs" : mem ? "member" : home,
              "ChevronLeft",
              "Volver",
            ),
      );
    let foot =
      "<footer>" +
      [
        [mem ? "member" : home, "House", "Inicio"],
        ...(!restricted
          ? pl
            ? [
                ["tenants", "Building2", "Gestión"],
                ["@Asistente", "Bot", "Asistente"],
              ]
            : [
                ["chat", "Bot", "Asistente"],
                ["@Chats", "MessagesSquare", "Chats"],
                ["@Contactos", "Contact", "Contactos"],
              ]
          : []),
        [restricted ? "@Mi cuenta" : more, "Ellipsis", "Más"],
      ]
        .map(([id, ic, l]) =>
          go(id, ix(ic, 19) + l, "efoot " + (id === k ? "sel" : "")),
        )
        .join("") +
      "</footer>";
    if (["other", "person"].includes(k)) {
      menu = "";
      header = header
        .replaceAll("Grupo Delta", k === "person" ? "Personal" : "Estudio Sur")
        .replaceAll(
          "Organización",
          k === "person" ? "Personal" : "Organización",
        );
      foot = "";
    }
    return (
      '<div class="app vE ' +
      (pl ? "pl" : "") +
      '" data-key="' +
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
  for (let [, n, k] of stateMeta) prototypes[k] = makeE(k, n);
  for (let key of [
    "jRead",
    "readonly",
    "edit",
    "run",
    "jDeny",
    "plLimited",
    "onlyR",
    "onlyT",
    "limited",
    "reduced",
    "without",
    "noMod",
    "absent",
    "removed",
    "read",
    "invalid",
    "jBusy",
  ]) {
    let prevent =
      key === "edit"
        ? ["auto", "manual", "off", "daily", "jSaved"]
        : ["readonly", "run"].includes(key)
          ? ["auto", "jobs"]
          : key === "jRead"
            ? ["jobs"]
            : key === "limited" || key === "reduced"
              ? ["more"]
              : ["absent", "noMod", "without"].includes(key)
                ? ["more"]
                : key === "invalid" || key === "jBusy"
                  ? ["execute", "auto", "manual", "off", "daily", "jSaved"]
                  : [];
    for (let k of prevent)
      prototypes[key] = prototypes[key].replaceAll(
        'data-go="' + k + '"',
        'data-go="' +
          (k === "jobs"
            ? "jRead"
            : k === "more"
              ? key === "limited"
                ? "reduced"
                : "without"
              : "@Vista según permiso") +
          '"',
      );
  }
  prototypes.invalid = prototypes.invalid.replace(
    'class="btn runE"',
    'disabled class="btn runE"',
  );

  const states = prototypes,
    meta = stateMeta;
  const $ = (s) => document.querySelector(s),
    $$ = (s) => Array.from(document.querySelectorAll(s));
  let key = "org",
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
    const entry = meta.find((x) => x[2] === id);
    current = entry[1];
    [mount].forEach((view) => {
      let m = 0;
      view.innerHTML = states[id];
      const r = view.firstElementChild,
        dialog = r.querySelector(".veil");
      if (dialog)
        for (let child of r.children) if (child !== dialog) child.inert = true;

      if (r.querySelector(".searchE")) search(r);
    });
  }
  function search(r) {
    let term = norm(r.querySelector(".searchE input").value),
      rows = [...r.querySelectorAll(".rowsE button")];
    for (let row of rows) row.hidden = !norm(row.textContent).includes(term);
    r.querySelector(".zeroE").hidden = rows.some((x) => !x.hidden);
  }
  function choose(id) {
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
    if (e.target.closest(".searchE")) search(r);
  });
  document.addEventListener("change", (e) => {
    let el = e.target;
    if (el.hasAttribute("data-freq"))
      show(el.value === "Diaria" ? "daily" : "auto");
    if (el.hasAttribute("data-zone"))
      show(el.value === "Madrid" ? "repeat" : "daily");
  });
  document.addEventListener("click", (e) => {
    let b = e.target.closest("button[data-go]");
    if (!b) return;
    let k = b.dataset.go,
      r = b.closest(".app"),
      m = mount,
      reason =
        r.querySelector(".dialog input") ||
        r.querySelector(".pad .field:last-of-type input");
    if (k === "hide") {
      b.closest(".floating").remove();
      return;
    }
    if (k.startsWith("@"))
      return pop(
        r,
        k.slice(1),
        k === "@Salir"
          ? "Fin de la simulación. Tu sesión real sigue activa."
          : "Destino de referencia. La revisión termina en este enlace, sin abrir la aplicación.",
      );
    if (k === "accepted" && reason && !reason.value.trim()) k = "runReason";
    if (b.classList.contains("saveE") && reason && !reason.value.trim())
      return pop(r, "Motivo obligatorio", "Ingresá el motivo del cambio.");
    if (k === "saved" && reason && !reason.value.trim()) k = "validation";
    if (k === "samePolicy")
      return pop(
        r,
        "Política guardada",
        "Se conserva la frecuencia de 30 minutos. La tarea no se ejecutó.",
      );
    if (!states[k])
      return pop(
        r,
        "Vista de referencia",
        "Esta acción está fuera del recorrido.",
      );
    show(k);
    m.querySelector(".dialog button")?.focus({ preventScroll: true });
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
abrirInicio();
