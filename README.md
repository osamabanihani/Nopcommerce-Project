# Madar Auto | مدار

Educational automotive parts store for Jordan, built with **nopCommerce 5.00.2**, **.NET 10** and **SQL Server**.

## Features
- Custom black and yellow storefront, Arabic/English with RTL/LTR, light/dark modes and responsive layouts.
- Four categories and 60 educational products with independent illustrations, prices and descriptions.
- Cart, wishlist, product sharing, reviews and checkout.
- MADAR10 percentage coupon and MADAR5 fixed discount. Demo shipping: 3 JOD, free from 100 JOD.
- CliQ simulation and integrated PayPal Sandbox. Order #7 passed end-to-end testing: 9 JOD settled as 12.69 USD, marked Paid.
- Local semantic search and recommendations using Ollama embeddinggemma:300m, store policy answers, optional voice input and local Arabic speech output.

## Run locally
Install .NET SDK 10 and SQL Server. Build `src/Presentation/Nop.Web/Nop.Web.csproj`, then the CliQ, shipping and PayPal projects listed in [the startup guide](docs/Madar/START-HERE.md). Set `SolutionDir` to your absolute `src/` path when building plugins.

For a fresh database, run the nopCommerce installer at startup and choose your own administrator credentials. Install the three plugins through Administration, then use the catalog and image initialization tools under `tools/` for the educational data. The private delivery backup is supplied separately and is not stored in this public repository.

For a restored private delivery database, copy `src/Presentation/Nop.Web/App_Data/appsettings.Madar.example.json` to `appsettings.json` in the same directory and adjust the connection string. Never commit this local file.

```powershell
dotnet run --no-build --no-launch-profile --project src/Presentation/Nop.Web/Nop.Web.csproj --urls https://localhost:61484
```

Install Ollama, run `ollama pull embeddinggemma:300m`, and keep its service running. Arabic speech setup is documented in [README-MADAR.md](README-MADAR.md).

## PayPal and demo limits
PayPal uses Sandbox credentials entered locally in the administration panel. Credentials and database backups are excluded from Git. Use a Sandbox Personal buyer account and fictitious balance, never a real card. The fixed educational conversion is 1 USD = 0.709 JOD and applies only in Sandbox. Local return/capture was tested; public webhooks and live payments require a separate deployment configuration.

Product data and generated illustrations are educational. Vehicle fitment is not certified. The hero video requires an internet connection and has a local fallback. Microphone support depends on the browser and user consent.

## Documentation
- [Brief compliance](docs/Madar/Madar-brief-compliance.md)
- [PowerPoint presentation](docs/presentation/MadarAuto-Final-Presentation.pptx)
- [Arabic presentation script](docs/Madar/Madar-presentation-script.md)
- [PayPal verification](docs/Madar/Madar-PayPal-status.md)

## Upstream and licensing
Based on [nopCommerce](https://github.com/nopSolutions/nopCommerce). Preserve the upstream license and required Powered by nopCommerce attribution. Original project documentation is preserved in [README-nopCommerce.md](README-nopCommerce.md). Third-party model and media notices remain with their assets.
