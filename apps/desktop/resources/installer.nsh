!include "StrFunc.nsh"
!ifdef BUILD_UNINSTALLER
  ${UnStrRep}
  !define T3StrRep '${UnStrRep}'
!else
  ${StrRep}
  !define T3StrRep '${StrRep}'
  Var t3AppWasRunning
!endif

!macro customAppRunningMessages
  !ifndef BUILD_UNINSTALLER
    StrCpy $t3AppWasRunning 1
  !endif
  Push $0
  Push $1
  ${If} $IsPowerShellAvailable == 0
    System::Call 'kernel32::SetEnvironmentVariable(t "T3CODE_INSTALL_DIR", t "$INSTDIR")'
    nsExec::ExecToStack /TIMEOUT=${POWERSHELL_TIMEOUT_MS} `"$PowerShellPath" -NoProfile -NonInteractive -C "Get-CimInstance -ClassName Win32_Process | Where-Object { $$_.ExecutablePath -and [IO.Path]::GetDirectoryName($$_.ExecutablePath) -eq $$env:T3CODE_INSTALL_DIR } | ForEach-Object { [IO.Path]::GetFileNameWithoutExtension($$_.ExecutablePath) } | Where-Object { $$_ -in 'T3 Code (Alpha)', 'T3 Code (Beta)', 'T3 Code (Nightly)' } | Select-Object -First 1 | ForEach-Object { [Console]::Write($$_) }"`
    Pop $0
    Pop $1
    System::Call 'kernel32::SetEnvironmentVariable(t "T3CODE_INSTALL_DIR", p 0)'
    ${If} $0 == 0
      ${If} $1 == "T3 Code (Alpha)"
      ${OrIf} $1 == "T3 Code (Beta)"
      ${OrIf} $1 == "T3 Code (Nightly)"
        ${T3StrRep} $appRunningMessage $appRunningMessage "${PRODUCT_NAME}" $1
        ${T3StrRep} $appClosingMessage $appClosingMessage "${PRODUCT_NAME}" $1
        ${T3StrRep} $appCannotBeClosedMessage $appCannotBeClosedMessage "${PRODUCT_NAME}" $1
      ${EndIf}
    ${EndIf}
  ${EndIf}
  Pop $1
  Pop $0
!macroend

!macro customInstall
  !ifndef DO_NOT_CREATE_START_MENU_SHORTCUT
    ${IfNot} ${FileExists} "$newStartMenuLink"
      !insertmacro createMenuDirectory
      CreateShortCut "$newStartMenuLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
      ClearErrors
      WinShell::SetLnkAUMI "$newStartMenuLink" "${APP_ID}"
    ${EndIf}
  !endif

  # The template relaunches after a silent install only with --force-run, which WinGet does not pass.
  ${If} ${Silent}
  ${AndIfNot} ${isForceRun}
  ${AndIf} $t3AppWasRunning == 1
    HideWindow
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" ""
  ${EndIf}
!macroend

# --- The HotBox wizard: a full-window pixel fire, one button to install, one to open the app. ---
# Read here, because inside a macro it would name the folder of the script that expands it.
!define HB_ART "${__FILEDIR__}\installer"
!define MUI_BGCOLOR "0B0711"
!define MUI_TEXTCOLOR "FFF1D6"

!ifndef BUILD_UNINSTALLER
  !include LogicLib.nsh
  !include WinMessages.nsh
  !include nsDialogs.nsh

  !define HB_FRAMES 12
  Var hbDialog
  Var hbImage
  Var hbScene
  Var hbFrame
  Var hbWidth
  Var hbHeight

  # Puts one picture in the static control $hbImage, scaled to it, and frees the one before.
  !macro hbShowPicture FILE
    Push $0
    Push $1
    System::Call 'user32::LoadImage(p 0, t "$PLUGINSDIR\${FILE}.bmp", i 0, i $hbWidth, i $hbHeight, i 0x2010) p .r0'
    SendMessage $hbImage ${STM_SETIMAGE} 0 $0 $1
    ${If} $1 <> 0
      System::Call 'gdi32::DeleteObject(p r1)'
    ${EndIf}
    Pop $1
    Pop $0
  !macroend

  # $R0..$R3 become the left, top, width and height of the window's whole picture area.
  !macro hbPictureArea
    GetDlgItem $1 $HWNDPARENT 1044
    System::Call '*(i, i, i, i) p .r2'
    System::Call 'user32::GetWindowRect(p r1, p r2)'
    System::Call 'user32::MapWindowPoints(p 0, p $HWNDPARENT, p r2, i 2)'
    System::Call '*$2(i .R0, i .R1, i .R2, i .R3)'
    System::Free $2
    IntOp $R2 $R2 - $R0
    IntOp $R3 $R3 - $R1
    StrCpy $hbWidth $R2
    StrCpy $hbHeight $R3
  !macroend

  # The strip with the buttons goes dark, and the lines and grey labels of the classic wizard go away.
  !macro hbDarkFrame
    SetCtlColors $HWNDPARENT "FFF1D6" "0B0711"
    !insertmacro hbHide 1028
    !insertmacro hbHide 1256
    !insertmacro hbHide 1035
    !insertmacro hbHide 1045
    !insertmacro hbHide 1034
    !insertmacro hbHide 1036
    !insertmacro hbHide 1037
    !insertmacro hbHide 1038
    !insertmacro hbHide 1039
    !insertmacro hbHide 1046
    !insertmacro hbHide 3
  !macroend
  !macro hbHide ID
    GetDlgItem $0 $HWNDPARENT ${ID}
    ShowWindow $0 ${SW_HIDE}
  !macroend

  !macro hbScenePage SCENE NEXT CANCEL
    StrCpy $hbScene "${SCENE}"
    StrCpy $hbFrame 0
    nsDialogs::Create 1044
    Pop $hbDialog
    ${If} $hbDialog == error
      Abort
    ${EndIf}
    !insertmacro hbPictureArea
    !insertmacro hbDarkFrame
    SetCtlColors $hbDialog "" "0B0711"
    ${NSD_CreateBitmap} 0 0 100% 100% ""
    Pop $hbImage
    Call hbDraw
    GetDlgItem $0 $HWNDPARENT 1
    SendMessage $0 ${WM_SETTEXT} 0 "STR:${NEXT}"
    EnableWindow $0 1
    GetDlgItem $0 $HWNDPARENT 2
    SendMessage $0 ${WM_SETTEXT} 0 "STR:${CANCEL}"
    EnableWindow $0 1
    ${NSD_CreateTimer} hbTick 80
    nsDialogs::Show
    ${NSD_KillTimer} hbTick
  !macroend

  !macro customWelcomePage
    Function hbDraw
      !insertmacro hbShowPicture "$hbScene$hbFrame"
    FunctionEnd

    Function hbTick
      IntOp $hbFrame $hbFrame + 1
      IntOp $hbFrame $hbFrame % ${HB_FRAMES}
      Call hbDraw
    FunctionEnd

    Function hbStart
      ${If} ${isUpdated}
        Abort
      ${EndIf}
      InitPluginsDir
      File "/oname=$PLUGINSDIR\progress.bmp" "${HB_ART}\progress.bmp"
      !insertmacro hbFrames
      !insertmacro hbScenePage "start" "Install" "Not now"
    FunctionEnd

    Function hbStartLeave
      ${NSD_KillTimer} hbTick
    FunctionEnd

    Page custom hbStart hbStartLeave
  !macroend

  !macro hbFrame N
    File "/oname=$PLUGINSDIR\start${N}.bmp" "${HB_ART}\start${N}.bmp"
    File "/oname=$PLUGINSDIR\ready${N}.bmp" "${HB_ART}\ready${N}.bmp"
  !macroend
  !macro hbFrames
    !insertmacro hbFrame 0
    !insertmacro hbFrame 1
    !insertmacro hbFrame 2
    !insertmacro hbFrame 3
    !insertmacro hbFrame 4
    !insertmacro hbFrame 5
    !insertmacro hbFrame 6
    !insertmacro hbFrame 7
    !insertmacro hbFrame 8
    !insertmacro hbFrame 9
    !insertmacro hbFrame 10
    !insertmacro hbFrame 11
  !macroend

  # HotBox installs for the person running it, so there is nothing to choose and no admin prompt.
  !macro customInstallMode
    StrCpy $isForceCurrentInstall "1"
  !macroend

  # The page while files are copied: the same scene, with the progress bar set into it.
  !macro customPageAfterChangeDir
    Function hbProgress
      !insertmacro hbPictureArea
      !insertmacro hbDarkFrame
      FindWindow $hbDialog "#32770" "" $HWNDPARENT
      SetCtlColors $hbDialog "" "0B0711"
      System::Call 'user32::SetWindowPos(p $hbDialog, p 0, i R0, i R1, i R2, i R3, i 0x10)'
      # WS_CHILD | WS_VISIBLE | WS_CLIPSIBLINGS | SS_BITMAP, behind the bar.
      System::Call 'user32::CreateWindowEx(i 0, t "STATIC", t "", i 0x5400000E, i 0, i 0, i R2, i R3, p $hbDialog, p 0, p 0, p 0) p .s'
      Pop $hbImage
      !insertmacro hbShowPicture "progress"
      System::Call 'user32::SetWindowPos(p $hbImage, p 1, i 0, i 0, i 0, i 0, i 0x13)'
      GetDlgItem $0 $hbDialog 1006
      ShowWindow $0 ${SW_HIDE}
      GetDlgItem $0 $hbDialog 1016
      ShowWindow $0 ${SW_HIDE}
      GetDlgItem $0 $hbDialog 1027
      ShowWindow $0 ${SW_HIDE}
      GetDlgItem $0 $hbDialog 1004
      System::Call 'uxtheme::SetWindowTheme(p r0, w " ", w " ")'
      SendMessage $0 0x409 0 0x0073FF
      SendMessage $0 0x2001 0 0x43331D
      IntOp $R4 $R2 * 18
      IntOp $R4 $R4 / 100
      IntOp $R5 $R2 * 64
      IntOp $R5 $R5 / 100
      IntOp $R6 $R3 * 51
      IntOp $R6 $R6 / 100
      IntOp $R7 $R3 / 24
      System::Call 'user32::SetWindowPos(p r0, p 0, i R4, i R6, i R5, i R7, i 0x10)'
      GetDlgItem $0 $HWNDPARENT 1
      ShowWindow $0 ${SW_HIDE}
      GetDlgItem $0 $HWNDPARENT 2
      ShowWindow $0 ${SW_HIDE}
    FunctionEnd
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW hbProgress
  !macroend

  !macro customFinishPage
    AutoCloseWindow true

    Function hbReady
      GetDlgItem $0 $HWNDPARENT 1
      ShowWindow $0 ${SW_SHOW}
      GetDlgItem $0 $HWNDPARENT 2
      ShowWindow $0 ${SW_SHOW}
      !insertmacro hbScenePage "ready" "Open HotBox" "Close"
    FunctionEnd

    Function hbReadyLeave
      ${NSD_KillTimer} hbTick
      ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" ""
    FunctionEnd

    Page custom hbReady hbReadyLeave
  !macroend
!endif
