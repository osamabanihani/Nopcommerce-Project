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
    private static readonly (string Slug, string Pattern)[] CollectionPatterns =
    [
        ("classic-watches", @"\bclassic\b|كلاسيك"),
        ("automatic-watches", @"\bautomatic\b|اوتوماتيك"),
        ("dress-watches", @"\b(dress|formal)\b|للمناسبات|مناسبات|رسمي"),
        ("sport-watches", @"\bsports?\b|\bsporty\b|رياضي")
    ];
    private static readonly string EmbedUrl = (Environment.GetEnvironmentVariable("MADAR_OLLAMA_URL") ?? "http://127.0.0.1:11434").TrimEnd('/') + "/api/embed";
    private static string _indexKey;
    private static float[][] _indexVectors;
    private static readonly string[] CategorySlugs = ["classic-watches", "automatic-watches", "dress-watches", "sport-watches"];

    [HttpGet("concierge")]
    [HttpGet("parts-assistant")] // earlier address, kept for existing links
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
                new { Question="watch size guide wrist case diameter material strap movement steel leather automatic quartz مقاس ساعة خامة سوار حركة", Ar="الساعات والأسعار والمواصفات توضيحية. راجع المقاس والخامة والحركة قبل شراء ساعة حقيقية.", En="Watch specifications and prices are illustrative. Confirm size, materials and movement before a real purchase." },
                new { Question="return refund exchange policy استرجاع إرجاع استبدال", Ar="المتجر عرض جامعي، بدون بيع أو استرجاع أموال حقيقي. يلزم اعتماد سياسة تجارية قبل البيع الفعلي.", En="This is an educational store with no real sales or refunds. A commercial return policy must be adopted before live trading." },
                new { Question="warranty guarantee water resistance waterproof certificate authentic ضمان كفالة مقاومة الماء شهادة أصلية", Ar="لا يقدّم هذا المتجر التعليمي ضمانًا ولا شهادات ولا تصنيف مقاومة للماء. المواصفات والصور توضيحية.", En="This educational store offers no warranty, certification or water-resistance rating. Specifications and images are illustrative." }
            };
            // Explicit store-policy language takes precedence over vector similarity.
            // This also keeps basic policy answers available when the embedding service is offline.
            var normalized = Regex.Replace(query.ToLowerInvariant(), "[\\u064B-\\u065F\\u0670]", "")
                .Replace('أ', 'ا').Replace('إ', 'ا').Replace('آ', 'ا');
            var policyPatterns = new[] {
                @"\b(delivery|shipping|postage)\b|توصيل|الشحن|تكلفه شحن|تكلفة شحن|مدة شحن",
                @"\b(payment|cliq)\b|كليك|الدفع|طريقة دفع|تحويل اموال",
                @"\b(coupon|discount|voucher|madar10|madar5)\b|خصم|كوبون|قسيم",
                @"\b(size guide|wrist size|strap size)\b|مقاس المعصم|دليل المقاسات|مقاس السوار",
                @"\b(refund|refunds|return policy|exchange policy)\b|استرجاع|ارجاع|استبدال",
                @"\b(warranty|guarantee|water[- ]?resist\w*|waterproof|certificat\w*|certified)\b|ضمان|كفاله|كفالة|مقاومه? الماء|مقاومة الماء|مقاومه للماء|ضد الماء|شهاده|شهادة"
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
            if (string.IsNullOrEmpty(category))
            {
                var named = CollectionPatterns.Where(c => Regex.IsMatch(normalized, c.Pattern)).Select(c => c.Slug).ToList();
                if (named.Count == 1)
                    category = named[0];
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
                return Json(new { message = ar ? "لا توجد ساعات ضمن الميزانية والقسم المحددين." : "No watches match this budget and category.", products = Array.Empty<object>() });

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
                    price = product.Price.ToString("0.###", System.Globalization.CultureInfo.InvariantCulture) + " JOD",
                    reason = PlainText(description)
                });
            }
            return Json(new { message = ar ? "هذه أقرب ساعات لتفضيلاتك من الكتالوج التعليمي. المقاسات والخامات والأسعار توضيحية." : "Closest watch matches from the educational catalog. Specifications, prices and images are illustrative.", products });
        }
        catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException or JsonException or InvalidDataException)
        {
            logger.LogWarning("MADAR local embedding service unavailable: {Type}", exception.GetType().Name);
            return StatusCode(503, new { message = ar ? "مساعد الساعات غير متاح حاليًا. شغّل Ollama ونموذج embeddinggemma:300m على جهاز المتجر وحاول ثانية، أو تصفّح المجموعات." : "The watch concierge is unavailable. Start Ollama with embeddinggemma:300m on the store computer and try again, or browse the collections." });
        }
        finally { RequestSlots.Release(); }
    }

    private static string PlainText(string value) => System.Net.WebUtility.HtmlDecode(Regex.Replace(value ?? "", "<[^>]+>", " "));

    private static async Task<float[][]> EmbedAsync(string[] inputs, CancellationToken cancellationToken)
    {
        using var response = await AiClient.PostAsJsonAsync(EmbedUrl, new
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
