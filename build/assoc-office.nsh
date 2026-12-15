; Register the one OfficeHydra executable as an Open With choice for .docx,
; .xlsx and .pptx. Each format keeps its own ProgID, but every command points at
; the same exe, which opens the matching tab. The user's default handler is
; deliberately left alone.

!macro OfficeHydraFormat EXT PROGID LABEL
  WriteRegStr HKCU "Software\Classes\${PROGID}" "" "${LABEL}"
  WriteRegStr HKCU "Software\Classes\${PROGID}\DefaultIcon" "" "$INSTDIR\OfficeHydra.exe,0"
  WriteRegStr HKCU "Software\Classes\${PROGID}\shell\open" "" "Open with OfficeHydra"
  WriteRegStr HKCU "Software\Classes\${PROGID}\shell\open\command" "" '"$INSTDIR\OfficeHydra.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\${PROGID}\Application" "ApplicationName" "OfficeHydra"
  WriteRegNone HKCU "Software\Classes\${EXT}\OpenWithProgids" "${PROGID}"
!macroend

!macro OfficeHydraForget EXT PROGID
  DeleteRegValue HKCU "Software\Classes\${EXT}\OpenWithProgids" "${PROGID}"
  ReadRegStr $R9 HKCU "Software\Classes\${EXT}" ""
  StrCmp $R9 "${PROGID}" 0 +2
    DeleteRegValue HKCU "Software\Classes\${EXT}" ""
  ReadRegStr $R9 HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\${EXT}\UserChoice" "ProgId"
  StrCmp $R9 "${PROGID}" 0 +2
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\${EXT}\UserChoice"
  DeleteRegKey HKCU "Software\Classes\${PROGID}"
!macroend

!macro customInstall
  !insertmacro OfficeHydraFormat ".docx" "OfficeHydra.Docs.Document" "OfficeHydra document"
  !insertmacro OfficeHydraFormat ".xlsx" "OfficeHydra.Sheets.Workbook" "OfficeHydra workbook"
  !insertmacro OfficeHydraFormat ".pptx" "OfficeHydra.Slides.Presentation" "OfficeHydra presentation"
!macroend

!macro customUnInstall
  !insertmacro OfficeHydraForget ".docx" "OfficeHydra.Docs.Document"
  !insertmacro OfficeHydraForget ".xlsx" "OfficeHydra.Sheets.Workbook"
  !insertmacro OfficeHydraForget ".pptx" "OfficeHydra.Slides.Presentation"
!macroend
