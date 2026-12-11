!ifndef APP_SOURCE
!define APP_SOURCE "..\dist\win-unpacked"
!endif
!ifndef OUTPUT_FILE
!define OUTPUT_FILE "..\dist\Coinlog-Review-Setup-0.10.6.exe"
!endif
Unicode true
SetCompressor zlib
VIProductVersion "0.10.6.0"
VIAddVersionKey /LANG=1033 "ProductName" "Coinlog Review"
VIAddVersionKey /LANG=1033 "FileDescription" "Coinlog Review Setup"
VIAddVersionKey /LANG=1033 "FileVersion" "0.10.6"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Coinlog"
VIAddVersionKey /LANG=1033 "Comments" "Coinlog NSIS update protocol 1"
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
Var CoinlogUpdate
Var UpdateBackupReady
Var UpdateRelaunched
Function .onInit
 StrCpy $CoinlogUpdate 0
 StrCpy $UpdateBackupReady 0
 StrCpy $UpdateRelaunched 0
 ${GetParameters} $R0
 ClearErrors
 ${GetOptions} $R0 "/COINLOGUPDATE" $R1
 ${IfNot} ${Errors}
  StrCpy $CoinlogUpdate 1
  ClearErrors
  ${GetOptions} $R0 "/WAITPID=" $R1
  ${If} ${Errors}
   SetErrorLevel 2
   Abort
  ${EndIf}
  IntCmp $R1 0 bad_update_pid bad_update_pid +1
  System::Call 'kernel32::OpenProcess(i 0x100000, i 0, i r11) p .r12'
  ${If} $R2 != 0
   System::Call 'kernel32::WaitForSingleObject(p r12, i 120000) i .r13'
   System::Call 'kernel32::CloseHandle(p r12)'
   ${If} $R3 != 0
    SetErrorLevel 3
    Abort
   ${EndIf}
  ${EndIf}
  Sleep 1500
  Goto update_init_done
  bad_update_pid:
   SetErrorLevel 2
   Abort
  update_init_done:
 ${EndIf}
FunctionEnd
Function RestartPreviousVersion
 ${If} $CoinlogUpdate == 1
 ${AndIf} $UpdateRelaunched == 0
  ${If} $UpdateBackupReady == 1
   CopyFiles /SILENT "$PLUGINSDIR\previous\*" "$INSTDIR"
  ${EndIf}
  StrCpy $UpdateRelaunched 1
  Exec '"$INSTDIR\Coinlog Review.exe" --coinlog-update-failed'
 ${EndIf}
FunctionEnd
Function .onInstFailed
 Call RestartPreviousVersion
FunctionEnd
Function .onInstSuccess
 ${If} $CoinlogUpdate == 1
  StrCpy $UpdateRelaunched 1
  Exec '"$INSTDIR\Coinlog Review.exe" --coinlog-updated'
 ${EndIf}
FunctionEnd
Name "Coinlog Review"
OutFile "${OUTPUT_FILE}"
InstallDir "$LOCALAPPDATA\Programs\Coinlog Review"
InstallDirRegKey HKCU "Software\CoinlogReview" "InstallDir"
RequestExecutionLevel user
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Coinlog Review.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Korean"
Section "Install"
 ${If} $CoinlogUpdate == 1
  InitPluginsDir
  CreateDirectory "$PLUGINSDIR\previous"
  ClearErrors
  CopyFiles /SILENT "$INSTDIR\*" "$PLUGINSDIR\previous"
  ${If} ${Errors}
   Call RestartPreviousVersion
   SetErrorLevel 4
   Abort
  ${EndIf}
  StrCpy $UpdateBackupReady 1
 ${EndIf}
 SetOutPath "$INSTDIR"
 ClearErrors
 File /r "${APP_SOURCE}\*"
 ${If} ${Errors}
 ${AndIf} $CoinlogUpdate == 1
  Call RestartPreviousVersion
  SetErrorLevel 5
  Abort
 ${EndIf}
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 WriteRegStr HKCU "Software\CoinlogReview" "InstallDir" "$INSTDIR"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CoinlogReview" "DisplayName" "Coinlog Review"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CoinlogReview" "DisplayVersion" "0.10.6"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CoinlogReview" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
 WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CoinlogReview" "NoModify" 1
 WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CoinlogReview" "NoRepair" 1
 CreateShortcut "$DESKTOP\Coinlog Review.lnk" "$INSTDIR\Coinlog Review.exe"
 CreateDirectory "$SMPROGRAMS\Coinlog Review"
 CreateShortcut "$SMPROGRAMS\Coinlog Review\Coinlog Review.lnk" "$INSTDIR\Coinlog Review.exe"
SectionEnd
Section "Uninstall"
 Delete "$INSTDIR\v8_context_snapshot.bin"
 Delete "$INSTDIR\libEGL.dll"
 Delete "$INSTDIR\chrome_100_percent.pak"
 Delete "$INSTDIR\dxil.dll"
 Delete "$INSTDIR\ffmpeg.dll"
 Delete "$INSTDIR\Coinlog Review.exe"
 Delete "$INSTDIR\vulkan-1.dll"
 Delete "$INSTDIR\LICENSE.electron.txt"
 Delete "$INSTDIR\dxcompiler.dll"
 Delete "$INSTDIR\vk_swiftshader_icd.json"
 Delete "$INSTDIR\chrome_200_percent.pak"
 Delete "$INSTDIR\LICENSES.chromium.html"
 Delete "$INSTDIR\vk_swiftshader.dll"
 Delete "$INSTDIR\icudtl.dat"
 Delete "$INSTDIR\resources.pak"
 Delete "$INSTDIR\d3dcompiler_47.dll"
 Delete "$INSTDIR\snapshot_blob.bin"
 Delete "$INSTDIR\libGLESv2.dll"
 Delete "$INSTDIR\locales\zh-TW.pak"
 Delete "$INSTDIR\locales\id.pak"
 Delete "$INSTDIR\locales\ru.pak"
 Delete "$INSTDIR\locales\ca.pak"
 Delete "$INSTDIR\locales\ko.pak"
 Delete "$INSTDIR\locales\en-GB.pak"
 Delete "$INSTDIR\locales\en-US.pak"
 Delete "$INSTDIR\locales\ml.pak"
 Delete "$INSTDIR\locales\lv.pak"
 Delete "$INSTDIR\locales\fi.pak"
 Delete "$INSTDIR\locales\ta.pak"
 Delete "$INSTDIR\locales\et.pak"
 Delete "$INSTDIR\locales\uk.pak"
 Delete "$INSTDIR\locales\hr.pak"
 Delete "$INSTDIR\locales\he.pak"
 Delete "$INSTDIR\locales\lt.pak"
 Delete "$INSTDIR\locales\ms.pak"
 Delete "$INSTDIR\locales\kn.pak"
 Delete "$INSTDIR\locales\sw.pak"
 Delete "$INSTDIR\locales\af.pak"
 Delete "$INSTDIR\locales\de.pak"
 Delete "$INSTDIR\locales\fr.pak"
 Delete "$INSTDIR\locales\nl.pak"
 Delete "$INSTDIR\locales\zh-CN.pak"
 Delete "$INSTDIR\locales\bg.pak"
 Delete "$INSTDIR\locales\bn.pak"
 Delete "$INSTDIR\locales\hi.pak"
 Delete "$INSTDIR\locales\vi.pak"
 Delete "$INSTDIR\locales\da.pak"
 Delete "$INSTDIR\locales\nb.pak"
 Delete "$INSTDIR\locales\ro.pak"
 Delete "$INSTDIR\locales\pt-PT.pak"
 Delete "$INSTDIR\locales\fil.pak"
 Delete "$INSTDIR\locales\fa.pak"
 Delete "$INSTDIR\locales\ar.pak"
 Delete "$INSTDIR\locales\ur.pak"
 Delete "$INSTDIR\locales\el.pak"
 Delete "$INSTDIR\locales\pl.pak"
 Delete "$INSTDIR\locales\es.pak"
 Delete "$INSTDIR\locales\cs.pak"
 Delete "$INSTDIR\locales\sr.pak"
 Delete "$INSTDIR\locales\mr.pak"
 Delete "$INSTDIR\locales\th.pak"
 Delete "$INSTDIR\locales\pt-BR.pak"
 Delete "$INSTDIR\locales\gu.pak"
 Delete "$INSTDIR\locales\sl.pak"
 Delete "$INSTDIR\locales\sv.pak"
 Delete "$INSTDIR\locales\it.pak"
 Delete "$INSTDIR\locales\hu.pak"
 Delete "$INSTDIR\locales\am.pak"
 Delete "$INSTDIR\locales\sk.pak"
 Delete "$INSTDIR\locales\ja.pak"
 Delete "$INSTDIR\locales\es-419.pak"
 Delete "$INSTDIR\locales\tr.pak"
 Delete "$INSTDIR\locales\te.pak"
 Delete "$INSTDIR\resources\app.asar"
 RMDir "$INSTDIR\locales"
 RMDir "$INSTDIR\resources"
 Delete "$INSTDIR\Uninstall.exe"
 Delete "$DESKTOP\Coinlog Review.lnk"
 Delete "$SMPROGRAMS\Coinlog Review\Coinlog Review.lnk"
 RMDir "$SMPROGRAMS\Coinlog Review"
 RMDir "$INSTDIR"
 DeleteRegKey HKCU "Software\CoinlogReview"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CoinlogReview"
SectionEnd
