using Nop.Services.Common.Pdf;
using PdfRpt.Core.Contracts;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using Nop.Core;
using Nop.Core.Domain.Catalog;
using Nop.Services.Catalog;
using Nop.Services.Localization;
using Nop.Services.Media;
using Nop.Services.Seo;
using Nop.Web.Factories;

namespace Nop.Web.Controllers;

/// <summary>Local semantic product retrieval and store policy assistant.</summary>
public class MadarAssistantController(
    IProductService productService,
    ICategoryService categoryService,
    IUrlRecordService urlRecordService,
    IPictureService pictureService,
    ILocalizationService localizationService,
    IStoreContext storeContext,
    ILogger<MadarAssistantController> logger) : BasePublicController
{
    private static readonly HttpClient AiClient = new() { Timeout = TimeSpan.FromSeconds(80) };
    private static readonly SemaphoreSlim IndexLock = new(1, 1);
    private static readonly SemaphoreSlim RequestSlots = new(2, 2);
    private static string _indexKey;
    private static float[][] _indexVectors;
    private static readonly string[] CategorySlugs = ["filters", "brakes", "suspension-steering", "electrical-lighting"];

    [HttpGet("parts-assistant")]
    public IActionResult Index() => View();

    [HttpPost("madar/assistant")]
    [ValidateAntiForgeryToken]
    [RequestSizeLimit(16384)]
    public async Task<IActionResult> Recommend(string query, decimal? budget, string category, string language, CancellationToken cancellationToken, bool chat = false)
    {
        var ar = language == "ar";
        if (string.IsNullOrWhiteSpace(query) || query.Trim().Length < 3 || query.Length > 500 || budget is <= 0 or > 10000 ||
            (!string.IsNullOrEmpty(category) && !CategorySlugs.Contains(category)))
            return BadRequest(new { message = ar ? "اكتب تفضيلاتك (٣–٥٠٠ حرف) وحدّد ميزانية موجبة بالدينار." : "Describe your preferences in 3–500 characters and use a positive JOD budget." });

        if (!await RequestSlots.WaitAsync(0, cancellationToken))
            return StatusCode(429, new { message = ar ? "المساعد مشغول الآن. جرّب بعد لحظات." : "The assistant is busy. Please try again shortly." });

        try
        {
            var faqs = new[] {
                new { Question="shipping delivery cost Jordan free delivery توصيل شحن الأردن سعر مدة", Ar="التوصيل تجريبي داخل الأردن: 3 دنانير، ومجاني من 100 دينار. المدة التوضيحية 2–4 أيام عمل. لا تُرسل شحنات حقيقية.", En="Demo delivery in Jordan costs 3 JOD, free from 100 JOD. Illustrative delivery time: 2–4 working days. No real shipments." },
                new { Question="payment CliQ cliq transfer bank كليك دفع تحويل بنك", Ar="كليك هنا محاكاة تعليمية فقط. لا تحوّل أموالًا. يبقى الطلب غير مدفوع للمراجعة اليدوية.", En="CliQ is an educational simulation. Do not transfer money. Orders remain unpaid for manual review." },
                new { Question="coupon discount voucher MADAR10 MADAR5 خصم كوبون قسيمة", Ar="MADAR10 خصم 10٪، وMADAR5 خصم 5 دنانير. لا يتراكمان؛ يُطبّق الخصم الأنسب.", En="MADAR10 gives 10% off; MADAR5 gives 5 JOD off. They do not stack; the best discount applies." },
                new { Question="compatibility vehicle fitment VIN car model Toyota Hyundai Kia توافق سيارة شاصي موديل", Ar="القطع والرموز داخلية تعليمية. لا أؤكد توافق قطعة مع سيارة أو رقم شاصي. يلزم كتالوج مورّد موثوق قبل الاستخدام الفعلي.", En="Parts and references are educational. I cannot certify fitment to a vehicle or VIN. A verified supplier catalog is required for real use." },
                new { Question="return refund exchange policy استرجاع إرجاع استبدال ضمان", Ar="المتجر عرض جامعي، بدون بيع أو استرجاع أموال حقيقي. يلزم اعتماد سياسة تجارية قبل البيع الفعلي.", En="This is an educational store with no real sales or refunds. A commercial return policy must be adopted before live trading." }
            };
            // Explicit store-policy language takes precedence over vector similarity.
            // This also keeps basic policy answers available when the embedding service is offline.
            var normalized = Regex.Replace(query.ToLowerInvariant(), "[\\u064B-\\u065F\\u0670]", "")
                .Replace('أ', 'ا').Replace('إ', 'ا').Replace('آ', 'ا');
            var policyPatterns = new[] {
                @"\b(delivery|shipping|postage)\b|توصيل|الشحن|تكلفه شحن|تكلفة شحن|مدة شحن",
                @"\b(payment|cliq)\b|كليك|الدفع|طريقة دفع|تحويل اموال",
                @"\b(coupon|discount|voucher|madar10|madar5)\b|خصم|كوبون|قسيم",
                @"\b(compatible|compatibility|fitment|vin)\b|توافق|متوافق|يناسب|شاصي",
                @"\b(refund|refunds|return policy|exchange policy)\b|استرجاع|ارجاع|استبدال"
            };
            var explicitPolicy = Array.FindIndex(policyPatterns, pattern => Regex.IsMatch(normalized, pattern));
            if (explicitPolicy >= 0)
                return Json(new { message = ar ? faqs[explicitPolicy].Ar : faqs[explicitPolicy].En, products = Array.Empty<object>(), mode = "policy" });

            if (!budget.HasValue)
            {
                var numericQuery = normalized;
                for (var digit = 0; digit < 10; digit++)
                    numericQuery = numericQuery.Replace((char)('\u0660' + digit), (char)('0' + digit))
                        .Replace((char)('\u06F0' + digit), (char)('0' + digit));
                var amount = Regex.Match(numericQuery, @"(?:under|below|up to|budget(?: of)?|بحدود|بميزانية|بميزانيه|ميزانية|ميزانيه|اقل من|حتى)\s*([0-9]+(?:[.][0-9]{1,3})?)");
                if (amount.Success && decimal.TryParse(amount.Groups[1].Value, System.Globalization.NumberStyles.Number,
                    System.Globalization.CultureInfo.InvariantCulture, out var inferredBudget) && inferredBudget > 0 && inferredBudget <= 10000)
                    budget = inferredBudget;
            }
            var faqVectors = await EmbedAsync(faqs.Select(f => "title: Store policy | text: " + f.Question).Append("task: search result | query: " + query.Trim()).ToArray(), cancellationToken);
            var faqRank = faqs.Select((f,i) => new { Faq=f, Score=Cosine(faqVectors[^1],faqVectors[i]) }).OrderByDescending(x=>x.Score).First();
            if (faqRank.Score > 0.40)
                return Json(new { message = ar ? faqRank.Faq.Ar : faqRank.Faq.En, products = Array.Empty<object>(), mode="policy" });

            // Published products are searched through nopCommerce so ACL/store visibility still applies.
            var store = await storeContext.GetCurrentStoreAsync();
            var allProducts = (await productService.SearchProductsAsync(pageSize: 200, storeId: store.Id, visibleIndividuallyOnly: true))
                .Where(p => p.Sku?.StartsWith("MAD-", StringComparison.Ordinal) == true && !p.DisableBuyButton && !p.CallForPrice &&
                    (p.ManageInventoryMethodId == 0 || p.StockQuantity > 0))
                .OrderBy(p => p.Id).ToList();
            var eligibleIds = allProducts.Select(p => p.Id).ToHashSet();
            if (!string.IsNullOrEmpty(category))
            {
                int? categoryId = null;
                foreach (var c in await categoryService.GetAllCategoriesAsync(store.Id))
                    if (await urlRecordService.GetSeNameAsync(c, 0) == category) { categoryId = c.Id; break; }
                if (!categoryId.HasValue) eligibleIds.Clear();
                else eligibleIds.IntersectWith((await productService.SearchProductsAsync(pageSize: 200, storeId: store.Id,
                    categoryIds: [categoryId.Value], visibleIndividuallyOnly: true)).Select(p => p.Id));
            }
            var candidates = allProducts.Where(p => eligibleIds.Contains(p.Id) && (!budget.HasValue || p.Price <= budget.Value)).ToList();
            if (candidates.Count == 0)
                return Json(new { message = ar ? "لا توجد قطع ضمن الميزانية والقسم المحددين." : "No parts match this budget and category.", products = Array.Empty<object>() });

            // EmbeddingGemma's query/document prefixes distinguish retrieval roles. No keyword fallback is called AI.
            var docs = new List<string>();
            foreach (var p in allProducts)
                docs.Add($"title: {p.Name} {await localizationService.GetLocalizedAsync(p, x => x.Name)} | text: {PlainText(p.ShortDescription)} {PlainText(await localizationService.GetLocalizedAsync(p, x => x.ShortDescription))}");
            var documents = docs.ToArray();
            var key = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(string.Join('\n', documents))));
            float[][] vectors;
            await IndexLock.WaitAsync(cancellationToken);
            try
            {
                if (_indexKey != key)
                {
                    _indexVectors = await EmbedAsync(documents, cancellationToken);
                    _indexKey = key;
                }
                vectors = _indexVectors;
            }
            finally { IndexLock.Release(); }
            var queryVector = (await EmbedAsync([$"task: search result | query: {query.Trim()}"], cancellationToken))[0];
            var top = allProducts.Select((p, i) => new { Product = p, Score = Cosine(queryVector, vectors[i]) })
                .Where(p => candidates.Any(c => c.Id == p.Product.Id))
                .OrderByDescending(p => p.Score).Take(chat ? 9 : 3).ToList();
            var products = new List<object>();
            foreach (var item in top)
            {
                var product = item.Product;
                var picture = (await pictureService.GetPicturesByProductIdAsync(product.Id, 1)).FirstOrDefault();
                var image = await pictureService.GetPictureUrlAsync(picture?.Id ?? 0, 180);
                var description = await localizationService.GetLocalizedAsync(product, p => p.ShortDescription);
                products.Add(new
                {
                    id = product.Id, name = await localizationService.GetLocalizedAsync(product, p => p.Name),
                    url = "/" + await urlRecordService.GetSeNameAsync(product),
                    image,
                    price = product.Price.ToString("0.000", System.Globalization.CultureInfo.InvariantCulture) + " JOD",
                    reason = PlainText(description)
                });
            }
            return Json(new { message = ar ? "هذه أقرب قطع لطلبك بحسب التشابه الدلالي. بيانات الكتالوج تعليمية؛ لا يُضمن توافقها مع سيارة محددة." : "Closest semantic matches from the live educational catalog. Vehicle compatibility is not certified.", products });
        }
        catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException or JsonException or InvalidDataException)
        {
            logger.LogWarning("MADAR local embedding service unavailable: {Type}", exception.GetType().Name);
            return StatusCode(503, new { message = ar ? "مساعد القطع غير متاح حاليًا. شغّل Ollama ونموذج embeddinggemma:300m على جهاز المتجر وحاول ثانية، أو تصفّح المجموعات." : "The parts assistant is unavailable. Start Ollama with embeddinggemma:300m on the store computer and try again, or browse the collections." });
        }
        finally { RequestSlots.Release(); }
    }

    private static string PlainText(string value) => System.Net.WebUtility.HtmlDecode(Regex.Replace(value ?? "", "<[^>]+>", " "));

    private static async Task<float[][]> EmbedAsync(string[] inputs, CancellationToken cancellationToken)
    {
        using var response = await AiClient.PostAsJsonAsync("http://127.0.0.1:11434/api/embed", new
        {
            model = "embeddinggemma:300m", input = inputs, keep_alive = "15m", truncate = true
        }, cancellationToken);
        response.EnsureSuccessStatusCode();
        using var document = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(cancellationToken), cancellationToken: cancellationToken);
        var vectors = document.RootElement.GetProperty("embeddings").Deserialize<float[][]>();
        if (vectors is null || vectors.Length != inputs.Length || vectors.Any(v => v.Length == 0 || v.Any(x => !float.IsFinite(x))))
            throw new InvalidDataException("Invalid embedding response");
        return vectors;
    }

    private static double Cosine(float[] a, float[] b)
    {
        if (a.Length != b.Length) throw new InvalidDataException("Embedding dimension mismatch");
        double dot = 0, normA = 0, normB = 0;
        for (var i = 0; i < a.Length; i++) { dot += a[i] * b[i]; normA += a[i] * a[i]; normB += b[i] * b[i]; }
        return normA > 0 && normB > 0 ? dot / Math.Sqrt(normA * normB) : 0;
    }
}


