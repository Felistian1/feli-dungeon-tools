using System;
using System.IO;
using System.Text;
using Windows.Data.Pdf;
using Windows.Foundation;
using Windows.Globalization;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage;
using Windows.Storage.Streams;

static class O
{
    static void Z(IAsyncInfo i) { while (i.Status == AsyncStatus.Started) System.Threading.Thread.Sleep(1); }
    static X W<X>(IAsyncOperation<X> o) { Z(o); return o.GetResults(); }
    [MTAThread]
    static void Main(string[] a)   // pdf, kimenet, első, utolsó
    {
        PdfDocument d = W(PdfDocument.LoadFromFileAsync(W(StorageFile.GetFileFromPathAsync(a[0]))));
        OcrEngine e = OcrEngine.TryCreateFromLanguage(new Language("en-US"));
        uint from = uint.Parse(a[2]), to = Math.Min(uint.Parse(a[3]), d.PageCount);
        StringBuilder sb = new StringBuilder();
        for (uint i = from; i <= to; i++)
        {
            using (PdfPage p = d.GetPage(i - 1))
            using (InMemoryRandomAccessStream s = new InMemoryRandomAccessStream())
            {
                PdfPageRenderOptions o = new PdfPageRenderOptions();
                o.DestinationWidth = 2000; o.DestinationHeight = (uint)(2000 * p.Size.Height / p.Size.Width);
                IAsyncAction act = p.RenderToStreamAsync(s, o); Z(act); act.GetResults();
                BitmapDecoder dec = W(BitmapDecoder.CreateAsync(s));
                using (SoftwareBitmap bmp = W(dec.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Premultiplied)))
                    foreach (OcrLine l in W(e.RecognizeAsync(bmp)).Lines) sb.Append(l.Text).Append('\n');
            }
            sb.Append('\f');
        }
        File.WriteAllText(a[1], sb.ToString(), new UTF8Encoding(false));
    }
}
