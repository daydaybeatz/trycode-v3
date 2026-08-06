using System.Text.Json;
using System.Text.Json.Serialization;

namespace TryCode.Native;

internal sealed record BridgeMessage(
    [property: JsonPropertyName("id")] string? Id,
    [property: JsonPropertyName("action")] string Action,
    [property: JsonPropertyName("payload")] JsonElement Payload);

internal sealed record BridgeReply(
    [property: JsonPropertyName("id")] string? Id,
    [property: JsonPropertyName("type")] string Type,
    [property: JsonPropertyName("payload")] object? Payload = null,
    [property: JsonPropertyName("error")] string? Error = null);

