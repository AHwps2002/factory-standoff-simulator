using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Factory Standoff Simulator")]
[assembly: AssemblyDescription("Factory Standoff Simulator")]
[assembly: AssemblyCompany("AHwps2002")]
[assembly: AssemblyProduct("Factory Standoff Simulator")]
[assembly: AssemblyCopyright("Copyright © 2026 AHwps2002")]
[assembly: AssemblyVersion("0.45.0.0")]
[assembly: AssemblyFileVersion("0.45.0.0")]

namespace FactoryStandoffDesktop
{
    internal static class Program
    {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool DeleteFile(string fileName);

        private static void RemoveZoneIdentifier(string filePath)
        {
            if (string.IsNullOrEmpty(filePath) || !File.Exists(filePath)) return;
            try { DeleteFile(filePath + ":Zone.Identifier"); } catch (Exception) { }
        }

        private static void RemoveZoneIdentifiersFromFolder(string folder)
        {
            if (string.IsNullOrEmpty(folder) || !Directory.Exists(folder)) return;
            try
            {
                foreach (string file in Directory.EnumerateFiles(folder, "*", SearchOption.AllDirectories))
                {
                    RemoveZoneIdentifier(file);
                }
            }
            catch (Exception) { }
        }

        [STAThread]
        private static void Main(string[] args)
        {
            // A downloaded ZIP marks every extracted file as coming from the internet.
            // Windows SmartScreen can then block or query the network on every launch.
            // The first launch may still show the prompt; once this code runs, the
            // Zone.Identifier streams are removed and later launches are local files.
            RemoveZoneIdentifier(Application.ExecutablePath);
            RemoveZoneIdentifiersFromFolder(AppDomain.CurrentDomain.BaseDirectory);

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm(args));
        }
    }

    public class MainForm : Form
    {
        private readonly WebView2 webView;
        private readonly bool smokeTest;
        private readonly string smokeOut;
        private readonly string userDataOverride;
        private bool smokeDone;
        private FileStream saveStream;
        private string savePath;

        public MainForm(string[] args)
        {
            smokeTest = args.Any(a => string.Equals(a, "--smoke-test", StringComparison.OrdinalIgnoreCase));
            string smokeArg = args.FirstOrDefault(a => a.StartsWith("--smoke-out=", StringComparison.OrdinalIgnoreCase));
            smokeOut = smokeArg != null ? smokeArg.Substring("--smoke-out=".Length) : Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "smoke-result.json");
            string userDataArg = args.FirstOrDefault(a => a.StartsWith("--user-data-dir=", StringComparison.OrdinalIgnoreCase));
            userDataOverride = userDataArg != null ? userDataArg.Substring("--user-data-dir=".Length) : null;

            Text = "Factory Standoff Simulator";
            Width = 1500;
            Height = 1000;
            MinimumSize = new Size(1100, 700);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(13, 17, 21);

            string iconPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "icon.ico");
            if (File.Exists(iconPath)) Icon = new Icon(iconPath);

            webView = new WebView2();
            webView.Dock = DockStyle.Fill;
            webView.DefaultBackgroundColor = Color.FromArgb(13, 17, 21);
            Controls.Add(webView);

            Load += OnFormLoad;
            FormClosing += OnFormClosing;
        }

        private void OnFormClosing(object sender, FormClosingEventArgs e)
        {
            CloseSaveStream(true);
        }

        private async void OnFormLoad(object sender, EventArgs e)
        {
            try
            {
                string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                string webRoot = Path.Combine(baseDir, "web");
                if (!Directory.Exists(webRoot)) throw new DirectoryNotFoundException("找不到 web 资源目录：" + webRoot);

                string userData = ResolveUserDataFolder();

                CoreWebView2Environment environment = await CoreWebView2Environment.CreateAsync(null, userData);
                await webView.EnsureCoreWebView2Async(environment);
                CoreWebView2 core = webView.CoreWebView2;

                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;

                core.SetVirtualHostNameToFolderMapping(
                    "app.local",
                    webRoot,
                    CoreWebView2HostResourceAccessKind.Allow
                );

                core.NewWindowRequested += OnNewWindowRequested;
                core.NavigationStarting += OnNavigationStarting;
                core.DownloadStarting += OnDownloadStarting;
                core.NavigationCompleted += OnNavigationCompleted;
                core.WebMessageReceived += OnWebMessageReceived;

                webView.Source = new Uri("https://app.local/index.html?desktop=1");
            }
            catch (Exception ex)
            {
                HandleFatal(ex);
            }
        }

        private string ResolveUserDataFolder()
        {
            List<string> candidates = new List<string>();
            if (!string.IsNullOrEmpty(userDataOverride)) candidates.Add(userDataOverride);
            candidates.Add(Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "Factory Standoff Simulator",
                "WebView2"
            ));
            candidates.Add(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "userdata", "WebView2"));
            candidates.Add(Path.Combine(Path.GetTempPath(), "Factory Standoff Simulator", "WebView2"));

            Exception lastError = null;
            foreach (string candidate in candidates)
            {
                try
                {
                    Directory.CreateDirectory(candidate);
                    return candidate;
                }
                catch (Exception ex)
                {
                    lastError = ex;
                }
            }
            throw new Exception("无法创建 WebView2 用户数据目录。", lastError);
        }

        private void OnNewWindowRequested(object sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            e.Handled = true;
            OpenExternal(e.Uri);
        }

        private void OnNavigationStarting(object sender, CoreWebView2NavigationStartingEventArgs e)
        {
            string uri = e.Uri ?? string.Empty;
            if (uri.StartsWith("https://app.local/", StringComparison.OrdinalIgnoreCase)
                || uri.StartsWith("http://app.local/", StringComparison.OrdinalIgnoreCase)
                || uri.Equals("about:blank", StringComparison.OrdinalIgnoreCase))
            {
                return;
            }
            e.Cancel = true;
            OpenExternal(uri);
        }

        private void OnWebMessageReceived(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            string message = e.TryGetWebMessageAsString();
            if (string.IsNullOrEmpty(message)) return;

            if (message == "fs-save-ping")
            {
                PostWebMessage("fs-save-pong");
                return;
            }
            if (message.StartsWith("fs-save-begin|", StringComparison.Ordinal))
            {
                BeginHostSave(message.Substring("fs-save-begin|".Length));
                return;
            }
            if (message.StartsWith("fs-save-chunk|", StringComparison.Ordinal))
            {
                if (saveStream == null)
                {
                    PostWebMessage("fs-save-error|No active save.");
                    return;
                }
                try
                {
                    byte[] data = Convert.FromBase64String(message.Substring("fs-save-chunk|".Length));
                    saveStream.Write(data, 0, data.Length);
                }
                catch (Exception ex)
                {
                    CloseSaveStream(true);
                    PostWebMessage("fs-save-error|" + CleanMessage(ex.Message));
                }
                return;
            }
            if (message == "fs-save-end")
            {
                if (saveStream == null)
                {
                    PostWebMessage("fs-save-error|No active save.");
                    return;
                }
                string completedPath = savePath;
                try
                {
                    saveStream.Flush();
                    CloseSaveStream(false);
                    savePath = null;
                    PostWebMessage("fs-save-finished|" + completedPath);
                }
                catch (Exception ex)
                {
                    CloseSaveStream(true);
                    PostWebMessage("fs-save-error|" + CleanMessage(ex.Message));
                }
                return;
            }
            if (message == "fs-save-cancel")
            {
                CloseSaveStream(true);
                PostWebMessage("fs-save-cancel");
            }
        }

        private void BeginHostSave(string payload)
        {
            if (saveStream != null)
            {
                PostWebMessage("fs-save-error|A save is already in progress.");
                return;
            }
            string language = "zh";
            string suggested = "factory-standoff-export.json";
            int separator = payload.IndexOf('|');
            if (separator >= 0)
            {
                language = payload.Substring(0, separator);
                suggested = payload.Substring(separator + 1);
            }
            else if (!string.IsNullOrEmpty(payload))
            {
                suggested = payload;
            }
            suggested = Path.GetFileName(suggested ?? string.Empty);
            if (string.IsNullOrWhiteSpace(suggested)) suggested = "factory-standoff-export.json";

            using (SaveFileDialog dialog = new SaveFileDialog())
            {
                bool english = string.Equals(language, "en", StringComparison.OrdinalIgnoreCase);
                dialog.Title = english ? "Save file" : "保存文件";
                dialog.FileName = suggested;
                dialog.InitialDirectory = GetDownloadsFolder();
                dialog.Filter = english
                    ? "JSON files (*.json)|*.json|All files (*.*)|*.*"
                    : "JSON 文件 (*.json)|*.json|所有文件 (*.*)|*.*";
                dialog.DefaultExt = "json";
                dialog.AddExtension = true;
                dialog.OverwritePrompt = true;
                if (dialog.ShowDialog(this) != DialogResult.OK)
                {
                    PostWebMessage("fs-save-cancel");
                    return;
                }
                try
                {
                    savePath = dialog.FileName;
                    saveStream = new FileStream(savePath, FileMode.Create, FileAccess.Write, FileShare.None);
                    PostWebMessage("fs-save-ready");
                }
                catch (Exception ex)
                {
                    savePath = null;
                    saveStream = null;
                    PostWebMessage("fs-save-error|" + CleanMessage(ex.Message));
                }
            }
        }

        private string GetDownloadsFolder()
        {
            string downloads = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads");
            if (Directory.Exists(downloads)) return downloads;
            return Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
        }

        private void PostWebMessage(string message)
        {
            try
            {
                if (webView != null && webView.CoreWebView2 != null)
                {
                    webView.CoreWebView2.PostWebMessageAsString(message);
                }
            }
            catch (Exception) { }
        }

        private void CloseSaveStream(bool deleteFile)
        {
            if (saveStream != null)
            {
                try { saveStream.Dispose(); } catch (Exception) { }
                saveStream = null;
            }
            if (deleteFile && !string.IsNullOrEmpty(savePath))
            {
                try { File.Delete(savePath); } catch (Exception) { }
                savePath = null;
            }
        }

        private static string CleanMessage(string message)
        {
            return (message ?? string.Empty).Replace("|", " ").Replace("\r", " ").Replace("\n", " ");
        }

        private void OnDownloadStarting(object sender, CoreWebView2DownloadStartingEventArgs e)
        {
            if (smokeTest)
            {
                e.Cancel = true;
                e.Handled = true;
                return;
            }

            string suggested = "download.bin";
            try
            {
                string resultPath = e.ResultFilePath;
                if (!string.IsNullOrEmpty(resultPath)) suggested = Path.GetFileName(resultPath);
            }
            catch (Exception) { }

            using (SaveFileDialog dialog = new SaveFileDialog())
            {
                dialog.Title = "保存文件";
                dialog.FileName = suggested;
                dialog.InitialDirectory = GetDownloadsFolder();
                dialog.Filter = "JSON 文件 (*.json)|*.json|所有文件 (*.*)|*.*";
                dialog.DefaultExt = "json";
                dialog.AddExtension = true;
                dialog.OverwritePrompt = true;

                if (dialog.ShowDialog(this) == DialogResult.OK)
                {
                    e.ResultFilePath = dialog.FileName;
                    e.Handled = true;
                }
                else
                {
                    e.Cancel = true;
                    e.Handled = true;
                }
            }
        }

        private async void OnNavigationCompleted(object sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            if (!smokeTest || smokeDone) return;
            smokeDone = true;

            try
            {
                if (!e.IsSuccess) throw new Exception("导航失败：" + e.WebErrorStatus);
                await Task.Delay(1200);

                string engine = await webView.CoreWebView2.ExecuteScriptAsync("!!window.FactoryStandoffEngine");
                string app = await webView.CoreWebView2.ExecuteScriptAsync("!!window.FactoryStandoffApp");
                string stage = await webView.CoreWebView2.ExecuteScriptAsync(
                    "window.FactoryStandoffApp ? window.FactoryStandoffApp.getState().stage : 'missing'"
                );
                string scenario = await webView.CoreWebView2.ExecuteScriptAsync(
                    "window.FactoryStandoffApp ? window.FactoryStandoffApp.getState().scenarioName : 'missing'"
                );

                string outcome = "{\"engine\":" + engine
                    + ",\"app\":" + app
                    + ",\"stage\":" + stage
                    + ",\"scenario\":" + scenario + "}";
                File.WriteAllText(smokeOut, outcome, Encoding.UTF8);
                Environment.Exit(engine == "true" && app == "true" ? 0 : 1);
            }
            catch (Exception ex)
            {
                try
                {
                    File.WriteAllText(smokeOut, "{\"ok\":false,\"error\":\"" + EscapeJson(ex.Message) + "\"}", Encoding.UTF8);
                }
                catch (Exception) { }
                Environment.Exit(1);
            }
        }

        private void HandleFatal(Exception ex)
        {
            if (smokeTest)
            {
                try
                {
                    File.WriteAllText(smokeOut, "{\"ok\":false,\"error\":\"" + EscapeJson(ex.Message) + "\"}", Encoding.UTF8);
                }
                catch (Exception) { }
                Environment.Exit(1);
                return;
            }

            MessageBox.Show(
                "无法启动内置浏览器 WebView2。\n\n" + ex.Message +
                "\n\n请安装 Microsoft Edge WebView2 Runtime。",
                "Factory Standoff Simulator",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
            Close();
        }

        private static void OpenExternal(string uri)
        {
            if (string.IsNullOrEmpty(uri)) return;
            if (!uri.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
                && !uri.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
                && !uri.StartsWith("mailto:", StringComparison.OrdinalIgnoreCase))
            {
                return;
            }
            try
            {
                Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true });
            }
            catch (Exception) { }
        }

        private static string EscapeJson(string text)
        {
            return (text ?? string.Empty)
                .Replace("\\", "\\\\")
                .Replace("\"", "\\\"")
                .Replace("\r", "\\r")
                .Replace("\n", "\\n");
        }
    }
}
