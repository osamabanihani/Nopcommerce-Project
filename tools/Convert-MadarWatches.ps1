param([string]$Server='localhost',[string]$Database='MadarAutoStore',[string]$ProjectRoot='')
if(!$ProjectRoot){$ProjectRoot=if($PSScriptRoot){Split-Path $PSScriptRoot -Parent}else{Join-Path $PWD 'work/MadarAuto'}}
$ErrorActionPreference='Stop'
$connection = [System.Data.SqlClient.SqlConnection]::new("Server=$Server;Database=$Database;Integrated Security=True;TrustServerCertificate=True")
$connection.Open()
$transaction = $connection.BeginTransaction()
function Query([string]$Sql, [hashtable]$Params = @{}) {
    $command = $connection.CreateCommand(); $command.Transaction = $transaction; $command.CommandText = $Sql
    foreach ($key in $Params.Keys) { $value = $Params[$key]; if ($null -eq $value) { $value = [DBNull]::Value }; $null = $command.Parameters.AddWithValue("@$key", $value) }
    $table = [System.Data.DataTable]::new(); $reader = $command.ExecuteReader()
    try { $table.Load($reader) } finally { $reader.Dispose(); $command.Dispose() }
    return ,$table
}
$schemas = @{}
function InsertRow([string]$Table, [hashtable]$Values) {
    if (!$schemas.ContainsKey($Table)) {
        $schemas[$Table] = Query 'SELECT c.name,t.name AS datatype,c.is_nullable FROM sys.columns c JOIN sys.types t ON c.user_type_id=t.user_type_id WHERE c.object_id=OBJECT_ID(@table) AND c.is_identity=0 AND c.is_computed=0' @{table=$Table}
    }
    $all = @{}
    foreach ($column in $schemas[$Table].Rows) {
        if ($Values.ContainsKey($column.name)) { $all[$column.name] = $Values[$column.name] }
        elseif (!$column.is_nullable) {
            $all[$column.name] = switch ($column.datatype) {
                { $_ -in 'datetime','datetime2','date' } { [DateTime]::UtcNow; break }
                'uniqueidentifier' { [Guid]::NewGuid(); break }
                { $_ -in 'nvarchar','varchar','nchar','char','text','ntext' } { ''; break }
                default { 0 }
            }
        }
    }
    $names = @($all.Keys)
    $columns = ($names | ForEach-Object { "[$_]" }) -join ','
    $parameters = ($names | ForEach-Object { "@$_" }) -join ','
    $result = Query "INSERT INTO [$Table] ($columns) OUTPUT INSERTED.Id VALUES ($parameters)" $all
    return [int]$result.Rows[0][0]
}
function Setting([string]$Name,[string]$Value) {
    $null = Query 'IF EXISTS(SELECT 1 FROM Setting WHERE Name=@name AND StoreId=0) UPDATE Setting SET Value=@value WHERE Name=@name AND StoreId=0 ELSE INSERT INTO Setting(Name,Value,StoreId) VALUES(@name,@value,0)' @{name=$Name.ToLowerInvariant();value=$Value}
}
function Localize([string]$Group,[int]$Id,[string]$Key,[string]$Value,[int]$LanguageId=$script:arabicId) {
    $null = Query 'IF EXISTS(SELECT 1 FROM LocalizedProperty WHERE EntityId=@id AND LocaleKeyGroup=@grp AND LocaleKey=@key AND LanguageId=@lang) UPDATE LocalizedProperty SET LocaleValue=@value WHERE EntityId=@id AND LocaleKeyGroup=@grp AND LocaleKey=@key AND LanguageId=@lang ELSE INSERT INTO LocalizedProperty(EntityId,LocaleKeyGroup,LocaleKey,LocaleValue,LanguageId) VALUES(@id,@grp,@key,@value,@lang)' @{id=$Id;grp=$Group;key=$Key;value=$Value;lang=$LanguageId}
}
function Resource([string]$Name,[string]$Value,[int]$LanguageId) {
    $null = Query 'IF EXISTS(SELECT 1 FROM LocaleStringResource WHERE ResourceName=@name AND LanguageId=@lang) UPDATE LocaleStringResource SET ResourceValue=@value WHERE ResourceName=@name AND LanguageId=@lang ELSE INSERT INTO LocaleStringResource(ResourceName,ResourceValue,LanguageId) VALUES(@name,@value,@lang)' @{name=$Name;value=$Value;lang=$LanguageId}
}
function Slug([string]$Entity,[int]$Id,[string]$Value) {
    $null = Query 'IF NOT EXISTS(SELECT 1 FROM UrlRecord WHERE EntityId=@id AND EntityName=@entity AND LanguageId=0) INSERT INTO UrlRecord(EntityId,EntityName,Slug,IsActive,LanguageId) VALUES(@id,@entity,@slug,1,0)' @{id=$Id;entity=$Entity;slug=$Value}
}
function Topic([string]$SystemName,[string]$Title,[string]$Body,[string]$TitleAr,[string]$BodyAr) {
    $result = Query 'SELECT Id FROM Topic WHERE SystemName=@name' @{name=$SystemName}
    if ($result.Rows.Count) { $id=[int]$result.Rows[0][0]; $null=Query 'UPDATE Topic SET Title=@title,Body=@body,Published=1 WHERE Id=@id' @{title=$Title;body=$Body;id=$id} }
    else { $id=InsertRow 'Topic' @{SystemName=$SystemName;Title=$Title;Body=$Body;Published=1;TopicTemplateId=1;IncludeInSitemap=1} }
    Localize 'Topic' $id 'Title' $TitleAr; Localize 'Topic' $id 'Body' $BodyAr
    Slug 'Topic' $id $SystemName.ToLowerInvariant()
}
try {
$script:arabicId=[int](Query "SELECT TOP 1 Id FROM Language WHERE UniqueSeoCode='ar'").Rows[0][0]
$catalog=Get-Content (Join-Path $ProjectRoot 'store-data/catalog.json') -Raw -Encoding utf8|ConvertFrom-Json
foreach($p in $catalog.products){
$id=[int](Query 'SELECT Id FROM Product WHERE Sku=@sku' @{sku=$p.sku}).Rows[0][0]
$null=Query 'UPDATE Product SET Name=@name,ShortDescription=@descr,FullDescription=@descr,Price=@price,UpdatedOnUtc=GETUTCDATE() WHERE Id=@id' @{id=$id;name=$p.name;descr=$p.descriptionEn;price=$p.price}
Localize 'Product' $id 'Name' $p.nameAr
Localize 'Product' $id 'ShortDescription' $p.descriptionAr
Localize 'Product' $id 'FullDescription' $p.descriptionAr
$index=[array]::IndexOf($catalog.products,$p)+1
$bytes=[IO.File]::ReadAllBytes((Join-Path $ProjectRoot ('store-data/images/watch-'+$index.ToString('000')+'.png')))
$pics=Query 'SELECT PictureId FROM Product_Picture_Mapping WHERE ProductId=@id' @{id=$id}
foreach($pic in $pics.Rows){$null=Query 'UPDATE PictureBinary SET BinaryData=@bytes WHERE PictureId=@id' @{id=$pic.PictureId;bytes=$bytes};$null=Query 'UPDATE Picture SET MimeType=@mime,IsNew=1,AltAttribute=@alt WHERE Id=@id' @{id=$pic.PictureId;mime='image/png';alt='Original illustrative Madar 3D timepiece'}}
}
$row=Query "SELECT EntityId FROM UrlRecord WHERE EntityName='Category' AND Slug='filters'"
if($row.Rows.Count){$id=[int]$row.Rows[0][0];$null=Query 'UPDATE Category SET Name=@name WHERE Id=@id' @{id=$id;name='Classic watches'};Localize 'Category' $id 'Name' 'الساعات الكلاسيكية';$null=Query "UPDATE UrlRecord SET Slug='classic-watches' WHERE EntityName='Category' AND EntityId=@id AND LanguageId=0" @{id=$id}}
$row=Query "SELECT EntityId FROM UrlRecord WHERE EntityName='Category' AND Slug='brakes'"
if($row.Rows.Count){$id=[int]$row.Rows[0][0];$null=Query 'UPDATE Category SET Name=@name WHERE Id=@id' @{id=$id;name='Automatic watches'};Localize 'Category' $id 'Name' 'الساعات الأوتوماتيكية';$null=Query "UPDATE UrlRecord SET Slug='automatic-watches' WHERE EntityName='Category' AND EntityId=@id AND LanguageId=0" @{id=$id}}
$row=Query "SELECT EntityId FROM UrlRecord WHERE EntityName='Category' AND Slug='suspension-steering'"
if($row.Rows.Count){$id=[int]$row.Rows[0][0];$null=Query 'UPDATE Category SET Name=@name WHERE Id=@id' @{id=$id;name='Dress watches'};Localize 'Category' $id 'Name' 'ساعات المناسبات';$null=Query "UPDATE UrlRecord SET Slug='dress-watches' WHERE EntityName='Category' AND EntityId=@id AND LanguageId=0" @{id=$id}}
$row=Query "SELECT EntityId FROM UrlRecord WHERE EntityName='Category' AND Slug='electrical-lighting'"
if($row.Rows.Count){$id=[int]$row.Rows[0][0];$null=Query 'UPDATE Category SET Name=@name WHERE Id=@id' @{id=$id;name='Sport watches'};Localize 'Category' $id 'Name' 'الساعات الرياضية';$null=Query "UPDATE UrlRecord SET Slug='sport-watches' WHERE EntityName='Category' AND EntityId=@id AND LanguageId=0" @{id=$id}}
$null=Query "UPDATE Store SET Name=N'Madar Timepieces | مدار للساعات', DefaultTitle=N'Madar Timepieces | مدار للساعات'"
foreach($c in (Query 'SELECT PictureId FROM Category WHERE PictureId>0').Rows){
$bytes=[IO.File]::ReadAllBytes((Join-Path $ProjectRoot 'src/Presentation/Nop.Web/Themes/Madar/Content/images/watch-editorial.jpg'))
$null=Query 'UPDATE PictureBinary SET BinaryData=@bytes WHERE PictureId=@id; UPDATE Picture SET MimeType=@mime,IsNew=1 WHERE Id=@id' @{bytes=$bytes;id=$c.PictureId;mime='image/jpeg'}
}
$transaction.Commit();Write-Output 'Watch catalog migration committed: 60 products, 4 categories.'
} catch {$transaction.Rollback();throw} finally {$connection.Dispose()}
