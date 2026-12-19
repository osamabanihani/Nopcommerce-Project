using System.ComponentModel;
using System.Diagnostics;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace Nop.Web.Controllers;

/// <summary>Arabic reply audio generated on the store computer by a separate Piper process.</summary>
public class MadarSpeechController(IWebHostEnvironment environment, IConfiguration configuration,
    ILogger<MadarSpeechController> logger) : BasePublicController
{
    private static readonly SemaphoreSlim SpeechSlot = new(1, 1);

    [HttpPost("madar/speech")]
    [ValidateAntiForgeryToken]
    [RequestSizeLimit(8192)]
    public async Task<IActionResult> Speak(string text, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(text) || text.Length > 1000)
            return BadRequest(new { message = "Invalid speech request." });
        if (!await SpeechSlot.WaitAsync(0, cancellationToken))
            return StatusCode(429, new { message = "Speech is busy. Please try again shortly." });
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(45));
        using var process = new Process();
        try
        {
            process.StartInfo = new ProcessStartInfo
            {
                FileName = configuration["MadarSpeech:PythonPath"] ?? "python",
                UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true,
                StandardInputEncoding = new UTF8Encoding(false)
            };
            process.StartInfo.ArgumentList.Add("-X");
            process.StartInfo.ArgumentList.Add("utf8");
            process.StartInfo.ArgumentList.Add(Path.Combine(environment.ContentRootPath, "App_Data", "MadarSpeech", "speak.py"));
            process.Start();
            var error = process.StandardError.ReadToEndAsync(timeout.Token);
            await process.StandardInput.WriteAsync(JsonSerializer.Serialize(new { text }));
            process.StandardInput.Close();
            using var audio = new MemoryStream();
            await process.StandardOutput.BaseStream.CopyToAsync(audio, timeout.Token);
            await process.WaitForExitAsync(timeout.Token);
            await error;
            if (process.ExitCode != 0 || audio.Length < 44 || audio.Length > 12000000)
                throw new InvalidDataException("Speech synthesis failed.");
            Response.Headers.CacheControl = "no-store";
            return File(audio.ToArray(), "audio/wav");
        }
        catch (Exception exception) when (exception is Win32Exception or IOException or InvalidDataException or OperationCanceledException)
        {
            logger.LogWarning("MADAR local speech unavailable: {Type}", exception.GetType().Name);
            return StatusCode(503, new { message = "Speech is unavailable. The written answer remains available." });
        }
        finally
        {
            try { if (process.Id > 0 && !process.HasExited) process.Kill(entireProcessTree: true); }
            catch (InvalidOperationException) { }
            SpeechSlot.Release();
        }
    }
}
