import { spawnSync } from "node:child_process";

/**
 * Keeps a window above all the others. Windows does not let a program take the place of
 * the one in use, and a scene that is covered is neither drawn nor captured.
 */
export function keepInFront(title: string) {
  if (process.platform !== "win32") return;
  const script = `
    Add-Type -Namespace View -Name Window -MemberDefinition '
      [DllImport("user32.dll", CharSet = CharSet.Unicode)]
      public static extern IntPtr FindWindow(string kind, string title);
      [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr window, int how);
      [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr window, int what);
      [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr window);
      [DllImport("user32.dll")] public static extern bool SetWindowPos(
        IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);'
    $window = [View.Window]::FindWindow("Chrome_WidgetWin_1", "${title}")
    if ($window -eq [IntPtr]::Zero) { exit 1 }
    # A window that comes back from being minimized may come to the front.
    [void][View.Window]::ShowWindow($window, 6)
    Start-Sleep -Milliseconds 400
    [void][View.Window]::ShowWindow($window, 9)
    Start-Sleep -Milliseconds 400
    [void][View.Window]::SetForegroundWindow($window)
    # -1 is above all. 0x13 keeps the position, the size and the focus.
    [void][View.Window]::SetWindowPos($window, [IntPtr](-1), 0, 0, 0, 0, 0x13)
    # Whether it worked is in the style of the window, not in the answer.
    if (-not ([View.Window]::GetWindowLong($window, -20) -band 8)) { exit 1 }`;
  const { status, stderr } = spawnSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-EncodedCommand",
      Buffer.from(script, "utf16le").toString("base64"),
    ],
    { encoding: "utf8" },
  );
  if (status !== 0) throw new Error(`the scene is not in front: ${stderr}`);
}
