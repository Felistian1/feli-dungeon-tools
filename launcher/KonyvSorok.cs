// Könyvespolc: egy oldal szavai a helyükkel együtt, a Windows szövegfelismerőjével (a szörny-felismerőhöz, szorny.js).
// Válasz: {"w":2000,"h":…,"lines":[[["szó",x,y,szélesség,magasság],…],…]} · ha nincs angol felismerő a gépen: {"error":"ocr"}
using System;
using System.IO;
using System.Text;
using Windows.Data.Pdf;
using Windows.Foundation;
using Windows.Globalization;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;

static class KonyvSorok
{
    static void Wait(IAsyncInfo i) { while (i.Status == AsyncStatus.Started) System.Threading.Thread.Sleep(1); }
    static T Get<T>(IAsyncOperation<T> o) { Wait(o); return o.GetResults(); }

    public static string Read(PdfDocument pdf, uint index, Func<string, string> js)
    {
        OcrEngine e = OcrEngine.TryCreateFromLanguage(new Language("en-US"));
        if (e == null) e = OcrEngine.TryCreateFromUserProfileLanguages();
        if (e == null) return "{\"error\":\"ocr\"}";
        using (PdfPage p = pdf.GetPage(index))
        using (InMemoryRandomAccessStream s = new InMemoryRandomAccessStream())
        {
            PdfPageRenderOptions o = new PdfPageRenderOptions();
            uint h = (uint)Math.Max(1, Math.Round(2000 * p.Size.Height / p.Size.Width));
            o.DestinationWidth = 2000; o.DestinationHeight = h;
            IAsyncAction act = p.RenderToStreamAsync(s, o); Wait(act); act.GetResults();
            StringBuilder sb = new StringBuilder("{\"w\":2000,\"h\":").Append(h).Append(",\"lines\":[");
            using (SoftwareBitmap bmp = Get(Get(BitmapDecoder.CreateAsync(s)).GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Premultiplied)))
            {
                bool firstLine = true;
                foreach (OcrLine l in Get(e.RecognizeAsync(bmp)).Lines)
                {
                    if (!firstLine) sb.Append(',');
                    firstLine = false;
                    sb.Append('[');
                    bool first = true;
                    foreach (OcrWord w in l.Words)
                    {
                        if (!first) sb.Append(',');
                        first = false;
                        Rect r = w.BoundingRect;
                        sb.Append('[').Append(js(w.Text)).Append(',').Append((int)r.X).Append(',').Append((int)r.Y).Append(',').Append((int)r.Width).Append(',').Append((int)r.Height).Append(']');
                    }
                    sb.Append(']');
                }
            }
            return sb.Append("]}").ToString();
        }
    }
}
