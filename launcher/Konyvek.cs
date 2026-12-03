// Könyvespolc: a „PDF BOOKS” mappa PDF-jei, oldalanként kész képként (konyvek.html).
// Az oldalakat a Windows beépített PDF-motorja rajzolja ki (Windows.Data.Pdf), így a 300 MB-os könyv is azonnal nyílik.
// A kész oldalak a %LOCALAPPDATA%\FelisDungeonTools\Konyvek gyorsítótárba kerülnek (legfeljebb 3 GB, a legrégebben használt törlődik).
// Keresés: a „PDF BOOKS\.kereses\<név>.txt” fájlokból (oldalak között \f). Ha hiányzik, és van a gépen Git for Windows,
// annak a pdftotext.exe-jével magától elkészül.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using Windows.Data.Pdf;
using Windows.Foundation;
using Windows.Storage;
using Windows.Storage.Streams;

static class Konyvek
{
    const string Folder = "PDF BOOKS";
    static readonly uint[] Widths = { 220, 1600, 2600 };          // bélyeg, olvasás, nagyítás
    const long CacheLimit = 3000000000L;
    static readonly Guid Bmp = new Guid("69be8bb4-d66d-47c8-865a-ed1589433782");
    static readonly object gate = new object(), textGate = new object();
    static readonly Dictionary<string, Doc> docs = new Dictionary<string, Doc>(StringComparer.OrdinalIgnoreCase);
    static string cacheDir;

    class Doc { public PdfDocument Pdf; public string Stamp; public string Sizes; }

    static void Wait(IAsyncInfo i) { while (i.Status == AsyncStatus.Started) Thread.Sleep(1); }
    static T Get<T>(IAsyncOperation<T> o) { Wait(o); return o.GetResults(); }
    static void Run(IAsyncAction o) { Wait(o); o.GetResults(); }

    static string Stamp(string path)
    {
        FileInfo f = new FileInfo(path);
        return f.Length.ToString("x") + "-" + f.LastWriteTimeUtc.Ticks.ToString("x");
    }

    // sáv: a bélyegképek külön példányból készülnek, hogy ne tartsák fel az olvasott oldalt
    static Doc Open(string path, string lane)
    {
        string key = lane + "|" + path, stamp = Stamp(path);
        lock (gate)
        {
            Doc d;
            if (docs.TryGetValue(key, out d) && d.Stamp == stamp) return d;
            d = new Doc();
            d.Stamp = stamp;
            d.Pdf = Get(PdfDocument.LoadFromFileAsync(Get(StorageFile.GetFileFromPathAsync(path))));
            docs[key] = d;
            return d;
        }
    }

    // csak a könyvmappában tényleg ott lévő .pdf (a kérésben a fájl neve jön, útvonal nélkül)
    static string Find(string root, string name)
    {
        if (string.IsNullOrEmpty(name) || name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 || !name.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase)) return null;
        string p = Path.Combine(root, Folder, name);
        return File.Exists(p) ? p : null;
    }

    public static string List(string root, Func<string, string> js)
    {
        string dir = Path.Combine(root, Folder);
        try { Directory.CreateDirectory(dir); } catch { }
        string[] files = Directory.Exists(dir) ? Directory.GetFiles(dir, "*.pdf") : new string[0];
        Array.Sort(files, StringComparer.CurrentCultureIgnoreCase);
        StringBuilder sb = new StringBuilder("{\"folder\":").Append(js(Folder)).Append(",\"books\":[");
        for (int i = 0; i < files.Length; i++)
        {
            if (i > 0) sb.Append(',');
            sb.Append("{\"file\":").Append(js(Path.GetFileName(files[i]))).Append(",\"size\":").Append(new FileInfo(files[i]).Length);
            try
            {
                Doc d = Open(files[i], "o");
                sb.Append(",\"v\":").Append(js(d.Stamp)).Append(",\"pages\":").Append(d.Pdf.PageCount);
            }
            catch (Exception e) { sb.Append(",\"error\":").Append(js(e.GetBaseException().Message)); }
            sb.Append('}');
        }
        return sb.Append("]}").ToString();
    }

    // az oldalak magasság/szélesség aránya, hogy a görgetősáv betöltés előtt is pontos legyen
    public static string Sizes(string root, string name)
    {
        string path = Find(root, name);
        if (path == null) return null;
        Doc d = Open(path, "o");
        lock (d)
        {
            if (d.Sizes == null)
            {
                StringBuilder sb = new StringBuilder("{\"ratio\":[");
                for (uint i = 0; i < d.Pdf.PageCount; i++)
                {
                    if (i > 0) sb.Append(',');
                    using (PdfPage p = d.Pdf.GetPage(i)) sb.Append((p.Size.Height / p.Size.Width).ToString("0.####", CultureInfo.InvariantCulture));
                }
                d.Sizes = sb.Append("]}").ToString();
            }
            return d.Sizes;
        }
    }

    // egy oldal JPEG-je (gyorsítótárból, vagy most kirajzolva); page 1-től
    public static byte[] Page(string root, string name, string pageText, string widthText)
    {
        string path = Find(root, name);
        uint page, width;
        if (path == null || !uint.TryParse(pageText, out page) || !uint.TryParse(widthText, out width) || Array.IndexOf(Widths, width) < 0) return null;
        Doc d = Open(path, width < 400 ? "b" : "o");
        if (page < 1 || page > d.Pdf.PageCount) return null;
        string file = Path.Combine(CacheFor(name, d.Stamp), page + "-" + width + ".jpg");
        byte[] hit = ReadCache(file);
        if (hit != null) return hit;
        lock (d)
        {
            hit = ReadCache(file);   // közben elkészülhetett
            if (hit != null) return hit;
            byte[] jpg = Render(d.Pdf, page - 1, width);
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(file));
                string tmp = file + ".tmp";
                File.WriteAllBytes(tmp, jpg);
                File.Move(tmp, file);
            }
            catch { }   // gyorsítótár nélkül is megy
            return jpg;
        }
    }

    static byte[] ReadCache(string file)
    {
        try
        {
            if (!File.Exists(file)) return null;
            byte[] b = File.ReadAllBytes(file);
            try { File.SetLastWriteTimeUtc(file, DateTime.UtcNow); } catch { }   // ebből tudjuk, mi a régen használt
            return b;
        }
        catch { return null; }
    }

    static byte[] Render(PdfDocument pdf, uint index, uint width)
    {
        using (PdfPage p = pdf.GetPage(index))
        using (InMemoryRandomAccessStream s = new InMemoryRandomAccessStream())
        {
            PdfPageRenderOptions o = new PdfPageRenderOptions();
            o.DestinationWidth = width;
            o.DestinationHeight = (uint)Math.Max(1, Math.Round(width * p.Size.Height / p.Size.Width));
            o.BitmapEncoderId = Bmp;   // a tömörítetlen kép gyorsabb, mint a PNG; a JPEG-et a GDI+ készíti
            Run(p.RenderToStreamAsync(s, o));
            byte[] raw = new byte[s.Size];
            using (DataReader r = new DataReader(s.GetInputStreamAt(0))) { Get(r.LoadAsync((uint)s.Size)); r.ReadBytes(raw); }
            using (MemoryStream ms = new MemoryStream(raw))
            using (Bitmap src = new Bitmap(ms))
            using (MemoryStream res = new MemoryStream())
            using (EncoderParameters ep = new EncoderParameters(1))
            {
                ep.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, width < 400 ? 80L : 90L);
                ImageCodecInfo jpeg = null;
                foreach (ImageCodecInfo c in ImageCodecInfo.GetImageEncoders()) if (c.FormatID == ImageFormat.Jpeg.Guid) jpeg = c;
                src.Save(res, jpeg, ep);
                return res.ToArray();
            }
        }
    }

    static string CacheRoot()
    {
        if (cacheDir == null)
            cacheDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "FelisDungeonTools", "Konyvek");
        return cacheDir;
    }

    static string CacheFor(string name, string stamp)
    {
        using (SHA1 h = SHA1.Create())
            return Path.Combine(CacheRoot(), BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(name.ToLowerInvariant() + "|" + stamp)), 0, 8).Replace("-", ""));
    }

    // induláskor, háttérben: 3 GB fölött a legrégebben használt oldalképek törlődnek (csak a saját .jpg-k a gyorsítótárban)
    public static void Trim()
    {
        try
        {
            DirectoryInfo di = new DirectoryInfo(CacheRoot());
            if (!di.Exists) return;
            FileInfo[] files = di.GetFiles("*.jpg", SearchOption.AllDirectories);
            long sum = 0;
            foreach (FileInfo f in files) sum += f.Length;
            if (sum <= CacheLimit) return;
            Array.Sort(files, delegate(FileInfo a, FileInfo b) { return a.LastWriteTimeUtc.CompareTo(b.LastWriteTimeUtc); });
            foreach (FileInfo f in files)
            {
                if (sum <= CacheLimit * 8 / 10) break;
                sum -= f.Length;
                try { f.Delete(); } catch { }
            }
        }
        catch { }
    }

    // a könyv szövege a kereséshez (UTF-8, oldalak között \f); null: nincs
    public static byte[] Text(string root, string name)
    {
        string path = Find(root, name);
        if (path == null) return null;
        string dir = Path.Combine(root, Folder, ".kereses"), file = Path.Combine(dir, Path.GetFileNameWithoutExtension(path) + ".txt");
        lock (textGate)
        {
            if (File.Exists(file)) return File.ReadAllBytes(file);
            string exe = null, pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            foreach (string c in new[] { @"Git\ucrt64\bin\pdftotext.exe", @"Git\mingw64\bin\pdftotext.exe" })
                if (exe == null && File.Exists(Path.Combine(pf, c))) exe = Path.Combine(pf, c);
            if (exe == null) return null;
            ProcessStartInfo psi = new ProcessStartInfo(exe, "-enc UTF-8 -eol unix \"" + path + "\" -");
            psi.UseShellExecute = false; psi.CreateNoWindow = true; psi.RedirectStandardOutput = true;
            using (Process pr = Process.Start(psi))
            using (MemoryStream ms = new MemoryStream())
            {
                pr.StandardOutput.BaseStream.CopyTo(ms);
                pr.WaitForExit();
                if (pr.ExitCode != 0 || ms.Length == 0) return null;
                byte[] b = ms.ToArray();
                try { Directory.CreateDirectory(dir); File.WriteAllBytes(file, b); } catch { }
                return b;
            }
        }
    }

    // egy oldal szavai a helyükkel (a szörny-felismerőhöz); a gyorsítótárból, vagy most felismerve
    static byte[] Lines(string root, string name, string pageText, Func<string, string> js)
    {
        string path = Find(root, name);
        uint page;
        if (path == null || !uint.TryParse(pageText, out page)) return null;
        Doc d = Open(path, "s");
        if (page < 1 || page > d.Pdf.PageCount) return null;
        string file = Path.Combine(CacheFor(name, d.Stamp), page + "-sorok.json");
        lock (d)
        {
            byte[] hit = ReadCache(file);
            if (hit != null) return hit;
            string json;
            try { json = KonyvSorok.Read(d.Pdf, page - 1, js); } catch { return Encoding.UTF8.GetBytes("{\"error\":\"ocr\"}"); }
            byte[] b = Encoding.UTF8.GetBytes(json);
            if (!json.StartsWith("{\"error")) try { Directory.CreateDirectory(Path.GetDirectoryName(file)); File.WriteAllBytes(file, b); } catch { }
            return b;
        }
    }

    // __konyv\oldal?k=<fájl>&o=<oldal>&w=<szélesség> · __konyv\meretek?k= · __konyv\szoveg?k=
    public static void Serve(HttpListenerContext ctx, string root, string what, Func<string, string> q, Func<string, string> js)
    {
        HttpListenerResponse res = ctx.Response;
        byte[] b = null;
        if (what == "oldal") { b = Page(root, q("k"), q("o"), q("w")); res.ContentType = "image/jpeg"; }
        else if (what == "meretek") { string s = Sizes(root, q("k")); if (s != null) b = Encoding.UTF8.GetBytes(s); res.ContentType = "application/json; charset=utf-8"; }
        else if (what == "szoveg") { b = Text(root, q("k")); res.ContentType = "text/plain; charset=utf-8"; }
        else if (what == "sorok") { b = Lines(root, q("k"), q("o"), js); res.ContentType = "application/json; charset=utf-8"; }
        if (b == null) { res.StatusCode = 404; return; }
        // a címben benne van a fájl változata (v=), ezért a böngésző nyugodtan megtarthatja az oldalképet
        res.AddHeader("Cache-Control", what == "oldal" ? "private, max-age=2592000, immutable" : "no-cache");
        res.ContentLength64 = b.Length;
        if (ctx.Request.HttpMethod == "GET") res.OutputStream.Write(b, 0, b.Length);
    }
}
