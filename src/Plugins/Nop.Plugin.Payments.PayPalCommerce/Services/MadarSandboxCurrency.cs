namespace Nop.Plugin.Payments.PayPalCommerce.Services;

/// <summary>Fixed educational settlement rate. Only used with Sandbox + JOD.</summary>
public static class MadarSandboxCurrency
{
    // CBJ central parity: 1 USD = 0.709 JOD. Not a live conversion quote.
    public const decimal JodPerUsd = 0.709m;
    public static decimal ToUsd(decimal jod) => decimal.Round(jod / JodPerUsd, 2, MidpointRounding.AwayFromZero);
    public static decimal ToJod(decimal usd) => decimal.Round(usd * JodPerUsd, 3, MidpointRounding.AwayFromZero);
}
