<#
.SYNOPSIS
  Applies store-data/catalog.json to the local Madar store database.
.DESCRIPTION
  Updates the 60 watches (text, Arabic localization, image, URL, specifications),
  the four collections, two placeholder topics, the JOD price format, the image
  thumbnail sizes, and hides nopCommerce's two sample air shipping methods.
  One transaction; safe to run again. Customers, orders, carts, wishlists and
  plugin settings are not touched. Back up the database first.
#>
param([string]$Server = 'localhost', [string]$Database = 'MadarAutoStore')
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$catalog = (Get-Content -Raw -Encoding UTF8 (Join-Path $root 'store-data/catalog.json') | ConvertFrom-Json).products
if ($catalog.Count -ne 60) { throw "Expected 60 products in catalog.json, found $($catalog.Count)." }

$connection = [System.Data.SqlClient.SqlConnection]::new("Server=$Server;Database=$Database;Integrated Security=True;TrustServerCertificate=True")
$connection.Open()
$transaction = $connection.BeginTransaction()

function Query([string]$Sql, [hashtable]$Params = @{}) {
    $command = $connection.CreateCommand(); $command.Transaction = $transaction; $command.CommandText = $Sql
    foreach ($key in $Params.Keys) {
        $value = $Params[$key]
        if ($value -is [byte[]]) { $command.Parameters.Add("@$key", [System.Data.SqlDbType]::VarBinary, -1).Value = $value }
        else { if ($null -eq $value) { $value = [DBNull]::Value }; $null = $command.Parameters.AddWithValue("@$key", $value) }
    }
    $table = [System.Data.DataTable]::new(); $reader = $command.ExecuteReader()
    try { $table.Load($reader) } finally { $reader.Dispose(); $command.Dispose() }
    return , $table
}
function Scalar([string]$Sql, [hashtable]$Params = @{}) {
    $table = Query $Sql $Params
    if ($table.Rows.Count -eq 0) { return $null }
    return $table.Rows[0][0]
}
function Localize([string]$Group, [int]$Id, [string]$Key, [string]$Value) {
    $null = Query 'IF EXISTS(SELECT 1 FROM LocalizedProperty WHERE EntityId=@id AND LocaleKeyGroup=@grp AND LocaleKey=@key AND LanguageId=@lang)
        UPDATE LocalizedProperty SET LocaleValue=@value WHERE EntityId=@id AND LocaleKeyGroup=@grp AND LocaleKey=@key AND LanguageId=@lang
        ELSE INSERT INTO LocalizedProperty(EntityId,LocaleKeyGroup,LocaleKey,LocaleValue,LanguageId) VALUES(@id,@grp,@key,@value,@lang)' @{ id = $Id; grp = $Group; key = $Key; value = $Value; lang = $script:arabic }
}
function SetSlug([string]$Entity, [int]$Id, [string]$Slug) {
    $owner = Query 'SELECT EntityId, EntityName FROM UrlRecord WHERE Slug=@slug' @{ slug = $Slug }
    if ($owner.Rows.Count -gt 0 -and ($owner.Rows[0].EntityId -ne $Id -or $owner.Rows[0].EntityName -ne $Entity)) { throw "Slug '$Slug' already belongs to another page." }
    # Earlier slugs stay as inactive records, which nopCommerce redirects to the active one.
    $null = Query 'UPDATE UrlRecord SET IsActive=0 WHERE EntityName=@entity AND EntityId=@id AND LanguageId=0 AND Slug<>@slug' @{ entity = $Entity; id = $Id; slug = $Slug }
    if ($owner.Rows.Count -gt 0) { $null = Query 'UPDATE UrlRecord SET IsActive=1 WHERE Slug=@slug' @{ slug = $Slug } }
    else { $null = Query 'INSERT INTO UrlRecord(EntityId,EntityName,Slug,IsActive,LanguageId) VALUES(@id,@entity,@slug,1,0)' @{ id = $Id; entity = $Entity; slug = $Slug } }
}
function SetPicture([int]$PictureId, [string]$Path, [string]$Mime, [string]$SeoName, [string]$Alt) {
    $bytes = [IO.File]::ReadAllBytes($Path)
    $null = Query 'UPDATE Picture SET MimeType=@mime, SeoFilename=@seo, AltAttribute=@alt, TitleAttribute=@alt, IsNew=1, VirtualPath=NULL WHERE Id=@id' @{ id = $PictureId; mime = $Mime; seo = $SeoName; alt = $Alt }
    $null = Query 'UPDATE PictureBinary SET BinaryData=@data WHERE PictureId=@id' @{ id = $PictureId; data = [byte[]]$bytes }
}

try {
    $script:arabic = [int](Scalar "SELECT Id FROM Language WHERE LanguageCulture='ar-JO'")
    if (!$script:arabic) { throw 'Arabic language (ar-JO) not found.' }

    # ---------- specification attributes (also drive the collection filters) ----------
    $attributeIds = @{}; $optionIds = @{}
    $order = 0
    foreach ($spec in $catalog[0].specs) {
        $order++
        $id = Scalar 'SELECT Id FROM SpecificationAttribute WHERE Name=@name' @{ name = $spec.key }
        if (!$id) { $id = Scalar 'INSERT INTO SpecificationAttribute(Name,DisplayOrder) OUTPUT INSERTED.Id VALUES(@name,@order)' @{ name = $spec.key; order = $order } }
        $attributeIds[$spec.key] = [int]$id
        Localize 'SpecificationAttribute' $id 'Name' $spec.keyAr
    }

    # ---------- watches ----------
    foreach ($item in $catalog) {
        $productId = [int](Scalar 'SELECT Id FROM Product WHERE Sku=@sku AND Deleted=0' @{ sku = $item.sku })
        if (!$productId) { throw "Product $($item.sku) not found." }
        $null = Query 'UPDATE Product SET Name=@name, ShortDescription=@short, FullDescription=@full, MetaTitle=NULL, MetaDescription=NULL, MetaKeywords=NULL, UpdatedOnUtc=SYSUTCDATETIME() WHERE Id=@id' @{ id = $productId; name = $item.name; short = $item.shortEn; full = $item.descriptionEn }
        Localize 'Product' $productId 'Name' $item.nameAr
        Localize 'Product' $productId 'ShortDescription' $item.shortAr
        Localize 'Product' $productId 'FullDescription' $item.descriptionAr

        $slug = $item.name.ToLowerInvariant() -replace '[^a-z0-9]+', '-'
        SetSlug 'Product' $productId $slug

        $number = $item.sku.Substring($item.sku.Length - 3)
        $pictureId = [int](Scalar 'SELECT TOP 1 PictureId FROM Product_Picture_Mapping WHERE ProductId=@id ORDER BY DisplayOrder, Id' @{ id = $productId })
        if (!$pictureId) { throw "Product $($item.sku) has no picture mapping." }
        # "-p2": a new picture file name, so thumbnails are regenerated and browsers do not show cached copies of the old photograph
        SetPicture $pictureId (Join-Path $root "store-data/images/watch-$number.jpg") 'image/jpeg' "$slug-p2" "$($item.nameAr) | $($item.name)"

        $null = Query 'DELETE m FROM Product_SpecificationAttribute_Mapping m JOIN SpecificationAttributeOption o ON o.Id=m.SpecificationAttributeOptionId WHERE m.ProductId=@id AND o.SpecificationAttributeId IN (SELECT Id FROM SpecificationAttribute WHERE Name IN (N''Case diameter'',N''Case finish'',N''Dial colour'',N''Strap'',N''Movement''))' @{ id = $productId }
        $position = 0
        foreach ($spec in $item.specs) {
            $position++
            $attributeId = $attributeIds[$spec.key]
            $cacheKey = "$attributeId|$($spec.value)"
            if (!$optionIds.ContainsKey($cacheKey)) {
                $option = Scalar 'SELECT Id FROM SpecificationAttributeOption WHERE SpecificationAttributeId=@attribute AND Name=@name' @{ attribute = $attributeId; name = $spec.value }
                if (!$option) { $option = Scalar 'INSERT INTO SpecificationAttributeOption(SpecificationAttributeId,Name,DisplayOrder) OUTPUT INSERTED.Id VALUES(@attribute,@name,0)' @{ attribute = $attributeId; name = $spec.value } }
                $optionIds[$cacheKey] = [int]$option
                Localize 'SpecificationAttributeOption' $option 'Name' $spec.valueAr
            }
            $null = Query 'INSERT INTO Product_SpecificationAttribute_Mapping(ProductId,AttributeTypeId,SpecificationAttributeOptionId,CustomValue,AllowFiltering,ShowOnProductPage,DisplayOrder) VALUES(@product,0,@option,NULL,1,1,@order)' @{ product = $productId; option = $optionIds[$cacheKey]; order = $position }
        }
    }

    # ---------- homepage selection: two feature tiles and six more, mixing the collections ----------
    $featured = 'MAD-WATCH-002', 'MAD-WATCH-017', 'MAD-WATCH-031', 'MAD-WATCH-046', 'MAD-WATCH-009', 'MAD-WATCH-022', 'MAD-WATCH-038', 'MAD-WATCH-053'
    $null = Query "UPDATE Product SET ShowOnHomepage=0 WHERE Sku LIKE 'MAD-WATCH-%'"
    $position = 0
    foreach ($sku in $featured) {
        $position++
        $null = Query 'UPDATE Product SET ShowOnHomepage=1, DisplayOrder=@order WHERE Sku=@sku' @{ sku = $sku; order = $position }
    }

    # ---------- collections ----------
    $collections = @(
        @{ slug = 'classic-watches'; tile = 'classic'
           en = 'White and silver dials with slim markers, on leather straps or a steel bracelet.'
           ar = 'موانئ بيضاء وفضية بعلامات نحيلة، على سوار جلدي أو معدني.' }
        @{ slug = 'automatic-watches'; tile = 'automatic'
           en = 'Plain black and silver faces for every day, listed with an illustrative automatic movement.'
           ar = 'موانئ سوداء وفضية بسيطة لكل يوم، بحركة أوتوماتيكية توضيحية.' }
        @{ slug = 'dress-watches'; tile = 'dress'
           en = 'Gold and rose-gold tones, bright stones and quiet white dials for evenings out.'
           ar = 'ألوان ذهبية وذهبية وردية وأحجار لامعة وموانئ بيضاء هادئة للمناسبات.' }
        @{ slug = 'sport-watches'; tile = 'sport'
           en = 'Clear numerals and counters on practical leather and mesh straps.'
           ar = 'أرقام وعدادات واضحة على أساور عملية من الجلد والشبك المعدني.' }
    )
    foreach ($collection in $collections) {
        $row = Query "SELECT c.Id, c.PictureId, c.Name FROM Category c JOIN UrlRecord u ON u.EntityName='Category' AND u.EntityId=c.Id WHERE u.Slug=@slug" @{ slug = $collection.slug }
        if ($row.Rows.Count -eq 0) { throw "Collection $($collection.slug) not found." }
        $id = [int]$row.Rows[0].Id
        $null = Query 'UPDATE Category SET Description=@text, MetaDescription=NULL, MetaKeywords=NULL, UpdatedOnUtc=SYSUTCDATETIME() WHERE Id=@id' @{ id = $id; text = $collection.en }
        Localize 'Category' $id 'Description' $collection.ar
        SetPicture ([int]$row.Rows[0].PictureId) (Join-Path $root "src/Presentation/Nop.Web/Themes/Madar/Content/media/tile-$($collection.tile).webp") 'image/webp' $collection.slug $row.Rows[0].Name
    }

    # ---------- placeholder topics shipped with nopCommerce ----------
    $topics = @(
        @{ name = 'ContactUs'
           en = '<p>Write to us about a watch or an order using the form below. Madar is an educational demonstration store, so do not send card numbers, passwords or other sensitive details.</p>'
           ar = '<p>راسلنا بخصوص ساعة أو طلب من خلال النموذج أدناه. مدار متجر تعليمي تجريبي، فلا ترسل أرقام بطاقات أو كلمات مرور أو أي بيانات حساسة.</p>' }
        @{ name = 'LoginRegistrationInfo'
           en = '<p>Sign in to keep your wishlist, addresses and demo orders in one place.</p>'
           ar = '<p>سجّل الدخول لتبقى مفضلتك وعناوينك وطلباتك التجريبية في مكان واحد.</p>' }
    )
    foreach ($topic in $topics) {
        $id = Scalar 'SELECT Id FROM Topic WHERE SystemName=@name' @{ name = $topic.name }
        if ($id) {
            $null = Query 'UPDATE Topic SET Body=@body WHERE Id=@id' @{ id = [int]$id; body = $topic.en }
            Localize 'Topic' $id 'Body' $topic.ar
        }
    }

    # ---------- prices: "65 JOD", "82.5 JOD" (no trailing zeros that read as thousands in Arabic) ----------
    $null = Query "UPDATE Currency SET CustomFormatting=N'0.### JOD', UpdatedOnUtc=SYSUTCDATETIME() WHERE CurrencyCode='JOD'"

    # ---------- delivery: nopCommerce's sample air services promise speeds this demo does not offer ----------
    # Restricted from every country rather than deleted, so it can be undone in Admin > Shipping restrictions.
    $null = Query "INSERT INTO ShippingMethodRestrictions(ShippingMethod_Id, Country_Id)
        SELECT m.Id, c.Id FROM ShippingMethod m CROSS JOIN Country c
        WHERE m.Name IN (N'Next Day Air', N'2nd Day Air')
          AND NOT EXISTS (SELECT 1 FROM ShippingMethodRestrictions r WHERE r.ShippingMethod_Id = m.Id AND r.Country_Id = c.Id)"

    # ---------- images: serve thumbnails as large as the layout shows them (sources are 1000px) ----------
    # product pages are shown up to ~760 CSS px wide, so 1600 px stays sharp on high-density screens
    $null = Query "UPDATE Setting SET Value = CASE Name WHEN N'mediasettings.productdetailspicturesize' THEN N'1600' WHEN N'mediasettings.defaultimagequality' THEN N'90' ELSE N'800' END
        WHERE Name IN (N'mediasettings.productdetailspicturesize', N'mediasettings.productthumbpicturesize', N'mediasettings.categorythumbpicturesize', N'mediasettings.defaultimagequality')"

    # ---------- cart: the store sells no gift cards, so the gift-card code box is hidden (discount codes stay) ----------
    $null = Query "UPDATE Setting SET Value = N'False' WHERE Name = N'shoppingcartsettings.showgiftcardbox'"

    # ---------- store record: replace wording left from the earlier car-parts store ----------
    $null = Query "UPDATE Store SET Name=N'Madar Timepieces | مدار للساعات', CompanyName=N'Madar Timepieces | مدار للساعات', DefaultTitle=N'Madar Timepieces | مدار للساعات', HomepageTitle=N'ساعات مدار', HomepageDescription=N'ساعات كلاسيكية وأوتوماتيكية وللمناسبات ورياضية'"

    $transaction.Commit()
    Write-Output "Applied $($catalog.Count) watches, $($optionIds.Count) specification options and 4 collections."
}
catch {
    $transaction.Rollback()
    throw
}
finally {
    $connection.Close()
}
