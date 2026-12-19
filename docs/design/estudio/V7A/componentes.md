# Mapa de componentes compartidos

[Índice de V7A](README.md) · [Variantes](variantes.md) · [Pruebas](pruebas.md) · [Aplicación por tarea](tareas.md)

Corte del front `76e30ad0`. Se incluyen los archivos TSX de `src/shared/ui` fuera de pruebas, también los auxiliares. Cada pieza figura en su familia principal. La columna de uso cuenta archivos TS y TSX con importación directa por ruta relativa o alias del proyecto, excluyendo pruebas y soporte identificado. Una importación puede servir a varias tareas. Una cifra cero pide investigar reexportaciones y usos indirectos antes de decidir. La cifra no autoriza retirar nada.

**Lectura.** Piloto pide contrastar el contrato y solo extender la pieza si el caso lo exige. Conservar indica reutilización por composición. Prueba enlaza un archivo homónimo existente. Compartida identifica una prueba de grupo de app y Buscar indica que no hay archivo homónimo, sin concluir ausencia de cobertura. Los casos T son objetivos de cada familia y no se multiplican por archivo.

## P01 · Marca y navegación

Casos T01–T04.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [icons.tsx](../../../../src/shared/ui/icons.tsx) | 127 | Conservar | [icons.test.tsx](../../../../src/shared/ui/icons.test.tsx) | [UsersPage.tsx](../../../../src/areas/business/users/pages/UsersPage.tsx) |
| [app/AppChrome.tsx](../../../../src/shared/ui/app/AppChrome.tsx) | 111 | Piloto | [Compartida](../../../../src/shared/ui/app/app.test.tsx) | [UsersPage.tsx](../../../../src/areas/business/users/pages/UsersPage.tsx) |
| [app/AppBar.tsx](../../../../src/shared/ui/app/AppBar.tsx) | 11 | Piloto | [Compartida](../../../../src/shared/ui/app/app.test.tsx) | [Page.tsx](../../../../src/shared/ui/Page.tsx) |
| [app/AppBarTools.tsx](../../../../src/shared/ui/app/AppBarTools.tsx) | 10 | Piloto | [Compartida](../../../../src/shared/ui/app/app.test.tsx) | [Page.tsx](../../../../src/shared/ui/Page.tsx) |
| [app/PhoneHomeSheet.tsx](../../../../src/shared/ui/app/PhoneHomeSheet.tsx) | 2 | Conservar | [Compartida](../../../../src/shared/ui/app/app.test.tsx) | [PhoneHome.tsx](../../../../src/areas/business/home/components/PhoneHome.tsx) |
| [IconDefaults.tsx](../../../../src/shared/ui/IconDefaults.tsx) | 1 | Conservar | [IconDefaults.test.tsx](../../../../src/shared/ui/IconDefaults.test.tsx) | [providers.tsx](../../../../src/app/providers.tsx) |
| [app/BottomNav.tsx](../../../../src/shared/ui/app/BottomNav.tsx) | 1 | Piloto | [Compartida](../../../../src/shared/ui/app/app.test.tsx) | [PrivateLayoutFrame.tsx](../../../../src/layouts/PrivateLayoutFrame.tsx) |

## P02 · Cabecera y contexto

Casos T05–T08.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [Page.tsx](../../../../src/shared/ui/Page.tsx) | 77 | Piloto | [Page.test.tsx](../../../../src/shared/ui/Page.test.tsx) | [UsersPage.tsx](../../../../src/areas/business/users/pages/UsersPage.tsx) |
| [Section.tsx](../../../../src/shared/ui/Section.tsx) | 54 | Conservar | [Section.test.tsx](../../../../src/shared/ui/Section.test.tsx) | [UserDetailPage.tsx](../../../../src/areas/business/users/pages/UserDetailPage.tsx) |
| [Surface.tsx](../../../../src/shared/ui/Surface.tsx) | 52 | Conservar | Buscar | [UsersPage.tsx](../../../../src/areas/business/users/pages/UsersPage.tsx) |
| [app/SettingsGroup.tsx](../../../../src/shared/ui/app/SettingsGroup.tsx) | 8 | Conservar | [Compartida](../../../../src/shared/ui/app/lists.test.tsx) | [UserDetailPage.tsx](../../../../src/areas/business/users/pages/UserDetailPage.tsx) |
| [app/PhoneBand.tsx](../../../../src/shared/ui/app/PhoneBand.tsx) | 4 | Piloto | [Compartida](../../../../src/shared/ui/app/app.test.tsx) | [useEditPage.tsx](../../../../src/shared/hooks/useEditPage.tsx) |
| [GroupLabel.tsx](../../../../src/shared/ui/GroupLabel.tsx) | 0 | Conservar | [GroupLabel.test.tsx](../../../../src/shared/ui/GroupLabel.test.tsx) | Sin importación detectada |

## P03 · Acción y ayuda

Casos T09–T12.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [button.tsx](../../../../src/shared/ui/button.tsx) | 236 | Piloto | [button.test.tsx](../../../../src/shared/ui/button.test.tsx) | [UsersPage.tsx](../../../../src/areas/business/users/pages/UsersPage.tsx) |
| [RowActions.tsx](../../../../src/shared/ui/RowActions.tsx) | 49 | Piloto | [RowActions.test.tsx](../../../../src/shared/ui/RowActions.test.tsx) | [UsersPage.tsx](../../../../src/areas/business/users/pages/UsersPage.tsx) |
| [InfoTip.tsx](../../../../src/shared/ui/InfoTip.tsx) | 36 | Conservar | [InfoTip.test.tsx](../../../../src/shared/ui/InfoTip.test.tsx) | [UserDetailPage.tsx](../../../../src/areas/business/users/pages/UserDetailPage.tsx) |
| [IconButton.tsx](../../../../src/shared/ui/IconButton.tsx) | 29 | Piloto | [IconButton.test.tsx](../../../../src/shared/ui/IconButton.test.tsx) | [PdfViewer.tsx](../../../../src/shared/ui/PdfViewer.tsx) |
| [InfoButton.tsx](../../../../src/shared/ui/InfoButton.tsx) | 12 | Conservar | Buscar | [AccountPage.tsx](../../../../src/areas/personal/account/pages/AccountPage.tsx) |
| [InformativeTooltip.tsx](../../../../src/shared/ui/InformativeTooltip.tsx) | 11 | Conservar | [InformativeTooltip.test.tsx](../../../../src/shared/ui/InformativeTooltip.test.tsx) | [Page.tsx](../../../../src/shared/ui/Page.tsx) |
| [tooltip.tsx](../../../../src/shared/ui/tooltip.tsx) | 6 | Conservar | Buscar | [SidePanel.tsx](../../../../src/shared/ui/SidePanel.tsx) |
| [app/FixedActions.tsx](../../../../src/shared/ui/app/FixedActions.tsx) | 4 | Piloto | [app/FixedActions.test.tsx](../../../../src/shared/ui/app/FixedActions.test.tsx) | [Page.tsx](../../../../src/shared/ui/Page.tsx) |
| [app/Fab.tsx](../../../../src/shared/ui/app/Fab.tsx) | 1 | Piloto | [Compartida](../../../../src/shared/ui/app/app.test.tsx) | [Page.tsx](../../../../src/shared/ui/Page.tsx) |

## P04 · Tabla y paginado

Casos T13–T16.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [DataTable.tsx](../../../../src/shared/ui/DataTable.tsx) | 69 | Piloto | [DataTable.test.tsx](../../../../src/shared/ui/DataTable.test.tsx) | [columns.tsx](../../../../src/areas/business/users/columns.tsx) |
| [Pagination.tsx](../../../../src/shared/ui/Pagination.tsx) | 41 | Conservar | [Pagination.test.tsx](../../../../src/shared/ui/Pagination.test.tsx) | [UsersPage.tsx](../../../../src/areas/business/users/pages/UsersPage.tsx) |
| [LoadMore.tsx](../../../../src/shared/ui/LoadMore.tsx) | 9 | Conservar | [LoadMore.test.tsx](../../../../src/shared/ui/LoadMore.test.tsx) | [AccountHistoryTab.tsx](../../../../src/areas/platform/accounts/tabs/AccountHistoryTab.tsx) |
| [table.tsx](../../../../src/shared/ui/table.tsx) | 8 | Conservar | Buscar | [DataTable.tsx](../../../../src/shared/ui/DataTable.tsx) |
| [ColumnsMenu.tsx](../../../../src/shared/ui/ColumnsMenu.tsx) | 2 | Conservar | [ColumnsMenu.test.tsx](../../../../src/shared/ui/ColumnsMenu.test.tsx) | [OptionsSection.tsx](../../../../src/modules/forms/components/catalog/OptionsSection.tsx) |
| [CursorTable.tsx](../../../../src/shared/ui/CursorTable.tsx) | 2 | Conservar | Buscar | [AuditPage.tsx](../../../../src/areas/business/audit/pages/AuditPage.tsx) |
| [EditableTable.tsx](../../../../src/shared/ui/EditableTable.tsx) | 1 | Conservar | [EditableTable.test.tsx](../../../../src/shared/ui/EditableTable.test.tsx) | [OptionsSection.tsx](../../../../src/modules/forms/components/catalog/OptionsSection.tsx) |
| [PasteGrid.tsx](../../../../src/shared/ui/PasteGrid.tsx) | 1 | Conservar | [PasteGrid.test.tsx](../../../../src/shared/ui/PasteGrid.test.tsx) | [ImportOrigin.tsx](../../../../src/modules/forms/components/catalog/ImportOrigin.tsx) |

## P05 · Tarjeta y lista

Casos T17–T20.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [app/ListRow.tsx](../../../../src/shared/ui/app/ListRow.tsx) | 42 | Piloto | [Compartida](../../../../src/shared/ui/app/lists.test.tsx) | [columns.tsx](../../../../src/areas/business/users/columns.tsx) |
| [Avatar.tsx](../../../../src/shared/ui/Avatar.tsx) | 11 | Conservar | Buscar | [columns.tsx](../../../../src/areas/platform/accounts/columns.tsx) |
| [List.tsx](../../../../src/shared/ui/List.tsx) | 7 | Conservar | [List.test.tsx](../../../../src/shared/ui/List.test.tsx) | [UserDetailPage.tsx](../../../../src/areas/business/users/pages/UserDetailPage.tsx) |

## P06 · Búsqueda y filtros

Casos T21–T24.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [FilterBar.tsx](../../../../src/shared/ui/FilterBar.tsx) | 26 | Piloto | [FilterBar.test.tsx](../../../../src/shared/ui/FilterBar.test.tsx) | [UsersPage.tsx](../../../../src/areas/business/users/pages/UsersPage.tsx) |
| [SegmentedControl.tsx](../../../../src/shared/ui/SegmentedControl.tsx) | 6 | Conservar | [SegmentedControl.test.tsx](../../../../src/shared/ui/SegmentedControl.test.tsx) | [FormRecordsPage.tsx](../../../../src/modules/forms/pages/FormRecordsPage.tsx) |
| [FilterChip.tsx](../../../../src/shared/ui/FilterChip.tsx) | 2 | Piloto | [FilterChip.test.tsx](../../../../src/shared/ui/FilterChip.test.tsx) | [FilterBar.tsx](../../../../src/shared/ui/FilterBar.tsx) |

## P07 · Lectura y estado

Casos T25–T28.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [format/EmptyValue.tsx](../../../../src/shared/ui/format/EmptyValue.tsx) | 72 | Conservar | [format/EmptyValue.test.tsx](../../../../src/shared/ui/format/EmptyValue.test.tsx) | [columns.tsx](../../../../src/areas/business/users/columns.tsx) |
| [DetailGrid.tsx](../../../../src/shared/ui/DetailGrid.tsx) | 45 | Piloto | [DetailGrid.test.tsx](../../../../src/shared/ui/DetailGrid.test.tsx) | [AuditPage.tsx](../../../../src/areas/business/audit/pages/AuditPage.tsx) |
| [format/StatusBadge.tsx](../../../../src/shared/ui/format/StatusBadge.tsx) | 32 | Conservar | [format/StatusBadge.test.tsx](../../../../src/shared/ui/format/StatusBadge.test.tsx) | [columns.tsx](../../../../src/areas/business/users/columns.tsx) |
| [StatusDot.tsx](../../../../src/shared/ui/StatusDot.tsx) | 25 | Piloto | [StatusDot.test.tsx](../../../../src/shared/ui/StatusDot.test.tsx) | [ToResolve.tsx](../../../../src/areas/business/home/components/ToResolve.tsx) |
| [ReadOnlyField.tsx](../../../../src/shared/ui/ReadOnlyField.tsx) | 23 | Conservar | [ReadOnlyField.test.tsx](../../../../src/shared/ui/ReadOnlyField.test.tsx) | [UserDetailPage.tsx](../../../../src/areas/business/users/pages/UserDetailPage.tsx) |
| [format/EnumText.tsx](../../../../src/shared/ui/format/EnumText.tsx) | 8 | Conservar | [format/EnumText.test.tsx](../../../../src/shared/ui/format/EnumText.test.tsx) | [columns.tsx](../../../../src/areas/platform/tenants/columns.tsx) |
| [format/BooleanText.tsx](../../../../src/shared/ui/format/BooleanText.tsx) | 6 | Conservar | Buscar | [AccountMethodsTab.tsx](../../../../src/areas/platform/accounts/tabs/AccountMethodsTab.tsx) |
| [format/LoginMethodText.tsx](../../../../src/shared/ui/format/LoginMethodText.tsx) | 2 | Conservar | [format/LoginMethodText.test.tsx](../../../../src/shared/ui/format/LoginMethodText.test.tsx) | [PlatformToResolve.tsx](../../../../src/areas/platform/home/components/PlatformToResolve.tsx) |

## P08 · Edición y validación

Casos T29–T32.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [FormField.tsx](../../../../src/shared/ui/FormField.tsx) | 109 | Piloto | [FormField.test.tsx](../../../../src/shared/ui/FormField.test.tsx) | [UserDetailPage.tsx](../../../../src/areas/business/users/pages/UserDetailPage.tsx) |
| [FormError.tsx](../../../../src/shared/ui/FormError.tsx) | 94 | Conservar | [FormError.test.tsx](../../../../src/shared/ui/FormError.test.tsx) | [InviteUserDialog.tsx](../../../../src/areas/business/users/components/InviteUserDialog.tsx) |
| [input.tsx](../../../../src/shared/ui/input.tsx) | 62 | Conservar | Buscar | [InviteUserDialog.tsx](../../../../src/areas/business/users/components/InviteUserDialog.tsx) |
| [textarea.tsx](../../../../src/shared/ui/textarea.tsx) | 37 | Conservar | [textarea.test.tsx](../../../../src/shared/ui/textarea.test.tsx) | [RoleEditorPage.tsx](../../../../src/areas/business/roles/pages/RoleEditorPage.tsx) |
| [FormSkeleton.tsx](../../../../src/shared/ui/FormSkeleton.tsx) | 23 | Conservar | Buscar | [SettingsPage.tsx](../../../../src/areas/business/settings/pages/SettingsPage.tsx) |
| [fields/NumberField.tsx](../../../../src/shared/ui/fields/NumberField.tsx) | 13 | Conservar | Buscar | [PlatformSettingsPage.tsx](../../../../src/areas/platform/settings/pages/PlatformSettingsPage.tsx) |
| [fields/DateField.tsx](../../../../src/shared/ui/fields/DateField.tsx) | 9 | Conservar | [fields/DateField.test.tsx](../../../../src/shared/ui/fields/DateField.test.tsx) | [PublishLegalVersionPage.tsx](../../../../src/areas/platform/legal/pages/PublishLegalVersionPage.tsx) |
| [fields/EmailField.tsx](../../../../src/shared/ui/fields/EmailField.tsx) | 8 | Conservar | [fields/EmailField.test.tsx](../../../../src/shared/ui/fields/EmailField.test.tsx) | [AuthDestinationField.tsx](../../../../src/areas/public/auth/components/AuthDestinationField.tsx) |
| [label.tsx](../../../../src/shared/ui/label.tsx) | 6 | Conservar | Buscar | [FormField.tsx](../../../../src/shared/ui/FormField.tsx) |
| [fields/MoneyField.tsx](../../../../src/shared/ui/fields/MoneyField.tsx) | 3 | Conservar | [fields/MoneyField.test.tsx](../../../../src/shared/ui/fields/MoneyField.test.tsx) | [ModelEditorDialog.tsx](../../../../src/modules/assistant/settings/ModelEditorDialog.tsx) |
| [fields/ParsedTextField.tsx](../../../../src/shared/ui/fields/ParsedTextField.tsx) | 3 | Conservar | Buscar | [TimeField.tsx](../../../../src/shared/ui/fields/TimeField.tsx) |
| [fields/PhoneField.tsx](../../../../src/shared/ui/fields/PhoneField.tsx) | 3 | Conservar | [fields/PhoneField.test.tsx](../../../../src/shared/ui/fields/PhoneField.test.tsx) | [PublicPagePage.tsx](../../../../src/areas/business/public-page/pages/PublicPagePage.tsx) |
| [fields/TaxIdNumberField.tsx](../../../../src/shared/ui/fields/TaxIdNumberField.tsx) | 2 | Conservar | Buscar | [BusinessSignupPage.tsx](../../../../src/areas/public/auth/pages/BusinessSignupPage.tsx) |
| [fields/TimeField.tsx](../../../../src/shared/ui/fields/TimeField.tsx) | 2 | Conservar | Buscar | [OutOfHoursDialog.tsx](../../../../src/modules/whatsapp/bot/components/OutOfHoursDialog.tsx) |
| [fields/DateTimeField.tsx](../../../../src/shared/ui/fields/DateTimeField.tsx) | 1 | Conservar | [fields/DateTimeField.test.tsx](../../../../src/shared/ui/fields/DateTimeField.test.tsx) | [BroadcastWindow.tsx](../../../../src/modules/whatsapp/broadcasts/components/BroadcastWindow.tsx) |
| [fields/MonthField.tsx](../../../../src/shared/ui/fields/MonthField.tsx) | 1 | Conservar | [fields/MonthField.test.tsx](../../../../src/shared/ui/fields/MonthField.test.tsx) | [AssistantUsagePage.tsx](../../../../src/modules/assistant/usage/AssistantUsagePage.tsx) |
| [fields/PercentField.tsx](../../../../src/shared/ui/fields/PercentField.tsx) | 0 | Conservar | [fields/PercentField.test.tsx](../../../../src/shared/ui/fields/PercentField.test.tsx) | Sin importación detectada |
| [fields/TaxIdField.tsx](../../../../src/shared/ui/fields/TaxIdField.tsx) | 0 | Conservar | [fields/TaxIdField.test.tsx](../../../../src/shared/ui/fields/TaxIdField.test.tsx) | Sin importación detectada |

## P09 · Selección y opciones

Casos T33–T36.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [Picker.tsx](../../../../src/shared/ui/Picker.tsx) | 86 | Piloto | [Picker.test.tsx](../../../../src/shared/ui/Picker.test.tsx) | [access.ts](../../../../src/areas/business/users/lib/access.ts) |
| [CheckboxField.tsx](../../../../src/shared/ui/CheckboxField.tsx) | 23 | Conservar | [CheckboxField.test.tsx](../../../../src/shared/ui/CheckboxField.test.tsx) | [PlatformFactorStep.tsx](../../../../src/areas/public/auth/components/PlatformFactorStep.tsx) |
| [checkbox.tsx](../../../../src/shared/ui/checkbox.tsx) | 7 | Conservar | [checkbox.test.tsx](../../../../src/shared/ui/checkbox.test.tsx) | [RolesField.tsx](../../../../src/areas/business/users/components/RolesField.tsx) |
| [fields/TimeZoneSelect.tsx](../../../../src/shared/ui/fields/TimeZoneSelect.tsx) | 5 | Conservar | [fields/TimeZoneSelect.test.tsx](../../../../src/shared/ui/fields/TimeZoneSelect.test.tsx) | [SettingsPage.tsx](../../../../src/areas/business/settings/pages/SettingsPage.tsx) |
| [switch.tsx](../../../../src/shared/ui/switch.tsx) | 4 | Conservar | Buscar | [PublicPagePage.tsx](../../../../src/areas/business/public-page/pages/PublicPagePage.tsx) |
| [fields/CultureSelect.tsx](../../../../src/shared/ui/fields/CultureSelect.tsx) | 3 | Conservar | [fields/CultureSelect.test.tsx](../../../../src/shared/ui/fields/CultureSelect.test.tsx) | [SettingsPage.tsx](../../../../src/areas/business/settings/pages/SettingsPage.tsx) |
| [tabs.tsx](../../../../src/shared/ui/tabs.tsx) | 3 | Conservar | [tabs.test.tsx](../../../../src/shared/ui/tabs.test.tsx) | [Page.tsx](../../../../src/shared/ui/Page.tsx) |
| [RemoteOptionControls.tsx](../../../../src/shared/ui/RemoteOptionControls.tsx) | 2 | Conservar | Buscar | [LoadPhonesPage.tsx](../../../../src/modules/whatsapp/phones/pages/LoadPhonesPage.tsx) |
| [app/ChoiceSheet.tsx](../../../../src/shared/ui/app/ChoiceSheet.tsx) | 2 | Conservar | [Compartida](../../../../src/shared/ui/app/app.test.tsx) | [UserDetailPage.tsx](../../../../src/areas/business/users/pages/UserDetailPage.tsx) |
| [fields/CurrencySelect.tsx](../../../../src/shared/ui/fields/CurrencySelect.tsx) | 2 | Conservar | [fields/CurrencySelect.test.tsx](../../../../src/shared/ui/fields/CurrencySelect.test.tsx) | [SettingsPage.tsx](../../../../src/areas/business/settings/pages/SettingsPage.tsx) |
| [PickerList.tsx](../../../../src/shared/ui/PickerList.tsx) | 1 | Conservar | Buscar | [Picker.tsx](../../../../src/shared/ui/Picker.tsx) |
| [fields/CountrySelect.tsx](../../../../src/shared/ui/fields/CountrySelect.tsx) | 1 | Conservar | [fields/CountrySelect.test.tsx](../../../../src/shared/ui/fields/CountrySelect.test.tsx) | [PhoneField.tsx](../../../../src/shared/ui/fields/PhoneField.tsx) |

## P10 · Confirmación y capas

Casos T37–T40.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [dialog.tsx](../../../../src/shared/ui/dialog.tsx) | 88 | Conservar | [dialog.test.tsx](../../../../src/shared/ui/dialog.test.tsx) | [InviteUserDialog.tsx](../../../../src/areas/business/users/components/InviteUserDialog.tsx) |
| [ConfirmDialog.tsx](../../../../src/shared/ui/ConfirmDialog.tsx) | 34 | Piloto | [ConfirmDialog.test.tsx](../../../../src/shared/ui/ConfirmDialog.test.tsx) | [UsersPage.tsx](../../../../src/areas/business/users/pages/UsersPage.tsx) |
| [dropdown-menu.tsx](../../../../src/shared/ui/dropdown-menu.tsx) | 10 | Conservar | [dropdown-menu.test.tsx](../../../../src/shared/ui/dropdown-menu.test.tsx) | [Page.tsx](../../../../src/shared/ui/Page.tsx) |
| [SidePanel.tsx](../../../../src/shared/ui/SidePanel.tsx) | 6 | Piloto | [SidePanel.test.tsx](../../../../src/shared/ui/SidePanel.test.tsx) | [EntryPanel.tsx](../../../../src/modules/forms/components/entry/EntryPanel.tsx) |
| [Sheet.tsx](../../../../src/shared/ui/Sheet.tsx) | 3 | Conservar | [Sheet.test.tsx](../../../../src/shared/ui/Sheet.test.tsx) | [SiteLayout.tsx](../../../../src/layouts/SiteLayout.tsx) |
| [popover.tsx](../../../../src/shared/ui/popover.tsx) | 3 | Conservar | Buscar | [NotificationBell.tsx](../../../../src/layouts/notifications/NotificationBell.tsx) |

## P11 · Guardado y conflicto

Casos T41–T44.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [ConcurrencyBanner.tsx](../../../../src/shared/ui/ConcurrencyBanner.tsx) | 5 | Piloto | [ConcurrencyBanner.test.tsx](../../../../src/shared/ui/ConcurrencyBanner.test.tsx) | [useEditPage.tsx](../../../../src/shared/hooks/useEditPage.tsx) |

## P12 · Carga y recuperación

Casos T45–T48.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [sonner.tsx](../../../../src/shared/ui/sonner.tsx) | 94 | Conservar | [sonner.test.tsx](../../../../src/shared/ui/sonner.test.tsx) | [UsersPage.tsx](../../../../src/areas/business/users/pages/UsersPage.tsx) |
| [LoadErrorPage.tsx](../../../../src/shared/ui/LoadErrorPage.tsx) | 41 | Conservar | [LoadErrorPage.test.tsx](../../../../src/shared/ui/LoadErrorPage.test.tsx) | [UserDetailPage.tsx](../../../../src/areas/business/users/pages/UserDetailPage.tsx) |
| [Banner.tsx](../../../../src/shared/ui/Banner.tsx) | 22 | Conservar | [Banner.test.tsx](../../../../src/shared/ui/Banner.test.tsx) | [UserDetailPage.tsx](../../../../src/areas/business/users/pages/UserDetailPage.tsx) |
| [NotFoundPage.tsx](../../../../src/shared/ui/NotFoundPage.tsx) | 21 | Conservar | Buscar | [UserDetailPage.tsx](../../../../src/areas/business/users/pages/UserDetailPage.tsx) |
| [EmptyState.tsx](../../../../src/shared/ui/EmptyState.tsx) | 18 | Conservar | [EmptyState.test.tsx](../../../../src/shared/ui/EmptyState.test.tsx) | [UserDetailPage.tsx](../../../../src/areas/business/users/pages/UserDetailPage.tsx) |
| [ImportantNotice.tsx](../../../../src/shared/ui/ImportantNotice.tsx) | 12 | Conservar | [ImportantNotice.test.tsx](../../../../src/shared/ui/ImportantNotice.test.tsx) | [AccountPage.tsx](../../../../src/areas/personal/account/pages/AccountPage.tsx) |
| [PageLoading.tsx](../../../../src/shared/ui/PageLoading.tsx) | 12 | Conservar | [PageLoading.test.tsx](../../../../src/shared/ui/PageLoading.test.tsx) | [routes.tsx](../../../../src/app/routes.tsx) |
| [Spinner.tsx](../../../../src/shared/ui/Spinner.tsx) | 10 | Conservar | [Spinner.test.tsx](../../../../src/shared/ui/Spinner.test.tsx) | [DataTable.tsx](../../../../src/shared/ui/DataTable.tsx) |
| [skeleton.tsx](../../../../src/shared/ui/skeleton.tsx) | 6 | Conservar | Buscar | [PublishDialog.tsx](../../../../src/modules/forms/components/PublishDialog.tsx) |
| [ForbiddenPage.tsx](../../../../src/shared/ui/ForbiddenPage.tsx) | 3 | Conservar | Buscar | [ForbiddenPage.tsx](../../../../src/areas/public/errors/pages/ForbiddenPage.tsx) |
| [ErrorPageFrame.tsx](../../../../src/shared/ui/ErrorPageFrame.tsx) | 2 | Conservar | Buscar | [ErrorPageFrame.tsx](../../../../src/areas/public/errors/pages/ErrorPageFrame.tsx) |

## P13 · Alcance y delegación

Casos T49–T52.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [PermissionPicker.tsx](../../../../src/shared/ui/PermissionPicker.tsx) | 4 | Piloto | [PermissionPicker.test.tsx](../../../../src/shared/ui/PermissionPicker.test.tsx) | [RoleEditorPage.tsx](../../../../src/areas/business/roles/pages/RoleEditorPage.tsx) |

## P14 · Avisos y conversación

Casos T53–T56.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [InvitationDelivery.tsx](../../../../src/shared/ui/InvitationDelivery.tsx) | 8 | Piloto | [InvitationDelivery.test.tsx](../../../../src/shared/ui/InvitationDelivery.test.tsx) | [columns.tsx](../../../../src/areas/business/users/columns.tsx) |
| [ConversationTopicsBadge.tsx](../../../../src/shared/ui/ConversationTopicsBadge.tsx) | 2 | Conservar | Buscar | [MissingFormsBadge.tsx](../../../../src/modules/forms/components/MissingFormsBadge.tsx) |
| [ConversationTopicsPage.tsx](../../../../src/shared/ui/ConversationTopicsPage.tsx) | 2 | Conservar | Buscar | [MissingFormsPage.tsx](../../../../src/modules/forms/pages/MissingFormsPage.tsx) |
| [app/AppNotices.tsx](../../../../src/shared/ui/app/AppNotices.tsx) | 2 | Conservar | [Compartida](../../../../src/shared/ui/app/app.test.tsx) | [AppShell.tsx](../../../../src/layouts/AppShell.tsx) |

## P15 · Archivos y evidencia

Casos T57–T60.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [FileThumbnail.tsx](../../../../src/shared/ui/FileThumbnail.tsx) | 5 | Conservar | Buscar | [PhotoViewer.tsx](../../../../src/shared/ui/PhotoViewer.tsx) |
| [PhotoViewer.tsx](../../../../src/shared/ui/PhotoViewer.tsx) | 5 | Conservar | [PhotoViewer.test.tsx](../../../../src/shared/ui/PhotoViewer.test.tsx) | [EntryFiles.tsx](../../../../src/modules/forms/components/entry/EntryFiles.tsx) |
| [FileDownloadLink.tsx](../../../../src/shared/ui/FileDownloadLink.tsx) | 4 | Conservar | Buscar | [PhotoViewer.tsx](../../../../src/shared/ui/PhotoViewer.tsx) |
| [PdfViewer.tsx](../../../../src/shared/ui/PdfViewer.tsx) | 2 | Conservar | Buscar | [PdfPage.tsx](../../../../src/modules/forms/components/pdf/PdfPage.tsx) |

## P16 · Identidad y público

Casos T61–T64.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [OtpInput.tsx](../../../../src/shared/ui/OtpInput.tsx) | 4 | Conservar | [OtpInput.test.tsx](../../../../src/shared/ui/OtpInput.test.tsx) | [AuthCodeStep.tsx](../../../../src/areas/public/auth/components/AuthCodeStep.tsx) |
| [PublicPageCard.tsx](../../../../src/shared/ui/PublicPageCard.tsx) | 3 | Conservar | [PublicPageCard.test.tsx](../../../../src/shared/ui/PublicPageCard.test.tsx) | [PublicPage.tsx](../../../../src/areas/storefront/site/pages/PublicPage.tsx) |
| [QrCode.tsx](../../../../src/shared/ui/QrCode.tsx) | 1 | Conservar | Buscar | [PlatformFactorStep.tsx](../../../../src/areas/public/auth/components/PlatformFactorStep.tsx) |

## P17 · Métricas y formato

Casos T65–T68.

| Pieza | Uso | Tratamiento | Prueba | Ejemplo de integración |
| --- | ---: | --- | --- | --- |
| [format/DateText.tsx](../../../../src/shared/ui/format/DateText.tsx) | 48 | Conservar | [format/DateText.test.tsx](../../../../src/shared/ui/format/DateText.test.tsx) | [columns.tsx](../../../../src/areas/business/users/columns.tsx) |
| [format/NumberText.tsx](../../../../src/shared/ui/format/NumberText.tsx) | 29 | Conservar | [format/NumberText.test.tsx](../../../../src/shared/ui/format/NumberText.test.tsx) | [columns.tsx](../../../../src/areas/business/roles/columns.tsx) |
| [format/PhoneText.tsx](../../../../src/shared/ui/format/PhoneText.tsx) | 16 | Conservar | [format/PhoneText.test.tsx](../../../../src/shared/ui/format/PhoneText.test.tsx) | [columns.tsx](../../../../src/areas/business/users/columns.tsx) |
| [format/MoneyText.tsx](../../../../src/shared/ui/format/MoneyText.tsx) | 9 | Conservar | [format/MoneyText.test.tsx](../../../../src/shared/ui/format/MoneyText.test.tsx) | [DataTable.tsx](../../../../src/shared/ui/DataTable.tsx) |
| [format/EmailText.tsx](../../../../src/shared/ui/format/EmailText.tsx) | 8 | Conservar | [format/EmailText.test.tsx](../../../../src/shared/ui/format/EmailText.test.tsx) | [columns.tsx](../../../../src/areas/business/users/columns.tsx) |
| [format/FileSizeText.tsx](../../../../src/shared/ui/format/FileSizeText.tsx) | 7 | Conservar | Buscar | [DataTable.tsx](../../../../src/shared/ui/DataTable.tsx) |
| [format/TimeZoneText.tsx](../../../../src/shared/ui/format/TimeZoneText.tsx) | 4 | Conservar | [format/TimeZoneText.test.tsx](../../../../src/shared/ui/format/TimeZoneText.test.tsx) | [columns.tsx](../../../../src/areas/business/companies/columns.tsx) |
| [format/PercentText.tsx](../../../../src/shared/ui/format/PercentText.tsx) | 3 | Conservar | [format/PercentText.test.tsx](../../../../src/shared/ui/format/PercentText.test.tsx) | [DataTable.tsx](../../../../src/shared/ui/DataTable.tsx) |
| [format/TaxIdText.tsx](../../../../src/shared/ui/format/TaxIdText.tsx) | 3 | Conservar | [format/TaxIdText.test.tsx](../../../../src/shared/ui/format/TaxIdText.test.tsx) | [columns.tsx](../../../../src/areas/business/companies/columns.tsx) |
| [format/CultureText.tsx](../../../../src/shared/ui/format/CultureText.tsx) | 2 | Conservar | Buscar | [SettingsPage.tsx](../../../../src/areas/business/settings/pages/SettingsPage.tsx) |
| [format/DateInTimeZoneText.tsx](../../../../src/shared/ui/format/DateInTimeZoneText.tsx) | 2 | Conservar | Buscar | [PendingDeletionPanel.tsx](../../../../src/areas/public/auth/components/PendingDeletionPanel.tsx) |
| [format/CurrencyText.tsx](../../../../src/shared/ui/format/CurrencyText.tsx) | 1 | Conservar | Buscar | [SettingsPage.tsx](../../../../src/areas/business/settings/pages/SettingsPage.tsx) |
| [format/DateRangeText.tsx](../../../../src/shared/ui/format/DateRangeText.tsx) | 1 | Conservar | Buscar | [DataTable.tsx](../../../../src/shared/ui/DataTable.tsx) |
| [format/DurationText.tsx](../../../../src/shared/ui/format/DurationText.tsx) | 1 | Conservar | Buscar | [DataTable.tsx](../../../../src/shared/ui/DataTable.tsx) |

## P18 · Conexión y vigencia

Casos T69–T72.

La conexión tiene dueño de módulo. Combina P07–P13 y P17. Conservar en Integraciones y Asistente el estado del destino y la política de credenciales. Ningún archivo de shared/ui conoce proveedores.
