using Nop.Plugin.Payments.PayPalCommerce.Services;
void Equal(decimal actual, decimal expected) { if (actual != expected) throw new Exception($"Expected {expected}, got {actual}"); }
Equal(MadarSandboxCurrency.ToUsd(0), 0);
Equal(MadarSandboxCurrency.ToUsd(.709m), 1);
Equal(MadarSandboxCurrency.ToUsd(9), 12.69m);
Equal(MadarSandboxCurrency.ToUsd(50), 70.52m);
Equal(MadarSandboxCurrency.ToUsd(100), 141.04m);
Equal(MadarSandboxCurrency.ToJod(1), .709m);
for (var fils=1; fils<=100000; fils++) {
 var jod = fils / 1000m;
 var usd = MadarSandboxCurrency.ToUsd(jod);
 if (Math.Abs(jod - MadarSandboxCurrency.ToJod(usd)) > .004m) throw new Exception("Round-trip error exceeds half a US cent");
}
Console.WriteLine("Passed fixed-rate cases and 100,000 rounding/round-trip checks.");