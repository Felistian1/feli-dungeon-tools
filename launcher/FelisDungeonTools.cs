// Feli's Dungeon Tools – indító
// Elindít egy helyi webszervert (csak ezen a gépen érhető el) a program mappájára, és megnyitja a programot
// egy külön Edge-ablakban (címsor és böngészőgombok nélkül, saját adattárolóval). A tálcán egy ikon jelzi,
// hogy fut; ha minden ablakát bezárod, magától leáll.
//
// A cím mindig ugyanaz (http://localhost:47321), mert a böngésző a mentett adatokat a címhez köti.
// Fordítás: launcher\build.ps1 (a Windows beépített C# fordítójával, .NET Framework 4.x, C# 5).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Management;
using System.Net;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("Feli's Dungeon Tools")]
[assembly: AssemblyProduct("Feli's Dungeon Tools")]
[assembly: AssemblyDescription("Feli's Dungeon Tools indító")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class FelisDungeonTools
{
    const int Port = 47321;
    const string AppName = "Feli's Dungeon Tools";
    static readonly string Url = "http://localhost:" + Port + "/";

    static string root;          // a kiszolgált mappa (ahol az exe van)
    static string profileDir;    // az Edge-ablak saját adattárolója
    static HttpListener listener;
    static NotifyIcon tray;
    static bool usingEdge;
    static int emptyPolls;
    static DateTime startedAt;

    static readonly Dictionary<string, string> Mime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
    {
        { ".html", "text/html; charset=utf-8" }, { ".htm", "text/html; charset=utf-8" },
        { ".js", "text/javascript; charset=utf-8" }, { ".mjs", "text/javascript; charset=utf-8" },
        { ".css", "text/css; charset=utf-8" }, { ".json", "application/json; charset=utf-8" },
        { ".md", "text/plain; charset=utf-8" }, { ".txt", "text/plain; charset=utf-8" },
        { ".pdf", "application/pdf" }, { ".svg", "image/svg+xml" }, { ".png", "image/png" }, { ".jpg", "image/jpeg" }, { ".jpeg", "image/jpeg" },
        { ".gif", "image/gif" }, { ".webp", "image/webp" }, { ".avif", "image/avif" }, { ".ico", "image/x-icon" },
        { ".mp3", "audio/mpeg" }, { ".ogg", "audio/ogg" }, { ".oga", "audio/ogg" }, { ".opus", "audio/ogg" }, { ".wav", "audio/wav" },
        { ".m4a", "audio/mp4" }, { ".aac", "audio/aac" }, { ".flac", "audio/flac" },
        { ".mp4", "video/mp4" }, { ".webm", "video/webm" },
        { ".woff", "font/woff" }, { ".woff2", "font/woff2" }, { ".ttf", "font/ttf" }
    };

    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        root = Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory).TrimEnd('\\') + "\\";
        profileDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "FelisDungeonTools", "EdgeProfile");
        // Újrafordításkor a build.ps1 a még futó régi exe-t félreteszi; a következő induláskor eltakarítjuk.
        try { string old = Path.Combine(root, "launcher", "regi-exe.bak"); if (File.Exists(old)) File.Delete(old); } catch { }

        if (!File.Exists(Path.Combine(root, "index.html")))
        {
            MessageBox.Show("Nem találom az index.html-t az exe mellett.\n\nAz exe-nek a Feli's Dungeon Tools mappájában kell lennie (a többi fájl mellett).",
                AppName, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }

        // Ha már fut egy példány, csak egy új ablakot nyitunk, és kilépünk.
        bool first;
        using (Mutex mutex = new Mutex(true, "FelisDungeonTools.Launcher." + Port, out first))
        {
            if (!first) { OpenWindow(); return; }

            try
            {
                listener = new HttpListener();
                listener.Prefixes.Add(Url);
                listener.Start();
            }
            catch (Exception ex)
            {
                MessageBox.Show("Nem sikerült elindítani a helyi szervert a " + Port + "-es porton.\n\n" +
                    "Lehet, hogy egy másik program használja ezt a portot.\n\n(" + ex.Message + ")",
                    AppName, MessageBoxButtons.OK, MessageBoxIcon.Error);
                return;
            }
            Thread t = new Thread(ServeLoop);
            t.IsBackground = true;
            t.Start();

            ThreadPool.QueueUserWorkItem(delegate { Konyvek.Trim(); });

            SetupTray();
            OpenWindow();
            startedAt = DateTime.Now;

            // Edge-ablak esetén figyeljük, mikor zárul be az utolsó ablak, és akkor leállunk.
            System.Windows.Forms.Timer watch = new System.Windows.Forms.Timer();
            watch.Interval = 2500;
            watch.Tick += delegate { CheckWindows(); };
            watch.Start();

            Application.Run();

            watch.Stop();
            tray.Visible = false;
            tray.Dispose();
            try { listener.Stop(); } catch { }
        }
    }

    // ---------- ablak ----------
    static string FindEdge()
    {
        try
        {
            object v = Microsoft.Win32.Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe", "", null);
            if (v != null && File.Exists(v.ToString())) return v.ToString();
            v = Microsoft.Win32.Registry.GetValue(@"HKEY_CURRENT_USER\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe", "", null);
            if (v != null && File.Exists(v.ToString())) return v.ToString();
        }
        catch { }
        string[] candidates = {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe")
        };
        foreach (string c in candidates) if (File.Exists(c)) return c;
        return null;
    }

    static void OpenWindow()
    {
        string edge = FindEdge();
        try
        {
            if (edge != null)
            {
                Directory.CreateDirectory(profileDir);
                ProcessStartInfo psi = new ProcessStartInfo(edge,
                    "--app=" + Url + " --user-data-dir=\"" + profileDir + "\" --no-first-run --no-default-browser-check --disable-sync --window-size=1440,900" +
                    // a zenelejátszó a VTT fejlécéből is elindítható legyen (a saját ablakában nincs ehhez kattintás)
                    " --autoplay-policy=no-user-gesture-required");
                psi.UseShellExecute = false;
                Process.Start(psi);
                usingEdge = true;
            }
            else
            {
                // Edge nélkül az alapértelmezett böngészőben nyílik meg; ilyenkor a tálcaikonnal kell kilépni.
                Process.Start(Url);
                usingEdge = false;
                if (tray != null) tray.ShowBalloonTip(6000, AppName, "A program a böngésződben nyílt meg. Kilépés: jobb klikk erre az ikonra → Kilépés.", ToolTipIcon.Info);
            }
        }
        catch (Exception ex)
        {
            MessageBox.Show("Nem sikerült megnyitni az ablakot.\n\nKézzel is megnyithatod a böngészőben: " + Url + "\n\n(" + ex.Message + ")",
                AppName, MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    static int CountWindows()
    {
        // az Edge-folyamatok közül azok, amelyek a mi adattárolónkat használják
        int n = 0;
        try
        {
            using (ManagementObjectSearcher s = new ManagementObjectSearcher("SELECT CommandLine FROM Win32_Process WHERE Name = 'msedge.exe'"))
            using (ManagementObjectCollection list = s.Get())
            {
                foreach (ManagementBaseObject o in list)
                {
                    object cl = o["CommandLine"];
                    if (cl != null && cl.ToString().IndexOf(profileDir, StringComparison.OrdinalIgnoreCase) >= 0) n++;
                }
            }
        }
        catch { return -1; }   // ha nem lehet lekérdezni, inkább futva maradunk
        return n;
    }

    static void CheckWindows()
    {
        if (!usingEdge) return;
        if ((DateTime.Now - startedAt).TotalSeconds < 10) return;   // az indulásnak adunk időt
        int n = CountWindows();
        if (n == 0) { if (++emptyPolls >= 2) Application.Exit(); }
        else emptyPolls = 0;
    }

    // ---------- tálcaikon ----------
    static void SetupTray()
    {
        tray = new NotifyIcon();
        try { tray.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { tray.Icon = SystemIcons.Application; }
        tray.Text = AppName + " – fut";
        ContextMenuStrip menu = new ContextMenuStrip();
        menu.Items.Add("Új ablak megnyitása", null, delegate { OpenWindow(); });
        menu.Items.Add("Program mappájának megnyitása", null, delegate { Process.Start("explorer.exe", "\"" + root.TrimEnd('\\') + "\""); });
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Kilépés", null, delegate { Application.Exit(); });
        tray.ContextMenuStrip = menu;
        tray.DoubleClick += delegate { OpenWindow(); };
        tray.Visible = true;
    }

    // ---------- helyi webszerver ----------
    static void ServeLoop()
    {
        while (listener.IsListening)
        {
            HttpListenerContext ctx;
            try { ctx = listener.GetContext(); }
            catch { break; }
            ThreadPool.QueueUserWorkItem(delegate { Handle(ctx); });
        }
    }

    static void Handle(HttpListenerContext ctx)
    {
        HttpListenerResponse res = ctx.Response;
        try
        {
            string method = ctx.Request.HttpMethod;
            // a nyers kérésből dolgozunk: a Url.AbsolutePath a „#” jelet tartalmazó fájlneveket (%23) elrontja
            string rel = Uri.UnescapeDataString(ctx.Request.RawUrl.Split('?')[0]).TrimStart('/').Replace('/', '\\');
            if (method == "POST" && (rel == "__arckepek\\mentes" || rel == "__arckepek\\athelyez")) { PortraitWrite(ctx, rel.EndsWith("mentes")); return; }
            if (method == "POST" && rel == "__automentes") { AutoBackup(ctx); return; }
            if (method != "GET" && method != "HEAD") { res.StatusCode = 405; return; }
            if (rel == "__zenek.json") { SendJson(res, method, MusicList()); return; }
            if (rel == "__arckepek.json") { SendJson(res, method, PortraitList()); return; }
            if (rel == "__vendegek.json") { SendJson(res, method, GuestList()); return; }
            if (rel == "__konyvek.json") { SendJson(res, method, Konyvek.List(root, JsonStr)); return; }
            if (rel.StartsWith("__konyv\\")) { string raw = ctx.Request.RawUrl; Konyvek.Serve(ctx, root, rel.Substring(8), delegate(string k) { return QueryValue(raw, k); }, JsonStr); return; }
            if (rel == "__automentes.json") { SendJson(res, method, AutoBackupList()); return; }
            if (rel.StartsWith("__automentes\\")) { AutoBackupFile(res, method, rel.Substring(13)); return; }
            if (rel.Length == 0) rel = "index.html";
            string path = Path.GetFullPath(Path.Combine(root, rel));
            if (Directory.Exists(path)) path = Path.Combine(path, "index.html");
            // csak a program mappáján belüli fájlok szolgálhatók ki
            if (!path.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !File.Exists(path))
            {
                res.StatusCode = 404;
                byte[] nf = System.Text.Encoding.UTF8.GetBytes("Nincs ilyen fájl.");
                res.ContentType = "text/plain; charset=utf-8";
                res.ContentLength64 = nf.Length;
                if (method == "GET") res.OutputStream.Write(nf, 0, nf.Length);
                return;
            }
            string type;
            if (!Mime.TryGetValue(Path.GetExtension(path), out type)) type = "application/octet-stream";
            res.ContentType = type;
            res.AddHeader("Cache-Control", "no-cache");
            res.AddHeader("Accept-Ranges", "bytes");
            using (FileStream fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
            {
                long len = fs.Length, start = 0, end = len - 1;
                string range = ctx.Request.Headers["Range"];
                // hang / videó tekeréséhez (pl. a hangkeverőben) részleges letöltés
                if (!string.IsNullOrEmpty(range) && range.StartsWith("bytes=") && len > 0)
                {
                    string[] p = range.Substring(6).Split(',')[0].Split('-');
                    long a, b;
                    if (p[0].Length == 0 && long.TryParse(p[1], out b)) { start = Math.Max(0, len - b); }
                    else if (long.TryParse(p[0], out a))
                    {
                        start = a;
                        if (p.Length > 1 && long.TryParse(p[1], out b)) end = Math.Min(b, len - 1);
                    }
                    if (start > end || start >= len)
                    {
                        res.StatusCode = 416;
                        res.AddHeader("Content-Range", "bytes */" + len);
                        return;
                    }
                    res.StatusCode = 206;
                    res.AddHeader("Content-Range", "bytes " + start + "-" + end + "/" + len);
                }
                long count = len == 0 ? 0 : end - start + 1;
                res.ContentLength64 = count;
                if (method == "HEAD" || count == 0) return;
                fs.Seek(start, SeekOrigin.Begin);
                byte[] buf = new byte[81920];
                while (count > 0)
                {
                    int r = fs.Read(buf, 0, (int)Math.Min(buf.Length, count));
                    if (r <= 0) break;
                    res.OutputStream.Write(buf, 0, r);
                    count -= r;
                }
            }
        }
        catch
        {
            try { res.StatusCode = 500; } catch { }
        }
        finally
        {
            try { res.OutputStream.Close(); } catch { }
        }
    }

    // ---------- zenelejátszó: a „Zenék” mappa tartalma ----------
    // A zenelejátszó (zenelejatszo.html) ebből tölti be a számokat. Ha még nincs ilyen mappa, létrehozza (üresen),
    // hogy legyen hova bemásolni a zenéket. Az almappák lejátszási listák lesznek.
    static readonly string[] MusicExt = { ".mp3", ".ogg", ".oga", ".opus", ".wav", ".m4a", ".aac", ".flac", ".webm" };

    static string MusicList()
    {
        string dir = null;
        foreach (string name in new[] { "Zenék", "Zenek", "Music", "Zene" })
        {
            string p = Path.Combine(root, name);
            if (Directory.Exists(p)) { dir = p; break; }
        }
        bool created = false;
        if (dir == null)
        {
            dir = Path.Combine(root, "Zenék");
            try { Directory.CreateDirectory(dir); created = true; } catch { }
        }
        List<string> files = new List<string>();
        try { Collect(dir, 0, MusicExt, files); } catch { }
        files.Sort(StringComparer.CurrentCultureIgnoreCase);
        System.Text.StringBuilder sb = new System.Text.StringBuilder();
        string folderName = Path.GetFileName(dir.TrimEnd('\\'));
        sb.Append("{\"folder\":").Append(JsonStr(folderName)).Append(",\"created\":").Append(created ? "true" : "false").Append(",\"tracks\":[");
        for (int i = 0; i < files.Count; i++)
        {
            string f = files[i];
            string relPath = f.Substring(root.Length).Replace('\\', '/');
            string sub = Path.GetDirectoryName(f).Length > dir.TrimEnd('\\').Length ? Path.GetDirectoryName(f).Substring(dir.TrimEnd('\\').Length + 1).Replace('\\', '/') : "";
            long size = 0;
            try { size = new FileInfo(f).Length; } catch { }
            if (i > 0) sb.Append(',');
            sb.Append("{\"path\":").Append(JsonStr(relPath))
              .Append(",\"name\":").Append(JsonStr(Path.GetFileNameWithoutExtension(f)))
              .Append(",\"list\":").Append(JsonStr(sub))
              .Append(",\"size\":").Append(size).Append('}');
        }
        sb.Append("]}");
        return sb.ToString();
    }

    static void Collect(string dir, int depth, string[] exts, List<string> into)
    {
        foreach (string f in Directory.GetFiles(dir))
            if (Array.IndexOf(exts, Path.GetExtension(f).ToLowerInvariant()) >= 0) into.Add(f);
        if (depth >= 3) return;
        foreach (string d in Directory.GetDirectories(dir))
        {
            if ((new DirectoryInfo(d).Attributes & FileAttributes.Hidden) != 0) continue;
            Collect(d, depth + 1, exts, into);
        }
    }

    // ---------- Arcképcsarnok: az „Arcképek” mappa képei ----------
    // A karakterek.html minden itt talált új képből kártyát készít (a név a fájlnév). Ha nincs ilyen mappa, létrehozza.
    static readonly string[] ImageExt = { ".png", ".jpg", ".jpeg", ".webp", ".gif" };

    static string PortraitList()
    {
        string dir = Path.Combine(root, "Arcképek");
        try { Directory.CreateDirectory(dir); } catch { }
        List<string> files = new List<string>();
        try { Collect(dir, 0, ImageExt, files); } catch { }
        files.Sort(StringComparer.CurrentCultureIgnoreCase);
        System.Text.StringBuilder sb = new System.Text.StringBuilder("{\"folder\":");
        sb.Append(JsonStr("Arcképek")).Append(",\"images\":[");
        for (int i = 0; i < files.Count; i++)
        {
            if (i > 0) sb.Append(',');
            sb.Append("{\"path\":").Append(JsonStr(files[i].Substring(root.Length).Replace('\\', '/')))
              .Append(",\"name\":").Append(JsonStr(Path.GetFileNameWithoutExtension(files[i])))
              .Append('}');
        }
        sb.Append("],\"cards\":[");
        List<string> json = new List<string>();
        try { Collect(dir, 0, new[] { ".json" }, json); } catch { }
        bool firstCard = true;
        foreach (string f in json)
        {
            if (!string.Equals(Path.GetFileName(f), "karakter.json", StringComparison.OrdinalIgnoreCase)) continue;
            if (!firstCard) sb.Append(',');
            firstCard = false;
            sb.Append(JsonStr(f.Substring(root.Length).Replace('\\', '/')));
        }
        sb.Append("]}");
        return sb.ToString();
    }

    // ---------- Arcképcsarnok: írás a karaktermappákba ----------
    // Csak az „Arcképek” egy-egy almappájába írhat, ott is csak a karakter.json és a kep.* fájlt;
    // meglévő képet legfeljebb áthelyez (felülírás nélkül), törölni nem tud.
    static bool SafeFolderName(string n)
    {
        return !string.IsNullOrEmpty(n) && n.Length <= 80 && n.IndexOfAny(Path.GetInvalidFileNameChars()) < 0
            && n != "." && n != ".." && !n.EndsWith(".") && !n.EndsWith(" ");
    }

    static string QueryValue(string rawUrl, string key)
    {
        int q = rawUrl.IndexOf('?');
        if (q < 0) return null;
        foreach (string part in rawUrl.Substring(q + 1).Split('&'))
            if (part.StartsWith(key + "=")) return Uri.UnescapeDataString(part.Substring(key.Length + 1));
        return null;
    }

    static void PortraitWrite(HttpListenerContext ctx, bool save)
    {
        HttpListenerRequest req = ctx.Request;
        HttpListenerResponse res = ctx.Response;
        // más weboldal nem írhat: a kérésnek a program saját oldaláról kell jönnie
        if (req.Headers["Origin"] != "http://localhost:" + Port || req.Headers["X-Feli"] != "1") { res.StatusCode = 403; return; }
        string folder = QueryValue(req.RawUrl, "mappa");
        if (!SafeFolderName(folder)) { res.StatusCode = 400; return; }
        string baseDir = Path.Combine(root, "Arcképek");
        string dir = Path.Combine(baseDir, folder);
        if (save)
        {
            string name = QueryValue(req.RawUrl, "fajl");
            if (name != "karakter.json" && name != "kep.png" && name != "kep.jpg" && name != "kep.webp") { res.StatusCode = 400; return; }
            using (MemoryStream body = new MemoryStream())
            {
                byte[] buf = new byte[81920];
                int r;
                while ((r = req.InputStream.Read(buf, 0, buf.Length)) > 0)
                {
                    body.Write(buf, 0, r);
                    if (body.Length > 30000000) { res.StatusCode = 413; return; }
                }
                Directory.CreateDirectory(dir);
                // előbb ideiglenes fájlba, hogy félbeszakadt mentés ne rontsa el a meglévőt
                string target = Path.Combine(dir, name), tmp = target + ".tmp";
                File.WriteAllBytes(tmp, body.ToArray());
                if (File.Exists(target)) File.Replace(tmp, target, null);
                else File.Move(tmp, target);
            }
        }
        else
        {
            string from = QueryValue(req.RawUrl, "honnan");
            if (from == null) { res.StatusCode = 400; return; }
            string source = Path.GetFullPath(Path.Combine(root, from.Replace('/', '\\')));
            if (!source.StartsWith(baseDir + "\\", StringComparison.OrdinalIgnoreCase)
                || Array.IndexOf(ImageExt, Path.GetExtension(source).ToLowerInvariant()) < 0 || !File.Exists(source)) { res.StatusCode = 404; return; }
            string target = Path.Combine(dir, Path.GetFileName(source));
            if (File.Exists(target)) { res.StatusCode = 409; return; }
            Directory.CreateDirectory(dir);
            File.Move(source, target);
        }
        SendJson(res, "GET", "{\"ok\":true}");
    }

    // Automatikus mentés: a főablak naponta egyszer elküldi a teljes mentést (ugyanaz, mint a „Mentés és költözés”),
    // ez a program mappája melletti mentesek\auto mappába kerül; az utolsó 10 marad meg.
    static void AutoBackup(HttpListenerContext ctx)
    {
        HttpListenerRequest req = ctx.Request;
        HttpListenerResponse res = ctx.Response;
        if (req.Headers["Origin"] != "http://localhost:" + Port || req.Headers["X-Feli"] != "1") { res.StatusCode = 403; return; }
        string dir = Path.GetFullPath(Path.Combine(root, "..", "mentesek", "auto"));
        Directory.CreateDirectory(dir);
        string name = "feli-automentes-" + DateTime.Now.ToString("yyyy-MM-dd_HHmm") + ".json";
        string target = Path.Combine(dir, name), tmp = target + ".tmp";
        long size = 0;
        using (FileStream fs = File.Create(tmp))
        {
            byte[] buf = new byte[81920];
            int r;
            while ((r = req.InputStream.Read(buf, 0, buf.Length)) > 0)
            {
                fs.Write(buf, 0, r); size += r;
                if (size > 800000000) { fs.Close(); File.Delete(tmp); res.StatusCode = 413; return; }
            }
        }
        if (size < 20) { File.Delete(tmp); res.StatusCode = 400; return; }
        if (File.Exists(target)) File.Delete(target);
        File.Move(tmp, target);
        // csak az utolsó 10 automatikus mentés marad
        string[] old = Directory.GetFiles(dir, "feli-automentes-*.json");
        Array.Sort(old, StringComparer.OrdinalIgnoreCase);
        for (int i = 0; i < old.Length - 10; i++) { try { File.Delete(old[i]); } catch { } }
        SendJson(res, "GET", "{\"ok\":true,\"file\":" + JsonStr(name) + ",\"size\":" + size + "}");
    }

    // Az automatikus mentések listája (a legújabb elöl) és egy mentés letöltése – a főmenü „Visszaállítás” ablakához
    static string AutoBackupDir() { return Path.GetFullPath(Path.Combine(root, "..", "mentesek", "auto")); }
    static string AutoBackupList()
    {
        string dir = AutoBackupDir();
        System.Text.StringBuilder sb = new System.Text.StringBuilder("{\"files\":[");
        if (Directory.Exists(dir))
        {
            string[] files = Directory.GetFiles(dir, "feli-automentes-*.json");
            Array.Sort(files, StringComparer.OrdinalIgnoreCase);
            Array.Reverse(files);
            for (int i = 0; i < files.Length; i++)
            {
                FileInfo fi = new FileInfo(files[i]);
                if (i > 0) sb.Append(',');
                sb.Append("{\"name\":").Append(JsonStr(fi.Name)).Append(",\"size\":").Append(fi.Length)
                  .Append(",\"time\":").Append(JsonStr(fi.LastWriteTime.ToString("yyyy-MM-ddTHH:mm:ss"))).Append('}');
            }
        }
        return sb.Append("]}").ToString();
    }
    static void AutoBackupFile(HttpListenerResponse res, string method, string name)
    {
        // csak a saját mentésfájlok, útvonal nélkül
        if (!System.Text.RegularExpressions.Regex.IsMatch(name, "^feli-automentes-[0-9_-]+\\.json$")) { res.StatusCode = 404; return; }
        string path = Path.Combine(AutoBackupDir(), name);
        if (!File.Exists(path)) { res.StatusCode = 404; return; }
        byte[] b = File.ReadAllBytes(path);
        res.ContentType = "application/json; charset=utf-8";
        res.AddHeader("Cache-Control", "no-store");
        res.ContentLength64 = b.Length;
        if (method == "GET") res.OutputStream.Write(b, 0, b.Length);
    }

    // ---------- Feli üstje: a „Vendegek” mappa vendégei ----------
    // Minden almappa (az aláhúzással kezdődőek kivételével) és minden oda dobott kép egy vendég; a szövege a mappa vendeg.txt-je.
    static string GuestList()
    {
        string dir = Path.Combine(root, "Vendegek");
        System.Text.StringBuilder sb = new System.Text.StringBuilder("{\"guests\":[");
        bool first = true;
        if (Directory.Exists(dir))
        {
            string[] dirs = Directory.GetDirectories(dir);
            Array.Sort(dirs, StringComparer.CurrentCultureIgnoreCase);
            foreach (string d in dirs)
            {
                string name = Path.GetFileName(d);
                if (name.StartsWith("_") || name.StartsWith(".")) continue;
                try
                {
                    List<string> imgs = new List<string>(); string txt = null;
                    foreach (string f in Directory.GetFiles(d))
                    {
                        string ext = Path.GetExtension(f).ToLowerInvariant(), fn = Path.GetFileName(f);
                        if (Array.IndexOf(ImageExt, ext) >= 0) imgs.Add(fn);
                        else if (ext == ".txt" && (txt == null || fn.StartsWith("vendeg", StringComparison.OrdinalIgnoreCase))) txt = f;
                    }
                    if (imgs.Count == 0 && txt == null) continue;
                    if (!first) sb.Append(','); first = false;
                    sb.Append("{\"dir\":").Append(JsonStr(name)).Append(",\"text\":").Append(JsonStr(txt == null ? "" : ReadNote(txt))).Append(",\"files\":[");
                    for (int i = 0; i < imgs.Count; i++) { if (i > 0) sb.Append(','); sb.Append(JsonStr(imgs[i])); }
                    sb.Append("]}");
                }
                catch { }   // éppen mentés alatt álló vagy zárolt fájl: ez a vendég most kimarad
            }
            foreach (string f in Directory.GetFiles(dir))
            {
                string fn = Path.GetFileName(f);
                if (fn.StartsWith("_") || Array.IndexOf(ImageExt, Path.GetExtension(f).ToLowerInvariant()) < 0) continue;
                string t = Path.ChangeExtension(f, ".txt"), text = "";
                try { if (File.Exists(t)) text = ReadNote(t); } catch { }
                if (!first) sb.Append(','); first = false;
                sb.Append("{\"dir\":").Append(JsonStr(fn)).Append(",\"loose\":true,\"text\":").Append(JsonStr(text)).Append(",\"files\":[").Append(JsonStr(fn)).Append("]}");
            }
        }
        return sb.Append("]}").ToString();
    }

    // Jegyzettömbből mentett szöveg: UTF-8, UTF-16 vagy a régi magyar Windows-kódolás (1250)
    static string ReadNote(string path)
    {
        byte[] b;
        using (FileStream fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
        {
            b = new byte[(int)Math.Min(fs.Length, 60000)];
            int n = 0, r; while (n < b.Length && (r = fs.Read(b, n, b.Length - n)) > 0) n += r;
        }
        if (b.Length > 1 && b[0] == 0xFF && b[1] == 0xFE) return System.Text.Encoding.Unicode.GetString(b, 2, b.Length - 2);
        try { return new System.Text.UTF8Encoding(false, true).GetString(b).TrimStart((char)0xFEFF); }
        catch { return System.Text.Encoding.GetEncoding(1250).GetString(b); }
    }

    static string JsonStr(string s)
    {
        System.Text.StringBuilder sb = new System.Text.StringBuilder("\"");
        foreach (char c in s)
        {
            if (c == '"') sb.Append("\\\"");
            else if (c == '\\') sb.Append("\\\\");
            else if (c < 0x20) sb.Append("\\u").Append(((int)c).ToString("x4"));
            else sb.Append(c);
        }
        return sb.Append('"').ToString();
    }

    static void SendJson(HttpListenerResponse res, string method, string json)
    {
        byte[] b = System.Text.Encoding.UTF8.GetBytes(json);
        res.ContentType = "application/json; charset=utf-8";
        res.AddHeader("Cache-Control", "no-store");
        res.ContentLength64 = b.Length;
        if (method == "GET") res.OutputStream.Write(b, 0, b.Length);
    }
}
